import { useEffect, useMemo, useRef, useState } from "react";
import { saveLearningAttempt } from "./lib/progress";
import { createActiveStudyTimer } from "./lib/studyTimer";
import { logMistake } from "./lib/mistakes";
import { ArrowLeft, CheckCircle2, RotateCcw, Trophy, XCircle } from "lucide-react";

type Q = { level: string; q: string; options: string[]; answer: number };

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const NAMES: Record<string, string> = {
  A1: "Beginner",
  A2: "Pre-Intermediate",
  B1: "Intermediate",
  B2: "Upper-Intermediate",
  C1: "Advanced",
  C2: "Proficiency"
};

const BANK: Q[] = [
  { level: "A1", q: "She ___ a doctor.", options: ["is", "are", "am", "be"], answer: 0 },
  { level: "A1", q: "I ___ two sisters.", options: ["have", "has", "having", "am have"], answer: 0 },
  { level: "A1", q: "___ you like coffee?", options: ["Do", "Does", "Is", "Are"], answer: 0 },
  { level: "A1", q: "This is ___ bag.", options: ["my", "me", "I", "mine"], answer: 0 },
  { level: "A1", q: "There ___ a cat on the sofa.", options: ["is", "are", "have", "has"], answer: 0 },
  { level: "A1", q: "He ___ like fish.", options: ["doesn't", "don't", "isn't", "aren't"], answer: 0 },
  { level: "A1", q: "We live ___ Tashkent.", options: ["in", "on", "at", "to"], answer: 0 },
  { level: "A1", q: "The children ___ happy.", options: ["are", "is", "am", "be"], answer: 0 },

  { level: "A2", q: "Yesterday I ___ to the market.", options: ["went", "go", "gone", "going"], answer: 0 },
  { level: "A2", q: "She is ___ than her sister.", options: ["taller", "tall", "tallest", "more tall"], answer: 0 },
  { level: "A2", q: "I have lived here ___ 2019.", options: ["since", "for", "from", "at"], answer: 0 },
  { level: "A2", q: "If it rains, we ___ at home.", options: ["will stay", "stayed", "would stay", "stay"], answer: 0 },
  { level: "A2", q: "He ___ TV when I called.", options: ["was watching", "watches", "has watched", "watch"], answer: 0 },
  { level: "A2", q: "I'm looking forward to ___ you.", options: ["seeing", "see", "saw", "seen"], answer: 0 },
  { level: "A2", q: "There isn't ___ milk left.", options: ["any", "some", "many", "a"], answer: 0 },
  { level: "A2", q: "He asked me where I ___.", options: ["lived", "live", "living", "lives"], answer: 0 },

  { level: "B1", q: "By the time we arrived, the film ___.", options: ["had started", "started", "has started", "was starting"], answer: 0 },
  { level: "B1", q: "She suggested ___ a short break.", options: ["taking", "to take", "take", "took"], answer: 0 },
  { level: "B1", q: "I wish I ___ more free time.", options: ["had", "have", "will have", "am having"], answer: 0 },
  { level: "B1", q: "He is used to ___ up early.", options: ["getting", "get", "got", "gets"], answer: 0 },
  { level: "B1", q: "The report ___ by the manager yesterday.", options: ["was written", "wrote", "has written", "is writing"], answer: 0 },
  { level: "B1", q: "Unless you hurry, you ___ the train.", options: ["will miss", "missed", "would miss", "miss"], answer: 0 },
  { level: "B1", q: "Neither Tom ___ his friends were invited.", options: ["nor", "or", "and", "but"], answer: 0 },
  { level: "B1", q: "She made me ___ the truth.", options: ["tell", "to tell", "told", "telling"], answer: 0 },

  { level: "B2", q: "Had I known about the traffic, I ___ earlier.", options: ["would have left", "left", "would leave", "had left"], answer: 0 },
  { level: "B2", q: "The proposal is worth ___.", options: ["considering", "to consider", "consider", "considered"], answer: 0 },
  { level: "B2", q: "He objected to ___ treated like a child.", options: ["being", "be", "been", "be being"], answer: 0 },
  { level: "B2", q: "Only after the meeting ___ the truth.", options: ["did we learn", "we learned", "we did learn", "learned we"], answer: 0 },
  { level: "B2", q: "It's high time we ___ a decision.", options: ["made", "make", "will make", "have made"], answer: 0 },
  { level: "B2", q: "I can't help ___ that something is wrong.", options: ["feeling", "feel", "to feel", "felt"], answer: 0 },
  { level: "B2", q: "He was accused ___ stealing the money.", options: ["of", "for", "with", "about"], answer: 0 },
  { level: "B2", q: "The two theories are mutually ___.", options: ["exclusive", "excluding", "exclusion", "exclude"], answer: 0 },

  { level: "C1", q: "___ the evidence, he was released.", options: ["Given", "Giving", "Give", "Gave"], answer: 0 },
  { level: "C1", q: "The results were ___ with our predictions.", options: ["consistent", "consisting", "persistent", "constant"], answer: 0 },
  { level: "C1", q: "Hardly ___ the room when the phone rang.", options: ["had he entered", "he had entered", "did he entered", "he entered"], answer: 0 },
  { level: "C1", q: "The article ___ light on a complex issue.", options: ["sheds", "shades", "shows", "shines"], answer: 0 },
  { level: "C1", q: "Their arguments are ___ at best.", options: ["tenuous", "tenacious", "tedious", "tentative"], answer: 0 },
  { level: "C1", q: "The plan was met with ___ opposition.", options: ["vehement", "vehicular", "veiled", "vague"], answer: 0 },
  { level: "C1", q: "She has an ___ knowledge of the subject.", options: ["exhaustive", "exhausted", "exhausting", "exhaust"], answer: 0 },
  { level: "C1", q: "The policy has ___ implications for rural areas.", options: ["far-reaching", "far-fetched", "faraway", "far-sighted"], answer: 0 },

  { level: "C2", q: "His remarks were ___ to the discussion.", options: ["tangential", "tangible", "tandem", "tangent"], answer: 0 },
  { level: "C2", q: "Her prose is admired for its ___.", options: ["lucidity", "lucid", "lucidly", "lucrative"], answer: 0 },
  { level: "C2", q: "The argument is ___ and unconvincing.", options: ["specious", "spacious", "special", "spectral"], answer: 0 },
  { level: "C2", q: "The evidence was ___ and inconclusive.", options: ["circumstantial", "circumstantially", "circumstance", "circumspect"], answer: 0 },
  { level: "C2", q: "The debate descended into ___.", options: ["recrimination", "recriminate", "recriminatory", "crimination"], answer: 0 },
  { level: "C2", q: "He ___ the criticism with remarkable grace.", options: ["bore", "born", "borne", "bear"], answer: 0 },
  { level: "C2", q: "The manuscript was ___ with errors.", options: ["replete", "repletion", "replenish", "complete"], answer: 0 },
  { level: "C2", q: "His tone was ___ but firm.", options: ["conciliatory", "conciliate", "conciliation", "conciliating"], answer: 0 }
];

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const buildQuiz = (): Q[] => {
  const out: Q[] = [];
  for (const lv of LEVELS) {
    const pool = shuffle(BANK.filter((item) => item.level === lv)).slice(0, 3);
    for (const item of pool) {
      const order = shuffle(item.options.map((_, i) => i));
      out.push({
        level: item.level,
        q: item.q,
        options: order.map((i) => item.options[i]),
        answer: order.indexOf(item.answer)
      });
    }
  }
  return out;
};

