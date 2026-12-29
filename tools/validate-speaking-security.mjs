import fs from "node:fs";
const migration = fs.readFileSync("supabase/migrations/20261229235000_secure_speaking_recording_storage.sql", "utf8").toLowerCase();
const client = fs.readFileSync("src/SkillsPractice.tsx", "utf8");
const ai = fs.readFileSync("supabase/functions/path-to-greatness-ai/index.ts", "utf8");
const audioOnlyMigration = fs.readFileSync("supabase/migrations/20261229241000_allow_audio_only_speaking_practice.sql", "utf8").toLowerCase();
const secureBucket = fs.readFileSync("supabase/migrations/20261229235000_secure_speaking_recording_storage.sql", "utf8").toLowerCase();
const promptMigration = fs.readFileSync("supabase/migrations/20261229242000_persist_speaking_prompt_text.sql", "utf8").toLowerCase();
const submissionSchema = fs.readFileSync("supabase/migrations/20261229240500_speaking_submission_audio_columns_and_feedback_access.sql", "utf8").toLowerCase();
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
if (!audioOnlyMigration.includes("new.audio_path") || !audioOnlyMigration.includes("speaking_response_too_short") || !audioOnlyMigration.includes("split_part(new.audio_path")) errors.push("Speaking trigger must allow owned audio-only submissions and reject foreign audio paths.");
if (!secureBucket.includes("12582912") || !secureBucket.includes("audio/wav")) errors.push("Private Speaking bucket size and MIME types must match the client uploader.");
if (!promptMigration.includes("add column if not exists prompt_text text not null default") || !client.includes("prompt_text,response_text,audio_path")) errors.push("Speaking submissions must preserve the exact prompt for retry after reload.");
if (!submissionSchema.includes("add column if not exists audio_path text") || !submissionSchema.includes("add column if not exists feedback jsonb") || !submissionSchema.includes("grant update (feedback) on table public.speaking_submissions to authenticated")) errors.push("Speaking audio/feedback schema and feedback-only update access must be migration-managed.");
if (errors.length) { console.error("Speaking security validation failed:\n" + errors.join("\n")); process.exit(1); }
console.log("Speaking security validation passed: private bucket and owner-scoped upload/read/delete policies.");
