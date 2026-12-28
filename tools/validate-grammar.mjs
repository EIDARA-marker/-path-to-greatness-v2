import fs from "node:fs";
import path from "node:path";

const file = path.resolve("src/data/coreGrammarTopics.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const topics = Array.isArray(data.topics) ? data.topics : [];
const levels = ["A1", "A2", "B1", "B2", "C1", "C2"];
const errors = [];
const seenIds = new Set();
const seenTitles = new Set();
const globalQuestionSet = new Set();
const genericExplanationPattern = /to[’‘']g[’‘']ri javob|bu mavzudagi grammatik qoida|gap mazmuniga mos shakl|bu mavzuda grammatik shakl|bu mavzuda vaqt va ma’no/i;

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
    const answerPositions = [0, 0, 0, 0];
    topic.quiz.forEach((question, index) => {
      const q = `${label}, quiz ${index + 1}`;
      if (!question.question?.trim()) errors.push(`${q}: question text is missing.`);
      if (!Array.isArray(question.options) || question.options.length !== 4 || new Set(question.options).size !== 4) errors.push(`${q}: exactly four unique answer options are required.`);
      if (!question.options?.includes(question.answer)) errors.push(`${q}: answer is not present in options.`);
      if (!question.explanationUz?.trim()) errors.push(`${q}: Uzbek answer explanation is missing.`);
      if (genericExplanationPattern.test(question.explanationUz ?? "")) errors.push(`${q}: explanation is too generic; explain the rule and why this answer fits.`);
      if (questionSet.has(question.question)) errors.push(`${q}: duplicate question within topic.`);
      questionSet.add(question.question);
      const normalizedQuestion = question.question?.trim().toLowerCase().replace(/\s+/g, " ");
      if (normalizedQuestion && globalQuestionSet.has(normalizedQuestion)) errors.push(`${q}: duplicate question across the curriculum.`);
      if (normalizedQuestion) globalQuestionSet.add(normalizedQuestion);
      const answerIndex = Array.isArray(question.options) ? question.options.indexOf(question.answer) : -1;
      if (answerIndex >= 0) answerPositions[answerIndex] += 1;
    });
    if (answerPositions.some((count) => count !== 5)) {
      errors.push(`${label}: answer positions must be balanced at 5 per option (A–D); found ${answerPositions.join("/")}.`);
    }
  }
}

for (const level of levels) {
  if (!topics.some((topic) => topic.level === level)) errors.push(`No grammar topics found for ${level}.`);
}

// Keep the private server answer keys aligned with the exact 20 authored questions.
const answerKeyMigration = path.resolve("supabase/migrations/20261228190000_grammar_server_scoring.sql");
const answerKeySql = fs.readFileSync(answerKeyMigration, "utf8");
const answerKeyPattern = /\\((\\d+), '((?:[^']|'')*)', '((?:[^']|'')*)'::jsonb\\)/g;
const answerKeys = new Map();
for (const match of answerKeySql.matchAll(answerKeyPattern)) {
  const sourceId = Number(match[1]);
  const title = match[2].replace(/''/g, "'");
  const jsonText = match[3].replace(/''/g, "'");
  let acceptedAnswers;
  try {
    acceptedAnswers = JSON.parse(jsonText);
  } catch {
    errors.push(`Grammar answer key ${sourceId}: invalid JSON.`);
    continue;
  }
  if (answerKeys.has(sourceId)) errors.push(`Grammar answer key ${sourceId}: duplicate source ID.`);
  answerKeys.set(sourceId, { title, acceptedAnswers });
}

const normalizeAnswer = (value) => String(value ?? "")
  .toLowerCase()
  .replace(/\\bnot given\\b/g, "no information")
  .replace(/[’‘ʻ\\x60´']/g, "'")
  .replace(/[.,!?;:()\\[\\]]/g, "")
  .replace(/\\s+/g, " ")
  .trim();

if (answerKeys.size !== topics.length) {
  errors.push(`Expected ${topics.length} private Grammar answer keys, found ${answerKeys.size}.`);
}
for (const topic of topics) {
  const key = answerKeys.get(Number(topic.id));
  if (!key) {
    errors.push(`${topic.title}: private server answer key is missing.`);
    continue;
  }
  if (key.title !== topic.title) {
    errors.push(`${topic.title}: private answer key title does not match source ID ${topic.id}.`);
  }
  if (!Array.isArray(key.acceptedAnswers) || key.acceptedAnswers.length !== 20) {
    errors.push(`${topic.title}: private answer key must contain exactly 20 answers.`);
    continue;
  }
  for (let index = 0; index < 20; index += 1) {
    if (normalizeAnswer(key.acceptedAnswers[index]) !== normalizeAnswer(topic.quiz?.[index]?.answer)) {
      errors.push(`${topic.title}: private answer key differs from authored answer ${index + 1}.`);
    }
  }
}

if (errors.length) {
  console.error(`Grammar validation failed with ${errors.length} issue(s):`);
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

const distribution = Object.fromEntries(levels.map((level) => [level, topics.filter((topic) => topic.level === level).length]));
console.log(`Grammar validation passed: ${topics.length} complete lessons across A1–C2.`);
console.log(`CEFR distribution: ${Object.entries(distribution).map(([level, count]) => `${level} ${count}`).join(", ")}.`);
console.log("Every lesson has an Uzbek explanation, structure, usage note, 3+ bilingual examples, common mistakes, and exactly 20 valid authored questions.");
