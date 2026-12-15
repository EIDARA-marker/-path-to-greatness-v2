export type ScoreAttempt = {
  score: number | string | null;
  completed_at?: string | null;
  submitted_at?: string | null;
};

export type PublishedTask = {
  id: number | string;
  title: string;
  published: boolean;
};

export function normalizeTaskTitle(value: unknown): string;
export function resolvePublishedTaskId(tasks: PublishedTask[] | null | undefined, title: unknown): number | null;
export function getLeaderboardRows<T = Record<string, unknown>>(payload: unknown): T[];
export function summarizeScores(attempts: ScoreAttempt[] | null | undefined): {
  attemptCount: number;
  averageScore: number | null;
  bestScore: number | null;
  latestScore: number | null;
};
