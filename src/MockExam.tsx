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
import { supabaseClient } from "./lib/supabase";
import { saveWritingSubmission, requestWritingFeedback, saveSpeakingSubmission, uploadSpeakingRecording, requestSpeakingFeedback } from "./lib/progress";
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
    "Some people believe that online learning will eventually replace traditional classroom education. To what extent do you agree or disagree?\n\nGive reasons for your answer and include relevant examples from your knowledge or experience.",
  minWords: 250
};

const SPEAKING = {
  part1: ["Where do you live at the moment, and what do you like about it?", "How often do you use public transport?", "Do you prefer studying alone or with others? Why?"],
  cue: "Describe a skill you learned that was difficult at first. You should say what the skill was, how you learned it, why it was difficult and explain how you felt when you could finally do it.",
  part3: ["Why do some people find it hard to learn new skills as adults?", "Should schools teach practical skills like cooking and budgeting? Why?"]
};

const STAGES = ["intro", "listening", "reading", "writing", "speaking", "result"] as const;
type Stage = (typeof STAGES)[number];
const IELTS_SECTION_SECONDS: Record<Stage, number> = { intro: 0, listening: 30 * 60, reading: 60 * 60, writing: 60 * 60, speaking: 13 * 60, result: 0 };
const CEFR_SECTION_SECONDS: Record<Stage, number> = { intro: 0, listening: 45 * 60, reading: 60 * 60, writing: 60 * 60, speaking: 15 * 60, result: 0 };
type ExamType = "IELTS" | "CEFR";
const sectionSeconds = (stage: Stage, examType: ExamType) => (examType === "IELTS" ? IELTS_SECTION_SECONDS : CEFR_SECTION_SECONDS)[stage];
const examDurationLabel = (examType: ExamType) => examType === "IELTS" ? "2 soat 45 daqiqa" : "2 soat 45 daqiqa yozma qism + 15 daqiqa Speaking";

const bandOf = (percent: number) => {
  if (percent >= 90) return 8.5;
  if (percent >= 82) return 8.0;
  if (percent >= 74) return 7.5;
  if (percent >= 65) return 7.0;
  if (percent >= 55) return 6.5;
  if (percent >= 45) return 6.0;
  if (percent >= 35) return 5.5;
  if (percent >= 25) return 5.0;
  if (percent >= 15) return 4.5;
  return 4.0;
};

const clock = (total: number) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

const HISTORY_KEY = "ptg-mock-history-v2";

