import fs from "node:fs";
import path from "node:path";

const file = path.resolve("src/data/coreGrammarTopics.json");
const scoringFile = path.resolve("supabase/functions/grammar-score-submit/index.ts");
const appFile = path.resolve("src/App.tsx");
const rateLimitMigration = path.resolve("supabase/migrations/20261229210000_grammar_submission_rate_limit.sql");
const placementMigration = path.resolve("supabase/migrations/20261229211000_user_grammar_settings.sql");
const practicePlacementMigration = path.resolve("supabase/migrations/20261229220000_persist_grammar_practice_and_secure_placement.sql");
const atomicPlacementMigration = path.resolve("supabase/migrations/20261229221000_atomic_grammar_placement_completion.sql");
const placementFunction = path.resolve("supabase/functions/grammar-placement-test/index.ts");
const placementBank = path.resolve("supabase/functions/grammar-placement-test/bank.ts");
const placementLogic = path.resolve("supabase/functions/grammar-placement-test/logic.ts");
const levelTestFile = path.resolve("src/LevelTest.tsx");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const topics = Array.isArray(data.topics) ? data.topics : [];
const levels = ["A1", "A2", "B1", "B2", "C1", "C2"];
const errors = [];
const scoringSource = fs.readFileSync(scoringFile, "utf8");
const appSource = fs.readFileSync(appFile, "utf8");
const levelTestSource = fs.readFileSync(levelTestFile, "utf8");
if (!scoringSource.includes('mode !== "test"')) errors.push("Grammar scoring endpoint must reject non-test modes.");
if (!scoringSource.includes("hasGrammarTopicPrerequisites")) errors.push("Grammar scoring endpoint must enforce sequential topics within each CEFR level.");
if (!scoringSource.includes("currentTopicAlreadyCompleted")) errors.push("Grammar topic sequencing must preserve retakes for already completed topics.");
if (/correct_answer\s*:/.test(scoringSource) || /explanation_uz\s*:/.test(scoringSource)) errors.push("Grammar scoring endpoint must never return answer keys or explanations.");
if (scoringSource.includes("details")) errors.push("Grammar scoring endpoint must not return per-question correctness details.");
if (!scoringSource.includes("consume_grammar_submission_slot") || !scoringSource.includes("rateLimitAllowed !== true")) errors.push("Grammar scoring endpoint must enforce the database-backed submission limit.");
if (!scoringSource.includes("user_grammar_settings?user_id=") || !scoringSource.includes("placementLevel")) errors.push("Grammar scoring endpoint must enforce the saved CEFR placement level.");
if (!fs.existsSync(rateLimitMigration)) errors.push("Grammar submission rate-limit migration is missing.");
else {
  const rateLimitSql = fs.readFileSync(rateLimitMigration, "utf8");
  const normalizedRateLimitSql = rateLimitSql.toLowerCase();
  if (!normalizedRateLimitSql.includes("pg_advisory_xact_lock") || !normalizedRateLimitSql.includes("10 minutes") || !normalizedRateLimitSql.includes("current_count >= 10")) errors.push("Grammar rate-limit migration must atomically enforce 10 attempts per 10 minutes.");
}
if (appSource.includes("submitGrammarPracticeAnswer")) errors.push("Practice must not call the formal test answer-key endpoint.");
if (!appSource.includes('task:"Grammar practice question generation"')) errors.push("Practice must generate separate questions instead of reusing the formal test bank.");
if (!appSource.includes("auth.onAuthStateChange")) errors.push("Grammar progress must refresh when the signed-in account changes.");
if (!appSource.includes("currentUserId!==userId")) errors.push("Grammar progress must clear stale completion state when accounts change.");
if (!appSource.includes("user_grammar_settings") || !appSource.includes("placement_level")) errors.push("Grammar placement level must sync with the authenticated learner account.");
if (!appSource.includes("ptg-cefr-user-id") || !appSource.includes("cachedOwner!==userId")) errors.push("Cached Grammar placement must be bound to its original learner account.");
if (!fs.existsSync(placementMigration)) errors.push("Grammar placement settings migration is missing.");
else {
  const placementSql = fs.readFileSync(placementMigration, "utf8");
  const normalizedPlacementSql = placementSql.toLowerCase();
  if (!normalizedPlacementSql.includes("auth.uid() = user_id") || !normalizedPlacementSql.includes("force row level security")) errors.push("Grammar placement settings must be protected by owner-only RLS.");
}
if (!fs.existsSync(practicePlacementMigration)) errors.push("Grammar practice persistence and private placement-session migration is missing.");
else {
  const sql = fs.readFileSync(practicePlacementMigration, "utf8").toLowerCase();
  if (!sql.includes("grammar_practice_sessions") || !sql.includes("force row level security") || !sql.includes("auth.uid() = user_id")) errors.push("AI Grammar practice sessions must be persisted with owner-only RLS.");
  if (!sql.includes("revoke insert, update, delete on table public.user_grammar_settings from authenticated")) errors.push("Learners must not be able to directly change server-verified Grammar placement.");
}
if (!fs.existsSync(atomicPlacementMigration)) errors.push("Atomic placement completion migration is missing.");
else if (!fs.readFileSync(atomicPlacementMigration, "utf8").includes("complete_grammar_placement_test")) errors.push("Placement test result and setting must be saved atomically.");
if (!fs.existsSync(placementFunction) || !fs.existsSync(placementBank) || !fs.existsSync(placementLogic)) errors.push("Server-only Grammar placement test function, question bank or scoring logic is missing.");
else {
  const fn = fs.readFileSync(placementFunction, "utf8");
  const bank = fs.readFileSync(placementBank, "utf8");
  const logic = fs.readFileSync(placementLogic, "utf8");
  if (!fn.includes("complete_grammar_placement_test") || !fn.includes("correct_option_index")) errors.push("Placement test must score server-held answer keys and finalize atomically.");
  if (!fn.includes("expires_at") || !fn.includes("submitted_at")) errors.push("Placement test sessions must expire and reject repeat submissions.");
  if (!fn.includes("slice(0, 5)") || !logic.includes("Number(scores[level] ?? 0) >= 3")) errors.push("Grammar placement must use five questions per CEFR level and the matching server threshold.");
  if ((bank.match(/"id":/g) || []).length !== 48) errors.push("Server placement bank must contain all 48 existing LevelTest questions.");
}
if (!levelTestSource.includes("grammar-placement-test") || levelTestSource.includes("const BANK")) errors.push("LevelTest must obtain its questions and score from the server, not a browser answer bank.");
if (!appSource.includes('from("user_grammar_settings").select("placement_level")') || appSource.includes('from("user_grammar_settings").upsert(')) errors.push("Client must read, not write, the server-verified Grammar placement setting.");
if (!levelTestSource.includes("length !== 30")) errors.push("Grammar placement frontend must require all 30 answers.");
if (!appSource.includes("grammar_practice_sessions") || !appSource.includes("resumeGrammarPracticeSession")) errors.push("AI Grammar Practice must save and restore its session after reload.");
const seenIds = new Set();
const seenTitles = new Set();
const globalQuestionSet = new Set();

