import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildLearningSummary, type LessonProgressRow } from "./logic.ts";

const row = (overrides: Partial<LessonProgressRow> = {}): LessonProgressRow => ({
  lesson_kind: "grammar",
  lesson_id: 10,
  status: "completed",
  score: 80,
  last_seen_at: "2026-12-30T10:00:00.000Z",
  completed_at: "2026-12-30T10:00:00.000Z",
  ...overrides,
});

Deno.test("summary counts only completed items and averages numeric scores", () => {
  const result = buildLearningSummary([
    row({ score: 80 }),
    row({ lesson_id: 11, score: 90 }),
    row({ lesson_id: 12, status: "started", score: 10 }),
    row({ lesson_kind: "vocabulary", lesson_id: 20, score: 70 }),
  ]);
  assertEquals(result.bySkill.grammar, { completed: 2, scored: 2, averageScore: 85 });
  assertEquals(result.bySkill.vocabulary, { completed: 1, scored: 1, averageScore: 70 });
  assertEquals(result.completed.length, 3);
});

Deno.test("missing scores remain unknown, not zero", () => {
  const result = buildLearningSummary([row({ score: null })]);
  assertEquals(result.bySkill.grammar, { completed: 1, scored: 0, averageScore: null });
  assertEquals(result.recentCompletedLessons[0].score, null);
});

Deno.test("recent completed lessons are capped at twelve", () => {
  const result = buildLearningSummary(
    Array.from({ length: 15 }, (_, index) => row({ lesson_id: index + 1 })),
  );
  assertEquals(result.recentCompletedLessons.length, 12);
});
