import fs from "node:fs";
const migration = fs.readFileSync("supabase/migrations/20261229235000_secure_speaking_recording_storage.sql", "utf8").toLowerCase();
const client = fs.readFileSync("src/SkillsPractice.tsx", "utf8");
const ai = fs.readFileSync("supabase/functions/path-to-greatness-ai/index.ts", "utf8");
const errors = [];
const required = [
  "values ('speaking-recordings', 'speaking-recordings', false",
  "create policy \"users can upload own speaking recordings\"",
  "create policy \"users can read own speaking recordings\"",
  "create policy \"users can delete own speaking recordings\"",
  "bucket_id = 'speaking-recordings'",
  "(storage.foldername(name))[1] = (select auth.uid())::text",
];
for (const item of required) if (!migration.includes(item)) errors.push("Missing private Speaking storage invariant: " + item);
if (!client.includes('storage.from("speaking-recordings").upload')) errors.push("Speaking client must upload recordings to the private bucket.");
if (!ai.includes("/storage/v1/object/authenticated/speaking-recordings/")) errors.push("AI endpoint must fetch audio through authenticated private Storage.");
const quotaMigration = fs.readFileSync("supabase/migrations/20261229240000_rate_limit_ai_feedback_requests.sql", "utf8").toLowerCase();
if (!ai.includes("consume_ptg_ai_request_slot") || !ai.includes("p_limit: 15") || !ai.includes("status: 429") || !ai.includes("const serviceRoleKey = Deno.env.get(\"SUPABASE_SERVICE_ROLE_KEY\")")) errors.push("AI endpoint must enforce a per-user request quota before calling Gemini.");
if (!quotaMigration.includes("pg_advisory_xact_lock") || !quotaMigration.includes("grant execute on function public.consume_ptg_ai_request_slot(uuid, integer, integer) to service_role")) errors.push("AI request quota must be atomic and callable only by service_role.");
if (errors.length) { console.error("Speaking security validation failed:\n" + errors.join("\n")); process.exit(1); }
console.log("Speaking security validation passed: private bucket and owner-scoped upload/read/delete policies.");
