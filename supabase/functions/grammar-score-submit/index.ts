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
    if (mode !== "test") return json({ error: "Only full test submissions are supported. Practice uses separate AI-generated questions." }, 400);
    if (!Number.isSafeInteger(topicId) || topicId <= 0) return json({ error: "Grammar topic ID is invalid." }, 400);
    if (!submitted || typeof submitted !== "object" || Array.isArray(submitted)) return json({ error: "Answers must be an object." }, 400);
    const keys = Object.keys(submitted);
    if (keys.length !== 20 || keys.some((key) => !/^(?:[0-9]|1[0-9])$/.test(key))) return json({ error: "Exactly 20 numbered answers are required." }, 400);
    for (let index = 0; index < 20; index += 1) {
      if (typeof submitted[String(index)] !== "string" || !submitted[String(index)].trim() || submitted[String(index)].length > 500) return json({ error: "One or more answers are invalid." }, 400);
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

    const topicCatalogResponse = await fetch(`${supabaseUrl}/rest/v1/grammar_topics?select=id,title`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    });
    if (!topicCatalogResponse.ok) throw new Error("Could not load the Grammar topic catalog.");
    const topicCatalog = await topicCatalogResponse.json();
    if (!Array.isArray(topicCatalog)) throw new Error("The Grammar topic catalog is invalid.");
    const matchingTopics = topicCatalog.filter((topic: any) => topic?.title === topicTitle);
    if (matchingTopics.length !== 1 || !Number.isSafeInteger(Number(matchingTopics[0]?.id))) {
      return json({ error: "The Grammar lesson mapping is missing or ambiguous." }, 404);
    }
    const lessonId = Number(matchingTopics[0].id);

    // Enforce topic order inside each CEFR level on the server, not only in the UI.
    // The placement test determines which level the UI offers; this guard prevents
    // skipping earlier topics within whichever level the learner starts.
    const levelPrefix = topicTitle.split(":")[0]?.trim();
    if (!levelPrefix) return json({ error: "The Grammar topic level is invalid." }, 404);
    const previousKeysResponse = await fetch(
      `${supabaseUrl}/rest/v1/grammar_topic_answer_keys?topic_id=lt.${topicId}&select=topic_title`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!previousKeysResponse.ok) throw new Error("Could not verify the previous Grammar topics.");
    const previousKeyRows = await previousKeysResponse.json();
    if (!Array.isArray(previousKeyRows)) throw new Error("The previous Grammar topic list is invalid.");
    const previousTitles = previousKeyRows
      .filter((row: any) => typeof row?.topic_title === "string" && row.topic_title.startsWith(`${levelPrefix}:`))
      .map((row: any) => row.topic_title);
    const previousTopicIds: number[] = [];
    for (const previousTitle of previousTitles) {
      const matches = topicCatalog.filter((topic: any) => topic?.title === previousTitle);
      if (matches.length !== 1 || !Number.isSafeInteger(Number(matches[0]?.id))) {
        return json({ error: "A previous Grammar topic mapping is missing or ambiguous." }, 404);
      }
      previousTopicIds.push(Number(matches[0].id));
    }
    const progressResponse = await fetch(
      `${supabaseUrl}/rest/v1/lesson_progress?user_id=eq.${user.id}&lesson_kind=eq.grammar&status=eq.completed&select=lesson_id`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!progressResponse.ok) throw new Error("Could not verify Grammar progress.");
    const progressRows = await progressResponse.json();
    if (!Array.isArray(progressRows)) throw new Error("Grammar progress data is invalid.");
    const completedLessonIds = new Set(progressRows.map((row: any) => String(row.lesson_id)));
    const currentTopicAlreadyCompleted = completedLessonIds.has(String(lessonId));
    if (!currentTopicAlreadyCompleted && previousTopicIds.some((previousId) => !completedLessonIds.has(String(previousId)))) {
      return json({ error: "Avval shu CEFR darajasidagi oldingi Grammar mavzularini yakunlang." }, 403);
    }

    const correct = accepted.reduce((total: number, answer: string, index: number) =>
      total + (submitted[String(index)] === answer ? 1 : 0), 0);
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

    }
    return json({ success: true, topic_id: topicId, lesson_id: lessonId, passed, score: { correct, total: 20, percent } });
  } catch (error) {
    console.error("grammar-score-submit failed", error);
    return json({ error: error instanceof Error ? error.message : "Grammar scoring failed." }, 500);
  }
});
