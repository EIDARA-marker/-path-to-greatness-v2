import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { BANK } from "./bank.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const normalize = (value: unknown) => String(value ?? "").toLowerCase().trim().replace(/[.,!?;:'"()]/g, "").replace(/\s+/g, " ");

function publicQuestion(question: any) {
  const choices = Array.isArray(question.choices) ? question.choices.map((value: unknown) => String(value)) : [];
  return { q: String(question.q ?? question.question ?? "").trim(), ...(choices.length ? { choices } : {}) };
}
function publicTask(task: any) {
  return {
    id: String(task.id), level: String(task.level ?? "B1"), title: String(task.title ?? "Listening practice"),
    transcript: String(task.transcript ?? ""), questions: (task.questions ?? []).map(publicQuestion),
    voiceLocale: String(task.voiceLocale ?? task.voice_locale ?? "en-GB"),
    guidanceUz: String(task.guidanceUz ?? task.guidance_uz ?? ""),
    examVariant: String(task.examVariant ?? task.exam_variant ?? ""),
    examPart: Number(task.examPart ?? task.exam_part) || undefined,
  };
}
async function getUser(url: string, anonKey: string, authorization: string) {
  const response = await fetch(url + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: authorization } });
  if (!response.ok) return null;
  const user = await response.json();
  return user?.id ? user : null;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("Authorization") ?? "";
  if (!url || !anonKey || !serviceKey || !authorization.startsWith("Bearer ")) return json({ error: "Tizimga kirish talab qilinadi." }, 401);
  try {
    const user = await getUser(url, anonKey, authorization);
    if (!user) return json({ error: "Sessiya yaroqsiz yoki muddati tugagan." }, 401);
    const body = await req.json();
    const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" };

    if (body?.action === "list") {
      const response = await fetch(url + "/rest/v1/listening_materials?published=eq.true&select=id,title,cefr_level,transcript,questions,voice_locale,guidance_uz,exam_variant,exam_part&order=sort_order.asc", { headers });
      if (!response.ok) throw new Error("Listening topshiriqlarini serverdan yuklab bo‘lmadi.");
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error("Listening materiallari noto‘g‘ri formatda.");
      const dbTasks = rows.map((row: any) => publicTask({
        id: "db-" + row.id, level: row.cefr_level, title: row.title, transcript: row.transcript,
        questions: row.questions, voice_locale: row.voice_locale, guidance_uz: row.guidance_uz,
        exam_variant: row.exam_variant, exam_part: row.exam_part,
      })).filter((task: any) => task.transcript && task.questions.length > 0 && task.questions.every((q: any) => q.q));
      return json({ success: true, tasks: [...BANK.map(publicTask), ...dbTasks] });
    }

    if (body?.action === "submit") {
      const taskId = String(body?.task_id ?? "").trim();
      const submitted = body?.answers;
      if (!taskId || taskId.length > 80 || !submitted || typeof submitted !== "object" || Array.isArray(submitted)) return json({ error: "Listening javoblari noto‘g‘ri." }, 400);
      let task: any = BANK.find((item) => item.id === taskId) ?? null;
      let source = "static";
      if (!task && taskId.startsWith("db-")) {
        const numericId = Number(taskId.slice(3));
        if (!Number.isSafeInteger(numericId) || numericId <= 0) return json({ error: "Listening topshiriq ID raqami noto‘g‘ri." }, 400);
        const response = await fetch(url + "/rest/v1/listening_materials?id=eq." + numericId + "&published=eq.true&select=id,title,cefr_level,questions", { headers });
        if (!response.ok) throw new Error("Listening javob kalitlarini yuklab bo‘lmadi.");
        const rows = await response.json();
        if (!Array.isArray(rows) || rows.length !== 1) return json({ error: "Listening topshirig‘i topilmadi." }, 404);
        const row = rows[0];
        task = { id: taskId, title: row.title, level: row.cefr_level, questions: row.questions };
        source = "database";
      }
      if (!task || !Array.isArray(task.questions) || task.questions.length === 0) return json({ error: "Listening topshirig‘i topilmadi." }, 404);
      const keys = Object.keys(submitted);
      if (keys.length !== task.questions.length) return json({ error: "Barcha Listening savollariga javob bering." }, 400);
      let correct = 0;
      const verified: Record<string, { correct: boolean; answer: string; explanation_uz: string }> = {};
      const mistakes: any[] = [];
      for (let i = 0; i < task.questions.length; i++) {
        const q = task.questions[i];
        if (!Object.prototype.hasOwnProperty.call(submitted, String(i))) return json({ error: "Listening savol javobi yetishmayapti." }, 400);
        const raw = submitted[String(i)];
        const choices = Array.isArray(q.choices) ? q.choices : [];
        let isCorrect = false;
        let answerLabel = "";
        let pickedLabel = "";
        if (choices.length) {
          const picked = Number(raw);
          const answer = Number(q.answer);
          if (!Number.isInteger(picked) || picked < 0 || picked >= choices.length || !Number.isInteger(answer) || answer < 0 || answer >= choices.length) return json({ error: "Listening variant javobi noto‘g‘ri." }, 400);
          isCorrect = picked === answer;
          answerLabel = String(choices[answer]);
          pickedLabel = String(choices[picked]);
        } else {
          if (typeof raw !== "string" || raw.trim().length === 0 || raw.length > 300) return json({ error: "Listening matn javobi noto‘g‘ri." }, 400);
          const accepted = Array.isArray(q.answer) ? q.answer.map(String) : [String(q.answer ?? "")];
          isCorrect = accepted.some((answer: string) => normalize(answer) === normalize(raw));
          answerLabel = accepted[0] ?? "";
          pickedLabel = raw.trim();
        }
        if (isCorrect) correct++;
        verified[String(i)] = { correct: isCorrect, answer: answerLabel, explanation_uz: String(q.explanationUz ?? "Javob audio mazmuniga asoslanadi.") };
        if (!isCorrect) mistakes.push({ question: String(q.q ?? q.question ?? ""), picked: pickedLabel, answer: answerLabel, explanationUz: String(q.explanationUz ?? "") });
      }
      const total = task.questions.length;
      const percent = Math.round(correct / total * 100);
      const saved = await fetch(url + "/rest/v1/learning_attempts", {
        method: "POST", headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({
          user_id: user.id, skill: "listening", source_id: taskId, score: percent,
          correct_count: correct, question_count: total, response: submitted, mistakes,
          metadata: { title: String(task.title ?? "Listening practice"), level: String(task.level ?? "B1"), source }
        })
      });
      if (!saved.ok) {
        const details = await saved.text().catch(() => "");
        console.error("Listening attempt save failed", saved.status, details.slice(0, 400));
        throw new Error("Listening natijasini hisobga saqlab bo‘lmadi.");
      }
      return json({ success: true, score: { correct, total, percent }, answers: verified });
    }
    return json({ error: "Noma’lum amal." }, 400);
  } catch (error) {
    console.error("listening-practice failed", error);
    return json({ error: error instanceof Error ? error.message : "Listening xizmatida xatolik." }, 500);
  }
});
