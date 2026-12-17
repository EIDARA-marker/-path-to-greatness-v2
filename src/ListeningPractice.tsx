import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Headphones, Pause, Play, RotateCcw, Square, Volume2, CheckCircle2 } from "lucide-react";
import { logMistake } from "./lib/mistakes";
import { supabaseClient } from "./lib/supabase";

type Question = { q: string; choices?: string[]; answer: number | string; explanationUz: string };
type Task = { id: string; level: string; title: string; transcript: string; questions: Question[]; voiceLocale?: string; guidanceUz?: string; examVariant?: string; examPart?: number };

const TASKS: Task[] = [
  {
    id: "l1",
    level: "A2",
    title: "At the bakery",
    transcript:
      "Good morning! Can I help you? Yes, please. I would like two loaves of bread and a chocolate cake. Of course. The bread is one dollar each, and the cake is six dollars. That is eight dollars in total. Here you are. Thank you very much. Have a nice day!",
    questions: [
      { q: "What does the customer buy?", choices: ["Two loaves of bread and a cake", "Three cakes and some milk", "Only a cake", "Bread and coffee"], answer: 0, explanationUz: "Matnda ikki dona non va bitta tort aytilgan." },
      { q: "How much does the bread cost each?", choices: ["Six dollars", "One dollar", "Eight dollars", "Two dollars"], answer: 1, explanationUz: "Nonning narxi bir dollardan." },
      { q: "How much does the customer pay in total?", choices: ["Six dollars", "Seven dollars", "Eight dollars", "Ten dollars"], answer: 2, explanationUz: "2 + 6 = 8 dollar." }
    ]
  },
  {
    id: "l2",
    level: "B1",
    title: "A trip to Samarkand",
    transcript:
      "Last spring my family travelled to Samarkand by train. The journey took about four hours. We stayed in a small hotel near the Registan and walked there early in the morning to avoid the crowds. The blue tiles looked even more beautiful in the sunlight. In the afternoon we visited a local market and tried fresh bread and fruit. The only problem was that we forgot to bring enough water, because the day was much hotter than we expected.",
    questions: [
      { q: "How did the family travel to Samarkand?", choices: ["By plane", "By bus", "By train", "By car"], answer: 2, explanationUz: "Ular poyezdda borgan." },
      { q: "Why did they go to the Registan early?", choices: ["To meet a friend", "To avoid the crowds", "Because it closed early", "To take a train"], answer: 1, explanationUz: "Odamlar ko'p bo'lmasligi uchun erta borgan." },
      { q: "What problem did they have?", choices: ["They lost their tickets", "They forgot enough water", "The hotel was closed", "It rained all day"], answer: 1, explanationUz: "Ular yetarli suv olishni unutgan." }
    ]
  },
  {
    id: "l3",
    level: "B1",
    title: "Library announcement",
    transcript:
      "Attention, please. The city library will be closed this Saturday for repair work. It will open again on Monday at nine o'clock in the morning. Books that are due this weekend can be returned on Monday without any fine. Students who need a quiet place to study can use the reading room at the community centre, which is open every day from ten to six. We apologise for any inconvenience.",
    questions: [
      { q: "Why will the library be closed on Saturday?", choices: ["For a holiday", "For repair work", "Because of bad weather", "For a staff meeting"], answer: 1, explanationUz: "Ta'mirlash ishlari sabab yopiladi." },
      { q: "When will the library open again?", choices: ["Saturday morning", "Sunday evening", "Monday at nine", "Tuesday at ten"], answer: 2, explanationUz: "Dushanba kuni soat to'qqizda ochiladi." },
      { q: "Where can students study?", choices: ["At the community centre", "At the train station", "At the library's garden", "At school"], answer: 0, explanationUz: "Jamoat markazidagi o'qish xonasi ishlatiladi." }
    ]
  },
  {
    id: "l4",
    level: "B2",
    title: "Job interview tips",
    transcript:
      "When you prepare for a job interview, the most common mistake is to talk only about yourself. Employers want to know how you can solve their problems, not just what you have studied. Before the interview, research the company and think of two or three examples where your skills made a real difference. Arrive ten minutes early, switch off your phone, and prepare one thoughtful question about the role. Finally, remember that confidence is not about being perfect; it is about being honest and calm.",
    questions: [
      { q: "What is described as the most common mistake?", choices: ["Arriving too early", "Talking only about yourself", "Asking questions", "Researching the company"], answer: 1, explanationUz: "Faqat o'zi haqida gapirish eng ko'p uchraydigan xato." },
      { q: "What should candidates do before the interview?", choices: ["Buy new clothes", "Research the company", "Call the manager", "Write a long essay"], answer: 1, explanationUz: "Kompaniyani o'rganish tavsiya etiladi." },
      { q: "According to the speaker, confidence means being…", choices: ["perfect", "loud", "honest and calm", "famous"], answer: 2, explanationUz: "Ishonch — mukammallik emas, halol va xotirjam bo'lish." }
    ]
  },
  {
    id: "l5",
    level: "B2",
    title: "Climate and cities",
    transcript:
      "More than half of the world's population now lives in cities, and that number is growing. Cities are often warmer than the countryside because concrete and asphalt store heat during the day and release it at night. This effect, known as the urban heat island, can raise temperatures by several degrees. Some cities are responding by planting trees, creating green roofs and painting buildings in light colours. These simple changes can reduce temperatures and also improve air quality.",
    questions: [
      { q: "Why are cities often warmer than the countryside?", choices: ["They have more rivers", "Building materials store heat", "They are closer to the sun", "They have fewer people"], answer: 1, explanationUz: "Beton va asfalt issiqlikni saqlaydi." },
      { q: "What is this effect called?", choices: ["The green roof", "The urban heat island", "The city breeze", "The hot season"], answer: 1, explanationUz: "Bu hodisa 'urban heat island' deb ataladi." },
      { q: "Which solution is NOT mentioned?", choices: ["Planting trees", "Green roofs", "Light-coloured buildings", "Building more factories"], answer: 3, explanationUz: "Zavodlar haqida gapirilmagan." }
    ]
  },
  {
    id: "l6",
    level: "C1",
    title: "The science of sleep",
    transcript:
      "For a long time, sleep was seen as a passive state in which the body simply rested. Modern research, however, shows that the brain remains highly active during sleep, sorting memories and clearing waste products. Adults who regularly sleep fewer than six hours are more likely to experience difficulties with attention and emotional control. Interestingly, the quality of sleep appears to matter as much as the quantity. A regular routine, limited screen time before bed and a cool, dark room are among the most effective habits for improving sleep.",
    questions: [
      { q: "How was sleep traditionally described?", choices: ["As a highly active state", "As a passive state of rest", "As a form of exercise", "As a waste of time"], answer: 1, explanationUz: "Avval u passiv holat deb qaralgan." },
      { q: "What does the brain do during sleep, according to the talk?", choices: ["Stops all activity", "Sorts memories and clears waste", "Produces new languages", "Increases body temperature"], answer: 1, explanationUz: "Miya xotiralarni tartibga soladi va chiqindilarni tozalaydi." },
      { q: "Which habit is recommended for better sleep?", choices: ["Watching TV in bed", "Sleeping in a warm room", "A regular routine", "Sleeping fewer hours"], answer: 2, explanationUz: "Muntazam tartib tavsiya etiladi." }
    ]
  }
];

