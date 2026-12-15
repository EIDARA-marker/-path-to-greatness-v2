import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Headphones,
  Mic,
  PenLine,
  Play,
  RotateCcw,
  Square,
  Trophy,
  XCircle
} from "lucide-react";
import { logMistake } from "./lib/mistakes";
import "./mock-exam.css";

type Q = { q: string; options: string[]; answer: number };
type ListeningPart = { id: string; title: string; transcript: string; questions: Q[] };

const LISTENING: ListeningPart[] = [
  {
    id: "l1",
    title: "Part 1 · Booking a hotel room",
    transcript:
      "Good afternoon, Riverside Hotel, how can I help you? Hello, I would like to book a room for two nights, please. Certainly. When would you like to stay? On the twelfth and thirteenth of June. Could I ask how many people will be staying? Just two of us, my wife and I. All right. We have a double room with breakfast included for ninety dollars a night. Is there a car park? Yes, there is free parking behind the hotel, but please tell us your car number when you arrive. That sounds perfect. Could I pay on arrival? Of course, but we do ask for a card number to hold the room. I will send you a confirmation email today.",
    questions: [
      { q: "Where is the conversation taking place?", options: ["At a travel agency", "On the phone with a hotel", "At an airport desk", "In a restaurant"], answer: 1 },
      { q: "How many nights does the customer want to stay?", options: ["One night", "Two nights", "Three nights", "A week"], answer: 1 },
      { q: "What is included in the price of the room?", options: ["Breakfast", "Dinner", "Airport transfer", "A guided tour"], answer: 1 },
      { q: "What must the customer tell the hotel on arrival?", options: ["A passport number", "A car number", "A room preference", "An email address"], answer: 1 },
      { q: "How will the customer pay for the room?", options: ["On arrival", "In advance online", "By bank transfer", "With a gift card"], answer: 0 }
    ]
  },
  {
    id: "l2",
    title: "Part 2 · First day at university",
    transcript:
      "Welcome, everyone, and thank you for coming to this short orientation talk. My name is Sarah Collins and I am the student support officer. Let me start with two practical points. First, your student card is also your library card, and you will need it to enter the building after six in the evening. Please collect it from the office on the ground floor before Friday. Second, the main lecture hall has moved to the new building next to the sports centre, so please check the timetable on the noticeboard rather than the old printed guide. On Wednesday afternoon there is a free tour of the campus, which I strongly recommend, because the buildings are not easy to find in the first week. Finally, if you have any problems with your course, do not wait until the end of term: book a meeting with your personal tutor through the student portal.",
    questions: [
      { q: "What is the speaker's job?", options: ["A lecturer", "A librarian", "A student support officer", "A security guard"], answer: 2 },
      { q: "What can students do with their student card?", options: ["Enter the library in the evening", "Get free meals", "Use the sports centre for free", "Borrow a laptop"], answer: 0 },
      { q: "Where is the main lecture hall now?", options: ["In the old building", "Next to the sports centre", "On the ground floor of the office", "Near the library"], answer: 1 },
      { q: "Why does the speaker recommend the campus tour?", options: ["It is compulsory", "It is free and buildings are hard to find", "It gives extra credits", "It replaces the first lecture"], answer: 1 },
      { q: "What should students do if they have a course problem?", options: ["Wait until the end of term", "Write a letter to the director", "Book a meeting with their tutor", "Change the course immediately"], answer: 2 }
    ]
  }
];

