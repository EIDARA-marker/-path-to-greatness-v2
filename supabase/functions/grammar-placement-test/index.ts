import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { BANK } from "./bank.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const auth = req.headers.get("Authorization");
  if (!url || !serviceKey || !anonKey || !auth?.startsWith("Bearer ")) return json({ error: "Tizimga kirish talab qilinadi." }, 401);
  try {
    const identity = await fetch(url + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: auth } });
    if (!identity.ok) return json({ error: "Sessiya yaroqsiz yoki muddati tugagan." }, 401);
    const user = await identity.json();
    const body = await req.json();
    const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" };
    if (body?.action === "start") {
      const selected = LEVELS.flatMap(level => shuffle(BANK.filter(q => q.level === level)).slice(0, 3));
      const privateQuestions = selected.map(q => {
        const order = shuffle([0, 1, 2, 3]);
        return { id: q.id, level: q.level, question: q.q, options: order.map(i => q.options[i]), correct_option_index: order.indexOf(q.answer) };
      });
      const inserted = await fetch(url + "/rest/v1/grammar_placement_test_sessions?select=id", {
        method: "POST", headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify({ user_id: user.id, questions: privateQuestions, expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() })
      });
      if (!inserted.ok) throw new Error("Daraja testi sessiyasini saqlab bo‘lmadi.");
      const rows = await inserted.json();
      const session = rows?.[0];
      if (!session?.id) throw new Error("Daraja testi sessiyasi yaratilmadi.");
      return json({ session_id: session.id, questions: privateQuestions.map(({ id, level, question, options }) => ({ id, level, question, options })) });
    }
    if (body?.action === "submit") {
      const sessionId = String(body?.session_id ?? "");
      const answers = body?.answers;
      if (!/^[0-9a-f-]{36}$/i.test(sessionId) || !answers || typeof answers !== "object" || Array.isArray(answers)) return json({ error: "Test javoblari noto‘g‘ri." }, 400);
      const fetched = await fetch(url + "/rest/v1/grammar_placement_test_sessions?id=eq." + encodeURIComponent(sessionId) + "&user_id=eq." + user.id + "&select=id,questions,expires_at,submitted_at", { headers });
      if (!fetched.ok) throw new Error("Test sessiyasini tekshirib bo‘lmadi.");
      const rows = await fetched.json();
      const session = rows?.[0];
      if (!session) return json({ error: "Test sessiyasi topilmadi." }, 404);
      if (session.submitted_at) return json({ error: "Bu test allaqachon topshirilgan." }, 409);
      if (Date.parse(session.expires_at) <= Date.now()) return json({ error: "Test vaqti tugagan. Yangi test boshlang." }, 410);
      const questions = session.questions;
      if (!Array.isArray(questions) || questions.length !== 18) throw new Error("Test savollari serverda noto‘g‘ri saqlangan.");
      const keys = Object.keys(answers);
      if (keys.length !== 18 || questions.some((q: any) => !Object.prototype.hasOwnProperty.call(answers, String(q.id)) || !Number.isInteger(answers[String(q.id)]) || answers[String(q.id)] < 0 || answers[String(q.id)] > 3)) return json({ error: "Barcha 18 savolga javob bering." }, 400);
      const scores: Record<string, number> = Object.fromEntries(LEVELS.map(level => [level, 0]));
      for (const q of questions) if (answers[String(q.id)] === q.correct_option_index) scores[q.level] += 1;
      let result = "A1";
      for (const level of LEVELS) { if (scores[level] >= 2) result = level; else break; }
      const now = new Date().toISOString();
      const setting = await fetch(url + "/rest/v1/user_grammar_settings?on_conflict=user_id", {
        method: "POST", headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: user.id, placement_level: result, updated_at: now })
      });
      if (!setting.ok) throw new Error("Tasdiqlangan darajani hisobga saqlab bo‘lmadi.");
      const updated = await fetch(url + "/rest/v1/grammar_placement_test_sessions?id=eq." + encodeURIComponent(sessionId) + "&user_id=eq." + user.id, {
        method: "PATCH", headers, body: JSON.stringify({ submitted_at: now, result_level: result, level_scores: scores })
      });
      if (!updated.ok) throw new Error("Test natijasini saqlab bo‘lmadi.");
      return json({ success: true, level: result, scores });
    }
    return json({ error: "Noma’lum amal." }, 400);
  } catch (error) {
    console.error("grammar-placement-test failed", error);
    return json({ error: error instanceof Error ? error.message : "Daraja testida xatolik." }, 500);
  }
});
