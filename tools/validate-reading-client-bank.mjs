import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = ["readingMocks5.json","readingMocks6.json","readingMocks7.json","readingMocks8.json","readingMocks9.json","readingMocks10.json","cefrReadingMockV1.json","ieltsAcademicReadingV1.json","ieltsGeneralReadingV1.json","ieltsReadingMock.json"];

function countQuestions(value) {
  if (Array.isArray(value)) return value.reduce((sum, child) => sum + countQuestions(child), 0);
  if (!value || typeof value !== "object") return 0;
  const own = (Array.isArray(value.items) ? value.items.length : 0) +
    (Array.isArray(value.questions) ? value.questions.length : 0);
  return own + Object.entries(value)
    .filter(([key]) => key !== "items" && key !== "questions")
    .reduce((sum, [, child]) => sum + countQuestions(child), 0);
}
function containsAnswerKey(value) {
  if (Array.isArray(value)) return value.some(containsAnswerKey);
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(([key, child]) => key === "answer" || containsAnswerKey(child));
}
for (const file of files) {
  const source = JSON.parse(await readFile(resolve(root, "src/data", file), "utf8"));
  const client = JSON.parse(await readFile(resolve(root, "src/data/public", file), "utf8"));
  assert.equal(containsAnswerKey(client), false, `${file}: public bundle contains answer key`);
  assert.equal(countQuestions(client), countQuestions(source), `${file}: question count changed`);
}
console.log(`Verified ${files.length} public Reading banks: no answer keys and question counts preserved.`);
