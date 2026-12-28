import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = resolve(root, "src/data");
const publicDir = resolve(sourceDir, "public");
const files = ["readingMocks5.json","readingMocks6.json","readingMocks7.json","readingMocks8.json","readingMocks9.json","readingMocks10.json","cefrReadingMockV1.json","ieltsAcademicReadingV1.json","ieltsGeneralReadingV1.json","ieltsReadingMock.json"];

function removeAnswerKeys(value) {
  if (Array.isArray(value)) return value.map(removeAnswerKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "answer")
        .map(([key, child]) => [key, removeAnswerKeys(child)]),
    );
  }
  return value;
}

await mkdir(publicDir, { recursive: true });
for (const file of files) {
  const source = JSON.parse(await readFile(resolve(sourceDir, file), "utf8"));
  const publicBank = removeAnswerKeys(source);
  await writeFile(resolve(publicDir, file), JSON.stringify(publicBank, null, 2) + "\n");
}
console.log(`Generated ${files.length} public Reading banks without answer keys.`);
