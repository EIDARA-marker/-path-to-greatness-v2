import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Headphones, Pause, Play, RotateCcw, Square, Volume2, CheckCircle2 } from "lucide-react";
import { logMistake } from "./lib/mistakes";
import { supabaseClient } from "./lib/supabase";

type Question = { q: string; choices?: string[] };
type Task = { id: string; level: string; title: string; transcript: string; questions: Question[]; voiceLocale?: string; guidanceUz?: string; examVariant?: string; examPart?: number };
type VerifiedAnswer = { correct: boolean; answer: string; explanation_uz: string };
const LEVELS = ["All", "A2", "B1", "B2", "C1"];

function speechSegments(transcript: string): string[] {
  const pattern = /\b(Speaker\s+[A-H1-8]|Tutor|Student(?:\s+[AB])?|Customer|Assistant|Announcer|Guide|Woman|Man|A|B):\s*/g;
  const matches = Array.from(transcript.matchAll(pattern));
  if (matches.length < 2) return [transcript.trim()];
  const segments: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = (matches[i].index ?? 0) + matches[i][0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? transcript.length) : transcript.length;
    const part = transcript.slice(start, end).trim();
    if (part) segments.push(part);
  }
  return segments.length ? segments : [transcript.trim()];
}

export default function ListeningPractice({ onBack }: { onBack?: () => void }) {
  const [level, setLevel] = useState("All");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [materialsLoading, setMaterialsLoading] = useState(true);
  const [task, setTask] = useState<Task | null>(null);
  const [answers, setAnswers] = useState<Record<number, number | string>>({});
  const [verifiedAnswers, setVerifiedAnswers] = useState<Record<string, VerifiedAnswer>>({});
  const [score, setScore] = useState<{ correct: number; total: number; percent: number } | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [notice, setNotice] = useState("");
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const playbackToken = useRef(0);

  useEffect(() => {
    let active = true;
    const loadMaterials = async () => {
      if (!supabaseClient) { setNotice("Listening uchun Supabase ulanishi kerak."); setMaterialsLoading(false); return; }
      try {
        const { data, error } = await supabaseClient.functions.invoke("listening-practice", { body: { action: "list" } });
        if (error) throw error;
        if (!Array.isArray(data?.tasks)) throw new Error("Listening server noto‘g‘ri materiallar qaytardi.");
        if (active) setTasks(data.tasks as Task[]);
      } catch (error: any) {
        if (active) setNotice(error?.message ?? "Listening topshiriqlarini yuklashda xatolik yuz berdi.");
      } finally {
        if (active) setMaterialsLoading(false);
      }
    };
    void loadMaterials();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    return () => {
      playbackToken.current += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const stop = () => {
    playbackToken.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setPlaying(false);
  };

  const play = () => {
    if (!task) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setNotice("Brauzeringizda ovozli o‘qish qo‘llab-quvvatlanmaydi. Matnni o‘qib javob bering.");
      setShowTranscript(true);
      return;
    }
    if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); setPlaying(true); return; }
    window.speechSynthesis.cancel();
    const token = ++playbackToken.current;
    const segments = speechSegments(task.transcript);
    const locale = task.voiceLocale || "en-GB";
    let index = 0;
    setNotice("");
    setPlaying(true);
    const speakNext = () => {
      if (token !== playbackToken.current) return;
      if (index >= segments.length) { setPlaying(false); return; }
      const utterance = new SpeechSynthesisUtterance(segments[index++]);
      utterance.lang = locale;
      utterance.rate = 0.92;
      utterance.onend = () => { if (token === playbackToken.current) speakNext(); };
      utterance.onerror = () => { if (token === playbackToken.current) speakNext(); };
      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    };
    speakNext();
  };

  const pause = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.pause();
    setPlaying(false);
  };

  const openTask = (nextTask: Task) => {
    stop();
    setTask(nextTask);
    setAnswers({});
    setVerifiedAnswers({});
    setScore(null);
    setDone(false);
    setShowTranscript(false);
    setNotice("");
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const reset = () => {
    stop();
    setTask(null);
    setAnswers({});
    setVerifiedAnswers({});
    setScore(null);
    setDone(false);
    setShowTranscript(false);
    setNotice("");
  };

  const check = async () => {
    if (!task || submitting || !supabaseClient) return;
    setSubmitting(true);
    setNotice("");
    try {
      const { data, error } = await supabaseClient.functions.invoke("listening-practice", {
        body: { action: "submit", task_id: task.id, answers },
      });
      if (error) throw error;
      if (data?.success !== true || !Number.isInteger(data?.score?.correct) || !Number.isInteger(data?.score?.total) || !data?.answers || typeof data.answers !== "object") {
        throw new Error("Listening server noto‘g‘ri natija qaytardi.");
      }
      const verified = data.answers as Record<string, VerifiedAnswer>;
      setVerifiedAnswers(verified);
      setScore(data.score);
      setDone(true);
      setNotice("Listening javoblari serverda tekshirildi va progressga saqlandi.");
      task.questions.forEach((question, index) => {
        const result = verified[String(index)];
        if (!result || result.correct) return;
        const selected = answers[index];
        logMistake({
          source: "Listening",
          level: task.level,
          question: question.q,
          options: question.choices ?? [],
          answer: result.answer,
          picked: typeof selected === "number" && question.choices ? question.choices[selected] : String(selected ?? ""),
          explanationUz: result.explanation_uz,
        });
      });
    } catch (error: any) {
      setNotice(error?.message ?? "Listening javoblarini serverda tekshirib bo‘lmadi. Qayta urinib ko‘ring.");
    } finally {
      setSubmitting(false);
    }
  };

  const items = tasks.filter((item) => level === "All" || item.level === level);
  const scoreCorrect = score?.correct ?? 0;
  const passed = score !== null && score.correct === score.total;

  if (!task)
    return (
      <div className="content narrow">
        <button className="back" onClick={onBack}><ArrowLeft size={16} /> Bosh sahifa</button>
        <small className="limeText">LISTENING · CEFR</small>
        <h1>Listening — tinglab tushunish</h1>
        <p className="sub">Audio tinglang, savollarga javob bering. Har bir topshiriqda matn tabiiy ingliz tilida o‘qib beriladi.</p>
        <div className="tabs">{LEVELS.map((item) => <button key={item} className={level === item ? "sel" : ""} onClick={() => setLevel(item)}>{item === "All" ? "Barcha daraja" : item}</button>)}</div>
        <div className="cards">
          {items.map((item) => (
            <button key={item.id} onClick={() => openTask(item)}>
              <small>{item.level} · LISTENING</small>
              <h3>{item.title}</h3>
              <p>{item.questions.length} ta savol · audio ~1 daqiqa</p>
              <b>Boshlash ›</b>
            </button>
          ))}
        </div>
        {materialsLoading && <div className="notice">Listening topshiriqlari xavfsiz serverdan yuklanmoqda…</div>}
        {!items.length && !materialsLoading && <div className="notice">{notice || "Bu darajada topshiriq yo‘q."}</div>}
        {notice && items.length > 0 && <div className="notice">{notice}</div>}
      </div>
    );

  return (
    <div className="content narrow">
      <button className="back" onClick={reset}><ArrowLeft size={16} /> Topshiriqlar ro‘yxati</button>
      <small className="limeText">{task.level} · LISTENING</small>
      <h1>{task.title}</h1>
      {notice && <div className="notice">{notice}</div>}
      {task.guidanceUz && <p className="sub">{task.guidanceUz}</p>}
      {task.examVariant && <small className="sub">{task.examVariant === "standard" ? "IELTS" : "CEFR"} · Part {task.examPart}</small>}
      <div className="word">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <b style={{ display: "flex", alignItems: "center", gap: 6 }}><Headphones size={18} /> Audio</b>
          <button className="lime" onClick={playing ? pause : play} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? "Pauza" : "Tinglash"}
          </button>
          <button onClick={stop} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 12px", borderRadius: 10, background: "#24183f", border: "1px solid #4b3474" }}><Square size={14} /> To‘xtatish</button>
          <button onClick={() => setShowTranscript((value) => !value)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 12px", borderRadius: 10, background: "#24183f", border: "1px solid #4b3474" }}><Volume2 size={14} /> {showTranscript ? "Matnni yashirish" : "Matnni ko‘rish"}</button>
        </div>
        {showTranscript && <div className="example"><b>TRANSCRIPT</b><p style={{ lineHeight: 1.6 }}>{task.transcript}</p></div>}
        <div className="reading-questions" style={{ marginTop: 16 }}>
          {task.questions.map((question, index) => {
            const selected = answers[index];
            const verified = verifiedAnswers[String(index)];
            const correct = done && verified?.correct === true;
            const correctLabel = verified?.answer ?? "";
            return (
              <div key={index} className="example">
                <b>{index + 1}. {question.q}</b>
                {question.choices?.length ? question.choices.map((choice, choiceIndex) => (
                  <button key={choiceIndex} disabled={done} className="full" onClick={() => setAnswers((current) => ({ ...current, [index]: choiceIndex }))} style={{ marginTop: 6, textAlign: "left", ...(selected === choiceIndex ? { outline: "1px solid #a5ff32" } : {}), ...(done && correct && Number(selected) === choiceIndex ? { background: "#1d3a22", outline: "1px solid #4ade80" } : {}) }}>
                    {selected === choiceIndex ? "● " : ""}{choice}{done && correct && Number(selected) === choiceIndex ? <CheckCircle2 size={15} style={{ marginLeft: 6, verticalAlign: "middle" }} /> : null}
                  </button>
                )) : (
                  <input type="text" value={typeof selected === "string" ? selected : ""} disabled={done} onChange={(event) => setAnswers((current) => ({ ...current, [index]: event.target.value }))} placeholder="Javobingizni yozing" style={{ width: "100%", marginTop: 8, padding: 12, borderRadius: 10 }} />
                )}
                {done && !correct && <p style={{ fontSize: 12, color: "#ffb4b4" }}>To‘g‘ri javob: {correctLabel}</p>}
                {done && <p style={{ fontSize: 12, color: "#bdb6d4" }}>{verified?.explanation_uz}</p>}
              </div>
            );
          })}
        </div>
        {!done ? (
          <button className="lime full" disabled={submitting || Object.keys(answers).length !== task.questions.length || task.questions.some((question, index) => !String(answers[index] ?? "").trim())} onClick={() => void check()}>{submitting ? "Server tekshirmoqda…" : "Javoblarni tekshirish"}</button>
        ) : (
          <div className="notice" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <b>{passed ? "Ajoyib! Barcha javoblar to‘g‘ri." : `Natija: ${scoreCorrect}/${task.questions.length}`}</b>
            <p>{score?.percent ?? 0}% to‘g‘ri · Natija hisobingizga saqlandi.</p>
            <button onClick={() => openTask(task)} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><RotateCcw size={14} /> Qayta urinish</button>
          </div>
        )}
      </div>
    </div>
  );
}
