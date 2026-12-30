import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "POST required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authorization = req.headers.get("Authorization") ?? "";
  if (!supabaseUrl || !anonKey) return json(503, { error: "Supabase sozlamalari mavjud emas." });
  if (!authorization.startsWith("Bearer ")) return json(401, { error: "Login talab qilinadi." });

  // Verify identity with Supabase Auth; never accept a learner ID from the client.
  let userId = "";
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: authorization, apikey: anonKey },
    });
    if (!response.ok) return json(401, { error: "Sessiya yaroqsiz. Qayta login qiling." });
    const user = await response.json();
    userId = String(user?.id ?? "");
    if (!userId) return json(401, { error: "Foydalanuvchi aniqlanmadi." });
  } catch {
    return json(503, { error: "Foydalanuvchi sessiyasini tekshirib bo'lmadi." });
  }

  try {
    const headers = { Authorization: authorization, apikey: anonKey };
    const progressUrl = new URL(`${supabaseUrl}/rest/v1/lesson_progress`);
    progressUrl.searchParams.set("select", "lesson_kind,lesson_id,status,score,last_seen_at,completed_at");
    progressUrl.searchParams.set("order", "last_seen_at.desc");
    progressUrl.searchParams.set("limit", "30");

    const [progressResponse, grammarResponse] = await Promise.all([
      fetch(progressUrl, { headers }),
      fetch(`${supabaseUrl}/rest/v1/user_grammar_settings?select=placement_level,updated_at&limit=1`, { headers }),
    ]);

    if (!progressResponse.ok || !grammarResponse.ok) {
      console.error("Learner context query failed", {
        progressStatus: progressResponse.status,
        grammarStatus: grammarResponse.status,
        userId,
      });
      return json(503, { error: "O'quvchi ma'lumotlarini xavfsiz yuklab bo'lmadi." });
    }

    const progress = await progressResponse.json();
    const grammarRows = await grammarResponse.json();
    const rows = Array.isArray(progress) ? progress : [];
    const completed = rows.filter((row: any) => row?.status === "completed");
    const bySkill: Record<string, { completed: number; scored: number; averageScore: number | null }> = {};

    for (const kind of ["vocabulary", "grammar"]) {
      const items = completed.filter((row: any) => row.lesson_kind === kind);
      const scored = items.filter((row: any) => Number.isFinite(row.score));
      bySkill[kind] = {
        completed: items.length,
        scored: scored.length,
        averageScore: scored.length
          ? Math.round(scored.reduce((sum: number, row: any) => sum + Number(row.score), 0) / scored.length)
          : null,
      };
    }

    return json(200, {
      snapshotVersion: 1,
      generatedAt: new Date().toISOString(),
      evidenceWindow: { recentLessonRecords: rows.length, completedRecords: completed.length },
      grammarPlacement: Array.isArray(grammarRows) && grammarRows[0]
        ? { level: grammarRows[0].placement_level, updatedAt: grammarRows[0].updated_at }
        : null,
      learningSummary: bySkill,
      recentCompletedLessons: completed.slice(0, 12).map((row: any) => ({
        skill: row.lesson_kind,
        lessonId: row.lesson_id,
        score: Number.isFinite(row.score) ? row.score : null,
        completedAt: row.completed_at ?? row.last_seen_at,
      })),
      limitations: [
        "Snapshot only includes vocabulary and grammar lesson_progress records.",
        "No reliable evidence for Reading, Listening, Writing, or Speaking is included yet.",
        "A missing score or missing record is not evidence of low ability.",
      ],
    });
  } catch (error) {
    console.error("Learner context construction failed", error);
    return json(503, { error: "O'quvchi kontekstini tayyorlashda xatolik yuz berdi." });
  }
});