if (topics.length !== 141) errors.push(`Expected 141 grammar topics, found ${topics.length}.`);

for (const topic of topics) {
  const label = topic.title || `topic ${topic.id ?? "unknown"}`;
  if (!Number.isInteger(Number(topic.id)) || Number(topic.id) <= 0) errors.push(`${label}: invalid id.`);
  if (seenIds.has(String(topic.id))) errors.push(`${label}: duplicate id.`);
  seenIds.add(String(topic.id));
  if (seenTitles.has(topic.title)) errors.push(`${label}: duplicate title.`);
  seenTitles.add(topic.title);

  if (!levels.includes(topic.level)) errors.push(`${label}: missing or invalid CEFR level.`);
  if (typeof topic.explanationUz !== "string" || topic.explanationUz.trim().length < 140) {
    errors.push(`${label}: Uzbek explanation is too brief; add a clear meaning and important distinctions.`);
  }
  if (typeof topic.structure !== "string" || topic.structure.trim().length < 10) {
    errors.push(`${label}: missing or too-short structure.`);
  }
  if (typeof topic.whenToUse !== "string" || topic.whenToUse.trim().length < 55) {
    errors.push(`${label}: usage note is too brief; explain the context in which the rule is used.`);
  }
  if (topic.contentStatus !== "lesson_written") errors.push(`${label}: lesson is not marked lesson_written.`);
  if (!Array.isArray(topic.examples) || topic.examples.length < 3) {
    errors.push(`${label}: at least three bilingual examples are required.`);
  } else {
    topic.examples.forEach((example, index) => {
      if (!example.en?.trim() || !example.uz?.trim()) errors.push(`${label}: example ${index + 1} is incomplete.`);
    });
  }
  if (!Array.isArray(topic.commonMistakes) || topic.commonMistakes.length < 1) {
    errors.push(`${label}: common mistakes are missing.`);
  }
  if (!Array.isArray(topic.quiz) || topic.quiz.length !== 20) {
    errors.push(`${label}: expected exactly 20 authored quiz questions, found ${Array.isArray(topic.quiz) ? topic.quiz.length : 0}.`);
  } else {
    const questionSet = new Set();
    topic.quiz.forEach((question, index) => {
      const q = `${label}, quiz ${index + 1}`;
      if (!question.question?.trim()) errors.push(`${q}: question text is missing.`);
      if (!Array.isArray(question.options) || question.options.length !== 4 || new Set(question.options).size !== 4) {
        errors.push(`${q}: exactly four unique answer options are required.`);
      }
      if (Object.prototype.hasOwnProperty.call(question, "answer")) errors.push(`${q}: answer key must never be shipped to the browser.`);
      if (Object.prototype.hasOwnProperty.call(question, "explanationUz")) errors.push(`${q}: answer explanation must remain server-side.`);
      if (questionSet.has(question.question)) errors.push(`${q}: duplicate question within topic.`);
      questionSet.add(question.question);
      const normalizedQuestion = question.question?.trim().toLowerCase().replace(/\s+/g, " ");
      if (normalizedQuestion && globalQuestionSet.has(normalizedQuestion)) errors.push(`${q}: duplicate question across the curriculum.`);
      if (normalizedQuestion) globalQuestionSet.add(normalizedQuestion);
    });
  }
}

