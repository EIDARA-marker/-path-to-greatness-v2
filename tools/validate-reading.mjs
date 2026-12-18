import fs from "node:fs";

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../src/data/${name}`, import.meta.url), "utf8"));
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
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

validatePaper("IELTS Academic", read("ieltsAcademicReadingV1.json"), [13, 14, 13], 40);
validatePaper("IELTS Academic v50", read("ieltsReadingMock.json"), [14, 14, 12], 40);
validatePaper("IELTS General Training", read("ieltsGeneralReadingV1.json"), [13, 13, 14], 40);

for (let n = 5; n <= 10; n++) {
  validatePaper(`CEFR practice mock ${n}`, read(`readingMocks${n}.json`), [6, 8, 6, 9, 6], 35);
}

const practice = read("examSkillsBank.json").items.filter((item) => item.type === "reading");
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
    check(q.answer !== undefined && q.answer !== null && String(q.answer).trim() !== "", `${task.title} Q${index + 1}: missing answer key`);
    if (q.kind === "mcq") check((q.choices?.length ?? 0) >= 2, task.title + " Q" + (index + 1) + ": MCQ has no choices");
    if (q.kind === "gap") check(Boolean(q.wordLimit), task.title + " Q" + (index + 1) + ": gap has no word limit");
  }
}

if (failures.length) {
  console.error("Reading validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Reading validation passed: 7 CEFR papers, 2 IELTS Academic papers, 1 IELTS General paper, and 8 standalone Reading practice tasks.");
}
