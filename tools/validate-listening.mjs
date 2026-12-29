import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const errors = [];
const check = (condition, message) => { if (!condition) errors.push(message); };

const bankSource = read("supabase/functions/listening-practice/bank.ts");
const bankMatch = bankSource.match(/^export const BANK = ([\s\S]+) as const;\s*$/);
let bank = [];
try { bank = JSON.parse(bankMatch?.[1] ?? "[]"); } catch { errors.push("Server Listening bank is not valid JSON."); }
const client = read("src/ListeningPractice.tsx");
const endpoint = read("supabase/functions/listening-practice/index.ts");
const logic = read("supabase/functions/listening-practice/logic.ts");
const tests = read("supabase/functions/listening-practice/logic.test.ts");
const migration = read("supabase/migrations/20261229232000_restrict_listening_material_client_access.sql");

check(bank.length === 6, "Expected six server-owned standalone Listening tasks.");
check(bank.reduce((sum, task) => sum + (task.questions?.length ?? 0), 0) === 18, "Expected all 18 standalone Listening answer keys.");
for (const task of bank) {
  check(task.questions?.length === 3, task.id + ": expected three Listening questions.");
  for (const [index, question] of (task.questions ?? []).entries()) {
    check(question.answer !== undefined && question.explanationUz, task.id + " Q" + (index + 1) + ": missing private answer or explanation.");
    if (question.choices?.length) check(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < question.choices.length, task.id + " Q" + (index + 1) + ": invalid MCQ answer index.");
  }
}
check(!client.includes("const TASKS") && !client.includes("answer: number | string"), "Listening answer keys must not be bundled in the browser.");
check(!client.includes("listening_materials"), "Listening client must not query the private materials table directly.");
check(client.includes('functions.invoke("listening-practice"') && client.includes('action: "submit"'), "Listening client must load and submit through the server endpoint.");
check(endpoint.includes("evaluateListeningAnswers") && endpoint.includes('"/rest/v1/learning_attempts"'), "Listening endpoint must validate answers and persist learning attempts.");
check(logic.includes("All Listening questions must be answered.") && tests.includes("Deno.test"), "Listening validation logic and automated tests are required.");
check(migration.toLowerCase().includes("revoke all on table public.listening_materials from public, anon, authenticated"), "Listening materials must revoke all client privileges.");
check(!/grant\\s+select[^;]*\\bto\\s+authenticated/i.test(migration), "Listening source materials must not grant SELECT back to authenticated clients.");
check(/grant\\s+select\\s+on\\s+table\\s+public\\.listening_materials\\s+to\\s+service_role/i.test(migration), "Listening server endpoint must retain service_role SELECT access.");

if (errors.length) {
  console.error("Listening validation failed:");
  errors.forEach((error) => console.error("- " + error));
  process.exit(1);
}
console.log("Listening validation passed: 6 private standalone tasks, 18 server-only answer keys, server scoring, and progress persistence.");
