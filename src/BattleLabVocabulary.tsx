import { useEffect, useRef } from "react";
import "./vocabulary-page.css";
import { supabaseClient } from "./lib/supabase";

type SyncedWord = {
  word: string;
  learnedAt: string | null;
  dueAt: string | null;
  intervalDays: number;
  repetitions: number;
};

const normaliseWord = (value: unknown) =>
  String(value ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");

export default function BattleLabVocabulary() {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!supabaseClient) return;
    let active = true;
    let userId = "";
    const idsByWord = new Map<string, number>();
    const synced = new Map<number, string>();
    let pending: Array<{ word: string; learnedAt?: string; dueAt?: string; repetitions?: number }> = [];
    let saving = false;
    let latestSync: SyncedWord[] = [];
    const handleFrameLoad = () => sendToFrame(latestSync);

    const sendToFrame = (words: SyncedWord[]) => {
      frameRef.current?.contentWindow?.postMessage(
        { type: "PTG_VOCAB_SYNC", userId, words },
        window.location.origin,
      );
    };

    const loadProgress = async () => {
      const { data: auth, error: authError } = await supabaseClient!.auth.getUser();
      if (authError) throw authError;
      if (!auth.user || !active) return;
      userId = auth.user.id;

      const { data: dbWords, error: wordsError } = await supabaseClient!
        .from("vocab_words")
        .select("id,word").limit(5000);
      if (wordsError) throw wordsError;
      (dbWords ?? []).forEach((row: any) => {
        const key = normaliseWord(row.word);
        if (key && Number.isSafeInteger(Number(row.id))) idsByWord.set(key, Number(row.id));
      });

      const [{ data: progress, error: progressError }, { data: queue, error: queueError }] = await Promise.all([
        supabaseClient!.from("lesson_progress")
          .select("lesson_id,completed_at")
          .eq("user_id", userId).eq("lesson_kind", "vocabulary").eq("status", "completed").limit(5000),
        supabaseClient!.from("review_queue")
          .select("item_id,due_at,interval_days,repetitions")
          .eq("user_id", userId).eq("item_type", "vocabulary").limit(5000),
      ]);
      if (progressError) throw progressError;
      if (queueError) throw queueError;
      if (!active) return;

      const wordsById = new Map((dbWords ?? []).map((row: any) => [Number(row.id), String(row.word)]));
      const queueById = new Map((queue ?? []).map((row: any) => [Number(row.item_id), row]));
      const words: SyncedWord[] = [];
      (progress ?? []).forEach((row: any) => {
        const id = Number(row.lesson_id);
        const word = wordsById.get(id);
        if (!word) return;
        const review: any = queueById.get(id);
        words.push({
          word: String(word),
          learnedAt: row.completed_at ?? null,
          dueAt: review?.due_at ?? null,
          intervalDays: Number(review?.interval_days ?? 0),
          repetitions: Number(review?.repetitions ?? 0),
        });
        synced.set(id, JSON.stringify([String(row.completed_at ?? "").slice(0, 10), String(review?.due_at ?? "").slice(0, 10), review?.repetitions ?? 0]));
      });
      latestSync = words;
      sendToFrame(words);
      void flush();
    };

    const flush = async () => {
      if (saving || !active || !userId) return;
      saving = true;
      try {
        while (pending.length && active) {
          const batch = pending;
          pending = [];
          for (const item of batch) {
            const id = idsByWord.get(normaliseWord(item.word));
            if (!id) continue;
            const learnedAt = item.learnedAt ? new Date(item.learnedAt).toISOString() : new Date().toISOString();
            const dueAt = item.dueAt ? new Date(item.dueAt + (item.dueAt.length === 10 ? "T12:00:00" : "")).toISOString() : new Date().toISOString();
            const repetitions = Math.max(0, Math.min(20, Number(item.repetitions) || 0));
            const signature = JSON.stringify([learnedAt.slice(0, 10), dueAt.slice(0, 10), repetitions]);
            if (synced.get(id) === signature) continue;
            const now = new Date().toISOString();
            const { error: progressError } = await supabaseClient!.from("lesson_progress").upsert({
              user_id: userId,
              lesson_kind: "vocabulary",
              lesson_id: id,
              status: "completed",
              score: 100,
              last_seen_at: now,
              completed_at: learnedAt,
            }, { onConflict: "user_id,lesson_kind,lesson_id" });
            if (progressError) throw progressError;
            const { error: queueError } = await supabaseClient!.from("review_queue").upsert({
              user_id: userId,
              item_type: "vocabulary",
              item_id: id,
              due_at: dueAt,
              interval_days: Math.max(0, Math.min(365, Math.round((new Date(dueAt).getTime() - Date.now()) / 86400000))),
              repetitions,
              ease_factor: 2.5,
            }, { onConflict: "user_id,item_type,item_id" });
            if (queueError) throw queueError;
            synced.set(id, signature);
          }
        }
      } catch (error) {
        console.warn("Vocabulary progress sync failed:", error);
      } finally {
        saving = false;
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type !== "PTG_VOCAB_PROGRESS" || !Array.isArray(event.data.words)) return;
      pending.push(...event.data.words.filter((item: any) => item && typeof item.word === "string"));
      void flush();
    };

    window.addEventListener("message", onMessage);
    frameRef.current?.addEventListener("load", handleFrameLoad);
    void loadProgress().catch(error => console.warn("Vocabulary progress could not be loaded:", error));
    return () => {
      active = false;
      window.removeEventListener("message", onMessage);
      frameRef.current?.removeEventListener("load", handleFrameLoad);
    };
  }, []);

  return (
    <div className="content narrow lugat-page">
      <div className="lugat-head">
        <small className="limeText">LUG‘AT · CEFR A1–C2 · IELTS</small>
        <h1>Lug‘at va so‘z boyligi</h1>
        <p className="sub">
          So‘zlarni mavzu va daraja bo‘yicha o‘rganing, talaffuzini tinglang va takrorlash bilan mustahkamlang.
        </p>
      </div>

      <div className="lugat-stage">
        <div className="lugat-loading" role="status" aria-live="polite">
          <span className="lugat-spinner" aria-hidden="true" />
          <b>Lug‘at ochilmoqda…</b>
          <small>So‘zlar bazasi birinchi ochilishda yuklanadi, bir necha soniya kuting.</small>
        </div>

        <iframe
          ref={frameRef}
          title="Lug‘at — so‘z o‘rganish"
          src="/apps/lugat.html"
          className="lugat-frame"
          loading="eager"
        />
      </div>
    </div>
  );
}
