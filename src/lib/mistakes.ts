import {upsertLearningReviewItem,resolveLearningReviewItem,type LearningSkill} from "./progress";

export type Mistake = {
  id: string;
  source: string;
  question: string;
  options?: string[];
  answer: string;
  picked?: string;
  explanationUz?: string;
  level?: string;
  at: number;
  fixed?: boolean;
};


function skillForSource(source: string): LearningSkill | null {
  const value = source.toLocaleLowerCase();
  if (value.includes("vocab") || value.includes("lug")) return "vocabulary";
  if (value.includes("grammar") || value.includes("gram")) return "grammar";
  if (value.includes("reading") || value.includes("read")) return "reading";
  if (value.includes("listening") || value.includes("listen")) return "listening";
  if (value.includes("speaking") || value.includes("speak") || value.includes("shadow") || value.includes("soya")) return "speaking";
  if (value.includes("writing") || value.includes("write")) return "writing";
  return null;
}

function syncMistakeToReview(item: Mistake) {
  const skill = skillForSource(item.source);
  if (!skill) return;
  void upsertLearningReviewItem({
    skill,
    sourceId: item.id,
    prompt: item.question,
    answer: item.answer,
    explanation: item.explanationUz ?? "",
    metadata: {source: item.source, picked: item.picked ?? null, options: item.options ?? [], level: item.level ?? null},
  }).catch((error) => console.warn("Mistake could not be synced to Review", error));
}

async function resolveMistakeInReview(item?: Mistake): Promise<void> {
  if (!item) return;
  const skill = skillForSource(item.source);
  if (!skill) return;
  await resolveLearningReviewItem(skill, item.id);
}

const KEY = "ptg-mistakes";
const MAX = 150;

export function readMistakes(): Mistake[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item) => item && typeof item.question === "string")
      .sort((a: Mistake, b: Mistake) => (b.at || 0) - (a.at || 0))
      .slice(0, MAX);
  } catch {
    return [];
  }
}

function persist(items: Mistake[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX)));
  } catch {}
}

export function logMistake(input: Omit<Mistake, "id" | "at" | "fixed">) {
  if (!input.question) return;
  const id = `${input.source}|${input.question}`;
  const items = readMistakes().filter((item) => item.id !== id);
  items.unshift({ ...input, id, at: Date.now() });
  persist(items);
  syncMistakeToReview(items[0]);
}

export async function markFixed(id: string): Promise<void> {
  const items = readMistakes();
  const item = items.find((entry) => entry.id === id);
  await resolveMistakeInReview(item);
  persist(items.map((entry) => (entry.id === id ? { ...entry, fixed: true } : entry)));
}

export async function removeMistake(id: string): Promise<void> {
  const items = readMistakes();
  const item = items.find((entry) => entry.id === id);
  await resolveMistakeInReview(item);
  persist(items.filter((entry) => entry.id !== id));
}

export async function clearMistakes(): Promise<void> {
  const items = readMistakes();
  await Promise.all(items.map(resolveMistakeInReview));
  persist([]);
}

export function countOpenMistakes() {
  return readMistakes().filter((item) => !item.fixed).length;
}
