import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const source = await readFile(new URL("../src/VocabularyAcademy.tsx", import.meta.url), "utf8");
const groupsStart = source.indexOf("const topicGroups");
const groupsEnd = source.indexOf("const topicForWord", groupsStart);
assert(groupsStart >= 0 && groupsEnd > groupsStart, "Topic group declaration/lookup must exist");
const groupSource = source.slice(groupsStart, groupsEnd);
const groups = Array.from(groupSource.matchAll(/\{name:"([^"]+)",words:\[([^\]]*)\],image:"([^"]+)",desc:"([^"]+)"\}/g), match => ({
  name: match[1],
  words: Array.from(match[2].matchAll(/"([^"]+)"/g), item => item[1]),
  image: match[3],
  description: match[4],
}));
assert.equal(groups.length, 14, `Expected 14 topic cards; found ${groups.length}`);
assert.equal(new Set(groups.map(group => group.name)).size, groups.length, "Topic names must be unique");
assert.equal(new Set(groups.map(group => group.image)).size, groups.length, "Topic cards must use distinct images");
for (const group of groups) {
  assert(group.image.startsWith("https://"), `${group.name}: missing secure image URL`);
  assert(group.description.trim(), `${group.name}: missing Uzbek description`);
  assert(group.words.length > 0 || group.name === "Everyday & General", `${group.name}: empty topic word mapping`);
}
for (const feature of ["WordList", "Learn", "Flashcards", "Quiz", "Typing", "Matching", "Review"]) {
  assert(source.includes(feature), `Vocabulary mode missing: ${feature}`);
}
for (const marker of ["submitQuiz", "submitTyping", "advanceReview", "setMatched", "setFlip", "say("]) {
  assert(source.includes(marker), `Expected learning interaction missing: ${marker}`);
}
for (const marker of ["vocab-topiccards", "vocab-wordlist", "vocab-bottomnav", "vocab-filters", "vocab-reviewunit", "vocab-count"]) {
  assert(source.includes(marker), `Vocabulary UI section missing: ${marker}`);
}
for (const marker of ["setTopic(", "setLevel(", "setUnitFilter(", "setCategory(", "setSearch(", "vocab-smart-review", "en-GB", "onKeyDown", "Math.min(10,list.length)", "localStorage.setItem"]) {
  assert(source.includes(marker), `Expected filter, persistence, or interaction behavior missing: ${marker}`);
}
console.log(`Vocabulary UI static QA passed: ${groups.length} topic cards, unique images, topic descriptions/mappings, learning modes, filters, review persistence, British TTS and keyboard handler checked. This is source-level QA only; browser interaction tests are not run here.`);
