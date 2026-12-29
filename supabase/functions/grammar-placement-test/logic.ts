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
