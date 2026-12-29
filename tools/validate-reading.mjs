import fs from "node:fs";

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../src/data/${name}`, import.meta.url), "utf8"));
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const wordCount = (text) => String(text ?? "").trim().split(/\s+/).filter(Boolean).length;
const validatePaper = (name, paper, expectedCounts, total, duration = 60) => {
  const parts = paper.parts ?? [];
  const counts = parts.map((part) => (part.items ?? part.questions ?? []).length);
  check(JSON.stringify(counts) === JSON.stringify(expectedCounts), `${name}: part distribution ${counts.join("/")} != ${expectedCounts.join("/")}`);
  check(counts.reduce((sum, n) => sum + n, 0) === total, `${name}: expected ${total} questions`);
  check(paper.durationMin === duration, `${name}: expected ${duration}-minute duration`);
  for (const [partIndex, part] of parts.entries()) {
    const questions = part.items ?? part.questions ?? [];
    check(Boolean(part.passage?.trim()) || Boolean(part.texts?.length), `${name} Part ${partIndex + 1}: missing reading text`);
    const prompts = questions.map((q) => String(q.text ?? q.prompt ?? q.q ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
    check(prompts.every(Boolean), `${name} Part ${partIndex + 1}: blank question prompt`);
    check(new Set(prompts).size === prompts.length, `${name} Part ${partIndex + 1}: duplicate question prompt`);
    for (const [questionIndex, q] of questions.entries()) {
      const prompt = q.text ?? q.prompt ?? q.q;
      const answer = q.answer;
      check(answer !== undefined && answer !== null && String(answer).trim() !== "", `${name} Q${questionIndex + 1}: missing answer key`);
      if (q.kind === "mcq" || q.type === "multiple_choice") {
        check((q.choices?.length ?? q.options?.length ?? 0) >= 2, `${name} Q${questionIndex + 1}: MCQ has fewer than two choices`);
      }
      if (q.type === "short" && name.includes("IELTS Academic")) {
        check(Boolean(q.wordLimit), `${name} Q${questionIndex + 1}: short answer has no word limit`);
      }
      if (q.type === "short" && name === "CEFR Multilevel") {
        check(Boolean(q.wordLimit), name + " Q" + (questionIndex + 1) + ": gap has no word limit");
      }
      if (!prompt) failures.push(`${name} Q${questionIndex + 1}: missing prompt`);
    }
  }
};

const cefr = read("cefrReadingMockV1.json");
validatePaper("CEFR Multilevel", cefr, [6, 8, 6, 9, 6], 35);
const cefrMatching = cefr.parts[1].questions;
check(cefr.parts[1].texts?.length === 8 && cefr.parts[1].options?.length === 10, "CEFR Part 2: expected eight texts and ten statements");
check(cefrMatching.length === 8 && cefrMatching.every((q) => q.choices?.length === 10 && /^[A-J]$/.test(String(q.answer))), "CEFR Part 2: each text must match one of ten statements");
check(cefr.parts[2].questions.find((q) => q.type === "headings")?.choices?.length === 8, "CEFR Part 3: expected eight headings for six paragraphs");
check(cefr.parts[3].questions.filter((q) => q.type === "mcq").length === 4 && cefr.parts[3].questions.filter((q) => q.type === "tfng").length === 5, "CEFR Part 4: expected four MCQs and five TRUE/FALSE/NOT GIVEN items");
check(cefr.parts[4].questions.filter((q) => q.type === "short").length === 4 && cefr.parts[4].questions.filter((q) => q.type === "mcq").length === 2, "CEFR Part 5: expected four summary gaps and two MCQs");
const cefrWordCounts = [wordCount(cefr.parts[0].passage), cefr.parts[1].texts.reduce((sum, item) => sum + wordCount(item.body), 0), wordCount(cefr.parts[2].passage), wordCount(cefr.parts[3].passage), wordCount(cefr.parts[4].passage)];
check(cefrWordCounts[0] >= 140 && cefrWordCounts[0] <= 160, "CEFR Part 1: expected about 150 words");
check(cefrWordCounts[1] >= 250 && cefrWordCounts[1] <= 350, "CEFR Part 2: expected about 300 words");
for (const [index, count] of cefrWordCounts.slice(2).entries()) check(count >= 550 && count <= 650, "CEFR Part " + (index + 3) + ": expected about 600 words, found " + count);

const academic = read("ieltsAcademicReadingV1.json");
const academicV50 = read("ieltsReadingMock.json");
validatePaper("IELTS Academic", academic, [13, 14, 13], 40);
validatePaper("IELTS Academic v50", academicV50, [14, 14, 12], 40);
check(wordCount(academic.parts.map((part) => part.passage).join(" ")) >= 2150 && wordCount(academic.parts.map((part) => part.passage).join(" ")) <= 2750, "IELTS Academic v1: total text length must be 2,150–2,750 words");
check(wordCount(academicV50.parts.map((part) => part.passage).join(" ")) >= 2150 && wordCount(academicV50.parts.map((part) => part.passage).join(" ")) <= 2750, "IELTS Academic v50: total text length must be 2,150–2,750 words");
validatePaper("IELTS General Training", read("ieltsGeneralReadingV1.json"), [13, 13, 14], 40);

for (let n = 5; n <= 10; n++) {
  const paper = read(`readingMocks${n}.json`);
  validatePaper(`CEFR practice mock ${n}`, paper, [6, 8, 6, 9, 6], 35);
  const [part1, part2, part3, part4, part5] = paper.parts;
  check(part2.texts?.length === 8 && part2.options?.length === 10 && part2.items.every((q) => q.choices?.length === 10), `CEFR mock ${n} Part 2: expected eight texts and ten statements`);
  check(part3.options?.length === 8 && part3.items.length === 6 && part3.items.every((q) => q.choices?.length === 8), `CEFR mock ${n} Part 3: expected six paragraphs and eight headings`);
  check(part4.items.filter((q) => q.kind === "mcq").length === 4 && part4.items.filter((q) => q.kind === "tfng").length === 5, `CEFR mock ${n} Part 4: expected four MCQs and five TRUE/FALSE/NOT GIVEN items`);
  check(part5.items.filter((q) => q.kind === "gap").length === 4 && part5.items.filter((q) => q.kind === "mcq").length === 2, `CEFR mock ${n} Part 5: expected four summary gaps and two MCQs`);
  check(wordCount(part1.passage) >= 130 && wordCount(part1.passage) <= 190, `CEFR mock ${n} Part 1: text length outside expected range`);
  check(part2.texts.reduce((sum, item) => sum + wordCount(item.body), 0) >= 250 && part2.texts.reduce((sum, item) => sum + wordCount(item.body), 0) <= 350, `CEFR mock ${n} Part 2: text length outside expected range`);
}

const practice = read("examSkillsBank.json").items.filter((item) => item.type === "reading");
const readingScoreSource = fs.readFileSync(new URL("../supabase/functions/reading-score-submit/index.ts", import.meta.url), "utf8");
check(practice.length === 8, `Reading practice bank: expected 8 tasks, found ${practice.length}`);
const matchingPractice = practice.find((task) => task.id === "read-b1-02");
check(matchingPractice?.texts?.length === 8 && matchingPractice?.options?.length === 10 && matchingPractice.questions?.length === 8, "Standalone CEFR Part 2: expected eight texts, ten statements and eight matches");
for (const task of practice) {
  check(Boolean(task.passage?.trim()) || Boolean(task.texts?.length), `${task.title}: missing reading text`);
  check((task.questions?.length ?? 0) > 0, `${task.title}: missing questions`);
  const prompts = (task.questions ?? []).map((q) => String(q.q ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
  check(prompts.every(Boolean), `${task.title}: blank prompt`);
  check(new Set(prompts).size === prompts.length, `${task.title}: duplicate question prompt`);
  for (const [index, q] of task.questions.entries()) {
    check(q.answer === undefined && q.explanationUz === undefined, `${task.title} Q${index + 1}: answer key or explanation must not ship in the public client bank`);
    if (q.kind === "mcq") check((q.choices?.length ?? 0) >= 2, task.title + " Q" + (index + 1) + ": MCQ has no choices");
    if (q.kind === "gap") check(Boolean(q.wordLimit), task.title + " Q" + (index + 1) + ": gap has no word limit");
  }
}


const unique = (values) => new Set(values.map((value) => String(value).trim().toLowerCase())).size === values.length;
const practiceKeysMigration = fs.readFileSync(new URL("../supabase/migrations/20261229230000_secure_standalone_reading_practice_keys.sql", import.meta.url), "utf8");
const readingAccessMigration = fs.readFileSync(new URL("../supabase/migrations/20261229234000_restrict_reading_material_client_access.sql", import.meta.url), "utf8").toLowerCase();
check(readingAccessMigration.includes("revoke select on table public.reading_materials from public, anon, authenticated"), "Reading materials containing answer keys must not be visible to ordinary client roles");
check(readingAccessMigration.includes("using (private.is_admin((select auth.uid())))"), "Reading materials must remain readable only by trusted admins and server functions");

const practiceKeyRows = practiceKeysMigration.split("\n").filter((line) => line.startsWith("('read-") && line.includes(", 1, ") && line.includes(", ARRAY["));
check(practiceKeyRows.length === 53, "Standalone Reading Practice: expected all 53 server-side answer keys in the migration");

const migrationRows = [...practiceKeysMigration.matchAll(/^\('([^']+)',\s*(\d+),\s*(\d+),\s*ARRAY\[(.*?)\]::text\[\],/gm)].map((match) => ({
  taskId: match[1],
  questionNumber: Number(match[3]),
  accepted: [...match[4].matchAll(/'((?:''|[^'])*)'/g)].map((item) => item[1].replace(/''/g, "'")),
}));
const normaliseKey = (value) => String(value ?? "").trim().toLowerCase().replace(/[’‘ʻ\x60´']/g, "").replace(/[.,!?;:()\[\]{}]/g, "").replace(/\s+/g, " ");
check(migrationRows.length === 53, `Standalone Reading Practice: parsed ${migrationRows.length} answer-key rows, expected 53`);
for (const task of practice) {
  for (const [index, question] of task.questions.entries()) {
    const row = migrationRows.find((item) => item.taskId === task.id && item.questionNumber === index + 1);
    check(Boolean(row), `${task.id} Q${index + 1}: missing server answer-key row`);
    check(Boolean(row?.accepted.length), `${task.id} Q${index + 1}: server answer key is empty`);
    if (question.answer !== undefined && question.answer !== null) {
      let expected = [String(question.answer)];
      if (question.kind === "gap") expected = (Array.isArray(question.answer) ? question.answer : [question.answer]).map((value) => String(value));
      if (question.kind === "mcq" && typeof question.answer === "string" && Array.isArray(question.choices)) {
        const answerIndex = question.choices.findIndex((choice) => normaliseKey(choice) === normaliseKey(question.answer));
        if (answerIndex >= 0) expected = [String(answerIndex)];
      }
      check(Boolean(row?.accepted.length) && expected.some((value) => row.accepted.some((actual) => normaliseKey(actual) === normaliseKey(value))), `${task.id} Q${index + 1}: server answer key does not match the source bank`);
    } else if (question.kind === "mcq") {
      const answerIndex = Number(row?.accepted[0]);
      check(Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < (question.choices?.length ?? 0), `${task.id} Q${index + 1}: server MCQ/TFNG key must be a valid choice index`);
    } else if (question.kind === "matching" || question.kind === "heading") {
      check(row?.accepted.length === 1 && /^[A-Z]$/.test(String(row.accepted[0])), `${task.id} Q${index + 1}: server matching/heading key must be one option letter`);
    } else if (question.kind === "gap") {
      check(row?.accepted.every((value) => value.trim().length > 0), `${task.id} Q${index + 1}: server gap key must contain non-empty accepted text`);
    }
  }
}

check(readingScoreSource.includes("submittedNumbers.length !== validNumbers.size") && readingScoreSource.includes("INCOMPLETE_ANSWERS"), "Reading scoring endpoint must reject incomplete submissions server-side.");
for (const task of practice) check(practiceKeysMigration.includes("'" + task.id + "'"), task.id + ": missing from the server-side Reading answer-key migration");


// CEFR level progression and question-option integrity.
check(cefr.parts.map((part) => part.level).join(",") === "B1,B1,B2,B2,C1", "CEFR v1: expected B1/B1/B2/B2/C1 progression");
for (const [index, part] of cefr.parts.entries()) {
  for (const [qIndex, q] of part.questions.entries()) {
    if (q.type === "mcq" || q.type === "tfng" || q.type === "headings") {
      check(Array.isArray(q.choices) && unique(q.choices), `CEFR v1 Part ${index + 1} Q${qIndex + 1}: choices must be unique`);
      check(Number.isInteger(Number(q.answer)) && Number(q.answer) >= 0 && Number(q.answer) < (q.choices?.length ?? 0), `CEFR v1 Part ${index + 1} Q${qIndex + 1}: answer index outside choices`);
    }
    if (q.type === "matching") check(part.options?.some((option) => option.key === q.answer), `CEFR v1 Part 2 Q${qIndex + 1}: answer key missing from statements`);
  }
}

// All six additional CEFR mocks must expose the same progression and keep every long passage substantial.
for (let n = 5; n <= 10; n++) {
  const paper = read(`readingMocks${n}.json`);
  check(paper.parts.map((part) => part.level).join(",") === "B1,B1,B2,B2,C1", `CEFR mock ${n}: expected B1/B1/B2/B2/C1 level labels`);
  for (const [index, part] of paper.parts.slice(2).entries()) {
    const count = wordCount(part.passage);
    check(count >= 500 && count <= 700, `CEFR mock ${n} Part ${index + 3}: expected 500–700 words, found ${count}`);
  }
  for (const [partIndex, part] of paper.parts.entries()) {
    for (const [qIndex, q] of part.items.entries()) {
      if (q.kind === "mcq") {
        check(Array.isArray(q.choices) && q.choices.length >= 3 && unique(q.choices), `CEFR mock ${n} Part ${partIndex + 1} Q${qIndex + 1}: invalid MCQ distractors`);
        const letterIndex = /^[A-H]$/.test(String(q.answer)) ? String(q.answer).charCodeAt(0) - 65 : -1;
        check(q.choices.includes(q.answer) || q.choices.includes(String(q.answer)) || (letterIndex >= 0 && letterIndex < q.choices.length), `CEFR mock ${n} Part ${partIndex + 1} Q${qIndex + 1}: answer not present in choices`);
      }
      if (q.kind === "tfng") check(["TRUE", "FALSE", "NOT GIVEN", "NO INFORMATION"].includes(String(q.answer).toUpperCase()), `CEFR mock ${n} Part ${partIndex + 1} Q${qIndex + 1}: invalid TFNG key`);
      if (q.kind === "letter") check((part.options ?? []).some((option) => option.key === String(q.answer)), `CEFR mock ${n} Part ${partIndex + 1} Q${qIndex + 1}: matching/heading answer missing from option list`);
    }
  }
}

// IELTS Academic V1: 40 items, official total text length, explicit question types and answer limits.
for (const [partIndex, part] of academic.parts.entries()) {
  for (const [qIndex, q] of part.questions.entries()) {
    const type = q.type ?? (q.choices?.length ? "mcq" : "short");
    if (type === "mcq" || type === "tfng") {
      check(Number.isInteger(Number(q.answer)) && Number(q.answer) >= 0 && Number(q.answer) < (q.choices?.length ?? 0), `IELTS Academic V1 Part ${partIndex + 1} Q${qIndex + 1}: answer index outside choices`);
      check(unique(q.choices ?? []), `IELTS Academic V1 Part ${partIndex + 1} Q${qIndex + 1}: duplicate answer options`);
    }
    if (type === "short") check(Boolean(q.wordLimit), `IELTS Academic V1 Part ${partIndex + 1} Q${qIndex + 1}: missing word limit`);
  }
}

// IELTS General: total length and the five short texts / two work-related texts / one long text layout.
const generalPaper = read("ieltsGeneralReadingV1.json");
const generalTotalWords = wordCount(generalPaper.parts.map((part) => part.passage).join(" "));
check(generalTotalWords >= 2150 && generalTotalWords <= 2375, `IELTS General: total text length must be 2,150–2,375 words (found ${generalTotalWords})`);
const generalNotices = generalPaper.parts[0].passage.match(/^NOTICE [1-5] — .+$/gm) ?? [];
check(generalNotices.length === 5, "IELTS General Section 1: expected five separately labelled everyday notices");
const generalWorkTexts = generalPaper.parts[1].passage.match(/^TEXT [AB] — .+$/gm) ?? [];
check(generalWorkTexts.length === 2, "IELTS General Section 2: expected two separately labelled work-related texts");
check(generalPaper.parts[1].questions[8]?.answer === "evidence of attendance", "IELTS General Section 2 Q9: answer must match the external-course evidence question");
check(generalPaper.parts[2].questions[13]?.answer === "B", "IELTS General Section 3 Q14: answer key must reference the correct option");
for (const [partIndex, part] of generalPaper.parts.entries()) {
  for (const [qIndex, q] of part.questions.entries()) {
    const validValues = (q.options ?? []).map((option) => option.value);
    if (q.type === "multiple_choice") check(validValues.includes(q.answer), `IELTS General Section ${partIndex + 1} Q${qIndex + 1}: answer not in options`);
    if (q.type === "true_false_not_given") check(["TRUE", "FALSE", "NOT GIVEN"].includes(q.answer), `IELTS General Section ${partIndex + 1} Q${qIndex + 1}: invalid TFNG key`);
    if (q.type === "short_answer") check(Boolean(q.wordLimit), `IELTS General Section ${partIndex + 1} Q${qIndex + 1}: missing word limit`);
  }
}

// Standalone reading practice: level-aware passage lengths and option integrity.
for (const task of practice) {
  const count = wordCount(task.passage) + (task.texts ?? []).reduce((sum, item) => sum + wordCount(item.body), 0);
  const ranges = { A2: [120, 230], B1: [220, 380], B2: [300, 600], C1: [400, 700] };
  const range = ranges[task.level];
  if (range) check(count >= range[0] && count <= range[1], `${task.id}: ${task.level} text length ${count} outside ${range[0]}–${range[1]}`);
  for (const [qIndex, q] of task.questions.entries()) {
    if (q.kind === "mcq") {
      check(Array.isArray(q.choices) && q.choices.length >= 3 && unique(q.choices), `${task.id} Q${qIndex + 1}: invalid MCQ choices`);
      const tfng = q.choices.length === 3 && q.choices.every((choice) => ["TRUE", "FALSE", "NOT GIVEN"].includes(String(choice).toUpperCase()));
      check(q.answer === undefined, `${task.id} Q${qIndex + 1}: MCQ/TFNG answer key must remain server-only`);
    }
    if (q.kind === "gap") check(Boolean(q.wordLimit), `${task.id} Q${qIndex + 1}: gap missing word limit`);
  }
}

if (failures.length) {
  console.error("Reading validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Reading validation passed: 7 CEFR papers, 2 IELTS Academic papers, 1 IELTS General paper, and 8 standalone Reading practice tasks.");
}
