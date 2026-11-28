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
for (const group of groups) {
  assert(group.image.startsWith("https://"), `${group.name}: missing secure image URL`);
  assert(group.description.trim(), `${group.name}: missing Uzbek description`);
  assert(Array.isArray(group.words), `${group.name}: words must be an array`);
}
for (const feature of ["WordList", "Learn", "Flashcards", "Quiz", "Typing", "Matching", "Review"]) {
  assert(source.includes(feature), `Vocabulary mode missing: ${feature}`);
}
for (const marker of ["submitQuiz", "submitTyping", "advanceReview", "setMatched", "setFlip", "say("]) {
  assert(source.includes(marker), `Expected learning interaction missing: ${marker}`);
}
for (const section of ["vocab-topiccards", "vocab-wordlist", "vocab-bottomnav", "vocab-filters"]) {
  assert(source.includes(section), `Vocabulary UI section missing: ${section}`);
}
console.log(`Vocabulary UI smoke checks passed: ${groups.length} topic cards/images and learning mode markers checked (static smoke tests; no browser interaction simulation).`);
