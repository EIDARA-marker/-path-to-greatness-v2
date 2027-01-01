import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const htmlPath = path.join(root, "public/apps/lugat.html");
const ipaPath = path.join(root, "public/apps/vocabulary-ipa.json");
const corePath = path.join(root, "src/data/coreVocabulary.json");
const html = fs.readFileSync(htmlPath, "utf8");
const ipa = JSON.parse(fs.readFileSync(ipaPath, "utf8"));
const core = JSON.parse(fs.readFileSync(corePath, "utf8"));

const normalise = (value) => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

function readArray(name) {
  const declaration = new RegExp("\\b(?:const|let|var)\\s+" + name + "\\s*=");
  const match = declaration.exec(html);
  if (!match) throw new Error("Vocabulary source array not found: " + name);
  const start = html.indexOf("[", match.index + match[0].length);
  if (start < 0) throw new Error("Array opening bracket not found: " + name);

  let depth = 0;
  let quote = "";
  let escaped = false;
  for (let index = start; index < html.length; index += 1) {
    const char = html[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === "[") depth += 1;
    if (char === "]") {
      depth -= 1;
      if (depth === 0) return JSON.parse(html.slice(start, index + 1));
    }
  }
  throw new Error("Array closing bracket not found: " + name);
}

const seedStart = html.indexOf("const SEED=");
if (seedStart < 0) throw new Error("Vocabulary seed list was not found.");
const tick = String.fromCharCode(96);
const seedOpen = html.indexOf(tick, seedStart);
const seedClose = html.indexOf(tick + ";", seedOpen + 1);
if (seedOpen < 0 || seedClose < 0) throw new Error("Vocabulary seed template is malformed.");
const seedWords = html.slice(seedOpen + 1, seedClose)
  .split(/\r?\n/)
  .filter((line) => line.includes("="))
  .map((line) => line.slice(0, line.indexOf("=")).trim());

const inUsePdf = readArray("INUSE_PDF_WORDS").map((item) => item.en);
const inUseUnits = readArray("INUSE_1_70_WORDS").flatMap((unit) => (unit.words ?? []).map((item) => item[0]));
const cefrWords = readArray("CEFR_WORDS").map((item) => item.en);
const additionalWords = readArray("ADDITIONAL_SETS").flatMap((set) => (set.words ?? []).map((item) => item[0]));
const allWords = [...new Set([
  ...seedWords,
  ...inUsePdf,
  ...inUseUnits,
  ...cefrWords,
  ...additionalWords,
  ...(core.entries ?? []).map((item) => item.word),
].map(normalise).filter(Boolean))];

const missing = allWords.filter((word) => !ipa[word]);
const malformed = Object.entries(ipa).filter(([, value]) =>
  typeof value !== "string" || !value.startsWith("/") || !value.endsWith("/"),
);

const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter((match) => !/\bsrc\s*=/.test(match[1]));
const syntaxErrors = [];
inlineScripts.forEach((match, index) => {
  try {
    new vm.Script(match[2], { filename: "lugat.html:inline-script-" + (index + 1) });
  } catch (error) {
    syntaxErrors.push("Inline script " + (index + 1) + ": " + error.message);
  }
});

const coreExampleGroups = new Map();
for (const entry of core.entries ?? []) {
  const example = normalise(entry.exampleEn);
  if (!example) continue;
  const words = coreExampleGroups.get(example) ?? [];
  words.push(entry.word);
  coreExampleGroups.set(example, words);
}
const duplicateCoreExamples = [...coreExampleGroups.entries()]
  .filter(([, words]) => words.length > 1);

const errors = [];
if (missing.length) errors.push("Missing IPA for: " + missing.join(", "));
if (malformed.length) errors.push("Malformed IPA values: " + malformed.map(([word]) => word).join(", "));
if (duplicateCoreExamples.length) errors.push("Duplicate Core Vocabulary examples: " + duplicateCoreExamples.map(([example, words]) => words.join(" / ") + " => " + example).join("; "));
errors.push(...syntaxErrors);

if (errors.length) {
  console.error("Vocabulary validation failed:");
  errors.forEach((error) => console.error("- " + error));
  process.exit(1);
}

console.log("Vocabulary validation passed.");
console.log("Existing vocabulary headwords checked: " + allWords.length + ".");
console.log("IPA entries: " + Object.keys(ipa).length + "; missing: 0; malformed: 0.");
console.log("Inline Lug‘at JavaScript blocks syntax-checked: " + inlineScripts.length + ".");
console.log("Core Vocabulary duplicate examples: 0.");
