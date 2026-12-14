export type ActiveStudyTimer = { finish: () => number };

/**
 * Measures foreground study time while the learner is recently interacting
 * with the page. It deliberately stops counting hidden/idle time.
 *
 * This is evidence-backed activity time, not proof of attention or identity.
 */
export function createActiveStudyTimer(idleTimeoutMs = 180_000): ActiveStudyTimer {
  if (typeof document === "undefined" || typeof window === "undefined") return { finish: () => 0 };

  let elapsedMs = 0;
  let segmentStart = Date.now();
  let lastActivity = segmentStart;
  let visible = !document.hidden;
  let finished = false;
  let finalSeconds = 0;

  const flush = (now: number) => {
    if (visible) {
      const activeUntil = Math.min(now, lastActivity + idleTimeoutMs);
      elapsedMs += Math.max(0, activeUntil - segmentStart);
    }
    segmentStart = now;
  };
  const onActivity = () => {
    if (finished) return;
    const now = Date.now();
    flush(now);
    lastActivity = now;
    segmentStart = now;
  };
  const onVisibility = () => {
    if (finished) return;
    const now = Date.now();
    flush(now);
    visible = !document.hidden;
    lastActivity = now;
    segmentStart = now;
  };

  const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
  events.forEach(event => window.addEventListener(event, onActivity, { passive: true }));
  document.addEventListener("visibilitychange", onVisibility);

  return {
    finish: () => {
      if (finished) return finalSeconds;
      flush(Date.now());
      finished = true;
      events.forEach(event => window.removeEventListener(event, onActivity));
      document.removeEventListener("visibilitychange", onVisibility);
      finalSeconds = Math.min(7200, Math.max(0, Math.floor(elapsedMs / 1000)));
      return finalSeconds;
    },
  };
}
