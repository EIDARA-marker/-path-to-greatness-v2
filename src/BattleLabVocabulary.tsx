import { useEffect, useRef } from "react";
import "./vocabulary-page.css";
import { supabaseClient } from "./lib/supabase";

type SyncedWord = {
  unitId: string;
  word: string;
  translation: string;
  example: string;
  learnedAt: string | null;
  dueAt: string | null;
  intervalDays: number;
  repetitions: number;
  wrongCount: number;
};

const normaliseWord = (value: unknown) =>
  String(value ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");

const progressKey = (unitId: string, word: string) =>
  `${unitId || "legacy"}:${normaliseWord(word)}`;

const progressSignature = (item: SyncedWord) =>
  JSON.stringify([
    item.learnedAt ? item.learnedAt.slice(0, 10) : "",
    item.dueAt ? item.dueAt.slice(0, 10) : "",
    item.repetitions,
    item.wrongCount,
    item.translation,
    item.example,
  ]);

export default function BattleLabVocabulary() {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const client = supabaseClient;
    if (!client) return;
    let active = true;
    let userId = "";
    let generation = 0;
    let authEventSeen = false;
    const synced = new Map<string, string>();
    let pending: SyncedWord[] = [];
    const pendingDeletes = new Set<string>();
    let saving = false;
    let latestSync: SyncedWord[] = [];
    let pendingSyncSignature = "";

    const sendToFrame = (words: SyncedWord[]) => {
      frameRef.current?.contentWindow?.postMessage(
        { type: "PTG_VOCAB_SYNC", userId, words },
        window.location.origin,
      );
    };
    const handleFrameLoad = () => sendToFrame(latestSync);

    const flush = async () => {
      if (saving || !active || !userId || userId === "guest") return;
      saving = true;
      const targetUserId = userId;
      const targetGeneration = generation;
      try {
        while ((pending.length || pendingDeletes.size) && active && generation === targetGeneration && userId === targetUserId) {
          for (const sourceId of [...pendingDeletes]) {
            if (generation !== targetGeneration || userId !== targetUserId) break;
            const { error } = await client.from("learning_review_items").delete()
              .eq("user_id", targetUserId).eq("skill", "vocabulary").eq("source_id", sourceId);
            if (error) throw error;
            if (generation !== targetGeneration || userId !== targetUserId) break;
            pendingDeletes.delete(sourceId);
            synced.delete(sourceId);
          }
          if (generation !== targetGeneration || userId !== targetUserId) break;
          const batch = pending;
          pending = [];
          for (let index = 0; index < batch.length; index += 1) {
            if (generation !== targetGeneration || userId !== targetUserId) break;
            const item = batch[index];
            if (!item.word.trim()) continue;
            const sourceId = progressKey(item.unitId, item.word);
            if (pendingDeletes.has(sourceId)) continue;
            const signature = progressSignature(item);
            if (synced.get(sourceId) === signature) continue;
            const dueAt = item.dueAt
              ? new Date(item.dueAt + (item.dueAt.length === 10 ? "T12:00:00" : "")).toISOString()
              : new Date().toISOString();
            const learnedAt = item.learnedAt
              ? new Date(item.learnedAt + (item.learnedAt.length === 10 ? "T12:00:00" : "")).toISOString()
              : new Date().toISOString();
            const intervalDays = Math.max(0, Math.min(365, Math.round((new Date(dueAt).getTime() - Date.now()) / 86400000)));
            const now = new Date().toISOString();
            const { error } = await client.from("learning_review_items").upsert({
              user_id: targetUserId,
              skill: "vocabulary",
              source_id: sourceId,
              prompt: item.word.trim(),
              answer: item.translation,
              explanation: item.example,
              metadata: {
                unitId: item.unitId,
                learnedAt,
                wrongCount: Math.max(0, Number(item.wrongCount) || 0),
              },
              due_at: dueAt,
              interval_days: intervalDays,
              repetitions: Math.max(0, Math.min(20, Number(item.repetitions) || 0)),
              ease_factor: 2.5,
              resolved_at: null,
              updated_at: now,
            }, { onConflict: "user_id,skill,source_id" });
            if (error) {
              if (generation === targetGeneration && userId === targetUserId) pending = [...batch.slice(index), ...pending];
              throw error;
            }
            if (generation === targetGeneration && userId === targetUserId) synced.set(sourceId, signature);
          }
        }
        if (generation === targetGeneration && userId === targetUserId && pendingSyncSignature) {
          frameRef.current?.contentWindow?.postMessage(
            { type: "PTG_VOCAB_SYNC_ACK", userId: targetUserId, signature: pendingSyncSignature },
            window.location.origin,
          );
          pendingSyncSignature = "";
        }
      } catch (error) {
        if (generation === targetGeneration && userId === targetUserId) {
          console.warn("Vocabulary progress sync failed:", error);
        }
      } finally {
        saving = false;
        if (active && userId && userId !== "guest" && (pending.length || pendingDeletes.size)) void flush();
      }
    };

    const switchAccount = async (nextUserId: string) => {
      if (!active || !nextUserId || nextUserId === userId) return;
      generation += 1;
      const currentGeneration = generation;
      userId = nextUserId;
      pending = [];
      pendingDeletes.clear();
      synced.clear();
      latestSync = [];
      pendingSyncSignature = "";
      sendToFrame([]);
      if (nextUserId === "guest") return;
      try {
        const rows: any[] = [];
        const pageSize = 1000;
        for (let offset = 0; ; offset += pageSize) {
          const { data, error } = await client
            .from("learning_review_items")
            .select("source_id,prompt,answer,explanation,metadata,due_at,interval_days,repetitions")
            .eq("user_id", nextUserId)
            .eq("skill", "vocabulary")
            .order("source_id", { ascending: true })
            .range(offset, offset + pageSize - 1);
          if (error) throw error;
          if (!active || generation !== currentGeneration || userId !== nextUserId) return;
          rows.push(...(data ?? []));
          if ((data?.length ?? 0) < pageSize) break;
        }
        const words: SyncedWord[] = rows.map((row: any) => {
          const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
          const item: SyncedWord = {
            unitId: String(metadata.unitId ?? ""),
            word: String(row.prompt ?? ""),
            translation: String(row.answer ?? ""),
            example: String(row.explanation ?? ""),
            learnedAt: metadata.learnedAt ? String(metadata.learnedAt) : null,
            dueAt: row.due_at ?? null,
            intervalDays: Number(row.interval_days ?? 0),
            repetitions: Number(row.repetitions ?? 0),
            wrongCount: Number(metadata.wrongCount ?? 0),
          };
          synced.set(String(row.source_id), progressSignature(item));
          return item;
        });
        latestSync = words;
        sendToFrame(words);
        void flush();
      } catch (error) {
        if (active && generation === currentGeneration && userId === nextUserId) {
          console.warn("Vocabulary progress could not be loaded:", error);
        }
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type === "PTG_VOCAB_SYNC_ACK") {
        if (event.data.userId === userId && typeof event.data.signature === "string" && event.data.signature === pendingSyncSignature) {
          pendingSyncSignature = "";
        }
        return;
      }
      if (event.data?.type === "PTG_VOCAB_REMOVE") {
        if (!userId || userId === "guest" || event.data.userId !== userId) return;
        const sourceId = progressKey(String(event.data.unitId ?? ""), String(event.data.word ?? ""));
        pendingDeletes.add(sourceId);
        pending = pending.filter(item => progressKey(item.unitId, item.word) !== sourceId);
        void flush();
        return;
      }
      if (event.data?.type !== "PTG_VOCAB_PROGRESS" || !Array.isArray(event.data.words) || !userId || userId === "guest" || event.data.userId !== userId) return;
      if (typeof event.data.signature === "string") pendingSyncSignature = event.data.signature;
      pending.push(...event.data.words.filter((item: any) =>
        item && typeof item.word === "string" && typeof item.unitId === "string",
      ));
      void flush();
    };

    window.addEventListener("message", onMessage);
    frameRef.current?.addEventListener("load", handleFrameLoad);
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      authEventSeen = true;
      void switchAccount(session?.user?.id ?? "guest");
    });
    void client.auth.getUser().then(({ data, error }) => {
      if (error) throw error;
      if (!authEventSeen) void switchAccount(data.user?.id ?? "guest");
    }).catch(error => {
      if (active) console.warn("Vocabulary account could not be checked:", error);
    });

    return () => {
      active = false;
      generation += 1;
      subscription.unsubscribe();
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
