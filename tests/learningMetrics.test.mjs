import test from "node:test";
import assert from "node:assert/strict";
import {
  getLeaderboardRows,
  normalizeTaskTitle,
  resolvePublishedTaskId,
  summarizeScores,
} from "../src/lib/learningMetrics.js";

test("normalizes task titles consistently", () => {
  assert.equal(normalizeTaskTitle("  A  Message   to a Friend "), "a message to a friend");
  assert.equal(normalizeTaskTitle("Public Libraries in the Digital Age"), "public libraries in the digital age");
});

test("resolves only published tasks by normalized title", () => {
  const tasks = [
    { id: 12, title: "A Message to a Friend", published: true },
    { id: 13, title: "IELTS Task 2", published: false },
  ];
  assert.equal(resolvePublishedTaskId(tasks, " a message TO a friend "), 12);
  assert.equal(resolvePublishedTaskId(tasks, "IELTS Task 2"), null);
  assert.equal(resolvePublishedTaskId(tasks, "Unknown task"), null);
});

test("rejects missing or invalid task IDs", () => {
  assert.equal(resolvePublishedTaskId([{ id: "not-an-id", title: "Task", published: true }], "Task"), null);
  assert.equal(resolvePublishedTaskId([], "Task"), null);
  assert.equal(resolvePublishedTaskId(null, "Task"), null);
});

test("reads rows from the safe leaderboard RPC response", () => {
  const rows = [{ user_id: "u1", xp: 100 }];
  assert.deepEqual(getLeaderboardRows({ ok: true, rows }), rows);
  assert.deepEqual(getLeaderboardRows([]), []);
  assert.deepEqual(getLeaderboardRows({ rows: null }), []);
});

test("summarizes only valid scores and uses the latest timestamp", () => {
  const summary = summarizeScores([
    { score: 50, completed_at: "2026-12-01T10:00:00Z" },
    { score: 110, completed_at: "2026-12-02T10:00:00Z" },
    { score: 80, completed_at: "2026-12-03T10:00:00Z" },
    { score: -1, completed_at: "2026-12-04T10:00:00Z" },
  ]);
  assert.deepEqual(summary, {
    attemptCount: 2,
    averageScore: 65,
    bestScore: 80,
    latestScore: 80,
  });
});

test("returns an empty summary when no valid scores exist", () => {
  assert.deepEqual(summarizeScores([{ score: "bad" }]), {
    attemptCount: 0,
    averageScore: null,
    bestScore: null,
    latestScore: null,
  });
});

test("does not treat transcript-only attempts with no score as zero", () => {
  assert.deepEqual(summarizeScores([{ score: null }, { score: 75 }]), {
    attemptCount: 1,
    averageScore: 75,
    bestScore: 75,
    latestScore: 75,
  });
});
