import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, RotateCcw, Trophy } from "lucide-react";
import { supabaseClient } from "./lib/supabase";

type Question = { id: number; level: string; question: string; options: string[] };
type Scores = Record<string, number>;
const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const NAMES: Record<string, string> = { A1: "Beginner", A2: "Pre-Intermediate", B1: "Intermediate", B2: "Upper-Intermediate", C1: "Advanced", C2: "Proficiency" };

export default function LevelTest({ onBack, onDone }: { onBack?: () => void; onDone?: (level: string) => void | Promise<void> }) {
  const [sessionId, setSessionId] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [step, setStep] = useState(0);
  const [scores, setScores] = useState<Scores>({});
  const [result, setResult] = useState("A1");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingPlacement, setSavingPlacement] = useState(false);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");

  const startTest = useCallback(async () => {
    if (!supabaseClient) { setError("Tizimga ulanish sozlanmagan."); setLoading(false); return; }
    setLoading(true); setError(""); setDone(false); setAnswers({}); setScores({}); setStep(0); setSessionId("");
    try {
      const { data, error: invokeError } = await supabaseClient.functions.invoke("grammar-placement-test", { body: { action: "start" } });
      if (invokeError) throw invokeError;
      if (!data?.session_id || !Array.isArray(data.questions) || data.questions.length !== 30) throw new Error("Server to‘liq test savollarini qaytarmadi.");
      setSessionId(String(data.session_id));
      setQuestions(data.questions);
    } catch (e: any) {
      setError(e?.message || "Daraja testini boshlashda xatolik.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void startTest(); }, [startTest]);

  const submitTest = async () => {
    if (!supabaseClient || !sessionId || submitting || Object.keys(answers).length !== 30) return;
    setSubmitting(true); setError("");
    try {
      const { data, error: invokeError } = await supabaseClient.functions.invoke("grammar-placement-test", { body: { action: "submit", session_id: sessionId, answers } });
      if (invokeError) throw invokeError;
      if (!data?.success || !LEVELS.includes(data.level) || !data.scores) throw new Error("Server test natijasini tasdiqlay olmadi.");
      setResult(data.level);
      setScores(data.scores);
      setDone(true);
    } catch (e: any) {
      setError(e?.message || "Javoblarni serverda tekshirib bo‘lmadi. Qayta urinib ko‘ring.");
    } finally { setSubmitting(false); }
  };

  const savePlacement = async () => {
    if (!onDone || savingPlacement) return;
    setSavingPlacement(true); setSaveError("");
    try { await onDone(result); }
    catch (e: any) { setSaveError(e?.message || "Daraja qurilmada yangilanmadi. Qayta urinib ko‘ring."); }
    finally { setSavingPlacement(false); }
  };

  if (loading) return <div className="content narrow"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><h1>Daraja testi</h1><p className="sub">Server xavfsiz test sessiyasini tayyorlamoqda…</p></div>;
  if (error && !questions.length) return <div className="content narrow"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><h1>Daraja testini ochib bo‘lmadi</h1><p role="alert" className="errorText">{error}</p><button className="lime full" onClick={() => void startTest()}>Qayta urinish ↻</button></div>;

  if (done) return (
    <div className="content narrow">
      <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button>
      <small className="limeText">DARAJA TESTI · SERVER TASDIQLAGAN NATIJA</small>
      <h1>Sizning darajangiz: {result}</h1>
      <p className="sub">{NAMES[result]} · Natija serverda hisoblandi va hisobingizga saqlandi.</p>
      <div className="word">
        <b style={{ display: "flex", alignItems: "center", gap: 6 }}><Trophy size={18}/> Daraja bo‘yicha natija</b>
        {LEVELS.map(level => <div key={level} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0" }}><span>{level} · {NAMES[level]}</span><span>{scores[level] ?? 0} / 3</span></div>)}
      </div>
      <button className="lime full" onClick={() => void savePlacement()} disabled={savingPlacement}>{savingPlacement ? "Saqlanmoqda…" : "Shu darajadan boshlash"}</button>
      {saveError && <p role="alert" className="errorText">{saveError}</p>}
      <button className="full" style={{ marginTop: 8 }} onClick={() => void startTest()}><RotateCcw size={15}/> Yangi test ishlash</button>
    </div>
  );

  const q = questions[step];
  const picked = q ? answers[q.id] : undefined;
  return (
    <div className="content narrow">
      <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button>
      <small className="limeText">DARAJA TESTI · {step + 1}/{questions.length}</small>
      <h1>Darajangizni aniqlaymiz</h1>
      <p className="sub">Har bir CEFR darajasidan 5 ta savol. Javoblar serverda tekshiriladi.</p>
      <div className="passed" style={{ height: 6, background: "#24183f", borderRadius: 6, margin: "14px 0" }}><div style={{ width: ((step + 1) / questions.length) * 100 + "%", height: "100%", background: "#a5ff32", borderRadius: 6 }}/></div>
      {q && <div className="word"><small className="purpletag">{q.level} SAVOL</small><h2>{q.question}</h2>{q.options.map((option, i) => <button key={i} className="full" onClick={() => setAnswers(current => ({ ...current, [q.id]: i }))} style={{ marginTop: 8, textAlign: "left", ...(picked === i ? { outline: "1px solid #a5ff32" } : {}) }}>{picked === i ? <CheckCircle2 size={15} style={{ marginRight: 6, verticalAlign: "middle" }}/> : null}{option}</button>)}</div>}
      {error && <p role="alert" className="errorText">{error}</p>}
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        {step > 0 && <button onClick={() => setStep(s => s - 1)} style={{ flex: 1 }}>‹ Orqaga</button>}
        {step < questions.length - 1 ? <button className="lime" style={{ flex: 2 }} disabled={picked === undefined} onClick={() => setStep(s => s + 1)}>Keyingi savol ›</button> : <button className="lime" style={{ flex: 2 }} disabled={Object.keys(answers).length !== 30 || submitting} onClick={() => void submitTest()}>{submitting ? "Server tekshirmoqda…" : "Natijani serverda tekshirish"}</button>}
      </div>
    </div>
  );
}
