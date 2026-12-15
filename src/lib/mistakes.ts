import {upsertLearningReviewItem,resolveLearningReviewItem,type LearningSkill} from "./progress";
import {supabaseClient} from "./supabase";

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

export async function loadMistakes(): Promise<Mistake[]> {
  const local = readMistakes();
  if (!supabaseClient) return local;
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) return local;

  const fetchRows = async () => {
    const { data, error } = await supabaseClient!
      .from("learning_review_items")
      .select("skill,source_id,prompt,answer,explanation,metadata,created_at,updated_at,resolved_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(MAX);
    if (error) throw error;
    return data ?? [];
  };

  let rows = await fetchRows();
  const remoteIds = new Set(rows.filter((row: any) => row.metadata?.source).map((row: any) => String(row.source_id)));
  const pending = local.filter((item) => skillForSource(item.source) && !remoteIds.has(item.id));
  if (pending.length) {
    await Promise.all(pending.map((item) => upsertLearningReviewItem({
      skill: skillForSource(item.source)!,
      sourceId: item.id,
      prompt: item.question,
      answer: item.answer,
      explanation: item.explanationUz ?? "",
      metadata: { source: item.source, picked: item.picked ?? null, options: item.options ?? [], level: item.level ?? null },
    })));
    rows = await fetchRows();
  }

  const merged = new Map<string, Mistake>();
  for (const row of rows as any[]) {
    const source = String(row.metadata?.source ?? "");
    if (!source) continue;
    const id = String(row.source_id);
    merged.set(id, {
      id, source, question: String(row.prompt ?? ""), answer: String(row.answer ?? ""),
      options: Array.isArray(row.metadata?.options) ? row.metadata.options.map(String) : [],
      picked: row.metadata?.picked == null ? undefined : String(row.metadata.picked),
      explanationUz: String(row.explanation ?? ""),
      level: row.metadata?.level == null ? undefined : String(row.metadata.level),
      at: Date.parse(row.created_at ?? row.updated_at ?? new Date().toISOString()) || Date.now(),
      fixed: Boolean(row.resolved_at),
    });
  }
  for (const item of local) if (!merged.has(item.id)) merged.set(item.id, item);
  const result = [...merged.values()].sort((a, b) => b.at - a.at).slice(0, MAX);
  persist(result);
  return result;
}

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
