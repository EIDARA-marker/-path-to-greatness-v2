import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const data = JSON.parse(await readFile(new URL("../src/data/coreVocabulary.json", import.meta.url), "utf8"));
const entries = data.entries;
assert(Array.isArray(entries), "Vocabulary JSON must contain an entries array");
assert(entries.length >= 1000, `Expected at least 1,000 entries; found ${entries.length}`);

const allowedLevels = new Set(["A1", "A2", "B1", "B2", "C1", "C2"]);
const seenWords = new Map();
const problems = [];
for (const [index, entry] of entries.entries()) {
  const row = index + 1;
  for (const field of ["word", "translationUz", "definitionEn", "exampleEn", "exampleUz", "level"]) {
    if (typeof entry[field] !== "string" || !entry[field].trim()) problems.push(`Entry ${row}: missing ${field}`);
  }
  if (!allowedLevels.has(entry.level)) problems.push(`Entry ${row}: invalid CEFR level ${entry.level}`);
  const normalized = String(entry.word || "").trim().toLowerCase();
  if (normalized) {
    if (seenWords.has(normalized)) problems.push(`Duplicate word: "${entry.word}" (entries ${seenWords.get(normalized)} and ${row})`);
    else seenWords.set(normalized, row);
  }
  if (entry.word && /^(word|example|placeholder|test)$/i.test(entry.word.trim())) problems.push(`Entry ${row}: placeholder-like word ${entry.word}`);
}
assert.equal(problems.length, 0, problems.slice(0, 30).join("\n") + (problems.length > 30 ? `\n... ${problems.length-30} more` : ""));
const extension = JSON.parse(await readFile(new URL("../src/data/vocabularyExpansionWords.json", import.meta.url), "utf8"));
assert(Array.isArray(extension.words), "Vocabulary expansion index must contain words array");
assert(extension.words.length >= 10000, `Expected at least 10,000 expansion words; found ${extension.words.length}`);
const expansionSeen = new Set();
for (const word of extension.words) {
  const normalized = String(word || "").trim().toLowerCase();
  assert(/^[a-z]{3,30}$/.test(normalized), `Invalid expansion word: ${word}`);
  assert(!seenWords.has(normalized), `Expansion word duplicates core list: ${normalized}`);
  assert(!expansionSeen.has(normalized), `Duplicate expansion word: ${normalized}`);
  expansionSeen.add(normalized);
}
console.log(`Vocabulary QA passed: ${entries.length} enriched core entries + ${extension.words.length} unique expansion-index words; core required fields/CEFR checked.`);
