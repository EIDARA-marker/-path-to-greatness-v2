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
    .replace(/\bnot given\b/g, "no information")
    .replace(/[’‘ʻ\x60´']/g, "'")
    .replace(/[.,!?;:()\[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST_REQUIRED" }, 405);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !anonKey || !serviceKey) {
    console.error("Reading score function configuration is incomplete.");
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
  if (contentLength > 64_000) return json({ error: "REQUEST_TOO_LARGE" }, 413);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "INVALID_JSON" }, 400);
  }

  const taskId = typeof body.task_id === "string" ? body.task_id.trim() : "";
  if (!taskId || taskId.length > 80) return json({ error: "INVALID_TASK_ID" }, 400);

  const submitted = body.answers;
  if (!submitted || typeof submitted !== "object" || Array.isArray(submitted)) {
    return json({ error: "INVALID_ANSWERS" }, 400);
  }

  const submittedAnswers = submitted as Record<string, unknown>;
  const submittedNumbers = Object.keys(submittedAnswers);
  if (submittedNumbers.length > 50) return json({ error: "TOO_MANY_ANSWERS" }, 400);
  for (const [questionNumber, value] of Object.entries(submittedAnswers)) {
    if (!/^\d{1,3}$/.test(questionNumber) || typeof value !== "string" || value.length > 300) {
      return json({ error: "INVALID_ANSWER_FORMAT" }, 400);
    }
  }

  const keysUrl = new URL(`${url}/rest/v1/reading_answer_keys`);
  keysUrl.searchParams.set("select", "question_number,part_number,accepted_answers,explanation_uz");
  keysUrl.searchParams.set("task_id", `eq.${taskId}`);
  keysUrl.searchParams.set("order", "question_number.asc");

  const keysResponse = await fetch(keysUrl, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  if (!keysResponse.ok) {
    console.error("Reading answer key lookup failed:", keysResponse.status);
    return json({ error: "ANSWER_KEY_LOOKUP_FAILED" }, 500);
  }

  const answerKeys = await keysResponse.json();
  if (!Array.isArray(answerKeys) || answerKeys.length === 0) {
    return json({ error: "READING_TEST_NOT_AVAILABLE" }, 404);
  }

  if (submittedNumbers.length !== answerKeys.length) {
    return json({ error: "ALL_QUESTIONS_REQUIRED" }, 400);
  }

  const validNumbers = new Set(answerKeys.map((row: any) => String(row.question_number)));
  if (submittedNumbers.some((number) => !validNumbers.has(number))) {
    return json({ error: "UNKNOWN_QUESTION_NUMBER" }, 400);
  }
  if (submittedNumbers.length !== validNumbers.size || [...validNumbers].some((number) => !Object.prototype.hasOwnProperty.call(submittedAnswers, number))) {
    return json({ error: "INCOMPLETE_ANSWERS" }, 400);
  }

  let correct = 0;
  const perPart = new Map<number, { correct: number; total: number }>();
  const verifiedAnswers: Record<string, { correct: boolean; answer: string; explanation_uz: string }> = {};

  for (const row of answerKeys as Array<{
    question_number: number;
    part_number: number;
    accepted_answers: string[];
    explanation_uz?: string;
  }>) {
    const questionNumber = String(row.question_number);
    const selected = typeof submittedAnswers[questionNumber] === "string"
      ? String(submittedAnswers[questionNumber]).trim()
      : "";
    const accepted = Array.isArray(row.accepted_answers) ? row.accepted_answers : [];
    if (accepted.length === 0) {
      console.error("Empty Reading answer key:", taskId, questionNumber);
      return json({ error: "ANSWER_KEY_INVALID" }, 500);
    }

    const isCorrect = selected.length > 0 && accepted.some((answer) => normalize(answer) === normalize(selected));
    if (isCorrect) correct++;
    const part = perPart.get(row.part_number) ?? { correct: 0, total: 0 };
    part.total++;
    if (isCorrect) part.correct++;
    perPart.set(row.part_number, part);
    verifiedAnswers[questionNumber] = { correct: isCorrect, answer: accepted[0], explanation_uz: String(row.explanation_uz ?? "") };
  }

  const total = answerKeys.length;
  const percent = Math.round((correct / total) * 100);
  const attemptResponse = await fetch(
    `${url}/rest/v1/reading_attempts?on_conflict=user_id,task_id`,
    {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        user_id: userId,
        task_id: taskId,
        score: percent,
        completed_at: new Date().toISOString(),
      }),
    },
  );

  if (!attemptResponse.ok) {
    const details = await attemptResponse.text().catch(() => "");
    console.error("Reading attempt save failed:", attemptResponse.status, details.slice(0, 500));
    return json({ error: "READING_RESULT_SAVE_FAILED" }, 500);
  }

  return json({
    success: true,
    score: { correct, total, percent },
    perPart: [...perPart.entries()]
      .sort(([a], [b]) => a - b)
      .map(([part, value]) => ({ part, ...value })),
    answers: verifiedAnswers,
  });
});
