import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { calculateGrammarScore, hasGrammarTopicPrerequisites, validateGrammarSubmission } from "./logic.ts";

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
    const rawSubmitted = body?.answers;
    if (mode !== "test") return json({ error: "Only full test submissions are supported. Practice uses separate AI-generated questions." }, 400);
    if (!Number.isSafeInteger(topicId) || topicId <= 0) return json({ error: "Grammar topic ID is invalid." }, 400);
    let submitted: Record<string, string>;
    try {
      submitted = validateGrammarSubmission(rawSubmitted);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Grammar answers are invalid." }, 400);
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

    const placementResponse = await fetch(
      `${supabaseUrl}/rest/v1/user_grammar_settings?user_id=eq.${user.id}&select=placement_level`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!placementResponse.ok) throw new Error("Could not verify the learner's Grammar placement level.");
    const placementRows = await placementResponse.json();
    if (!Array.isArray(placementRows) || placementRows.length > 1) {
      throw new Error("The learner's Grammar placement setting is invalid.");
    }
    const placementLevel = placementRows[0]?.placement_level ?? "A1";
    if (!["A1", "A2", "B1", "B2", "C1", "C2"].includes(placementLevel)) {
      throw new Error("The learner's Grammar placement level is invalid.");
    }

    // Enforce placement-level access and sequential progress across CEFR levels on the server.
    const previousKeysResponse = await fetch(
      `${supabaseUrl}/rest/v1/grammar_topic_answer_keys?topic_id=lt.${topicId}&select=topic_title`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!previousKeysResponse.ok) throw new Error("Could not verify the previous Grammar topics.");
    const previousKeyRows = await previousKeysResponse.json();
    const progressResponse = await fetch(
      `${supabaseUrl}/rest/v1/lesson_progress?user_id=eq.${user.id}&lesson_kind=eq.grammar&status=eq.completed&select=lesson_id`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!progressResponse.ok) throw new Error("Could not verify Grammar progress.");
    const progressRows = await progressResponse.json();
    if (!Array.isArray(progressRows)) throw new Error("Grammar progress data is invalid.");
    const completedLessonIds = new Set(progressRows.map((row: any) => String(row.lesson_id)));
    const currentTopicAlreadyCompleted = completedLessonIds.has(String(lessonId));
    let prerequisitesMet = false;
    try {
      prerequisitesMet = hasGrammarTopicPrerequisites(
        topicTitle,
        previousKeyRows,
        topicCatalog,
        completedLessonIds,
        currentTopicAlreadyCompleted,
        placementLevel,
      );
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Grammar topic prerequisites are invalid." }, 404);
    }
    if (!prerequisitesMet) {
      return json({ error: "Avval joylashuv darajangizdan boshlab oldingi Grammar mavzularini ketma-ket yakunlang." }, 403);
    }

    // Atomically cap repeated score submissions per user (10 per 10 minutes).
    // The database function serializes concurrent requests with an advisory lock.
    const rateLimitResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_grammar_submission_slot`, {
      method: "POST",
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_user_id: user.id }),
    });
    if (!rateLimitResponse.ok) throw new Error("Could not verify the Grammar submission limit.");
    const rateLimitAllowed = await rateLimitResponse.json();
    if (rateLimitAllowed !== true) {
      return json({ error: "Juda ko‘p urinish qilindi. 10 daqiqadan keyin qayta urinib ko‘ring." }, 429);
    }

    const { correct, percent, passed } = calculateGrammarScore(accepted, submitted);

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
