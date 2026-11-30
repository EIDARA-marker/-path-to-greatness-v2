/**
 * Portable business rules adapted from QuestLingo Battle Lab.
 * Kept framework- and database-independent so V2 can reuse them safely.
 * Server-side RPCs remain authoritative for persisted scores and ratings.
 */

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

/** Correct answer: 100 base points plus up to 50 speed points. Incorrect: 0. */
export function answerPoints(correct: boolean, elapsedMs: number, secondsPerQuestion: number): number {
  if (!correct) return 0;
  const limit = Math.max(1, secondsPerQuestion) * 1000;
  const elapsed = Math.min(Math.max(0, elapsedMs), limit);
  return 100 + Math.round(50 * (1 - elapsed / limit));
}

/** Elo change for a single duel. score: 1 win, 0.5 draw, 0 loss. */
export function eloDelta(rating: number, opponentRating: number, score: 0 | 0.5 | 1, k = 32): number {
  const expected = 1 / (1 + Math.pow(10, (opponentRating - rating) / 400));
  return Math.round(k * (score - expected));
}

/** Pairwise Elo changes for a multiplayer room. */
export function roomRatingDeltas(players: { id: string; rating: number; score: number }[]): Record<string, number> {
  const result: Record<string, number> = Object.fromEntries(players.map((p) => [p.id, 0]));
  if (players.length < 2) return result;
  const k = 32 / (players.length - 1);
  for (const player of players) {
    let delta = 0;
    for (const opponent of players) {
      if (player.id === opponent.id) continue;
      const outcome = player.score > opponent.score ? 1 : player.score < opponent.score ? 0 : 0.5;
      const expected = 1 / (1 + Math.pow(10, (opponent.rating - player.rating) / 400));
      delta += k * (outcome - expected);
    }
    result[player.id] = Math.round(delta);
  }
  return result;
}

/** Highest CEFR level meeting the accuracy thresholds, with lower levels checked first. */
export function estimateCefr(
  stats: Partial<Record<CefrLevel, { correct: number; total: number }>>,
): CefrLevel {
  let best: CefrLevel = "A1";
  for (const level of CEFR_LEVELS) {
    const item = stats[level];
    if (!item || item.total <= 0) break;
    const accuracy = item.correct / item.total;
    if (accuracy >= 0.6) best = level;
    if (accuracy < 0.5) break;
  }
  return best;
}

/** Deterministic shuffle: the same seed produces the same order on every client. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  let hash = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    hash = Math.imul(hash ^ seed.charCodeAt(i), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  let state = hash >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export const ANSWER_GRACE_MS = 2500;

/** Uses server-issued question time; late answers are marked timed out. */
export function answerTiming(servedAtMs: number, nowMs: number, secondsPerQuestion: number) {
  const limit = Math.max(1, secondsPerQuestion) * 1000;
  const elapsed = Math.max(0, nowMs - servedAtMs);
  return {
    elapsedMs: Math.min(elapsed, limit),
    timedOut: elapsed > limit + ANSWER_GRACE_MS,
  };
}

export const DTM_SUBJECTS = {
  ona_tili: "Ona tili va adabiyot",
  matematika: "Matematika",
  ingliz: "Ingliz tili",
  fizika: "Fizika",
  kimyo: "Kimyo",
  biologiya: "Biologiya",
  tarix: "Tarix",
  geografiya: "Geografiya",
  ozb_tarixi: "O‘zbekiston tarixi",
} as const;

export type DtmSubject = keyof typeof DTM_SUBJECTS;
export type DtmBlockKey = "m1" | "m2" | "m3" | "a1" | "a2";
export type DtmBlock = {
  key: DtmBlockKey;
  title: string;
  subject: DtmSubject;
  block: "majburiy" | "asosiy";
  count: number;
  weight: number;
};

export const DTM_MAIN_SUBJECTS = [
  "ingliz", "matematika", "fizika", "kimyo", "biologiya", "ona_tili", "tarix", "geografiya",
] as const satisfies readonly DtmSubject[];

export const DTM_TOTAL_QUESTIONS = 90;
export const DTM_DURATION_MS = 3 * 60 * 60 * 1000;

export function dtmBlocks(main1: DtmSubject, main2: DtmSubject): DtmBlock[] {
  if (main1 === main2) throw new Error("Ikki xil asosiy fan tanlang");
  for (const subject of [main1, main2]) {
    if (!(DTM_MAIN_SUBJECTS as readonly string[]).includes(subject)) {
      throw new Error("Bunday fan yo‘q");
    }
  }
  return [
    { key: "m1", title: "Ona tili", subject: "ona_tili", block: "majburiy", count: 10, weight: 1.1 },
    { key: "m2", title: "Matematika", subject: "matematika", block: "majburiy", count: 10, weight: 1.1 },
    { key: "m3", title: "O‘zbekiston tarixi", subject: "ozb_tarixi", block: "majburiy", count: 10, weight: 1.1 },
    { key: "a1", title: `1-asosiy: ${DTM_SUBJECTS[main1]}`, subject: main1, block: "asosiy", count: 30, weight: 3.1 },
    { key: "a2", title: `2-asosiy: ${DTM_SUBJECTS[main2]}`, subject: main2, block: "asosiy", count: 30, weight: 2.1 },
  ];
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Official-format weighted score from correct answers in each block. */
export function dtmScore(blocks: DtmBlock[], correctByBlock: Partial<Record<DtmBlockKey, number>>) {
  const perBlock = blocks.map((block) => {
    const correct = Math.min(block.count, Math.max(0, Math.floor(correctByBlock[block.key] ?? 0)));
    return { key: block.key, correct, score: round1(correct * block.weight) };
  });
  return {
    perBlock,
    total: round1(perBlock.reduce((sum, block) => sum + block.score, 0)),
    maxScore: round1(blocks.reduce((sum, block) => sum + block.count * block.weight, 0)),
  };
}

/** Returns the block containing a zero-based question position (0–89). */
export function dtmBlockAt(blocks: DtmBlock[], questionIndex: number): DtmBlock | null {
  let start = 0;
  for (const block of blocks) {
    if (questionIndex >= start && questionIndex < start + block.count) return block;
    start += block.count;
  }
  return null;
}
