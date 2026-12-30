export type LessonProgressRow = {
  lesson_kind: string;
  lesson_id: number;
  status: string;
  score: number | null;
  last_seen_at: string;
  completed_at: string | null;
};

export function buildLearningSummary(rows: LessonProgressRow[]) {
  const completed = rows.filter((row) => row.status === "completed");
  const bySkill: Record<string, { completed: number; scored: number; averageScore: number | null }> = {};

  for (const kind of ["vocabulary", "grammar"]) {
    const items = completed.filter((row) => row.lesson_kind === kind);
    const scored = items.filter((row) => typeof row.score === "number" && Number.isFinite(row.score));
    bySkill[kind] = {
      completed: items.length,
      scored: scored.length,
      averageScore: scored.length
        ? Math.round(scored.reduce((sum, row) => sum + Number(row.score), 0) / scored.length)
        : null,
    };
  }

  return {
    completed,
    bySkill,
    recentCompletedLessons: completed.slice(0, 12).map((row) => ({
      skill: row.lesson_kind,
      lessonId: row.lesson_id,
      score: typeof row.score === "number" && Number.isFinite(row.score) ? row.score : null,
      completedAt: row.completed_at ?? row.last_seen_at,
    })),
  };
}
