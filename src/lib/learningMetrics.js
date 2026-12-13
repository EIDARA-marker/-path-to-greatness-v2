export function normalizeTaskTitle(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en");
}

export function resolvePublishedTaskId(tasks, title) {
  const target = normalizeTaskTitle(title);
  if (!target || !Array.isArray(tasks)) return null;

  const match = tasks.find(
    (task) => task?.published === true && normalizeTaskTitle(task.title) === target,
  );
  const id = Number(match?.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function getLeaderboardRows(payload) {
  return Array.isArray(payload?.rows) ? payload.rows : [];
}

export function summarizeScores(attempts) {
  const valid = (Array.isArray(attempts) ? attempts : [])
    .map((attempt, index) => ({
      score: attempt?.score === null || attempt?.score === undefined || attempt?.score === "" ? Number.NaN : Number(attempt.score),
      timestamp: Date.parse(attempt?.completed_at ?? attempt?.submitted_at ?? ""),
      index,
    }))
    .filter(({ score }) => Number.isFinite(score) && score >= 0 && score <= 100);

  if (!valid.length) {
    return { attemptCount: 0, averageScore: null, bestScore: null, latestScore: null };
  }

  const ordered = [...valid].sort((a, b) => {
    if (Number.isFinite(a.timestamp) && Number.isFinite(b.timestamp)) {
      return a.timestamp - b.timestamp || a.index - b.index;
    }
    return a.index - b.index;
  });
  const scores = valid.map((item) => item.score);
  return {
    attemptCount: scores.length,
    averageScore: Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length),
    bestScore: Math.max(...scores),
    latestScore: ordered[ordered.length - 1].score,
  };
}
