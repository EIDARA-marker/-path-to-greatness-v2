export const PLACEMENT_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type PlacementLevel = typeof PLACEMENT_LEVELS[number];

export function calculatePlacementLevel(scores: Record<string, number>): PlacementLevel {
  let result: PlacementLevel = "A1";
  for (const level of PLACEMENT_LEVELS) {
    if (Number(scores[level] ?? 0) >= 3) result = level;
    else break;
  }
  return result;
}

export type PrivatePlacementQuestion = {
  id: number;
  level: PlacementLevel;
  question: string;
  options: string[];
  correct_option_index: number;
};

export function toPublicPlacementQuestions(value: unknown) {
  if (!Array.isArray(value) || value.length !== 30) throw new Error("Invalid placement question set.");
  return value.map((item) => {
    const q = item as PrivatePlacementQuestion;
    if (!Number.isSafeInteger(q.id) || !PLACEMENT_LEVELS.includes(q.level) || typeof q.question !== "string" || !Array.isArray(q.options) || q.options.length !== 4 || !Number.isInteger(q.correct_option_index) || q.correct_option_index < 0 || q.correct_option_index > 3) {
      throw new Error("Invalid placement question.");
    }
    return { id: q.id, level: q.level, question: q.question, options: q.options.map(String) };
  });
}
