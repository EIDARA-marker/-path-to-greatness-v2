import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("Authorization");
  if (!supabaseUrl || !serviceKey || !authorization?.startsWith("Bearer ")) return json({ error: "Authentication is required." }, 401);

  try {
    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: serviceKey, Authorization: authorization } });
    if (!authResponse.ok) return json({ error: "Invalid or expired session." }, 401);
    const user = await authResponse.json();
    if (!user?.id) return json({ error: "Authenticated user was not found." }, 401);

    const body = await req.json();
    const topicId = Number(body?.topic_id);
    const mode = body?.mode ?? "test";
    const submitted = body?.answers;
    if (!Number.isSafeInteger(topicId) || topicId <= 0) return json({ error: "Grammar topic ID is invalid." }, 400);
    if (mode === "practice") {
      if (!Number.isSafeInteger(body?.question_index) || body.question_index < 0 || body.question_index >= 20 ||
          typeof body?.answer !== "string" || !body.answer.trim() || body.answer.length > 500) {
        return json({ error: "Practice answer is invalid." }, 400);
      }
    } else if (mode === "test") {
      if (!submitted || typeof submitted !== "object" || Array.isArray(submitted)) return json({ error: "Answers must be an object." }, 400);
      const keys = Object.keys(submitted);
      if (keys.length !== 20 || keys.some((key) => !/^(?:[0-9]|1[0-9])$/.test(key))) return json({ error: "Exactly 20 numbered answers are required." }, 400);
      for (let index = 0; index < 20; index += 1) {
        if (typeof submitted[String(index)] !== "string" || submitted[String(index)].length > 500) return json({ error: "One or more answers are invalid." }, 400);
      }
    } else {
      return json({ error: "Grammar submission mode is invalid." }, 400);
    }

    const keyResponse = await fetch(`${supabaseUrl}/rest/v1/grammar_topic_answer_keys?topic_id=eq.${topicId}&select=accepted_answers,topic_title`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    });
    if (!keyResponse.ok) throw new Error("Could not load the server answer key.");
    const keyRows = await keyResponse.json();
    const keyRow = keyRows?.[0];
    const accepted = keyRow?.accepted_answers;
    const topicTitle = keyRow?.topic_title;
    if (!Array.isArray(accepted) || accepted.length !== 20 || typeof topicTitle !== "string") {
      return json({ error: "This Grammar test is not configured on the server." }, 404);
    }

    if (mode === "practice") {
      const questionIndex = Number(body.question_index);
      const acceptedAnswer = accepted[questionIndex];
      if (typeof acceptedAnswer !== "string" || typeof explanations[questionIndex] !== "string") {
        return json({ error: "This Grammar practice item is not configured." }, 404);
      }
      return json({
        success: true,
        topic_id: topicId,
        question_index: questionIndex,
        correct: body.answer === acceptedAnswer,
        correct_answer: acceptedAnswer,
        explanation_uz: explanations[questionIndex],
      });
    }

    const topicLookup = await fetch(`${supabaseUrl}/rest/v1/grammar_topics?title=eq.${encodeURIComponent(topicTitle)}&select=id`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    });
    if (!topicLookup.ok) throw new Error("Could not resolve the Grammar lesson.");
    const topicRows = await topicLookup.json();
    if (!Array.isArray(topicRows) || topicRows.length !== 1 || !Number.isSafeInteger(Number(topicRows[0]?.id))) {
      return json({ error: "The Grammar lesson mapping is missing or ambiguous." }, 404);
    }
    const lessonId = Number(topicRows[0].id);

    const explanationResponse = await fetch(
      `${supabaseUrl}/rest/v1/grammar_topic_answer_explanations?topic_id=eq.${topicId}&select=explanations_uz`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!explanationResponse.ok) throw new Error("Could not load the server explanations.");
    const explanationRows = await explanationResponse.json();
    const explanations = explanationRows?.[0]?.explanations_uz;
    if (!Array.isArray(explanations) || explanations.length !== 20 ||
        explanations.some((item: unknown) => typeof item !== "string" || !item.trim())) {
      return json({ error: "This Grammar test does not have 20 valid explanations configured." }, 404);
    }

    const details = accepted.map((answer: string, index: number) => ({
      question_index: index,
      correct: submitted[String(index)] === answer,
      correct_answer: answer,
      explanation_uz: explanations[index],
    }));
    const correct = details.filter((item: { correct: boolean }) => item.correct).length;
    const percent = Math.round((correct / 20) * 100);
    const passed = correct >= 16;

    if (passed) {
      const now = new Date().toISOString();
      const progressResponse = await fetch(`${supabaseUrl}/rest/v1/lesson_progress?on_conflict=user_id,lesson_kind,lesson_id`, {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: user.id, lesson_kind: "grammar", lesson_id: lessonId, status: "completed", score: percent, last_seen_at: now, completed_at: now }),
      });
      if (!progressResponse.ok) throw new Error("Could not save the verified Grammar result.");

      const reviewResponse = await fetch(`${supabaseUrl}/rest/v1/review_queue?on_conflict=user_id,item_type,item_id`, {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: user.id, item_type: "grammar", item_id: lessonId, due_at: now, interval_days: 0, repetitions: 0, ease_factor: 2.5 }),
      });
      if (!reviewResponse.ok) throw new Error("Verified result saved, but review scheduling failed.");
    }
    return json({ success: true, topic_id: topicId, lesson_id: lessonId, passed, score: { correct, total: 20, percent }, details });
  } catch (error) {
    console.error("grammar-score-submit failed", error);
    return json({ error: error instanceof Error ? error.message : "Grammar scoring failed." }, 500);
  }
});