export default function LevelTest({ onBack, onDone }: { onBack?: () => void; onDone?: (level: string) => void }) {
  const [seed, setSeed] = useState(0);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [done, setDone] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const attemptSavedRef = useRef(false);
  const studyTimerRef = useRef<ReturnType<typeof createActiveStudyTimer> | null>(null);
  useEffect(() => {
    studyTimerRef.current = createActiveStudyTimer(180_000,"level_test");
    return () => { studyTimerRef.current?.finish(); studyTimerRef.current = null; };
  }, []);
  const quiz = useMemo(() => buildQuiz(), [seed]);

  const stats = useMemo(() => {
    const s: Record<string, number> = {};
    LEVELS.forEach((lv) => (s[lv] = 0));
    quiz.forEach((q, i) => {
      if (answers[i] === q.answer) s[q.level] += 1;
    });
    return s;
  }, [answers, quiz]);

  const result = useMemo(() => {
    let r = "A1";
    for (const lv of LEVELS) {
      if (stats[lv] >= 2) r = lv;
      else break;
    }
    return r;
  }, [stats]);

  const restart = () => {
    studyTimerRef.current?.finish();
    studyTimerRef.current = createActiveStudyTimer(180_000,"level_test");
    attemptSavedRef.current = false;
    setSaveNotice("");
    setSeed((s) => s + 1);
    setStep(0);
    setAnswers({});
    setDone(false);
  };

  useEffect(() => {
    if (!done) return;
    quiz.forEach((item, i) => {
      const picked = answers[i];
      if (picked === undefined || picked === item.answer) return;
      logMistake({
        source: "Daraja testi",
        level: item.level,
        question: item.q,
        options: item.options,
        answer: item.options[item.answer],
        picked: item.options[picked],
        explanationUz: "To‘g‘ri javob: " + item.options[item.answer]
      });
    });
    if (!attemptSavedRef.current) {
      attemptSavedRef.current = true;
      void (async () => {
        const correctCount = quiz.filter((item, i) => answers[i] === item.answer).length;
        const durationSeconds = studyTimerRef.current?.finish() ?? 0;
        studyTimerRef.current = null;
        try {
          await saveLearningAttempt({
            skill: "grammar",
            sourceId: "placement-test",
            score: Math.round((correctCount / quiz.length) * 100),
            correctCount,
            questionCount: quiz.length,
            durationSeconds,
            response: { answers, questions: quiz.map((item, i) => ({ level: item.level, question: item.q, picked: answers[i] === undefined ? null : item.options[answers[i]], answer: item.options[item.answer] })) },
            metadata: { assessmentType: "placement_test", estimatedLevel: result, byLevel: stats },
          });
          setSaveNotice("Daraja testi natijasi profilingizga saqlandi.");
        } catch (error: any) {
          setSaveNotice("Natija serverga saqlanmadi: " + (error?.message || "xatolik"));
        }
      })();
    }
  }, [done, quiz, answers]);

  if (done) {
    return (
      <div className="content narrow">
        <button className="back" onClick={onBack}><ArrowLeft size={16} /> Bosh sahifa</button>
        <small className="limeText">DARaja TESTI · NATIJA</small>
        <h1>Sizning darajangiz: {result}</h1>
        <p className="sub">{NAMES[result]} · Darslar shu darajagacha ochildi.</p>
        {saveNotice && <div className="notice" role="status">{saveNotice}</div>}
        <div className="word">
          <b style={{ display: "flex", alignItems: "center", gap: 6 }}><Trophy size={18} /> Daraja bo‘yicha natija</b>
          {LEVELS.map((lv) => (
            <div key={lv} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", opacity: stats[lv] >= 2 ? 1 : 0.55 }}>
              <span>{lv} · {NAMES[lv]}</span>
              <span>{stats[lv]} / 3 {stats[lv] >= 2 ? "✓" : ""}</span>
            </div>
          ))}
        </div>
        <button className="lime full" onClick={() => onDone?.(result)}>Shu darajadan boshlash</button>
        <button className="full" style={{ marginTop: 8 }} onClick={restart}><RotateCcw size={15} /> Boshqa savollar bilan qayta ishlash</button>
      </div>
    );
  }

  const q = quiz[step];
  const picked = answers[step];
  const atEnd = step === quiz.length - 1;

  return (
    <div className="content narrow">
      <button className="back" onClick={onBack}><ArrowLeft size={16} /> Bosh sahifa</button>
      <small className="limeText">DARAJA TESTI · {step + 1}/{quiz.length}</small>
      <h1>Darajangizni aniqlaymiz</h1>
      <p className="sub">Har bir darajadan 3 tadan savol. Har safar savollar boshqacha bo‘ladi.</p>
      <div className="passed" style={{ height: 6, background: "#24183f", borderRadius: 6, margin: "14px 0" }}>
        <div style={{ width: ((step + 1) / quiz.length) * 100 + "%", height: "100%", background: "#a5ff32", borderRadius: 6 }} />
      </div>
      <div className="word">
        <small className="purpletag">{q.level} SAVOL</small>
        <h2>{q.q}</h2>
        {q.options.map((opt, i) => (
          <button
            key={i}
            className="full"
            onClick={() => setAnswers((a) => ({ ...a, [step]: i }))}
            style={{ marginTop: 8, textAlign: "left", ...(picked === i ? { outline: "1px solid #a5ff32" } : {}) }}
          >
            {picked === i ? <CheckCircle2 size={15} style={{ marginRight: 6, verticalAlign: "middle" }} /> : null}
            {opt}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        {step > 0 && <button onClick={() => setStep((s) => s - 1)} style={{ flex: 1 }}>‹ Orqaga</button>}
        <button
          className="lime"
          style={{ flex: 2 }}
          disabled={picked === undefined}
          onClick={() => (atEnd ? setDone(true) : setStep((s) => s + 1))}
        >
          {atEnd ? "Natijani ko‘rish" : "Keyingi savol ›"}
        </button>
      </div>
    </div>
  );
}
