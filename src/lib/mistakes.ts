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
    window.dispatchEvent(new Event("ptg-mistakes-updated"));
  } catch {}
}

export function logMistake(input: Omit<Mistake, "id" | "at" | "fixed">) {
  if (!input.question) return;
  const id = `${input.source}|${input.question}`;
  const items = readMistakes().filter((item) => item.id !== id);
  items.unshift({ ...input, id, at: Date.now() });
  persist(items);
}

export function markFixed(id: string) {
  persist(readMistakes().map((item) => (item.id === id ? { ...item, fixed: true } : item)));
}

export function removeMistake(id: string) {
  persist(readMistakes().filter((item) => item.id !== id));
}

export function clearMistakes() {
  persist([]);
}

export function countOpenMistakes() {
  return readMistakes().filter((item) => !item.fixed).length;
}