for (const level of levels) {
  if (!topics.some((topic) => topic.level === level)) errors.push(`No grammar topics found for ${level}.`);
}

if (!levelTestSource.includes("{scores[level] ?? 0} / 5")) errors.push("Grammar placement results must display the actual five questions per CEFR level.");
if (!appSource.includes("const updates:any={updated_at:new Date().toISOString()}") || !appSource.includes("await persistGrammarPracticeSession({question,options,selected_answer:null")) errors.push("Grammar practice must persist new questions before allowing an answer and must update only changed session fields to avoid stale-state overwrites.");


const appSource = fs.readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
if (/from\(["']user_grammar_settings["']\)\.upsert/.test(appSource)) errors.push("Client must not write server-verified Grammar placement directly.");
if (!appSource.includes('select("placement_level")')) errors.push("Grammar placement must be confirmed from the server before applying it in the UI.");

if (errors.length) {
  console.error(`Grammar validation failed with ${errors.length} issue(s):`);
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

const distribution = Object.fromEntries(levels.map((level) => [level, topics.filter((topic) => topic.level === level).length]));
console.log(`Grammar validation passed: ${topics.length} lessons across A1–C2.`);
console.log(`CEFR distribution: ${Object.entries(distribution).map(([level, count]) => `${level} ${count}`).join(", ")}.`);
console.log("Every lesson has an Uzbek explanation, structure, usage note, 3+ bilingual examples, common mistakes, and exactly 20 authored questions.");
console.log("Browser-facing quiz data contains no answer keys or answer explanations.");
console.log("Grammar scoring rate limits and account-level CEFR placement safeguards are present.");

