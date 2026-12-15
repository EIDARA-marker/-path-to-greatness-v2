import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, Clock, Headphones,
  Mic, PenLine, RotateCcw, Square, Trophy, XCircle
} from "lucide-react";
import { logMistake } from "./lib/mistakes";
import { supabaseClient } from "./lib/supabase";
import { createActiveStudyTimer } from "./lib/studyTimer";
import {
  saveWritingSubmission, requestWritingFeedback, saveSpeakingSubmission,
  uploadSpeakingRecording, requestSpeakingFeedback
} from "./lib/progress";
import "./mock-exam.css";

type Stage = "intro" | "listening" | "reading" | "writing" | "speaking" | "result";
type ExamType = "IELTS" | "CEFR";
type ExamVariant = "academic" | "general" | "multilevel";
type Question = { q: string; options: string[]; answer: number | string; type?: "mcq" | "short" | "matching" | "tfng" | "headings"; explanationUz?: string };
type AnswerValue = number | string;
const isCorrect = (picked: AnswerValue | undefined, question: Question) => typeof question.answer === "number" ? picked === question.answer : String(picked ?? "").trim().toLowerCase() === String(question.answer).trim().toLowerCase();
const answerLabel = (answer: AnswerValue | undefined, question: Question) => typeof answer === "number" ? (question.options[answer] ?? "") : String(answer ?? "belgilanmagan");
type ListeningPart = {
  id: number; title: string; transcript: string; questions: Question[];
  audio_path: string | null; audio_source: string; audioUrl: string; exam_part: number;
};
type ReadingPart = { id: number; title: string; passage: string; questions: Question[]; exam_part: number };
type WritingTask = {
  id: number; title: string; prompt: string; min_words: number; max_words: number;
  task_type: string; task_kind: string; exam_variant: string; guidance_uz?: string;
};
type SpeakingTask = {
  id: number; title: string; prompt: string; suggested_duration_seconds: number;
  follow_up_questions: string[]; exam_part: number; image_path: string | null; imageUrl: string;
};
type QuestionEntry = { key: string; question: Question; section: string; number: number };

const IELTS_SECONDS: Record<Stage, number> = {
  intro: 0, listening: 30 * 60, reading: 60 * 60, writing: 60 * 60, speaking: 13 * 60, result: 0
};
const CEFR_SECONDS: Record<Stage, number> = {
  intro: 0, listening: 45 * 60, reading: 60 * 60, writing: 60 * 60, speaking: 15 * 60, result: 0
};
const IELTS_SPEAKING = [
  { title: "Part 1 · Introduction and interview", prompt: "Where do you live? What do you like about your hometown? How often do you read? Do you prefer studying in the morning or evening? Why?" },
  { title: "Part 2 · Individual long turn", prompt: "Describe a useful skill you learned. You should say what the skill is, when and how you learned it, who helped you, and explain why it has been useful. You have 1 minute to prepare and should speak for 1–2 minutes." },
  { title: "Part 3 · Two-way discussion", prompt: "Why do some people find it difficult to learn new skills as adults? Should schools teach more practical skills? How has technology changed the way people learn? Give reasons and examples." }
];

const clock = (seconds: number) =>
  String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");

const parseQuestions = (value: any): Question[] => {
  if (!Array.isArray(value)) return [];
  return value.map((item: any) => ({
    q: String(item?.q ?? item?.prompt ?? ""),
    options: Array.isArray(item?.choices) ? item.choices.map(String) : Array.isArray(item?.options) ? item.options.map(String) : [],
    answer: typeof item?.answer === "number" ? Number(item.answer) : String(item?.answer ?? ""),
    type: String(item?.type ?? "mcq") as Question["type"],
    explanationUz: String(item?.explanationUz ?? item?.explanation_uz ?? "")
  })).filter((item: Question) => item.q && (item.type === "short" ? String(item.answer).length > 0 : item.options.length >= 2 && (typeof item.answer === "string" || Number.isInteger(item.answer))));
};

const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0;