const LEVELS = ["All", "A2", "B1", "B2", "C1"];

function mapListeningMaterial(row: any): Task | null {
  const questions: Question[] = (Array.isArray(row.questions) ? row.questions : [])
    .map((item: any) => {
      const choices = Array.isArray(item.choices) ? item.choices.map((choice: unknown) => String(choice)) : [];
      const answer = choices.length ? Number(item.answer) : String(item.answer ?? "").trim();
      return { q: String(item.q ?? item.question ?? "").trim(), choices, answer, explanationUz: String(item.explanationUz ?? "Javob audio mazmuniga asoslanadi.") };
    })
    .filter((item: Question) => item.q && (item.choices?.length ? Number.isInteger(item.answer) && Number(item.answer) >= 0 && Number(item.answer) < item.choices.length : String(item.answer).length > 0));
  if (!row.id || !row.transcript || !questions.length) return null;
  return { id: "db-" + row.id, level: String(row.cefr_level ?? "B1"), title: String(row.title ?? "Listening practice"), transcript: String(row.transcript), questions, voiceLocale: String(row.voice_locale ?? "en-GB"), guidanceUz: String(row.guidance_uz ?? ""), examVariant: String(row.exam_variant ?? ""), examPart: Number(row.exam_part) || undefined };
}
function isCorrectAnswer(question: Question, answer: number | string | undefined): boolean {
  if (answer === undefined) return false;
  if (question.choices?.length) return Number(answer) === Number(question.answer);
  const normalise = (value: string) => value.toLowerCase().trim().replace(/[.,!?;:]/g, "").replace(/\s+/g, " ");
  return normalise(String(answer)) === normalise(String(question.answer));
}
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
  const [tasks, setTasks] = useState<Task[]>(TASKS);
  const [materialsLoading, setMaterialsLoading] = useState(true);
  const [task, setTask] = useState<Task | null>(null);
  const [answers, setAnswers] = useState<Record<number, number | string>>({});
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [notice, setNotice] = useState("");
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);


  useEffect(() => {
    let active = true;
    const loadMaterials = async () => {
      if (!supabaseClient) { setMaterialsLoading(false); return; }
      const { data, error } = await supabaseClient
        .from("listening_materials")
        .select("id,title,cefr_level,transcript,questions,voice_locale,guidance_uz,exam_variant,exam_part")
        .eq("published", true)
        .order("sort_order", { ascending: true });
      if (!active) return;
      if (error) {
        setNotice("Qo‘shimcha Listening topshiriqlarini yuklashda xatolik yuz berdi.");
      } else {
        const loaded = (data ?? []).map(mapListeningMaterial).filter((item: Task | null): item is Task => item !== null);
        setTasks([...TASKS, ...loaded]);
      }
      setMaterialsLoading(false);
    };
    void loadMaterials();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const stop = () => {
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
    window.speechSynthesis.cancel();
    const segments = speechSegments(task.transcript);
    const locale = task.voiceLocale || "en-GB";
    let index = 0;
    setNotice("");
    setPlaying(true);
    const speakNext = () => {
      if (index >= segments.length) { setPlaying(false); return; }
      const u = new SpeechSynthesisUtterance(segments[index++]);
      u.lang = locale;
      u.rate = 0.92;
      u.onend = speakNext;
      u.onerror = speakNext;
      utteranceRef.current = u;
      window.speechSynthesis.speak(u);
    };
    speakNext();
  };

  const pause = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.pause();
    setPlaying(false);
  };

  const openTask = (t: Task) => {
    stop();
    setTask(t);
    setAnswers({});
    setDone(false);
    setShowTranscript(false);
    setNotice("");
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const reset = () => {
    stop();
    setTask(null);
    setAnswers({});
    setDone(false);
    setShowTranscript(false);
    setNotice("");
  };

  const items = tasks.filter((t) => level === "All" || t.level === level);
  const score = task ? task.questions.filter((q, i) => isCorrectAnswer(q, answers[i])).length : 0;

  if (!task)
    return (
      <div className="content narrow">
        <button className="back" onClick={onBack}><ArrowLeft size={16} /> Bosh sahifa</button>
        <small className="limeText">LISTENING · CEFR</small>
        <h1>Listening — tinglab tushunish</h1>
        <p className="sub">Audio tinglang, savollarga javob bering. Har bir topshiriqda matn tabiiy ingliz tilida o‘qib beriladi.</p>
        <div className="tabs">{LEVELS.map((x) => <button key={x} className={level === x ? "sel" : ""} onClick={() => setLevel(x)}>{x === "All" ? "Barcha daraja" : x}</button>)}</div>
        <div className="cards">
          {items.map((t) => (
            <button key={t.id} onClick={() => openTask(t)}>
              <small>{t.level} · LISTENING</small>
              <h3>{t.title}</h3>
              <p>{t.questions.length} ta savol · audio ~1 daqiqa</p>
              <b>Boshlash ›</b>
            </button>
          ))}
        </div>
        {materialsLoading && <div className="notice">Qo‘shimcha Listening topshiriqlari yuklanmoqda…</div>}
        {!items.length && !materialsLoading && <div className="notice">Bu darajada topshiriq yo‘q.</div>}
      </div>
    );

  const check = () => {
    setDone(true);
    task.questions.forEach((question, i) => {
      if (isCorrectAnswer(question, answers[i])) return;
      logMistake({
        source: "Listening",
        level: task.level,
        question: question.q,
        options: question.choices ?? [],
        answer: question.choices?.length ? question.choices[Number(question.answer)] : String(question.answer),
        picked: typeof answers[i] === "number" && question.choices ? question.choices[answers[i]] : typeof answers[i] === "string" ? answers[i] : undefined,
        explanationUz: question.explanationUz
      });
    });
  };

  const passed = score === task.questions.length;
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
          <button onClick={() => setShowTranscript((v) => !v)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 12px", borderRadius: 10, background: "#24183f", border: "1px solid #4b3474" }}><Volume2 size={14} /> {showTranscript ? "Matnni yashirish" : "Matnni ko‘rish"}</button>
        </div>
        {showTranscript && <div className="example"><b>TRANSCRIPT</b><p style={{ lineHeight: 1.6 }}>{task.transcript}</p></div>}
        <div className="reading-questions" style={{ marginTop: 16 }}>
          {task.questions.map((q, i) => (
            <div key={i} className="example">
              <b>{i + 1}. {q.q}</b>
              {q.choices?.length ? q.choices.map((c, j) => (
                <button
                  key={j}
                  className="full"
                  onClick={() => !done && setAnswers((a) => ({ ...a, [i]: j }))}
                  style={{ marginTop: 6, textAlign: "left", ...(answers[i] === j ? { outline: "1px solid #a5ff32" } : {}), ...(done && Number(q.answer) === j ? { background: "#1d3a22", outline: "1px solid #4ade80" } : {}) }}
                >
                  {answers[i] === j ? "● " : ""}{c}{done && Number(q.answer) === j ? <CheckCircle2 size={15} style={{ marginLeft: 6, verticalAlign: "middle" }} /> : null}
                </button>
              )) : (
                <input
                  type="text"
                  value={typeof answers[i] === "string" ? answers[i] as string : ""}
                  disabled={done}
                  onChange={(event) => setAnswers((a) => ({ ...a, [i]: event.target.value }))}
                  placeholder="Javobingizni yozing"
                  style={{ width: "100%", marginTop: 8, padding: 12, borderRadius: 10 }}
                />
              )}
              {done && !isCorrectAnswer(q, answers[i]) && <p style={{ fontSize: 12, color: "#ffb4b4" }}>To‘g‘ri javob: {q.choices?.length ? q.choices[Number(q.answer)] : String(q.answer)}</p>}
              {done && <p style={{ fontSize: 12, color: "#bdb6d4" }}>{q.explanationUz}</p>}
            </div>
          ))}
        </div>
        {!done ? (
          <button className="lime full" disabled={Object.keys(answers).length !== task.questions.length} onClick={check}>Javoblarni tekshirish</button>
        ) : (
          <div className="notice" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <b>{passed ? "🎉 Ajoyib! Barcha javoblar to‘g‘ri." : `Natija: ${score}/${task.questions.length}`}</b>
            <button onClick={() => openTask(task)} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><RotateCcw size={14} /> Qayta urinish</button>
          </div>
        )}
      </div>
    </div>
  );
}
