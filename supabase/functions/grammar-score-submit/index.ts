import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/\\bnot given\\b/g, "no information")
    .replace(/[’‘ʻ\\x60´']/g, "'")
    .replace(/[.,!?;:()\\[\\]]/g, "")
    .replace(/\\s+/g, " ")
    .trim();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST_REQUIRED" }, 405);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !anonKey || !serviceKey) {
    console.error("Grammar score function configuration is incomplete.");
    return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500);
  }

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "LOGIN_REQUIRED" }, 401);
  const token = authorization.slice(7);

  const authResponse = await fetch(`${url}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: anonKey },
  });
  if (!authResponse.ok) return json({ error: "INVALID_SESSION" }, 401);

  const user = await authResponse.json().catch(() => null);
  const userId = typeof user?.id === "string" ? user.id : "";
  if (!userId) return json({ error: "USER_NOT_FOUND" }, 401);

  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > 32_000) return json({ error: "REQUEST_TOO_LARGE" }, 413);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "INVALID_JSON" }, 400);
  }

  const sourceTopicId = body.topic_id;
  if (!Number.isSafeInteger(sourceTopicId) || Number(sourceTopicId) <= 0) {
    return json({ error: "INVALID_TOPIC_ID" }, 400);
  }

  const submitted = body.answers;
  if (!submitted || typeof submitted !== "object" || Array.isArray(submitted)) {
    return json({ error: "INVALID_ANSWERS" }, 400);
  }

  const submittedAnswers = submitted as Record<string, unknown>;
  const submittedNumbers = Object.keys(submittedAnswers);
  if (
    submittedNumbers.length !== 20 ||
    Array.from({ length: 20 }, (_, index) => String(index)).some((key) => !Object.hasOwn(submittedAnswers, key))
  ) {
    return json({ error: "ALL_20_ANSWERS_REQUIRED" }, 400);
  }
  for (const value of Object.values(submittedAnswers)) {
    if (typeof value !== "string" || value.length > 500) {
      return json({ error: "INVALID_ANSWER_FORMAT" }, 400);
    }
  }

  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const keyUrl = new URL(`${url}/rest/v1/grammar_topic_answer_keys`);
  keyUrl.searchParams.set("select", "topic_id,topic_title,accepted_answers");
  keyUrl.searchParams.set("topic_id", `eq.${sourceTopicId}`);
  keyUrl.searchParams.set("limit", "2");

  const keyResponse = await fetch(keyUrl, { headers });
  if (!keyResponse.ok) {
    console.error("Grammar answer-key lookup failed:", keyResponse.status);
    return json({ error: "ANSWER_KEY_LOOKUP_FAILED" }, 500);
  }

  const keyRows = await keyResponse.json().catch(() => null);
  if (!Array.isArray(keyRows) || keyRows.length !== 1) {
    return json({ error: "GRAMMAR_TOPIC_NOT_AVAILABLE" }, 404);
  }

  const key = keyRows[0];
  if (
    !Array.isArray(key.accepted_answers) ||
    key.accepted_answers.length !== 20 ||
    key.accepted_answers.some((answer: unknown) => typeof answer !== "string" || !answer.trim()) ||
    typeof key.topic_title !== "string" ||
    !key.topic_title.trim()
  ) {
    console.error("Invalid Grammar answer key for source topic:", sourceTopicId);
    return json({ error: "ANSWER_KEY_INVALID" }, 500);
  }

  const topicUrl = new URL(`${url}/rest/v1/grammar_topics`);
  topicUrl.searchParams.set("select", "id,title,is_published");
  topicUrl.searchParams.set("title", `eq.${key.topic_title}`);
  topicUrl.searchParams.set("is_published", "eq.true");
  topicUrl.searchParams.set("limit", "2");

  const topicResponse = await fetch(topicUrl, { headers });
  if (!topicResponse.ok) {
    console.error("Grammar topic lookup failed:", topicResponse.status);
    return json({ error: "GRAMMAR_TOPIC_LOOKUP_FAILED" }, 500);
  }

  const topics = await topicResponse.json().catch(() => null);
  if (!Array.isArray(topics) || topics.length !== 1 || !Number.isSafeInteger(topics[0]?.id)) {
    return json({ error: "GRAMMAR_TOPIC_NOT_AVAILABLE" }, 404);
  }

  let correct = 0;
  const details = key.accepted_answers.map((accepted: string, index: number) => {
    const selected = String(submittedAnswers[String(index)]).trim();
    const isCorrect = selected.length > 0 && normalize(selected) === normalize(accepted);
    if (isCorrect) correct += 1;
    return {
      question_index: index,
      correct: isCorrect,
      correct_answer: accepted,
    };
  });

  const total = 20;
  const percent = Math.round((correct / total) * 100);
  const persistResponse = await fetch(`${url}/rest/v1/rpc/record_grammar_attempt`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_user_id: userId,
      p_topic_id: topics[0].id,
      p_source_topic_id: Number(sourceTopicId),
      p_correct_answers: correct,
      p_total_questions: total,
      p_score: percent,
      p_details: details,
    }),
  });

  if (!persistResponse.ok) {
    const detailsText = await persistResponse.text().catch(() => "");
    console.error("Grammar attempt persistence failed:", persistResponse.status, detailsText.slice(0, 500));
    return json({ error: "GRAMMAR_RESULT_SAVE_FAILED" }, 500);
  }

  const persisted = await persistResponse.json().catch(() => null);
  const record = Array.isArray(persisted) ? persisted[0] : persisted;
  if (!record || typeof record.passed !== "boolean" || !Number.isSafeInteger(record.attempt_id)) {
    console.error("Grammar persistence RPC returned an invalid response.");
    return json({ error: "GRAMMAR_RESULT_SAVE_FAILED" }, 500);
  }

  return json({
    success: true,
    topic_id: Number(sourceTopicId),
    lesson_id: topics[0].id,
    passed: record.passed,
    score: { correct, total, percent },
    details,
    attempt_id: record.attempt_id,
    best_score: record.best_score,
    progress_status: record.progress_status,
    completed_at: record.completed_at,
  });
});
