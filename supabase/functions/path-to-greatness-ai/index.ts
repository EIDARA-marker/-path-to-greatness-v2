import { parseTutorResponse } from "./response.ts";
import { buildLearnerEvidenceContext } from "./context.ts";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

// 2026-12: gemini-2.5-flash endi yangi loyihalarga berilmaydi (404).
// Tez va arzon modellardan boshlaymiz, oxirgi zaxira sifatida eng yangi model.
const PRIMARY_MODEL = "gemini-3.5-flash-lite";
const BACKUP_MODEL = "gemini-3.6-flash";
const LAST_RESORT_MODEL = "gemini-3.8-flash";
const geminiUrl = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST required" }), { status: 405, headers: cors });
  }

  const primaryKey = Deno.env.get("GEMINI_API_KEY_3");
  const backupKey = Deno.env.get("GEMINI_API_KEY_4");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

  if ((!primaryKey && !backupKey) || !supabaseUrl || !anonKey) {
    console.error("AI configuration missing", {
      hasGeminiPrimary: !!primaryKey,
      hasGeminiBackup: !!backupKey,
      hasSupabaseUrl: !!supabaseUrl,
      hasAnonKey: !!anonKey,
    });
    return new Response(JSON.stringify({
      error: "Gemini AI sozlamalari to'liq emas. GEMINI_API_KEY_3 va GEMINI_API_KEY_4 hamda Supabase sozlamalarini tekshiring.",
    }), { status: 500, headers: cors });
  }

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Login talab qilinadi." }), { status: 401, headers: cors });
  }

  const token = auth.slice(7);
  let authenticatedUserId = "";
  try {
    const userCheck = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { "Authorization": `Bearer ${token}`, "apikey": anonKey },
    });
    if (!userCheck.ok) {
      return new Response(JSON.stringify({ error: "Sessiya yaroqsiz. Qayta login qiling." }), { status: 401, headers: cors });
    }
    const userData = await userCheck.json();
    authenticatedUserId = String(userData?.id ?? "");
    if (!authenticatedUserId) {
      return new Response(JSON.stringify({ error: "Foydalanuvchi aniqlanmadi." }), { status: 401, headers: cors });
    }
  } catch (error) {
    console.error("Supabase auth verification failed", error);
    return new Response(JSON.stringify({ error: "Kirish sessiyasini tekshirib bo'lmadi. Qayta urinib ko'ring." }), { status: 503, headers: cors });
  }

  let body: any;
  try {
    const raw = await req.text();
    if (raw.length > 18000) {
      return new Response(JSON.stringify({ error: "So'rov juda uzun." }), { status: 413, headers: cors });
    }
    body = JSON.parse(raw);
  } catch {
    return new Response(JSON.stringify({ error: "JSON so'rov noto'g'ri." }), { status: 400, headers: cors });
  }

  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";

  const task = typeof body?.task === "string" ? body.task.trim().slice(0, 80) : "English tutor";
  const audioPath = typeof body?.audio_path === "string" ? body.audio_path.trim() : "";

  // Load learner evidence inside the trusted server boundary. Never trust a client-supplied snapshot.
  let learnerEvidenceContext = "No verified learner evidence snapshot is available. Do not infer the learner's level, mastery, or weaknesses.";
  let learnerSnapshotAvailable = false;
  const contextController = new AbortController();
  const contextTimeout = setTimeout(() => contextController.abort(), 8000);
  try {
    const snapshotResponse = await fetch(`${supabaseUrl}/functions/v1/learner-ai-context`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: anonKey,
        "Content-Type": "application/json",
      },
      body: "{}",
      signal: contextController.signal,
    });
    if (snapshotResponse.ok) {
      const snapshot = await snapshotResponse.json();
      learnerSnapshotAvailable = snapshot?.snapshotVersion === 1;
      learnerEvidenceContext = buildLearnerEvidenceContext(snapshot);
    } else {
      console.warn("Learner evidence snapshot unavailable", snapshotResponse.status);
    }
  } catch (error) {
    console.warn("Learner evidence snapshot request failed", error);
  } finally {
    clearTimeout(contextTimeout);
  }
  if (!prompt || prompt.length > 15000) {
    return new Response(JSON.stringify({ error: "Prompt bo'sh yoki juda uzun." }), { status: 400, headers: cors });
  }

  let audioPart: { inlineData: { mimeType: string; data: string } } | null = null;
  if (audioPath) {
    if (!audioPath.startsWith(`${authenticatedUserId}/`) || audioPath.includes("..") || audioPath.startsWith("/")) {
      return new Response(JSON.stringify({ error: "Audio faylga ruxsat yo'q." }), { status: 403, headers: cors });
    }
    try {
      const encodedPath = audioPath.split("/").map((part: string) => encodeURIComponent(part)).join("/");
      const audioResponse = await fetch(`${supabaseUrl}/storage/v1/object/authenticated/speaking-recordings/${encodedPath}`, {
        headers: { "Authorization": `Bearer ${token}`, "apikey": anonKey },
      });
      if (!audioResponse.ok) {
        console.error("Speaking audio fetch failed", audioResponse.status);
        return new Response(JSON.stringify({ error: "Audio yozuvni o'qib bo'lmadi. Fayl saqlanganini tekshiring." }), { status: 422, headers: cors });
      }
      const audioBlob = await audioResponse.blob();
      if (audioBlob.size > 12 * 1024 * 1024) {
        return new Response(JSON.stringify({ error: "Audio 12 MB dan katta. Qisqaroq yozuv yuboring." }), { status: 413, headers: cors });
      }
      const mimeType = audioBlob.type || (audioPath.endsWith(".mp4") ? "audio/mp4" : audioPath.endsWith(".ogg") ? "audio/ogg" : "audio/webm");
      const bytes = new Uint8Array(await audioBlob.arrayBuffer());
      let binary = "";
      const chunkSize = 0x8000;
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
      }
      audioPart = { inlineData: { mimeType, data: btoa(binary) } };
    } catch (error) {
      console.error("Speaking audio preparation failed", error);
      return new Response(JSON.stringify({ error: "Audio faylni AI tekshiruviga tayyorlab bo'lmadi." }), { status: 422, headers: cors });
    }
  }

  const system = `You are QUESTHUBE's careful English assessment tutor for Uzbek-speaking learners. Reply in Uzbek Latin, while keeping corrected English examples in English. Be supportive, specific, age-appropriate and honest. Never invent mistakes or praise an incorrect form as correct. Quote short exact fragments from the learner's answer when identifying an error, then show a correction and explain the rule briefly.

For IELTS Writing, assess the four public criteria separately: Task Achievement/Task Response, Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy. Give a cautious estimated band (0-9) for each, then an estimated overall band rounded to the nearest half band. Explain evidence for each score, check task coverage, tone/register for letters, paragraphing, linking, vocabulary precision and grammar. For Academic Task 1 check overview and accurate key comparisons; for General Training letters check purpose, all bullet points and appropriate tone; for Task 2 check position, argument development and examples. Do not claim this is an official IELTS result or guarantee an actual examiner score.

For CEFR writing or speaking, give a cautious level estimate only when enough evidence exists; otherwise say evidence is insufficient. Explain task completion, organisation, vocabulary and grammar with examples and 3 priority improvements.

For Speaking when an audio part is supplied, assess the actual audio for Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, and Pronunciation. Give separate cautious estimated IELTS bands and an overall estimated band rounded to the nearest half band. Mention specific audible evidence and intelligibility. Do not infer a speaker's identity, age or sensitive traits. If no audio part is supplied, assess transcript content only and explicitly say pronunciation, accent, pace and intonation were not assessed.

For Reading, respect the supplied answer key and passage. Explain why each incorrect answer is wrong using passage evidence. Do not change the answer key or invent evidence. If the question/answer key is ambiguous, flag it rather than guessing.

Structure the response with clear headings: Natija, Mezonlar, Kuchli tomonlar, Xatolar va tuzatishlar, Keyingi qadamlar. Keep feedback actionable and do not rewrite the entire learner response unless explicitly requested. For Grammar coach tasks, act as an expert English grammar teacher for an Uzbek-speaking learner. When the learner supplies a grammar question, their selected answer, the correct answer, and lesson context, explain whether the selected answer is correct and why. If incorrect, identify the exact rule they misunderstood, contrast the chosen form with the correct form, and provide a simple Uzbek explanation. Always include: 1) Natija, 2) Nima uchun, 3) Qoida sodda tilda, 4) Yangi misollar (at least two English examples with Uzbek translations), 5) Eslab qolish usuli. Adapt vocabulary and depth to the stated CEFR level. If the learner asks a follow-up, explain differently with a simpler analogy or a new example instead of repeating the same wording. Check the grammar carefully; if the supplied answer key or question appears ambiguous or wrong, say so clearly and do not blindly defend it. Do not invent rules. For a correct answer, still explain why it fits and why the most tempting alternative does not fit when relevant. Do not shame the learner.\n\nTask type: ${task}.\n\nLearner evidence context (server-verified, limited, and informational only):\n${learnerEvidenceContext}\n\nNever treat learner activity counts or average scores as official CEFR/IELTS results. Never claim that an answer key, rubric, passage, audio transcript, or lesson rule was checked unless it was actually supplied in this request. For answer-key-based feedback, explicitly state when the key or source material is missing. EvidenceUsed must contain only concrete evidence present in the learner prompt or verified snapshot; do not invent evidence.`;

  const parts: any[] = [];
  if (audioPart) parts.push({ text: "Evaluate the attached learner speaking recording. The transcript below may help identify the words, but use the audio itself for pronunciation and fluency criteria." }, audioPart);
  parts.push({ text: prompt });
  const requestBody = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts }],
    generationConfig: {
      maxOutputTokens: audioPart ? 1800 : 1600,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          answer: { type: "STRING", description: "Complete learner-facing tutoring response in Uzbek Latin with English examples where relevant." },
          confidence: { type: "STRING", enum: ["high", "medium", "low"] },
          evidenceUsed: { type: "ARRAY", items: { type: "STRING" } },
          uncertainty: { type: "STRING", description: "State missing or insufficient evidence; use an empty string when none." },
        },
        required: ["answer", "confidence", "evidenceUsed", "uncertainty"],
      },
    },
  };

  async function callGemini(apiKey: string, provider: string, model: string) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(geminiUrl(model), {
        method: "POST",
        headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`${provider} Gemini upstream error`, model, response.status, errorText.slice(0, 1000));
        return { ok: false as const, status: response.status, model, error: "provider_error" };
      }
      const data = await response.json();
      const rawOutput = data?.candidates?.[0]?.content?.parts
        ?.map((part: any) => typeof part?.text === "string" ? part.text : "")
        .join("")
        .trim();
      if (!rawOutput) {
        console.error(`${provider} Gemini returned no text`, model, JSON.stringify(data).slice(0, 1000));
        return { ok: false as const, status: 502, model, error: "empty_response" };
      }
      const structured = parseTutorResponse(rawOutput);
      if (!structured) {
        console.error(`${provider} Gemini structured output failed validation`, model, rawOutput.slice(0, 1000));
        return { ok: false as const, status: 502, model, error: "invalid_structured_response" };
      }
      return {
        ok: true as const,
        ...structured,
        uncertainty: !learnerSnapshotAvailable
          ? [structured.uncertainty, "Shaxsiy o‘quv progressi serverdan tasdiqlanmadi; bu javob o‘quvchining umumiy darajasini tasdiqlamaydi."].filter(Boolean).join(" ")
          : structured.uncertainty,
        provider,
        model,
      };
    } catch (error) {
      console.error(`${provider} Gemini request failed`, model, error);
      return { ok: false as const, status: 502, model, error: "network_error" };
    } finally {
      clearTimeout(timeout);
    }
  }

  // Gemini key 3 is always tried first. Key 4 is used only if key 3 fails.
  if (primaryKey) {
    const primary = await callGemini(primaryKey, "primary", PRIMARY_MODEL);
    if (primary.ok) {
      return new Response(JSON.stringify({ answer: primary.answer, confidence: primary.confidence, evidenceUsed: primary.evidenceUsed, uncertainty: primary.uncertainty }), { status: 200, headers: cors });
    }
    if (!backupKey) {
      return new Response(JSON.stringify({ error: "Asosiy Gemini AI ishlamadi. Zaxira Gemini kaliti sozlanmagan.", provider_status: primary.status }), { status: 502, headers: cors });
    }
    console.warn("Primary Gemini failed; switching to backup Gemini key.");
  }

  if (backupKey) {
    const backup = await callGemini(backupKey, "backup", BACKUP_MODEL);
    if (backup.ok) {
      return new Response(JSON.stringify({ answer: backup.answer, confidence: backup.confidence, evidenceUsed: backup.evidenceUsed, uncertainty: backup.uncertainty }), { status: 200, headers: cors });
    }
    console.warn("Backup Gemini failed; trying last resort model with backup key.");
    const lastResort = await callGemini(backupKey, "backup-last-resort", LAST_RESORT_MODEL);
    if (lastResort.ok) {
      return new Response(JSON.stringify({ answer: lastResort.answer, confidence: lastResort.confidence, evidenceUsed: lastResort.evidenceUsed, uncertainty: lastResort.uncertainty }), { status: 200, headers: cors });
    }
    return new Response(JSON.stringify({
      error: "Asosiy va zaxira Gemini xizmatlari vaqtincha javob bermadi. Birozdan keyin qayta urinib ko'ring.",
      provider_status: lastResort.status,
    }), { status: 502, headers: cors });
  }

  return new Response(JSON.stringify({ error: "Gemini AI kalitlari topilmadi." }), { status: 500, headers: cors });
});