const READING = {
  title: "Reading · The rise of urban farming",
  passage:
    "For most of the last century, food production was seen as a rural activity. Cities imported almost everything they ate, and the land inside them was used for housing, offices and roads. In the past fifteen years, however, a quiet change has taken place. Rooftops, unused car parks and narrow strips of land between apartment blocks have started to produce vegetables, herbs and even fruit.\n\nSupporters of urban farming point to several benefits. The most obvious is the reduction in transport: a tomato grown on a roof two streets away does not need to travel four hundred kilometres in a refrigerated lorry. Freshness improves as well, because produce can be picked on the morning it is sold. Many projects also create work for local residents and give young people a first experience of practical science. In some neighbourhoods, community gardens have become meeting places where people who would otherwise never speak to each other share tools, advice and, occasionally, arguments about watering duties.\n\nThe picture is not entirely positive. Critics note that urban land is expensive, and the amount of food produced on a single roof is small compared with a commercial farm. Soil on old industrial sites may contain heavy metals, so growers must test it before planting anything edible. Rooftop gardens also need strong structures and reliable water supplies, which raises costs. Perhaps the strongest criticism is that urban farming is often described as a solution to hunger, while in practice it mostly supplies restaurants and relatively wealthy customers who can pay a premium for very fresh produce.\n\nMost researchers therefore treat urban farming as a useful addition rather than a replacement for conventional agriculture. Its value lies less in the volume of food it produces than in the way it changes how city dwellers think about what they eat, how it is grown and how far it has travelled.",
  questions: [
    { q: "How was food production usually described in the last century?", options: ["As a city activity", "As a rural activity", "As an industrial process", "As a scientific experiment"], answer: 1 },
    { q: "According to the passage, what is the most obvious benefit of urban farming?", options: ["It is very profitable", "It reduces transport", "It creates new housing", "It lowers land prices"], answer: 1 },
    { q: "Why must growers test soil on old industrial sites?", options: ["To measure its temperature", "Because it may contain heavy metals", "To check the colour", "To improve its taste"], answer: 1 },
    { q: "What does the passage say about rooftop gardens?", options: ["They need no water", "They are always cheap", "They need strong structures", "They replace commercial farms"], answer: 2 },
    { q: "What is the strongest criticism mentioned?", options: ["They produce too much food", "They mainly serve wealthier customers", "They damage city roads", "They attract too many tourists"], answer: 1 },
    { q: "How do most researchers view urban farming?", options: ["As a replacement for farming", "As a useful addition", "As a waste of money", "As a temporary fashion"], answer: 1 }
  ]
};

const WRITING = {
  prompt:
    "Some people believe that university education should be free for all students, regardless of their family income. Others think students should pay at least part of the cost themselves.\n\nDiscuss both views and give your own opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience.",
  minWords: 250
};

const SPEAKING = {
  part1: ["Where do you live at the moment, and what do you like about it?", "How often do you use public transport?", "Do you prefer studying alone or with others? Why?"],
  cue: "Describe a skill you learned that was difficult at first. You should say what the skill was, how you learned it, why it was difficult and explain how you felt when you could finally do it.",
  part3: ["Why do some people find it hard to learn new skills as adults?", "Should schools teach practical skills like cooking and budgeting? Why?"]
};

const STAGES = ["intro", "listening", "reading", "writing", "speaking", "result"] as const;
type Stage = (typeof STAGES)[number];
const TOTAL_MINUTES = 150;

const clock = (total: number) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

const HISTORY_KEY = "ptg-mock-history";

type HistoryRow = { at: number; score?: number; band?: number; listening: number; reading: number; words: number };