export default function MockExam({ onBack, onGoMistakes }: { onBack?: () => void; onGoMistakes?: () => void }) {
  const [stage, setStage] = useState<Stage>("intro");
  const [examType, setExamType] = useState<ExamType>("IELTS");
  const [examVariant, setExamVariant] = useState<ExamVariant>(() => Math.random() < 0.5 ? "academic" : "general");
  const [seconds, setSeconds] = useState(0);
  const [listeningParts, setListeningParts] = useState<ListeningPart[]>([]);
  const [readingParts, setReadingParts] = useState<ReadingPart[]>([]);
  const [writingTasks, setWritingTasks] = useState<WritingTask[]>([]);
  const [cefrSpeakingTasks, setCefrSpeakingTasks] = useState<SpeakingTask[]>([]);
  const [bankLoading, setBankLoading] = useState(true);
  const [bankError, setBankError] = useState("");
  const [lAnswers, setLAnswers] = useState<Record<string, AnswerValue>>({});
  const [rAnswers, setRAnswers] = useState<Record<number, AnswerValue>>({});
  const [writingAnswers, setWritingAnswers] = useState<Record<number, string>>({});
  const [speakingAnswers, setSpeakingAnswers] = useState<string[]>(["", "", ""]);
  const [recording, setRecording] = useState(false);
  const [listeningPartIndex, setListeningPartIndex] = useState(0);
  const [audioPlays, setAudioPlays] = useState<Record<number, number>>({});
  const [previewSeconds, setPreviewSeconds] = useState(30);
  const [audioFinished, setAudioFinished] = useState(false);
  const audioRefs = useRef<Record<number, HTMLAudioElement | null>>({});
  const [recordingNotice, setRecordingNotice] = useState("");
  const [writingAiFeedback, setWritingAiFeedback] = useState("");
  const [speakingAiFeedback, setSpeakingAiFeedback] = useState("");
  const [assessmentBusy, setAssessmentBusy] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const [isFullExam, setIsFullExam] = useState(false);
  const ttsUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const studyTimerRef = useRef<ReturnType<typeof createActiveStudyTimer> | null>(null);
  useEffect(() => () => { studyTimerRef.current?.finish(); studyTimerRef.current = null; }, []);
  const savedRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioBlobRef = useRef<Blob | null>(null);
  const audioStartedAtRef = useRef<number | null>(null);
  const audioDurationRef = useRef(0);
  const stopResolveRef = useRef<((blob: Blob | null) => void) | null>(null);

  const sectionSeconds = (part: Stage) => (examType === "IELTS" ? IELTS_SECONDS : CEFR_SECONDS)[part];
  const targetQuestions = examType === "IELTS" ? 40 : 35;
  const maxAudioPlays = examType === "IELTS" ? 1 : 2;
  const currentListeningPart = listeningParts[listeningPartIndex];
  const listeningEntries = useMemo<QuestionEntry[]>(() => listeningParts.flatMap((part) =>
    part.questions.map((question, index) => ({
      key: String(part.id) + "-" + index, question, section: part.title, number: index + 1
    }))
  ), [listeningParts]);
  const readingEntries = useMemo<QuestionEntry[]>(() => readingParts.flatMap((part) =>
    part.questions.map((question, index) => ({
      key: String(part.id) + "-" + index, question, section: part.title, number: index + 1
    }))
  ), [readingParts]);
  const listeningScore = listeningEntries.filter((entry) => isCorrect(lAnswers[entry.key], entry.question)).length;
  const readingScore = readingEntries.filter((entry, index) => isCorrect(rAnswers[index], entry.question)).length;
  const listeningTotal = listeningEntries.length;
  const readingTotal = readingEntries.length;
  const readingWordCount = readingParts.reduce((total, part) => total + countWords(part.passage), 0);
  const readingTypeCount = new Set(readingEntries.map((entry) => entry.question.type ?? "mcq")).size;
  const requiredReadingWords = examType === "IELTS" ? 2100 : 1800;
  const objectiveTotal = listeningTotal + readingTotal;
  const objectiveCorrect = listeningScore + readingScore;
  const objectivePercent = objectiveTotal ? Math.round(objectiveCorrect / objectiveTotal * 100) : 0;

  const selectedWritingTasks = useMemo(() => {
    if (examType === "CEFR") {
      const task1 = writingTasks.find((task) => task.task_kind.toLowerCase().includes("task 1"));
      const task2 = writingTasks.find((task) => task.task_kind.toLowerCase().includes("task 2"));
      return [task1, task2].filter(Boolean) as WritingTask[];
    }
    const task1 = writingTasks.find((task) => task.task_kind.toLowerCase().includes(examVariant));
    const task2 = writingTasks.find((task) => task.task_kind.toLowerCase().includes("task 2"));
    return [task1, task2].filter(Boolean) as WritingTask[];
  }, [examType, examVariant, writingTasks]);

  const speakingPrompts = useMemo(() => {
    if (examType === "CEFR") return cefrSpeakingTasks.map((task) => ({ title: task.title, prompt: task.prompt, id: task.id, imageUrl: task.imageUrl }));
    return IELTS_SPEAKING.map((task, index) => ({ title: task.title, prompt: task.prompt, id: index + 1, imageUrl: "" }));
  }, [examType, cefrSpeakingTasks]);

  const requiredListeningParts = examType === "IELTS" ? 4 : 6;
  const requiredReadingParts = examType === "IELTS" ? 3 : 5;
  const practiceReady = listeningParts.length === requiredListeningParts &&
    readingParts.length === requiredReadingParts &&
    listeningTotal === targetQuestions && readingTotal === targetQuestions &&
    selectedWritingTasks.length === 2 &&
    speakingPrompts.length === (examType === "IELTS" ? 3 : 4);
  const bankReady = useMemo(() => {
    const allAudioAuthentic = listeningParts.length === requiredListeningParts &&
      listeningParts.every((part) => Boolean(part.audio_path && part.audioUrl && part.audio_source === "authentic_recording"));
    const readingLengthReady = readingWordCount >= requiredReadingWords;
    const questionTypesReady = examType === "IELTS" ? readingTypeCount >= 3 : readingTypeCount >= 4;
    const speakingImagesReady = examType === "IELTS" || cefrSpeakingTasks.filter((task) => task.exam_part === 2 || task.exam_part === 3).every((task) => Boolean(task.image_path && task.imageUrl));
    return practiceReady && readingLengthReady && questionTypesReady && allAudioAuthentic && speakingImagesReady;
  }, [examType, listeningParts, readingParts, listeningTotal, readingTotal, targetQuestions, practiceReady, cefrSpeakingTasks, readingWordCount, requiredReadingWords, readingTypeCount]);

  useEffect(() => {
    let live = true;
    setBankLoading(true);
    setBankError("");
    void (async () => {
      if (!supabaseClient) {
        if (live) { setBankError("Supabase ulanishi sozlanmagan."); setBankLoading(false); }
        return;
      }
      try {
        const listeningVariant = examType === "IELTS" ? "standard" : "multilevel";
        const readingVariant = examType === "IELTS" ? examVariant : "multilevel";
        const [lRes, rRes, wRes, sRes] = await Promise.all([
          supabaseClient.from("listening_materials")
            .select("id,title,transcript,questions,audio_path,audio_source,exam_part")
            .eq("published", true).eq("is_exam_material", true).eq("exam_variant", listeningVariant)
            .order("exam_part", { ascending: true }),
          supabaseClient.from("reading_materials")
            .select("id,title,passage,questions,exam_part")
            .eq("published", true).eq("is_exam_material", true).eq("exam_variant", readingVariant)
            .order("exam_part", { ascending: true }),
          supabaseClient.from("writing_tasks")
            .select("id,title,prompt,min_words,max_words,task_type,task_kind,exam_variant,guidance_uz")
            .eq("published", true).eq("is_exam_material", true)
            .eq("task_type", examType === "IELTS" ? "IELTS" : "CEFR")
            .order("sort_order", { ascending: true }),
          examType === "CEFR"
            ? supabaseClient.from("speaking_prompts")
              .select("id,title,prompt,suggested_duration_seconds,follow_up_questions,exam_part,image_path")
              .eq("published", true).eq("is_exam_material", true).eq("exam_variant", "multilevel")
              .order("exam_part", { ascending: true })
            : Promise.resolve({ data: [], error: null })
        ]);
        if (lRes.error) throw lRes.error;
        if (rRes.error) throw rRes.error;
        if (wRes.error) throw wRes.error;
        if (sRes.error) throw sRes.error;
        const lRows = (lRes.data ?? []).map((row: any) => ({
          id: Number(row.id), title: String(row.title), transcript: String(row.transcript ?? ""),
          questions: parseQuestions(row.questions), audio_path: row.audio_path ?? null,
          audio_source: String(row.audio_source ?? "pending_upload"), audioUrl: "", exam_part: Number(row.exam_part ?? 1)
        }));
        const client = supabaseClient;
        if (!client) throw new Error("Supabase ulanishi yo‘q.");
        const lWithUrls = await Promise.all(lRows.map(async (part: ListeningPart) => {
          if (!part.audio_path) return part;
          // Accept verified public source recordings as direct HTTPS URLs; private bucket paths still use signed URLs.
          if (/^https:\/\//i.test(part.audio_path)) {
            return { ...part, audioUrl: part.audio_path };
          }
          const { data, error } = await client.storage.from("exam-listening-audio").createSignedUrl(part.audio_path, 3600);
          if (error || !data?.signedUrl) return part;
          return { ...part, audioUrl: data.signedUrl };
        }));
        const rRows = (rRes.data ?? []).map((row: any) => ({
          id: Number(row.id), title: String(row.title), passage: String(row.passage ?? ""),
          questions: parseQuestions(row.questions), exam_part: Number(row.exam_part ?? 1)
        }));
        const wRows = (wRes.data ?? []).map((row: any) => ({
          id: Number(row.id), title: String(row.title), prompt: String(row.prompt),
          min_words: Number(row.min_words ?? 0), max_words: Number(row.max_words ?? 0),
          task_type: String(row.task_type), task_kind: String(row.task_kind),
          exam_variant: String(row.exam_variant ?? "standard"), guidance_uz: String(row.guidance_uz ?? "")
        }));
        const sRows = await Promise.all((sRes.data ?? []).map(async (row: any) => {
          const imagePath = row.image_path ?? null;
          let imageUrl = "";
          if (imagePath && (imagePath.startsWith("https://") || imagePath.startsWith("/"))) {
            imageUrl = imagePath;
          } else if (imagePath && client) {
            const { data } = await client.storage.from("exam-speaking-images").createSignedUrl(imagePath, 3600);
            imageUrl = data?.signedUrl ?? "";
          }
          return {
            id: Number(row.id), title: String(row.title), prompt: String(row.prompt),
            suggested_duration_seconds: Number(row.suggested_duration_seconds ?? 0),
            follow_up_questions: Array.isArray(row.follow_up_questions) ? row.follow_up_questions.map(String) : [],
            exam_part: Number(row.exam_part ?? 1), image_path: imagePath, imageUrl
          };
        }));
        if (!live) return;
        setListeningParts(lWithUrls);
        setReadingParts(rRows);
        setWritingTasks(wRows);
        setCefrSpeakingTasks(sRows);
        setSpeakingAnswers(new Array(examType === "IELTS" ? 3 : 4).fill(""));
      } catch (error: any) {
        if (live) setBankError(error?.message || "Imtihon bankini yuklashda xatolik.");
      } finally {
        if (live) setBankLoading(false);
      }
    })();
    return () => { live = false; };
  }, [examType, examVariant]);

  useEffect(() => {
    if (stage !== "listening" || previewSeconds <= 0) return;
    const previewTimer = window.setInterval(() => setPreviewSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(previewTimer);
  }, [stage, previewSeconds]);

  useEffect(() => {
    if (stage === "intro" || stage === "result") return;
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  const stopSpeakingRecording = async (): Promise<Blob | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== "recording") return audioBlobRef.current;
    return await new Promise<Blob | null>((resolve) => {
      stopResolveRef.current = resolve;
      recorder.stop();
    });
  };

  const startSpeakingRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setRecordingNotice("Bu brauzer audio yozishni qo‘llab-quvvatlamaydi.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      audioBlobRef.current = null;
      audioDurationRef.current = 0;
      const options = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? { mimeType: "audio/webm;codecs=opus" } : undefined;
      const recorder = new MediaRecorder(stream, options);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        audioBlobRef.current = blob.size ? blob : null;
        audioDurationRef.current = audioStartedAtRef.current ? Math.max(0, Date.now() - audioStartedAtRef.current) : 0;
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setRecording(false);
        setRecordingNotice(blob.size ? "Speaking audio yozildi; yakunda AI tahliliga yuboriladi." : "Audio yozuvi bo‘sh chiqdi.");
        stopResolveRef.current?.(blob.size ? blob : null);
        stopResolveRef.current = null;
      };
      audioStartedAtRef.current = Date.now();
      recorder.start();
      setRecording(true);
      setRecordingNotice("Audio yozilmoqda. Ingliz tilida tabiiy javob bering.");
    } catch (error: any) {
      setRecordingNotice(error?.name === "NotAllowedError" ? "Mikrofon ruxsati berilmadi." : "Audio yozishda xatolik: " + (error?.message || "noma’lum"));
    }
  };

  const playCurrentListeningAudio = async () => {
    if (!currentListeningPart || previewSeconds > 0) return;
    const played = audioPlays[currentListeningPart.id] || 0;
    if (played >= maxAudioPlays) return;
    const audio = audioRefs.current[currentListeningPart.id];
    if (currentListeningPart.audioUrl && audio) {
      try {
        audio.currentTime = 0;
        await audio.play();
        setAudioPlays((old) => ({ ...old, [currentListeningPart.id]: played + 1 }));
        setAudioFinished(false);
      } catch {
        setRecordingNotice("Audio ijro etilmadi. Sahifani yangilab qayta urinib ko‘ring.");
      }
      return;
    }
    if (!currentListeningPart.transcript.trim() || typeof window === "undefined" || !("speechSynthesis" in window)) {
      setRecordingNotice("Bu qism uchun audio fayl yo‘q va qurilma matnni ovozga aylantirishni qo‘llamaydi.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentListeningPart.transcript);
    utterance.lang = "en-GB";
    const voices = window.speechSynthesis.getVoices();
    utterance.voice = voices.find((voice) => voice.lang.toLowerCase() === "en-gb") ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith("en")) ?? null;
    utterance.rate = 0.92;
    utterance.onend = () => {
      ttsUtteranceRef.current = null;
      if (played + 1 >= maxAudioPlays) setAudioFinished(true);
    };
    utterance.onerror = () => {
      ttsUtteranceRef.current = null;
      setRecordingNotice("Qurilma ovozli o‘qishni yakunlay olmadi.");
    };
    ttsUtteranceRef.current = utterance;
    setAudioPlays((old) => ({ ...old, [currentListeningPart.id]: played + 1 }));
    setAudioFinished(false);
    setRecordingNotice("Demo audio: qurilmadagi inglizcha ovoz ishlatilmoqda. Bu haqiqiy imtihon yozuvi emas.");
    window.speechSynthesis.speak(utterance);
  };

  const finishListeningPart = () => {
    if (!audioFinished) return;
    if (listeningPartIndex < listeningParts.length - 1) {
      setListeningPartIndex((value) => value + 1);
      setPreviewSeconds(30);
      setAudioFinished(false);
    } else {
      void nextStage();
    }
  };

  const startExam = () => {
    if (!practiceReady) return;
    setIsFullExam(bankReady);
    savedRef.current = false;
    startedAtRef.current = Date.now();
    studyTimerRef.current?.finish();
    studyTimerRef.current = createActiveStudyTimer(180_000,"mock_exam");
    setLAnswers({});
    setRAnswers({});
    setListeningPartIndex(0);
    setAudioPlays({});
    setPreviewSeconds(30);
    setAudioFinished(false);
    setWritingAnswers({});
    setSpeakingAnswers(new Array(examType === "IELTS" ? 3 : 4).fill(""));
    setWritingAiFeedback("");
    setSpeakingAiFeedback("");
    setSaveNotice("");
    setRecordingNotice("");
    audioBlobRef.current = null;
    setStage("listening");
    setSeconds(sectionSeconds("listening"));
  };

  const cancelExam = () => {
    void stopSpeakingRecording();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    studyTimerRef.current?.finish();
    studyTimerRef.current = null;
    setStage("intro");
    setSeconds(0);
    setRecordingNotice("");
  };

  const nextStage = async () => {
    const next: Record<Exclude<Stage, "intro" | "result">, Stage> = {
      listening: "reading", reading: "writing", writing: "speaking", speaking: "result"
    };
    if (!window.confirm("Bu bo‘lim yakunlanadi. Javoblarni keyin o‘zgartira olmaysiz. Davom etasizmi?")) return;
    if (stage === "speaking") await stopSpeakingRecording();
    if (stage === "listening" && typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    const nextValue = next[stage as Exclude<Stage, "intro" | "result">];
    setStage(nextValue);
    setSeconds(nextValue === "result" ? 0 : sectionSeconds(nextValue));
  };

  useEffect(() => {
    if (stage === "intro" || stage === "result" || seconds > 0) return;
    const next: Record<Exclude<Stage, "intro" | "result">, Stage> = {
      listening: "reading", reading: "writing", writing: "speaking", speaking: "result"
    };
    if (stage === "speaking") void stopSpeakingRecording();
    if (stage === "listening" && typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    const nextValue = next[stage as Exclude<Stage, "intro" | "result">];
    setStage(nextValue);
    setSeconds(nextValue === "result" ? 0 : sectionSeconds(nextValue));
  }, [stage, seconds]);

  const selectedVariantLabel = examType === "IELTS"
    ? (examVariant === "academic" ? "Academic" : "General Training")
    : "Multilevel";

  useEffect(() => {
    if (stage !== "result" || savedRef.current) return;
    savedRef.current = true;
    listeningEntries.forEach((entry) => {
      const picked = lAnswers[entry.key];
      if (picked === entry.question.answer) return;
      logMistake({
        source: "Mock imtihon · Listening", level: examType,
        question: entry.question.q, options: entry.question.options,
        answer: answerLabel(entry.question.answer, entry.question),
        picked: typeof picked === "number" ? entry.question.options[picked] : typeof picked === "string" ? picked : undefined,
        explanationUz: entry.section
      });
    });
    readingEntries.forEach((entry, index) => {
      const picked = rAnswers[index];
      if (picked === entry.question.answer) return;
      logMistake({
        source: "Mock imtihon · Reading", level: examType,
        question: entry.question.q, options: entry.question.options,
        answer: answerLabel(entry.question.answer, entry.question),
        picked: typeof picked === "number" ? entry.question.options[picked] : typeof picked === "string" ? picked : undefined,
        explanationUz: entry.section
      });
    });
    setSaveNotice("Natija saqlanmoqda…");
    void (async () => {
      try {
        if (!supabaseClient) throw new Error("Supabase ulanishi yo‘q.");
        const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
        if (userError) throw userError;
        if (!user) throw new Error("Natijani hisobga saqlash uchun tizimga kiring.");
        const elapsed = studyTimerRef.current?.finish() ?? 0;
        studyTimerRef.current = null;
        const writingResults = selectedWritingTasks.map((task) => ({
          task_id: task.id, title: task.title, word_count: countWords(writingAnswers[task.id] || ""),
          min_words: task.min_words, max_words: task.max_words
        }));
        const { data: savedAttempt, error } = await supabaseClient.from("exam_attempts").insert({
          user_id: user.id,
          exam_type: examType === "IELTS" ? "ielts_practice" : "multilevel_practice",
          exam_title: examType + " " + selectedVariantLabel + (bankReady ? " full-format exam" : " practice simulation"),
          duration_seconds: elapsed,
          objective_correct: objectiveCorrect,
          objective_total: objectiveTotal,
          objective_percent: objectivePercent,
          section_results: {
            listening: { correct: listeningScore, total: listeningTotal, raw_percent: listeningTotal ? Math.round(listeningScore / listeningTotal * 100) : 0 },
            reading: { correct: readingScore, total: readingTotal, raw_percent: readingTotal ? Math.round(readingScore / readingTotal * 100) : 0 },
            writing: { tasks: writingResults, ai_estimate: null },
            speaking: { answered_prompts: speakingAnswers.filter((answer) => answer.trim()).length, prompt_count: speakingPrompts.length, ai_estimate: null },
            overall: { objective_percent: objectivePercent, official_score: null }
          },
          responses: { listening: lAnswers, reading: rAnswers, writing: writingAnswers, speaking: speakingAnswers, exam_variant: examVariant, simulation_mode: bankReady ? "full" : "practice" }
        }).select("id").single();
        if (error) throw error;
        if (!savedAttempt?.id) throw new Error("Imtihon natijasi ID bilan qaytmadi.");
        setSaveNotice("Natija saqlandi. Yozma va og‘zaki javoblar AI tahliliga yuborilmoqda…");
        setAssessmentBusy(true);
        const feedbackParts: string[] = [];
        const writingSubmissionIds: number[] = [];
        for (const task of selectedWritingTasks) {
          const response = (writingAnswers[task.id] || "").trim();
          if (!response) continue;
          try {
            const submissionId = await saveWritingSubmission(task.id, response);
            writingSubmissionIds.push(submissionId);
            const feedback = await requestWritingFeedback(
              submissionId, task.prompt, response,
              examType === "IELTS" ? "IELTS " + task.task_kind : "CEFR Multilevel " + task.task_kind
            );
            feedbackParts.push(task.title + "\n" + feedback);
          } catch (e: any) {
            feedbackParts.push(task.title + "\nAI tekshiruv xatosi: " + (e?.message || "noma’lum"));
          }
        }
        setWritingAiFeedback(feedbackParts.length ? feedbackParts.join("\n\n") : "Yozma javoblar yuborilmagan.");
        let speakingSubmissionId: number | null = null;
        let speakingAudioPath: string | null = null;
        let speakingFeedbackText = "Speaking javobi yoki audio yozuvi yuborilmagan.";
        let speakingAudioUploadError = "";
        const promptText = speakingPrompts.map((prompt, index) =>
          prompt.title + "\n" + prompt.prompt + "\nJavob: " + (speakingAnswers[index] || "(matn kiritilmagan)")
        ).join("\n\n");
        if (speakingAnswers.some((answer) => answer.trim()) || audioBlobRef.current) {
          try {
            const submissionId = await saveSpeakingSubmission(null, examType + " mock speaking", promptText || "Audio javobi yozildi.");
            speakingSubmissionId = submissionId;
            if (audioBlobRef.current) {
              try { speakingAudioPath = await uploadSpeakingRecording(submissionId, audioBlobRef.current, audioDurationRef.current); }
              catch (e: any) { speakingAudioUploadError = e?.message || "noma’lum"; setRecordingNotice("Speaking audio yuklanmadi: " + speakingAudioUploadError); }
            }
            const feedback = await requestSpeakingFeedback(
              submissionId, speakingPrompts.map((p) => p.prompt).join("\n\n"),
              promptText, speakingAudioPath ?? undefined, examType
            );
            speakingFeedbackText = feedback;
            setSpeakingAiFeedback(feedback);
          } catch (e: any) {
            speakingFeedbackText = "Speaking AI tekshiruvi bajarilmadi: " + (e?.message || "noma’lum");
            setSpeakingAiFeedback(speakingFeedbackText);
          }
        } else {
          setSpeakingAiFeedback(speakingFeedbackText);
        }
        const { error: finalUpdateError } = await supabaseClient.from("exam_attempts").update({
          section_results: {
            listening: { correct: listeningScore, total: listeningTotal, raw_percent: listeningTotal ? Math.round(listeningScore / listeningTotal * 100) : 0 },
            reading: { correct: readingScore, total: readingTotal, raw_percent: readingTotal ? Math.round(readingScore / readingTotal * 100) : 0 },
            writing: { tasks: writingResults, submission_ids: writingSubmissionIds, ai_feedback: feedbackParts.join("\n\n"), ai_status: feedbackParts.some((part) => part.includes("AI tekshiruv xatosi")) ? "partial_or_failed" : feedbackParts.length ? "completed" : "not_submitted" },
            speaking: { answered_prompts: speakingAnswers.filter((answer) => answer.trim()).length, prompt_count: speakingPrompts.length, submission_id: speakingSubmissionId, audio_saved: Boolean(speakingAudioPath), audio_upload_error: speakingAudioUploadError || null, ai_feedback: speakingFeedbackText },
            overall: { objective_percent: objectivePercent, official_score: null, score_scope: "Listening + Reading only" }
          },
          responses: { listening: lAnswers, reading: rAnswers, writing: writingAnswers, speaking: speakingAnswers, exam_variant: examVariant, writing_submission_ids: writingSubmissionIds, speaking_submission_id: speakingSubmissionId, speaking_audio_path: speakingAudioPath, simulation_mode: bankReady ? "full" : "practice" }
        }).eq("id", savedAttempt.id).eq("user_id", user.id);
        if (finalUpdateError) throw finalUpdateError;
        setAssessmentBusy(false);
        setSaveNotice("Imtihon natijasi va bo‘lim javoblari saqlandi. AI tahlili yakunlandi.");
      } catch (e: any) {
        setSaveNotice("Natija saqlanmadi: " + (e?.message || "noma’lum xatolik"));
        setAssessmentBusy(false);
      }
    })();
  }, [stage, examType, selectedVariantLabel, objectiveCorrect, objectiveTotal, objectivePercent, listeningScore, readingScore, listeningTotal, readingTotal, listeningEntries, readingEntries, lAnswers, rAnswers, selectedWritingTasks, writingAnswers, speakingAnswers, speakingPrompts, examVariant]);

  const restart = () => {
    setStage("intro");
    setSeconds(0);
    setLAnswers({});
    setRAnswers({});
    setWritingAnswers({});
    setSpeakingAnswers(new Array(examType === "IELTS" ? 3 : 4).fill(""));
    setSaveNotice("");
    setWritingAiFeedback("");
    setSpeakingAiFeedback("");
    setAssessmentBusy(false);
    setRecordingNotice("");
    audioBlobRef.current = null;
    chunksRef.current = [];
    audioDurationRef.current = 0;
    savedRef.current = false;
    setExamVariant(examType === "IELTS" ? (Math.random() < 0.5 ? "academic" : "general") : "multilevel");
  };

  const stepLabels = ["Listening", "Reading", "Writing", "Speaking", "Natija"];
  const stepIndex = ["intro", "listening", "reading", "writing", "speaking", "result"].indexOf(stage);

  if (stage === "intro") {
    return (
      <div className="mx-wrap">
        <button className="back" onClick={() => onBack?.()}><ArrowLeft size={16} /> Bosh sahifa</button>
        <small className="limeText">TO‘LIQ FORMATDAGI IMTIHON SIMULYATSIYASI</small>
        <h1>Imtihon turini tanlang</h1>
        <p className="sub">IELTS yoki O‘zbekiston CEFR Multilevel. IELTS Academic/General varianti tizim tomonidan avtomatik tanlanadi.</p>
        <div className="mx-card">
          <div className="mx-actions" style={{ marginTop: 0 }}>
            <button className={examType === "CEFR" ? "lime" : ""} onClick={() => { setExamType("CEFR"); setExamVariant("multilevel"); }}>CEFR Multilevel</button>
            <button className={examType === "IELTS" ? "lime" : ""} onClick={() => { setExamType("IELTS"); setExamVariant(Math.random() < 0.5 ? "academic" : "general"); }}>IELTS</button>
          </div>
          <h2>{examType === "IELTS" ? "IELTS " + selectedVariantLabel : "CEFR Multilevel · B1–C1"}</h2>
          <p>{examType === "IELTS"
            ? "Listening 4 qism / 40 savol · 30 daqiqa. Reading 3 passage / 40 savol · 60 daqiqa. Writing 2 task · 60 daqiqa. Speaking 3 part · 11–14 daqiqa."
            : "Listening 6 qism / 35 savol · 45 daqiqa. Reading 5 qism / 35 savol · 60 daqiqa. Writing 2 topshiriq · 60 daqiqa. Speaking 4 qism · 15 daqiqa."}</p>
          <div className="mx-grid2">
            <div className="mx-kpi"><small>LISTENING</small><b>{listeningTotal}/{targetQuestions}</b></div>
            <div className="mx-kpi"><small>READING</small><b>{readingTotal}/{targetQuestions}</b></div>
            <div className="mx-kpi"><small>WRITING</small><b>{selectedWritingTasks.length}/2 topshiriq</b></div>
            <div className="mx-kpi"><small>SPEAKING</small><b>{speakingPrompts.length}/{examType === "IELTS" ? 3 : 4} qism</b></div>
          </div>
          {bankLoading && <p className="mx-meta">Imtihon savollari va audio holati tekshirilmoqda…</p>}
          {bankError && <div className="mx-warn"><AlertTriangle size={16}/><span>{bankError}</span></div>}
          {!bankLoading && !bankError && <p className="mx-meta">Reading matnlari: {readingWordCount}/{requiredReadingWords} so‘z · savol turlari: {readingTypeCount}/{examType === "IELTS" ? 3 : 4} kerak.</p>}
          {!bankLoading && !bankError && (
            <div className="mx-warn">
              <AlertTriangle size={16}/>
              <span>{bankReady
                ? "To‘liq imtihon banki tayyor: haqiqiy audio, yetarli Reading hajmi va to‘liq topshiriqlar mavjud."
                : practiceReady
                  ? "Mashq rejimi mavjud. Ayrim Listening qismlari qurilmadagi sun’iy ovozda o‘qilishi mumkin; Reading matnlari va savol turlari to‘liq imtihon talabiga hali yetmagan. Bu rasmiy to‘liq simulyatsiya emas."
                  : "Imtihon bankida kerakli bo‘lim yoki savollar soni yetishmayapti. Admin panelda kontentni to‘ldirish kerak."}</span>
            </div>
          )}
          <div className="mx-actions">
            <button className="lime" disabled={bankLoading || !practiceReady} onClick={startExam}>{bankReady ? "To‘liq imtihonni boshlash" : "Mashq simulyatsiyasini boshlash"}</button>
            <button onClick={() => onGoMistakes?.()}>Xatolar daftari</button>
          </div>
          {examType === "CEFR" && <p className="mx-meta">Multilevel natijasi 75 ballik shkala va Rasch kalibrlashiga bog‘liq. Bu simulyator xom javoblarni ko‘rsatadi, rasmiy ball yoki sertifikat bermaydi.</p>}
          {examType === "IELTS" && <p className="mx-meta">IELTS Listening/Reading bandi faqat taxminiy bo‘lishi mumkin; haqiqiy konversiya test variantiga qarab o‘zgaradi.</p>}
        </div>
      </div>
    );
  }

  if (stage === "result") {
    return (
      <div className="mx-wrap">
        <button className="back" onClick={() => onBack?.()}><ArrowLeft size={16}/> Bosh sahifa</button>
        <small className="limeText">NATIJA · {isFullExam ? "TO‘LIQ BANK" : "MASHQ REJIMI"}</small>
        <h1>Imtihon yakunlandi</h1>
        <div className="mx-card">
          <div style={{display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
            <Trophy size={30} color="#a5ff32"/>
            <div><small style={{color:"#8a82a8"}}>{examType} · {selectedVariantLabel}</small><div className="mx-band">{objectivePercent}%</div></div>
            <div style={{flex:1,minWidth:190}}><p>Listening va Reading bo‘yicha xom natija. Bu rasmiy IELTS bandi yoki Multilevel 75 ballik natijasi emas.</p></div>
          </div>
          <div className="mx-grid2">
            <div className="mx-kpi"><small>LISTENING</small><b>{listeningScore}/{listeningTotal}</b></div>
            <div className="mx-kpi"><small>READING</small><b>{readingScore}/{readingTotal}</b></div>
            <div className="mx-kpi"><small>WRITING</small><b>{selectedWritingTasks.reduce((n,t)=>n+countWords(writingAnswers[t.id]||""),0)} so‘z</b></div>
            <div className="mx-kpi"><small>SARFLANGAN VAQT</small><b>{clock(startedAtRef.current ? Math.floor((Date.now()-startedAtRef.current)/1000) : 0)}</b></div>
          </div>
          {saveNotice && <p className="mx-meta">{saveNotice}</p>}
          {assessmentBusy && <p className="mx-meta">AI yozma va og‘zaki javoblarni tekshirmoqda…</p>}
          <div className="mx-actions">
            <button className="lime" onClick={() => onGoMistakes?.()}>Xatolar daftarini ochish</button>
            <button onClick={restart}><RotateCcw size={15}/> Qaytadan</button>
          </div>
        </div>
        <div className="mx-card"><h2>Writing · AI fikr-mulohazasi</h2><p style={{whiteSpace:"pre-wrap"}}>{writingAiFeedback || "Tahlil kutilmoqda…"}</p></div>
        <div className="mx-card"><h2>Speaking · AI fikr-mulohazasi</h2><p style={{whiteSpace:"pre-wrap"}}>{speakingAiFeedback || "Tahlil kutilmoqda…"}</p>{recordingNotice&&<p className="mx-meta">{recordingNotice}</p>}</div>
        <div className="mx-card">
          <h2>Xato javoblar</h2>
          <div className="mx-list" style={{marginTop:12}}>
            {listeningEntries.map((entry)=>{const picked=lAnswers[entry.key];const ok=isCorrect(picked,entry.question);return !ok?<div className="mx-row" key={"l"+entry.key}><small>LISTENING · {entry.section}</small><b>{entry.question.q}</b><div className="mx-meta">Sizning javob: {answerLabel(picked,entry.question)}</div><div className="mx-meta">To‘g‘ri javob: {answerLabel(entry.question.answer,entry.question)}</div></div>:null;})}
            {readingEntries.map((entry,index)=>{const picked=rAnswers[index];const ok=isCorrect(picked,entry.question);return !ok?<div className="mx-row" key={"r"+entry.key}><small>READING · {entry.section}</small><b>{entry.question.q}</b><div className="mx-meta">Sizning javob: {answerLabel(picked,entry.question)}</div><div className="mx-meta">To‘g‘ri javob: {answerLabel(entry.question.answer,entry.question)}</div></div>:null;})}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-wrap">
      <div className="mx-top">
        <button className="back" onClick={() => { if(window.confirm("Imtihonni bekor qilasizmi? Javoblar yakuniy natijaga kiritilmaydi.")) cancelExam(); }}>
          <ArrowLeft size={16}/> Imtihonni bekor qilish
        </button>
        <div className={"mx-timer" + (seconds < 300 ? " low" : "")}><Clock size={15}/>{clock(seconds)}</div>
      </div>
      <div className="mx-steps">
        {stepLabels.map((label,index)=><div key={label} className={"mx-step"+(index+1===stepIndex?" on":index+1<stepIndex?" done":"")}>{label}</div>)}
      </div>

      {stage === "listening" && <>
        <div className="mx-card"><h2><Headphones size={18} style={{verticalAlign:"middle",marginRight:6}}/> Listening · {listeningTotal} savol</h2><p>Har bir audio qismidan oldin savollarni ko‘rib chiqish uchun 30 soniya beriladi. IELTS audio bir marta, Multilevel audio ikki marta ijro etiladi. Transkript yashirilgan.</p></div>
        {currentListeningPart && <div className="mx-card" key={currentListeningPart.id}>
          <h2>{currentListeningPart.title} · {listeningPartIndex + 1}/{listeningParts.length}</h2>
          <div className="mx-meta">{previewSeconds > 0 ? "Savollar bilan tanishing: " + clock(previewSeconds) : "Audio tinglashga tayyor"} · Tinglashlar: {audioPlays[currentListeningPart.id] || 0}/{maxAudioPlays}</div>
          {currentListeningPart.audioUrl && <audio ref={(node) => { audioRefs.current[currentListeningPart.id] = node; }} preload="none" src={currentListeningPart.audioUrl} onEnded={() => { if ((audioPlays[currentListeningPart.id] || 0) >= maxAudioPlays) setAudioFinished(true); }} style={{display:"none"}} />}
          <div className="mx-actions"><button className="lime" disabled={previewSeconds > 0 || (audioPlays[currentListeningPart.id] || 0) >= maxAudioPlays} onClick={() => void playCurrentListeningAudio()}>{(audioPlays[currentListeningPart.id] || 0) === 0 ? (currentListeningPart.audioUrl ? "Audioni tinglash" : "Demo ovozni tinglash") : (currentListeningPart.audioUrl ? "Yana bir marta tinglash" : "Demo ovozni yana tinglash")}</button></div>
          {!currentListeningPart.audioUrl && <p className="mx-meta">Demo ovoz — bu haqiqiy IELTS/Multilevel audio yozuvi emas.</p>}
          {currentListeningPart.questions.map((question,index)=>{const key=String(currentListeningPart.id)+"-"+index;return <div className="mx-q" key={key}><b>{question.q}</b>{question.type==="short"?<input className="mx-input" value={typeof lAnswers[key]==="string"?lAnswers[key] as string:""} onChange={(event)=>setLAnswers((old)=>({...old,[key]:event.target.value}))} placeholder="Javobni yozing…"/>:question.options.map((option,j)=><button key={j} className={"mx-opt"+(lAnswers[key]===j?" sel":"")} onClick={()=>setLAnswers((old)=>({...old,[key]:j}))}>{option}</button>)}</div>;})}
          {audioFinished && <div className="mx-actions"><button className="lime" onClick={finishListeningPart}>{listeningPartIndex < listeningParts.length - 1 ? "Keyingi Listening qismi" : "Reading qismiga o‘tish"}</button></div>}
        </div>}
      </>}

      {stage === "reading" && <>
        <div className="mx-card"><h2><BookOpen size={18} style={{verticalAlign:"middle",marginRight:6}}/> Reading · {readingTotal} savol</h2><p>{examType==="IELTS"?"3 passage · 60 daqiqa":"5 qism · 60 daqiqa"}. Matnlarni o‘qing va savollarga javob bering.</p></div>
        {readingParts.map((part)=><div className="mx-card" key={part.id}>
          <h2>{part.title}</h2><div className="mx-passage">{part.passage}</div>
          {part.questions.map((question,index)=>{const globalIndex=readingEntries.findIndex((entry)=>entry.key===String(part.id)+"-"+index);return <div className="mx-q" key={part.id+"-"+index}><b>{question.q}</b>{question.type==="short"?<input className="mx-input" value={typeof rAnswers[globalIndex]==="string"?rAnswers[globalIndex] as string:""} onChange={(event)=>setRAnswers((old)=>({...old,[globalIndex]:event.target.value}))} placeholder="Javobni yozing…"/>:question.options.map((option,j)=><button key={j} className={"mx-opt"+(rAnswers[globalIndex]===j?" sel":"")} onClick={()=>setRAnswers((old)=>({...old,[globalIndex]:j}))}>{option}</button>)}</div>;})}
        </div>)}
        <div className="mx-actions"><button className="lime" onClick={()=>void nextStage()}>Writing qismiga o‘tish</button></div>
      </>}

      {stage === "writing" && <>
        <div className="mx-card"><h2><PenLine size={18} style={{verticalAlign:"middle",marginRight:6}}/> Writing · {examType==="IELTS"?"2 task":"2 topshiriq"}</h2><p>Umumiy vaqt: 60 daqiqa. Har bir topshiriq uchun ko‘rsatilgan so‘z chegarasiga rioya qiling.</p></div>
        {selectedWritingTasks.map((task,index)=>{const value=writingAnswers[task.id]||"";const words=countWords(value);return <div className="mx-card" key={task.id}>
          <h2>{task.title}</h2><p style={{whiteSpace:"pre-wrap",marginTop:8}}>{task.prompt}</p>
          <div className="mx-meta"><span>{task.min_words}–{task.max_words} so‘z</span><span>{words} so‘z yozildi</span><span>{words>=task.min_words?"Minimal hajm bajarildi":"Yana "+(task.min_words-words)+" so‘z kerak"}</span></div>
          <textarea className="mx-textarea" style={{minHeight:220}} value={value} onChange={(event)=>setWritingAnswers((old)=>({...old,[task.id]:event.target.value}))} placeholder="Javobingizni shu yerga yozing…"/>
        </div>;})}
        <div className="mx-actions"><button className="lime" onClick={()=>void nextStage()}>Speaking qismiga o‘tish</button></div>
      </>}

      {stage === "speaking" && <>
        <div className="mx-card"><h2><Mic size={18} style={{verticalAlign:"middle",marginRight:6}}/> Speaking</h2><p>{examType==="IELTS"?"3 part · 11–14 daqiqa":"4 qism · 15 daqiqa"}. Javoblaringizni ingliz tilida ayting va audio yozuvni boshlang. Matnli javoblar qo‘shimcha yordamchi yozuv hisoblanadi.</p></div>
        {speakingPrompts.map((task,index)=><div className="mx-card" key={task.id}>
          <h2>{task.title}</h2><p style={{whiteSpace:"pre-wrap",marginTop:8}}>{task.prompt}</p>
          {examType==="CEFR"&&task.imageUrl&&<img src={task.imageUrl} alt={task.title+" rasmli topshirig‘i"} style={{width:"100%",maxHeight:320,objectFit:"contain",borderRadius:12,marginTop:10}}/>}
          {examType==="CEFR"&&cefrSpeakingTasks[index]?.follow_up_questions.map((question,i)=><p key={i} style={{marginTop:8}}>• {question}</p>)}
          <textarea className="mx-input" value={speakingAnswers[index]||""} onChange={(event)=>setSpeakingAnswers((old)=>old.map((answer,i)=>i===index?event.target.value:answer))} placeholder="Javobingizni yozing (audio javob ham yoziladi)…"/>
        </div>)}
        <div className="mx-card">
          <h2>Speaking audio yozuvi</h2>
          <div className="mx-actions">
            {!recording?<button className="lime" onClick={()=>void startSpeakingRecording()}><Mic size={15}/> Audio yozishni boshlash</button>:<button className="lime" onClick={()=>void stopSpeakingRecording()}><Square size={15}/> Audio yozishni to‘xtatish</button>}
          </div>
          {recordingNotice&&<p className="mx-meta">{recordingNotice}</p>}
        </div>
        <div className="mx-actions"><button className="lime" onClick={()=>void nextStage()}>Imtihonni yakunlash</button></div>
      </>}
    </div>
  );
}