type HistoryRow = { at: number; band: number; listening: number; reading: number; words: number };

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
  const [seconds, setSeconds] = useState(0);
  const [examType, setExamType] = useState<ExamType>("IELTS");
  const [lAnswers, setLAnswers] = useState<Record<string, number>>({});
  const [rAnswers, setRAnswers] = useState<Record<number, number>>({});
  const [essay, setEssay] = useState("");
  const [speaking, setSpeaking] = useState<string[]>(["", "", "", "", "", ""]);
  const [playing, setPlaying] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [saveNotice, setSaveNotice] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingNotice, setRecordingNotice] = useState("");
  const [writingAiFeedback, setWritingAiFeedback] = useState("");
  const [speakingAiFeedback, setSpeakingAiFeedback] = useState("");
  const [assessmentBusy, setAssessmentBusy] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  const savedRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioBlobRef = useRef<Blob | null>(null);
  const audioStartedAtRef = useRef<number | null>(null);
  const audioDurationRef = useRef(0);
  const stopRecordingResolveRef = useRef<((blob: Blob | null) => void) | null>(null);

  async function stopSpeakingRecording(): Promise<Blob | null> {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return audioBlobRef.current;
    return await new Promise<Blob | null>((resolve) => {
      stopRecordingResolveRef.current = resolve;
      recorder.stop();
    });
  }

  async function startSpeakingRecording() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setRecordingNotice("Bu brauzer audio yozishni qo‘llab-quvvatlamaydi. Matn javoblaringizni kiriting.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      audioBlobRef.current = null;
      audioDurationRef.current = 0;
      const options = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? { mimeType: "audio/webm;codecs=opus" }
        : undefined;
      const recorder = new MediaRecorder(stream, options);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        audioBlobRef.current = blob.size ? blob : null;
        audioDurationRef.current = audioStartedAtRef.current
          ? Math.max(0, Date.now() - audioStartedAtRef.current)
          : 0;
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        setRecording(false);
        setRecordingNotice(blob.size ? "Audio yozildi. Imtihonni yakunlaganingizda AI uni IELTS Speaking mezonlari bo‘yicha tahlil qiladi." : "Audio yozuvi bo‘sh chiqdi. Qayta yozib ko‘ring.");
        stopRecordingResolveRef.current?.(blob.size ? blob : null);
        stopRecordingResolveRef.current = null;
      };
      audioStartedAtRef.current = Date.now();
      recorder.start();
      setRecording(true);
      setRecordingNotice("Audio yozilmoqda. Javoblaringizni ingliz tilida ayting.");
    } catch (error: any) {
      setRecordingNotice(error?.name === "NotAllowedError"
        ? "Mikrofon ruxsati berilmadi. Matn orqali javob berishingiz mumkin."
        : "Audio yozishni boshlashda xatolik: " + (error?.message || "noma’lum xatolik"));
    }
  }

  useEffect(() => {
    setHistory(readHistory());
    let live = true;
    void (async () => {
      try {
        if (!supabaseClient) return;
        const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
        if (userError || !user) return;
        const { data, error } = await supabaseClient
          .from("exam_attempts")
          .select("submitted_at,objective_percent,section_results")
          .in("exam_type", ["ielts_practice", "cefr_practice"])
          .order("submitted_at", { ascending: false })
          .limit(8);
        if (error || !data || !live) return;
        const rows: HistoryRow[] = data.map((row: any) => ({
          at: new Date(row.submitted_at).getTime(),
          band: Number(row.objective_percent ?? 0),
          listening: Number(row.section_results?.listening?.correct ?? 0),
          reading: Number(row.section_results?.reading?.correct ?? 0),
          words: Number(row.section_results?.writing?.word_count ?? 0)
        }));
        setHistory(rows);
      } catch {}
    })();
    return () => {
      live = false;
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const running = stage !== "intro" && stage !== "result";

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSeconds((value) => Math.max(0, value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [running, stage]);

  useEffect(() => {
    if (!running || seconds > 0) return;
    const nextStage = STAGES[STAGES.indexOf(stage) + 1];
    if (nextStage && nextStage !== "result") {
      setStage(nextStage);
      setSeconds(sectionSeconds(nextStage, examType));
    } else if (stage === "speaking") {
      void stopSpeakingRecording().finally(() => {
        setStage("result");
        setSeconds(0);
      });
    } else {
      setStage("result");
      setSeconds(0);
    }
  }, [running, seconds, stage, examType]);

  const listeningScore = LISTENING.reduce(
    (sum, part) => sum + part.questions.filter((q, i) => lAnswers[`${part.id}-${i}`] === q.answer).length,
    0
  );
  const listeningTotal = LISTENING.reduce((sum, part) => sum + part.questions.length, 0);
  const readingScore = READING.questions.filter((q, i) => rAnswers[i] === q.answer).length;
  const writing = useMemo(() => writingFeedback(essay), [essay]);
  const objectivePercent = Math.round(((listeningScore + readingScore) / (listeningTotal + READING.questions.length)) * 100);
  const band = objectivePercent; // Objective percentage only; not an IELTS band or CEFR standard score.

  useEffect(() => {
    if (stage !== "result" || savedRef.current) return;
    savedRef.current = true;
    LISTENING.forEach((part) =>
      part.questions.forEach((q, i) => {
        const picked = lAnswers[`${part.id}-${i}`];
        if (picked === q.answer) return;
        logMistake({
          source: "Mock imtihon · Listening",
          level: examType,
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
      const row: HistoryRow = { at: Date.now(), band, listening: listeningScore, reading: readingScore, words: writing.words };
      const next = [row, ...readHistory()].slice(0, 8);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setHistory(next);
      localStorage.setItem("ptg-mock-speaking", JSON.stringify(speaking));
    } catch {}
    setSaveNotice("Natija hisobingizga saqlanmoqda…");
    void (async () => {
      try {
        if (!supabaseClient) {
          setSaveNotice("Natija faqat ushbu qurilmada saqlandi: hisob bazasiga ulanish yo‘q.");
          return;
        }
        const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
        if (userError) throw userError;
        if (!user) {
          setSaveNotice("Natija qurilmada saqlandi. Hisob tarixiga yozish uchun tizimga kiring.");
          return;
        }
        const elapsed = startedAtRef.current ? Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)) : 0;
        const objectiveTotal = listeningTotal + READING.questions.length;
        const { error } = await supabaseClient.from("exam_attempts").insert({
          user_id: user.id,
          exam_type: examType === "IELTS" ? "ielts_practice" : "cefr_practice",
          exam_title: `${examType} full-format practice simulation`,
          duration_seconds: elapsed,
          objective_correct: listeningScore + readingScore,
          objective_total: objectiveTotal,
          objective_percent: objectivePercent,
          section_results: {
            listening: { correct: listeningScore, total: listeningTotal, percent: Math.round(listeningScore / listeningTotal * 100) },
            reading: { correct: readingScore, total: READING.questions.length, percent: Math.round(readingScore / READING.questions.length * 100) },
            writing: { word_count: writing.words, structural_checks_passed: writing.done, structural_checks_total: 4, numeric_band: null },
            speaking: { answered_prompts: speaking.filter((answer) => answer.trim()).length, prompt_count: speaking.length, numeric_band: null },
            overall: { objective_percent: objectivePercent, official_band: null }
          },
          responses: { listening: lAnswers, reading: rAnswers, writing: essay, speaking }
        });
        if (error) throw error;
        setSaveNotice("Natija saqlandi. Writing va Speaking AI baholashi boshlanmoqda…");
        setAssessmentBusy(true);

        if (essay.trim()) {
          try {
            const writingSubmissionId = await saveWritingSubmission(9, essay);
            const feedback = await requestWritingFeedback(
              writingSubmissionId,
              WRITING.prompt,
              essay,
              "IELTS Writing Task 2"
            );
            setWritingAiFeedback(feedback);
          } catch (assessmentError: any) {
            setWritingAiFeedback("Writing AI baholashi bajarilmadi: " + (assessmentError?.message || "noma’lum xatolik"));
          }
        } else {
          setWritingAiFeedback("Writing javobi kiritilmagan — baholash amalga oshirilmadi.");
        }

        const speakingPrompts = [...SPEAKING.part1, SPEAKING.cue, ...SPEAKING.part3];
        const speakingTranscript = speakingPrompts
          .map((prompt, index) => prompt + "\n" + (speaking[index]?.trim() || "(matnli javob kiritilmagan)"))
          .join("\n\n");
        const hasSpeakingText = speaking.some((answer) => answer.trim().length > 0);
        if (hasSpeakingText || audioBlobRef.current) {
          try {
            const speakingSubmissionId = await saveSpeakingSubmission(
              null,
              "IELTS Mock Exam · Speaking",
              hasSpeakingText ? speakingTranscript : "Audio javobi yozildi; matnli transkript kiritilmagan."
            );
            let audioPath: string | undefined;
            if (audioBlobRef.current) {
              try {
                audioPath = await uploadSpeakingRecording(
                  speakingSubmissionId,
                  audioBlobRef.current,
                  audioDurationRef.current
                );
              } catch (audioError: any) {
                setRecordingNotice("Audio bazaga yuklanmadi: " + (audioError?.message || "noma’lum xatolik"));
              }
            }
            const feedback = await requestSpeakingFeedback(
              speakingSubmissionId,
              speakingPrompts.join("\n"),
              hasSpeakingText ? speakingTranscript : "No typed transcript was supplied. Assess the attached audio recording.",
              audioPath
            );
            setSpeakingAiFeedback(feedback);
          } catch (assessmentError: any) {
            setSpeakingAiFeedback("Speaking AI baholashi bajarilmadi: " + (assessmentError?.message || "noma’lum xatolik"));
          }
        } else {
          setSpeakingAiFeedback("Speaking javobi yoki audio yozuvi yuborilmagan — baholash amalga oshirilmadi.");
        }
        setAssessmentBusy(false);
        setSaveNotice("Imtihon natijasi saqlandi. AI baholash natijalari quyida ko‘rsatilgan.");
      } catch (error: any) {
        setSaveNotice("Natija qurilmada saqlandi, lekin hisob tarixiga yozilmadi: " + (error?.message || "noma’lum xatolik"));
      }
    })();
  }, [stage, band, listeningScore, readingScore, listeningTotal, objectivePercent, writing.words, writing.done, essay, lAnswers, rAnswers, speaking, examType]);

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
    setSeconds(0);
    startedAtRef.current = null;
    setSaveNotice("");
    setLAnswers({});
    setRAnswers({});
    setEssay("");
    setSpeaking(["", "", "", "", "", ""]);
    setWritingAiFeedback("");
    setSpeakingAiFeedback("");
    setAssessmentBusy(false);
    setRecordingNotice("");
    audioBlobRef.current = null;
    audioChunksRef.current = [];
    audioDurationRef.current = 0;
    if (recorderRef.current?.state === "recording") void stopSpeakingRecording();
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
        <small className="limeText">TO‘LIQ FORMATDAGI IMTIHON SIMULYATSIYASI</small>
        <h1>Imtihon turini tanlang</h1>
        <p className="sub">CEFR Multilevel yoki IELTS. Tanlovdan keyin bo‘limlar va vaqt shu imtihonning rasmiy tuzilishiga moslanadi.</p>
        <div className="mx-card">
          <div className="mx-actions" style={{ marginTop: 0, marginBottom: 16 }}>
            <button className={examType === "CEFR" ? "lime" : ""} onClick={() => setExamType("CEFR")}>CEFR Multilevel</button>
            <button className={examType === "IELTS" ? "lime" : ""} onClick={() => setExamType("IELTS")}>IELTS</button>
          </div>
          <h2>{examDurationLabel(examType)} · 4 ko‘nikma</h2>
          <p>{examType === "IELTS" ? "Listening 30 daqiqa · Reading 60 daqiqa · Writing 60 daqiqa · Speaking 11–14 daqiqa. IELTS turi foydalanuvchidan alohida so‘ralmaydi." : "Listening 45 daqiqa · Reading 60 daqiqa · Writing 60 daqiqa · Speaking taxminan 15 daqiqa. CEFR Multilevel B1–C1 darajalarini aniqlashga mo‘ljallangan."}</p>
          <div className="mx-grid2">
            <div className="mx-kpi">
              <small>LISTENING</small>
              <b>{listeningTotal}/{examType === "IELTS" ? 40 : 35} savol</b>
            </div>
            <div className="mx-kpi">
              <small>READING</small>
              <b>{READING.questions.length}/{examType === "IELTS" ? 40 : 35} savol</b>
            </div>
            <div className="mx-kpi">
              <small>WRITING</small>
              <b>1/2 topshiriq</b>
            </div>
            <div className="mx-kpi">
              <small>SPEAKING</small>
              <b>{examType === "IELTS" ? "3 qism" : "3 turdagi topshiriq"}</b>
            </div>
          </div>
          <div className="mx-warn">
            <AlertTriangle size={16} />
            <span>
              Bu simulyator rasmiy imtihon yoki sertifikat o‘rnini bosmaydi. Hozirgi modul hali to‘liq tayyor emas: Listening va Reading savollari soni yetarli emas, Writing Task 1/2 to‘liq ajratilmagan, Speaking bo‘limi esa rasmiy vaqt va topshiriqlarga to‘liq moslashtirilmagan. Listening uchun autentik audio ham kerak. Kamchiliklar bartaraf etilmaguncha to‘liq imtihon boshlash bloklanadi.
            </span>
          </div>
          <div className="mx-actions">
            <button className="lime" disabled={listeningTotal < (examType === "IELTS" ? 40 : 35) || READING.questions.length < (examType === "IELTS" ? 40 : 35)} onClick={() => {
              savedRef.current = false;
              startedAtRef.current = Date.now();
              setStage("listening");
              setSeconds(sectionSeconds("listening", examType));
            }}>Imtihonni boshlash</button>
            <span className="mx-meta">Savollar yetishmayapti: Listening {Math.max(0, (examType === "IELTS" ? 40 : 35) - listeningTotal)} ta, Reading {Math.max(0, (examType === "IELTS" ? 40 : 35) - READING.questions.length)} ta.</span>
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
                  <b>Listening + Reading: {row.band.toFixed(0)}%</b>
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
        <small className="limeText">NATIJA · TAXMINIY</small>
        <h1>Imtihon yakunlandi</h1>
        <div className="mx-card">
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <Trophy size={30} color="#a5ff32" />
            <div>
              <small style={{ letterSpacing: "0.08em", color: "#8a82a8" }}>LISTENING + READING</small>
              <div className="mx-band">{objectivePercent}%</div>
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <p>
                Listening va Reading bo‘yicha {objectivePercent}% to‘g‘ri javob. Writing uchun tuzilish tekshiruvi quyida.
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
              <b>{clock(startedAtRef.current ? Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)) : 0)}</b>
            </div>
          </div>
          {saveNotice && <p className="mx-meta">{saveNotice}</p>}
          {assessmentBusy && <p className="mx-meta">AI Writing va Speaking javoblarini mezonlar bo‘yicha tekshirmoqda…</p>}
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
          <p>Tuzilish mezonlari bajarildi: <b>{writing.done}/4</b>. Bu IELTS Writing bandi emas.</p>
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
          <h2>Writing — {examType} mezonlari bo‘yicha AI fikr-mulohazasi</h2>
          {writingAiFeedback
            ? <p style={{ whiteSpace: "pre-wrap" }}>{writingAiFeedback}</p>
            : <p>{assessmentBusy ? "Baholash davom etmoqda…" : "Writing javobi yuborilmagan yoki AI baholashi hali mavjud emas."}</p>}
        </div>

        <div className="mx-card">
          <h2>Speaking — {examType} mezonlari bo‘yicha AI fikr-mulohazasi</h2>
          {speakingAiFeedback
            ? <p style={{ whiteSpace: "pre-wrap" }}>{speakingAiFeedback}</p>
            : <p>{assessmentBusy ? "Baholash davom etmoqda…" : "Speaking javobi yuborilmagan yoki AI baholashi hali mavjud emas."}</p>}
          {recordingNotice && <p className="mx-meta">{recordingNotice}</p>}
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
        <button className="back" onClick={() => {
          if (stage === "listening") { restart(); return; }
          const previous = STAGES[stepIndex - 1];
          if (previous) { setStage(previous); setSeconds(sectionSeconds(previous, examType)); }
        }}>
          <ArrowLeft size={16} /> {stage === "listening" ? "Bekor qilish" : "Orqaga"}
        </button>
        <div className={"mx-timer" + (seconds < 300 ? " low" : "")}>
          <Clock size={15} /> {clock(seconds)}
        </div>
      </div>
      {steps}

      {stage === "listening" && (
        <>
          <div className="mx-card">
            <h2>
              <Headphones size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Listening
            </h2>
            <p>Audio brauzerning inglizcha ovozi orqali o‘qiladi; bu rasmiy IELTS audioyozuvi emas. Tinglab savollarga javob bering.</p>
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
            <button className="lime" onClick={() => { setStage("reading"); setSeconds(sectionSeconds("reading", examType)); }}>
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
            <button className="lime" onClick={() => { setStage("writing"); setSeconds(sectionSeconds("writing", examType)); }}>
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
            <button className="lime" onClick={() => { setStage("speaking"); setSeconds(sectionSeconds("speaking", examType)); }}>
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
            <p>Matnli javoblaringiz va ixtiyoriy audio yozuvingiz saqlanadi. Audio yuborsangiz, AI talaffuz va ravonlikni ham IELTS mezonlari asosida baholaydi.</p>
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
          <div className="mx-card">
            <h2>Audio orqali Speaking baholash</h2>
            <p>Audio yozuvingiz shaxsiy hisobingizga saqlanadi va AI uni Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy hamda Pronunciation mezonlari bo‘yicha tahlil qiladi. Bu rasmiy IELTS natijasi emas.</p>
            <div className="mx-actions">
              {!recording ? (
                <button className="lime" onClick={() => void startSpeakingRecording()}>
                  <Mic size={15} /> {audioBlobRef.current ? "Qayta audio yozish" : "Audio yozishni boshlash"}
                </button>
              ) : (
                <button className="lime" onClick={() => void stopSpeakingRecording()}>
                  <Square size={15} /> Audio yozishni to‘xtatish
                </button>
              )}
            </div>
            {recordingNotice && <p className="mx-meta">{recordingNotice}</p>}
          </div>
          <div className="mx-actions">
            <button className="lime" onClick={async () => { await stopSpeakingRecording(); setStage("result"); }}>
              Imtihonni yakunlash
            </button>
          </div>
        </>
      )}
    </div>
  );
}