function readHistory(): HistoryRow[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(raw) ? raw.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function writingFeedback(essay: string) {
  const words = essay.trim() ? essay.trim().split(/\s+/).length : 0;
  const paragraphs = essay.trim() ? essay.split(/\n\s*\n|\n(?=\s*[A-Z])/).filter((p) => p.trim().length > 40).length : 0;
  const linkers = ["however", "moreover", "therefore", "although", "in addition", "on the other hand", "whereas", "for example", "for instance", "consequently", "furthermore", "in conclusion"];
  const lower = essay.toLowerCase();
  const usedLinkers = linkers.filter((word) => lower.includes(word));
  const sentences = essay.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
  const avgSentence = sentences ? Math.round(words / sentences) : 0;
  const checks = [
    { ok: words >= WRITING.minWords, label: `${WRITING.minWords} so‘zdan ko‘p yozish (hozir ${words} so‘z)` },
    { ok: paragraphs >= 4, label: `4 ta mantiqiy paragraf (hozir ${paragraphs} ta)` },
    { ok: usedLinkers.length >= 3, label: `Bog‘lovchi so‘zlar (hozir ${usedLinkers.length} ta)` },
    { ok: avgSentence >= 10 && avgSentence <= 25, label: `O‘rtacha gap uzunligi 10–25 so‘z (hozir ${avgSentence})` }
  ];
  const done = checks.filter((c) => c.ok).length;
  const band = [4.5, 5.0, 5.5, 6.0, 6.5][done] ?? 6.5;
  return { words, paragraphs, checks, done, band, usedLinkers };
}

export default function MockExam({ onBack, onGoMistakes }: { onBack?: () => void; onGoMistakes?: () => void }) {
  const [stage, setStage] = useState<Stage>("intro");
  const [seconds, setSeconds] = useState(TOTAL_MINUTES * 60);
  const [lAnswers, setLAnswers] = useState<Record<string, number>>({});
  const [rAnswers, setRAnswers] = useState<Record<number, number>>({});
  const [essay, setEssay] = useState("");
  const [speaking, setSpeaking] = useState<string[]>(["", "", "", "", "", ""]);
  const [playing, setPlaying] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const savedRef = useRef(false);

  useEffect(() => {
    setHistory(readHistory());
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const running = stage !== "intro" && stage !== "result" && stage !== "speaking";

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSeconds((value) => {
        if (value <= 1) {
          setStage("result");
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running]);

  const listeningScore = LISTENING.reduce(
    (sum, part) => sum + part.questions.filter((q, i) => lAnswers[`${part.id}-${i}`] === q.answer).length,
    0
  );
  const listeningTotal = LISTENING.reduce((sum, part) => sum + part.questions.length, 0);
  const readingScore = READING.questions.filter((q, i) => rAnswers[i] === q.answer).length;
  const writing = useMemo(() => writingFeedback(essay), [essay]);
  const objectivePercent = Math.round(((listeningScore + readingScore) / (listeningTotal + READING.questions.length)) * 100);


  useEffect(() => {
    if (stage !== "result" || savedRef.current) return;
    savedRef.current = true;
    LISTENING.forEach((part) =>
      part.questions.forEach((q, i) => {
        const picked = lAnswers[`${part.id}-${i}`];
        if (picked === q.answer) return;
        logMistake({
          source: "Mock imtihon · Listening",
          level: "IELTS",
          question: q.q,
          options: q.options,
          answer: q.options[q.answer],
          picked: typeof picked === "number" ? q.options[picked] : undefined,
          explanationUz: part.title
        });
      })
    );
    READING.questions.forEach((q, i) => {
      const picked = rAnswers[i];
      if (picked === q.answer) return;
      logMistake({
        source: "Mock imtihon · Reading",
        level: "IELTS",
        question: q.q,
        options: q.options,
        answer: q.options[q.answer],
        picked: typeof picked === "number" ? q.options[picked] : undefined,
        explanationUz: READING.title
      });
    });
    try {
      const row: HistoryRow = { at: Date.now(), score: objectivePercent, listening: listeningScore, reading: readingScore, words: writing.words };
      const next = [row, ...readHistory()].slice(0, 8);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setHistory(next);
      localStorage.setItem("ptg-mock-speaking", JSON.stringify(speaking));
    } catch {}
  }, [stage, objectivePercent, listeningScore, readingScore, writing.words, lAnswers, rAnswers, speaking]);

  const play = (part: ListeningPart) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (playing === part.id) {
      setPlaying(null);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(part.transcript);
    utterance.lang = "en-GB";
    utterance.rate = 0.95;
    utterance.onend = () => setPlaying(null);
    utterance.onerror = () => setPlaying(null);
    setPlaying(part.id);
    window.speechSynthesis.speak(utterance);
  };

  const stopAudio = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setPlaying(null);
  };

  const restart = () => {
    stopAudio();
    savedRef.current = false;
    setStage("intro");
    setSeconds(TOTAL_MINUTES * 60);
    setLAnswers({});
    setRAnswers({});
    setEssay("");
    setSpeaking(["", "", "", "", "", ""]);
  };

  const goBack = () => {
    stopAudio();
    onBack?.();
  };

  const stepIndex = STAGES.indexOf(stage);

  const steps = (
    <div className="mx-steps">
      {["Listening", "Reading", "Writing", "Speaking", "Natija"].map((label, i) => (
        <div key={label} className={"mx-step" + (i + 1 === stepIndex ? " on" : i + 1 < stepIndex ? " done" : "")}>
          {label}
        </div>
      ))}
    </div>
  );

  if (stage === "intro") {
    return (
      <div className="mx-wrap">
        <button className="back" onClick={goBack}>
          <ArrowLeft size={16} /> Bosh sahifa
        </button>
        <small className="limeText">IELTS · QISQA MOCK SINOV</small>
        <h1>To‘liq imtihon simulyatori</h1>
        <p className="sub">
          IELTS bo‘limlari formatida mashq. Bu hozircha qisqartirilgan namuna; to‘liq rasmiy formatdagi savollar banki bilan teng emas.
        </p>
        <div className="mx-card">
          <h2>{TOTAL_MINUTES} daqiqa · 3 vaqtli qism</h2>
          <p>
            Listening, Reading va Writing uchun umumiy 150 daqiqalik mashq vaqti. Speaking alohida 11–14 daqiqalik bosqich bo‘lib, umumiy taymerga kirmaydi. Hozirgi savollar soni to‘liq IELTS testidan kam.
          </p>
          <div className="mx-grid2">
            <div className="mx-kpi">
              <small>LISTENING</small>
              <b>{listeningTotal} savol</b>
            </div>
            <div className="mx-kpi">
              <small>READING</small>
              <b>{READING.questions.length} savol</b>
            </div>
            <div className="mx-kpi">
              <small>WRITING</small>
              <b>{WRITING.minWords}+ so‘z</b>
            </div>
            <div className="mx-kpi">
              <small>SPEAKING</small>
              <b>5 prompt</b>
            </div>
          </div>
          <div className="mx-warn">
            <AlertTriangle size={16} />
            <span>
              Bu — mashq simulyatori. Rasmiy IELTS natijasi emas; band faqat to‘g‘ri javoblar foizidan hisoblanadi.
              Natija rasmiy IELTS bandi emas. Hozircha faqat mavjud Listening/Reading savollarining foizi va Writing tuzilish ro‘yxati ko‘rsatiladi.
            </span>
          </div>
          <div className="mx-actions">
            <button
              className="lime"
              onClick={() => {
                savedRef.current = false;
                setStage("listening");
                setSeconds(TOTAL_MINUTES * 60);
              }}
            >
              Imtihonni boshlash
            </button>
            <button onClick={() => onGoMistakes?.()}>Xatolar daftari</button>
          </div>
        </div>
        {history.length > 0 && (
          <div className="mx-card">
            <h2>Oxirgi urinishlar</h2>
            <div className="mx-list" style={{ marginTop: 12 }}>
              {history.map((row) => (
                <div className="mx-row" key={row.at}>
                  <small>{new Date(row.at).toLocaleDateString("uz-UZ")}</small>
                  <b>{typeof row.score === "number" ? `Listening + Reading: ${row.score}%` : "Oldingi taxminiy baholash"}</b>
                  <div className="mx-meta">
                    <span>Listening {row.listening}/{listeningTotal}</span>
                    <span>Reading {row.reading}/{READING.questions.length}</span>
                    <span>Writing {row.words} so‘z</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (stage === "result") {
    return (
      <div className="mx-wrap">
        <button className="back" onClick={goBack}>
          <ArrowLeft size={16} /> Bosh sahifa
        </button>
        <small className="limeText">NATIJA · MASHQ KO‘RSATKICHI</small>
        <h1>Mashq yakunlandi</h1>
        <div className="mx-card">
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <Trophy size={30} color="#a5ff32" />
            <div>
              <small style={{ letterSpacing: "0.08em", color: "#8a82a8" }}>LISTENING + READING</small>
              <div className="mx-band">{objectivePercent}%</div>
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <p>
                Bu foiz faqat ushbu qisqartirilgan savollar to‘plamiga tegishli; IELTS bandiga aylantirilmaydi. Writing bo‘yicha faqat quyidagi texnik tekshiruvlar beriladi.
              </p>
            </div>
          </div>
          <div className="mx-grid2">
            <div className="mx-kpi">
              <small>LISTENING</small>
              <b>{listeningScore}/{listeningTotal}</b>
            </div>
            <div className="mx-kpi">
              <small>READING</small>
              <b>{readingScore}/{READING.questions.length}</b>
            </div>
            <div className="mx-kpi">
              <small>WRITING</small>
              <b>{writing.words} so‘z</b>
            </div>
            <div className="mx-kpi">
              <small>SARFLANGAN VAQT</small>
              <b>{clock(TOTAL_MINUTES * 60 - seconds)}</b>
            </div>
          </div>
          <div className="mx-actions">
            <button className="lime" onClick={() => onGoMistakes?.()}>
              Xatolar daftarini ochish
            </button>
            <button onClick={restart}>
              <RotateCcw size={15} /> Qaytadan
            </button>
          </div>
        </div>

        <div className="mx-card">
          <h2>Writing tekshiruvi</h2>
          <p>Yozuv tuzilishi: <b>{writing.done}/4</b> oddiy tekshiruv mezoni. Bu IELTS Writing band bahosi emas.</p>
          <div style={{ marginTop: 10 }}>
            {writing.checks.map((item) => (
              <div className="mx-check" key={item.label}>
                <span className="dot" style={{ color: item.ok ? "#a5ff32" : "#ffb4b4" }}>
                  {item.ok ? "✓" : "×"}
                </span>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
          {writing.usedLinkers.length > 0 && (
            <div className="mx-meta">
              <span>Ishlatilgan bog‘lovchilar: {writing.usedLinkers.slice(0, 6).join(", ")}</span>
            </div>
          )}
        </div>

        <div className="mx-card">
          <h2>Javoblar tahlili</h2>
          <div className="mx-list" style={{ marginTop: 12 }}>
            {LISTENING.flatMap((part) =>
              part.questions.map((q, i) => {
                const picked = lAnswers[`${part.id}-${i}`];
                const ok = picked === q.answer;
                return (
                  <div className="mx-row" key={`${part.id}-${i}`}>
                    <small>LISTENING · {part.title}</small>
                    <b style={{ fontSize: 13.5 }}>{q.q}</b>
                    <div className="mx-meta" style={{ color: ok ? "#a5ff32" : "#ffb4b4" }}>
                      {ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      <span>Sizning javob: {typeof picked === "number" ? q.options[picked] : "belgilanmagan"}</span>
                    </div>
                    {!ok && <div className="mx-meta"><span>To‘g‘ri: {q.options[q.answer]}</span></div>}
                  </div>
                );
              })
            )}
            {READING.questions.map((q, i) => {
              const picked = rAnswers[i];
              const ok = picked === q.answer;
              return (
                <div className="mx-row" key={`r-${i}`}>
                  <small>READING</small>
                  <b style={{ fontSize: 13.5 }}>{q.q}</b>
                  <div className="mx-meta" style={{ color: ok ? "#a5ff32" : "#ffb4b4" }}>
                    {ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    <span>Sizning javob: {typeof picked === "number" ? q.options[picked] : "belgilanmagan"}</span>
                  </div>
                  {!ok && <div className="mx-meta"><span>To‘g‘ri: {q.options[q.answer]}</span></div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-wrap">
      <div className="mx-top">
        <button className="back" onClick={() => (stage === "listening" ? restart() : setStage(STAGES[stepIndex - 1]))}>
          <ArrowLeft size={16} /> {stage === "listening" ? "Bekor qilish" : "Orqaga"}
        </button>
        {stage !== "speaking" && <div className={"mx-timer" + (seconds < 300 ? " low" : "")}>
          <Clock size={15} /> {clock(seconds)}
        </div>}
      </div>
      {steps}

      {stage === "listening" && (
        <>
          <div className="mx-card">
            <h2>
              <Headphones size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Listening
            </h2>
            <p>Har bir audio bir marta tinglanadi. Tinglab bo‘lgach savollarga javob bering. Matnni ko‘rish yo‘q — imtihondagidek.</p>
          </div>
          {LISTENING.map((part) => (
            <div className="mx-card" key={part.id}>
              <h2>{part.title}</h2>
              <div className="mx-actions" style={{ marginTop: 10 }}>
                <button className="lime" onClick={() => play(part)}>
                  {playing === part.id ? <Square size={15} /> : <Play size={15} />} {playing === part.id ? "To‘xtatish" : "Audioni eshitish"}
                </button>
                {playing === part.id && <button onClick={stopAudio}>To‘xtatish</button>}
              </div>
              {part.questions.map((q, i) => (
                <div className="mx-q" key={i}>
                  <b>
                    {i + 1}. {q.q}
                  </b>
                  {q.options.map((option, j) => (
                    <button
                      key={j}
                      className={"mx-opt" + (lAnswers[`${part.id}-${i}`] === j ? " sel" : "")}
                      onClick={() => setLAnswers((prev) => ({ ...prev, [`${part.id}-${i}`]: j }))}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ))}
          <div className="mx-actions">
            <button className="lime" onClick={() => setStage("reading")}>
              Reading qismiga o‘tish
            </button>
          </div>
        </>
      )}

      {stage === "reading" && (
        <>
          <div className="mx-card">
            <h2>
              <BookOpen size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Reading
            </h2>
            <p>Matnni o‘qing va savollarga javob bering. Taxminan 20 daqiqa ajrating.</p>
            <div className="mx-passage">{READING.passage}</div>
          </div>
          <div className="mx-card">
            <h2>{READING.title}</h2>
            {READING.questions.map((q, i) => (
              <div className="mx-q" key={i}>
                <b>
                  {i + 1}. {q.q}
                </b>
                {q.options.map((option, j) => (
                  <button
                    key={j}
                    className={"mx-opt" + (rAnswers[i] === j ? " sel" : "")}
                    onClick={() => setRAnswers((prev) => ({ ...prev, [i]: j }))}
                  >
                    {option}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="mx-actions">
            <button className="lime" onClick={() => setStage("writing")}>
              Writing qismiga o‘tish
            </button>
          </div>
        </>
      )}

      {stage === "writing" && (
        <>
          <div className="mx-card">
            <h2>
              <PenLine size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Writing · Task 2
            </h2>
            <p style={{ whiteSpace: "pre-wrap" }}>{WRITING.prompt}</p>
            <div className="mx-meta">
              <span>Kamida {WRITING.minWords} so‘z</span>
              <span>Tavsiya: 35–40 daqiqa</span>
            </div>
          </div>
          <div className="mx-card">
            <textarea
              className="mx-textarea"
              value={essay}
              onChange={(event) => setEssay(event.target.value)}
              placeholder="Javobingizni shu yerga yozing. Kirish, 2 ta asosiy paragraf va xulosa."
            />
            <div className="mx-meta">
              <span>{writing.words} so‘z</span>
              <span>{writing.paragraphs} paragraf</span>
              <span>{writing.words >= WRITING.minWords ? "hajm yetarli ✓" : `${WRITING.minWords - writing.words} so‘z kam`}</span>
            </div>
          </div>
          <div className="mx-actions">
            <button className="lime" onClick={() => setStage("speaking")}>
              Speaking qismiga o‘tish
            </button>
          </div>
        </>
      )}

      {stage === "speaking" && (
        <>
          <div className="mx-card">
            <h2>
              <Mic size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Speaking
            </h2>
            <p>Speaking alohida 11–14 daqiqalik mashq sifatida bajariladi. Bu versiyada javoblar matn maydoniga yoziladi; haqiqiy audio yozuvi yoki talaffuz bahosi berilmaydi.</p>
          </div>
          <div className="mx-card">
            <h2>Part 1 · Tanish mavzular</h2>
            {SPEAKING.part1.map((question, i) => (
              <div className="mx-q" key={i}>
                <b>
                  {i + 1}. {question}
                </b>
                <textarea
                  className="mx-input"
                  value={speaking[i]}
                  onChange={(event) =>
                    setSpeaking((prev) => prev.map((value, index) => (index === i ? event.target.value : value)))
                  }
                  placeholder="Javobingiz…"
                />
              </div>
            ))}
          </div>
          <div className="mx-card">
            <h2>Part 2 · Cue card</h2>
            <p style={{ marginTop: 8 }}>{SPEAKING.cue}</p>
            <textarea
              className="mx-input"
              value={speaking[3]}
              onChange={(event) => setSpeaking((prev) => prev.map((value, index) => (index === 3 ? event.target.value : value)))}
              placeholder="1–2 daqiqalik javobingiz…"
            />
          </div>
          <div className="mx-card">
            <h2>Part 3 · Muhokama</h2>
            {SPEAKING.part3.map((question, i) => (
              <div className="mx-q" key={i}>
                <b>{question}</b>
                <textarea
                  className="mx-input"
                  value={speaking[4 + i]}
                  onChange={(event) =>
                    setSpeaking((prev) => prev.map((value, index) => (index === 4 + i ? event.target.value : value)))
                  }
                  placeholder="Javobingiz…"
                />
              </div>
            ))}
          </div>
          <div className="mx-actions">
            <button className="lime" onClick={() => setStage("result")}>
              Imtihonni yakunlash
            </button>
          </div>
        </>
      )}
    </div>
  );
}
