import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, CheckCircle2, Clock3, RefreshCw, Trophy, XCircle } from "lucide-react";
import { supabaseClient } from "./lib/supabase";
import "./assessment.css";

type ContentType = "vocabulary" | "grammar" | "reading" | "mixed";
type Question = {
  id: number;
  content_type: string;
  cefr_level: string | null;
  prompt: string;
  choices: string[];
  question_format: string;
  points: number;
  explanation_uz: string;
  passage: string;
  passage_title: string;
};
type QuestionResult = {
  question_id: number;
  prompt: string;
  choices: string[];
  submitted_answer: string;
  correct_answer: string;
  explanation_uz: string;
  is_correct: boolean;
};
type TestResult = {
  attempt_id: number;
  content_type: string;
  cefr_level: string | null;
  correct_count: number;
  total_questions: number;
  score: number;
  duration_seconds: number;
  details: QuestionResult[];
};
type HistoryRow = {
  id: number;
  content_type: string;
  cefr_level: string | null;
  total_questions: number;
  correct_count: number;
  score: number;
  finished_at: string | null;
  duration_seconds: number;
  test_mode: string;
};

const TYPE_LABELS: Record<ContentType, string> = {
  vocabulary: "Vocabulary",
  grammar: "Grammar",
  reading: "Reading",
  mixed: "Aralash test"
};
const formatTime = (value: number) =>
  `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

export default function TestCenter({ onBack }: { onBack?: () => void }) {
  const [contentType, setContentType] = useState<ContentType>("grammar");
  const [level, setLevel] = useState("All");
  const [count, setCount] = useState(10);
  const [minutes, setMinutes] = useState(10);
  const [mode, setMode] = useState<"timed" | "practice">("timed");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<TestResult | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const startedAt = useRef<number | null>(null);
  const submittingRef = useRef(false);
  const finishRef = useRef<() => void>(() => undefined);

  const loadHistory = useCallback(async () => {
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient
      .from("quiz_attempts")
      .select("id,content_type,cefr_level,total_questions,correct_count,score,finished_at,duration_seconds,test_mode")
      .eq("status", "finished")
      .order("finished_at", { ascending: false })
      .limit(8);
    if (!error && data) setHistory(data as HistoryRow[]);
  }, []);

  useEffect(() => { void loadHistory(); }, [loadHistory]);

  const active = questions.length > 0 && result === null;

  const finish = useCallback(async () => {
    if (!active || !supabaseClient || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setNotice("");
    const elapsed = startedAt.current
      ? Math.max(0, Math.floor((Date.now() - startedAt.current) / 1000))
      : 0;
    const answerPayload = Object.fromEntries(
      Object.entries(answers).map(([id, value]) => [String(id), value])
    );
    const { data, error } = await supabaseClient.rpc("submit_assessment_attempt", {
      p_content_type: contentType,
      p_cefr_level: level === "All" ? null : level,
      p_question_ids: questions.map((question) => question.id),
      p_answers: answerPayload,
      p_duration_seconds: elapsed,
      p_test_mode: mode
    });
    if (error) {
      setNotice("Natijani saqlashda xatolik: " + error.message);
      submittingRef.current = false;
      setSubmitting(false);
      return;
    }
    setResult(data as TestResult);
    setSeconds(0);
    setSubmitting(false);
    await loadHistory();
  }, [active, answers, contentType, level, questions, mode, loadHistory]);

  finishRef.current = () => { void finish(); };

  useEffect(() => {
    if (!active || mode !== "timed") return;
    const timer = window.setInterval(() => {
      setSeconds((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, mode]);

  useEffect(() => {
    if (active && mode === "timed" && seconds === 0) finishRef.current();
  }, [active, mode, seconds]);

  const start = async () => {
    if (!supabaseClient) {
      setNotice("Supabase ulanishi topilmadi.");
      return;
    }
    setLoading(true);
    setNotice("");
    setResult(null);
    setQuestions([]);
    setAnswers({});
    submittingRef.current = false;
    const { data, error } = await supabaseClient.rpc("get_assessment_questions", {
      p_content_type: contentType,
      p_cefr_level: level === "All" ? null : level,
      p_limit: count
    });
    if (error) {
      setNotice("Savollarni yuklab bo‘lmadi: " + error.message);
      setLoading(false);
      return;
    }
    const loaded = Array.isArray(data) ? (data as Question[]) : [];
    if (!loaded.length) {
      setNotice("Bu tanlovda javob kaliti tasdiqlangan savollar hozircha yo‘q. Admin panelda savollarga javob kalitlarini qo‘shish kerak.");
      setLoading(false);
      return;
    }
    setQuestions(loaded);
    setSeconds(mode === "timed" ? minutes * 60 : 0);
    startedAt.current = Date.now();
    if (loaded.length < count) {
      setNotice(`Siz ${count} ta savol tanladingiz, lekin hozircha ${loaded.length} ta tekshirishga tayyor savol bor.`);
    }
    setLoading(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const restart = () => {
    setQuestions([]);
    setAnswers({});
    setResult(null);
    setSeconds(0);
    setNotice("");
    startedAt.current = null;
    submittingRef.current = false;
  };

  if (result) {
    return (
      <div className="assessment-wrap">
        <button className="back" onClick={restart}><ArrowLeft size={16} /> Testlar</button>
        <div className="assessment-result">
          <Trophy size={30} />
          <small>NATIJANGIZ</small>
          <div className="assessment-score">{result.score}%</div>
          <h1>{result.correct_count} / {result.total_questions} ta to‘g‘ri</h1>
          <p>{TYPE_LABELS[contentType]} · {level === "All" ? "Barcha darajalar" : level}</p>
          <div className="assessment-result-grid">
            <div><small>To‘g‘ri javob</small><b>{result.correct_count}</b></div>
            <div><small>Xato javob</small><b>{result.total_questions - result.correct_count}</b></div>
            <div><small>Sarflangan vaqt</small><b>{formatTime(result.duration_seconds)}</b></div>
          </div>
        </div>
        <section className="assessment-panel">
          <h2>Javoblar tahlili</h2>
          {result.details.map((item, index) => (
            <article className={"assessment-review " + (item.is_correct ? "correct" : "incorrect")} key={item.question_id}>
              <div className="assessment-review-head">
                {item.is_correct ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                <b>{index + 1}. {item.prompt}</b>
              </div>
              <p>Sizning javobingiz: <b>{item.submitted_answer || "Javob berilmagan"}</b></p>
              {!item.is_correct && <p>To‘g‘ri javob: <b>{item.correct_answer}</b></p>}
              {item.explanation_uz && <small>{item.explanation_uz}</small>}
            </article>
          ))}
        </section>
        <button className="assessment-primary" onClick={restart}><RefreshCw size={16} /> Yana test ishlash</button>
      </div>
    );
  }

  if (active) {
    return (
      <div className="assessment-wrap">
        <div className="assessment-top">
          <div><small>{TYPE_LABELS[contentType].toUpperCase()} · {level === "All" ? "ALL LEVELS" : level}</small><h1>Test ishlash</h1></div>
          {mode === "timed" && <div className={"assessment-clock " + (seconds < 60 ? "low" : "")}><Clock3 size={17} />{formatTime(seconds)}</div>}
        </div>
        <div className="assessment-progress"><span style={{ width: `${Object.keys(answers).length / questions.length * 100}%` }} /></div>
        {notice && <div className="notice">{notice}</div>}
        {questions.map((question, index) => {
          const choiceList = Array.isArray(question.choices) ? question.choices : [];
          const isChoice = choiceList.length > 0;
          const firstOfPassage = Boolean(question.passage) && (index === 0 || questions[index - 1].passage !== question.passage);
          return (
            <article className="assessment-question" key={question.id}>
              <div className="assessment-q-meta"><span>{index + 1} / {questions.length}</span><span>{question.cefr_level || "Mixed"} · {question.content_type}</span></div>
              {firstOfPassage && <div className="assessment-passage"><b>{question.passage_title}</b><p>{question.passage}</p></div>}
              <h3>{question.prompt}</h3>
              {isChoice ? (
                <div className="assessment-options">
                  {choiceList.map((choice, choiceIndex) => (
                    <button key={choiceIndex} className={answers[question.id] === choice ? "selected" : ""} onClick={() => setAnswers((old) => ({ ...old, [question.id]: choice }))}>
                      <span>{String.fromCharCode(65 + choiceIndex)}</span>{choice}
                    </button>
                  ))}
                </div>
              ) : (
                <input className="assessment-answer" value={answers[question.id] || ""} onChange={(event) => setAnswers((old) => ({ ...old, [question.id]: event.target.value }))} placeholder="Javobingizni yozing" />
              )}
            </article>
          );
        })}
        <div className="assessment-submit-row">
          <span>{Object.keys(answers).length} / {questions.length} javob belgilandi</span>
          <button className="assessment-primary" onClick={() => finishRef.current()} disabled={submitting}>
            {submitting ? "Tekshirilmoqda…" : "Testni yakunlash"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="assessment-wrap">
      {onBack && <button className="back" onClick={onBack}><ArrowLeft size={16} /> Bosh sahifa</button>}
      <small className="assessment-eyebrow">LVLUP · TEST CENTER</small>
      <h1>Test markazi</h1>
      <p className="assessment-sub">Savollar bazasidan test tuzing. Vaqt, daraja va savollar soni tanlanadi; javoblar serverda tekshiriladi.</p>
      <section className="assessment-panel">
        <label>Test turi
          <select value={contentType} onChange={(event) => setContentType(event.target.value as ContentType)}>
            <option value="vocabulary">Vocabulary</option>
            <option value="grammar">Grammar</option>
            <option value="reading">Reading</option>
            <option value="mixed">Aralash test</option>
          </select>
        </label>
        <label>CEFR darajasi
          <select value={level} onChange={(event) => setLevel(event.target.value)}>
            <option value="All">Barcha darajalar</option>
            {["A1","A2","B1","B2","C1","C2"].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>Savollar soni
          <select value={count} onChange={(event) => setCount(Number(event.target.value))}>
            {[5,10,15,20,30,50].map((item) => <option key={item} value={item}>{item} ta</option>)}
          </select>
        </label>
        <label>Vaqt
          <select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
            {[5,10,15,20,30,45,60].map((item) => <option key={item} value={item}>{item} daqiqa</option>)}
          </select>
        </label>
        <label>Rejim
          <select value={mode} onChange={(event) => setMode(event.target.value as "timed" | "practice")}>
            <option value="timed">Vaqt bilan</option>
            <option value="practice">Erkin mashq</option>
          </select>
        </label>
        <button className="assessment-primary" onClick={() => void start()} disabled={loading}>
          <BookOpen size={17} /> {loading ? "Savollar yuklanmoqda…" : "Testni boshlash"}
        </button>
        {notice && <div className="notice">{notice}</div>}
      </section>
      {history.length > 0 && <section className="assessment-panel">
        <h2>Oxirgi urinishlar</h2>
        <div className="assessment-history">
          {history.map((row) => <div key={row.id}>
            <span>{TYPE_LABELS[row.content_type as ContentType] || row.content_type} · {row.cefr_level || "All"}</span>
            <b>{row.score}% · {row.correct_count}/{row.total_questions}</b>
            <small>{row.finished_at ? new Date(row.finished_at).toLocaleString("uz-UZ") : "Sana ko‘rsatilmagan"} · {formatTime(row.duration_seconds || 0)}</small>
          </div>)}
        </div>
      </section>}
    </div>
  );
}
