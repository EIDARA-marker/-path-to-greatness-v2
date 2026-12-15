import { supabaseClient } from "./supabase";

export type ActiveStudyTimer = { finish: () => number };

function createUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16);
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Server-timestamped learning session with bounded heartbeats.
 * This records evidence of active learning sessions, not proof of attention.
 */
export function createActiveStudyTimer(
  idleTimeoutMs = 180_000,
  activity = "learning_practice",
): ActiveStudyTimer {
  if (typeof document === "undefined" || typeof window === "undefined") return { finish: () => 0 };

  let elapsedMs = 0;
  let segmentStart = Date.now();
  let lastActivity = segmentStart;
  let visible = !document.hidden;
  let finished = false;
  let finalSeconds = 0;
  let serverSessionId: string | null = null;
  let startPromise: Promise<void> | null = null;
  let heartbeatPromise: Promise<void> | null = null;
  let clientSessionId = createUuid();

  const flush = (now: number) => {
    if (visible) {
      const activeUntil = Math.min(now, lastActivity + idleTimeoutMs);
      elapsedMs += Math.max(0, activeUntil - segmentStart);
    }
    segmentStart = now;
  };

  const startServerSession = () => {
    if (!supabaseClient || finished || !visible || serverSessionId || startPromise) return;
    startPromise = (async () => {
      const { data, error } = await supabaseClient.rpc("start_learning_session", {
        p_activity: activity,
        p_client_session_id: clientSessionId,
      });
      if (error) throw error;
      if (!finished && data) serverSessionId = String(data);
      else if (data) await supabaseClient.rpc("end_learning_session", { p_session_id: String(data) });
    })().catch(error => {
      console.warn("Server learning session could not start", error);
    }).finally(() => {
      startPromise = null;
    });
  };

  const endServerSession = async (waitForHeartbeat = true) => {
    if (waitForHeartbeat && heartbeatPromise) await heartbeatPromise;
    if (startPromise) await startPromise;
    if (!supabaseClient || !serverSessionId) return;
    const id = serverSessionId;
    serverSessionId = null;
    clientSessionId = createUuid();
    const { error } = await supabaseClient.rpc("end_learning_session", { p_session_id: id });
    if (error) console.warn("Server learning session could not end", error);
  };

  const heartbeat = () => {
    if (heartbeatPromise) return;
    heartbeatPromise = (async () => {
      if (finished || !visible || Date.now() - lastActivity > idleTimeoutMs) {
        await endServerSession(false);
        return;
      }
      if (!serverSessionId) {
        startServerSession();
        return;
      }
      if (!supabaseClient) return;
      const { error } = await supabaseClient.rpc("heartbeat_learning_session", {
        p_session_id: serverSessionId,
      });
      if (error) console.warn("Server learning heartbeat failed", error);
    })().finally(() => {
      heartbeatPromise = null;
    });
  };

  const onActivity = () => {
    if (finished || !visible) return;
    const now = Date.now();
    flush(now);
    lastActivity = now;
    segmentStart = now;
    if (!serverSessionId) startServerSession();
  };

  const onVisibility = () => {
    if (finished) return;
    const now = Date.now();
    flush(now);
    visible = !document.hidden;
    lastActivity = now;
    segmentStart = now;
    if (visible) startServerSession();
    else void endServerSession();
  };

  const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
  events.forEach(event => window.addEventListener(event, onActivity, { passive: true }));
  document.addEventListener("visibilitychange", onVisibility);
  const heartbeatId = window.setInterval(heartbeat, 30_000);
  startServerSession();

  return {
    finish: () => {
      if (finished) return finalSeconds;
      flush(Date.now());
      finished = true;
      window.clearInterval(heartbeatId);
      events.forEach(event => window.removeEventListener(event, onActivity));
      document.removeEventListener("visibilitychange", onVisibility);
      finalSeconds = Math.min(7200, Math.max(0, Math.floor(elapsedMs / 1000)));
      void endServerSession();
      return finalSeconds;
    },
  };
}
