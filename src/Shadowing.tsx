import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2
} from "lucide-react";
import { logMistake } from "./lib/mistakes";
import "./shadowing.css";

type Accent = { id: string; label: string; flag: string; tip: string };

const ACCENTS: Accent[] = [
  {
    id: "en-GB",
    label: "Britan",
    flag: "🇬🇧",
    tip: "Britan talaffuzida so‘z oxiridagi “r” aytilmaydi: water → /ˈwɔːtə/. “a” ko‘p so‘zda “o”ga yaqin eshitiladi: bath, can’t."
  },
  {
    id: "en-US",
    label: "Amerika",
    flag: "🇺🇸",
    tip: "Amerika talaffuzida “r” hamma joyda eshitiladi, ikki unli orasidagi “t” esa “d”ga o‘xshaydi: water → /ˈwɔːdər/."
  },
  {
    id: "en-AU",
    label: "Avstraliya",
    flag: "🇦🇺",
    tip: "Avstraliya talaffuzida “ay” tovushi “oy”ga yaqinlashadi: day → /dɔɪ/. Gaplar oxirida ohang ko‘tariladi."
  }
];

type Line = { text: string; uz: string; focus: string; tip: string; level: string };

const LINES: Line[] = [
  {
    text: "I think this weather is rather wonderful.",
    uz: "Menimcha, bu ob-havo juda ajoyib.",
    focus: "TH tovushi",
    tip: "“th” da til uchlari tish orasidan biroz chiqadi. “t” yoki “s” demang — havo til ustidan chiqadi.",
    level: "B1"
  },
  {
    text: "The three brothers thanked their mother for the birthday cake.",
    uz: "Uch aka onalariga tug‘ilgan kun torti uchun rahmat aytdi.",
    focus: "TH · uchtasi ketma-ket",
    tip: "Bir gapda bir nechta “th” bor. Sekin ayting: the — three — brothers — thanked — their — mother.",
    level: "A2"
  },
  {
    text: "We were very worried about the weather in the west.",
    uz: "Biz g‘arbdagi ob-havodan juda xavotirda edik.",
    focus: "V va W farqi",
    tip: "“v” da yuqori tish pastki labga tegadi. “w” da lablar dumaloq, tish tegilmaydi: very ≠ worry.",
    level: "B1"
  },
  {
    text: "She watched the film, laughed a lot and talked about it all evening.",
    uz: "U filmni ko‘rdi, ko‘p kuldi va butun oqshom bu haqda gapirdi.",
    focus: "–ed oxirlari",
    tip: "watched → /t/, laughed → /t/, talked → /t/. “watched”da oxirgi bo‘g‘in qo‘shilmaydi.",
    level: "B1"
  },
  {
    text: "I’d rather work harder than worry about the whole world.",
    uz: "Men butun dunyo haqida xavotirlangandan ko‘ra ko‘proq ishlashni afzal ko‘raman.",
    focus: "R va bog‘lanish",
    tip: "Britan variantida “harder” oxiridagi “r” aytilmaydi. “I’d rather” bir nafasda, bog‘lab aytiladi.",
    level: "B2"
  },
  {
    text: "Could you pass me a bottle of water, please?",
    uz: "Menga bir shisha suv uzata olasizmi?",
    focus: "T · kundalik ohang",
    tip: "Amerika variantida “water” → “wodder”. Savol oxirida ohang ko‘tariladi.",
    level: "A2"
  },
  {
    text: "He lives in a small village near the river.",
    uz: "U daryo yaqinidagi kichik qishloqda yashaydi.",
    focus: "V va W",
    tip: "“village” — “v” bilan boshlanadi. “lives” oxirida ham “v” eshitiladi, “f” emas.",
    level: "A2"
  },
  {
    text: "Please sit on this seat and keep the sheet clean.",
    uz: "Iltimos, shu o‘rindiqqa o‘tiring va choyshabni toza saqlang.",
    focus: "Uzun va qisqa I",
    tip: "seat — uzun /iː/, sit — qisqa /ɪ/. “sheet” va “seat”da lablar biroz yoyiladi.",
    level: "A2"
  },
  {
    text: "I would have finished it if I had had more time.",
    uz: "Agar vaqtim ko‘proq bo‘lganida, buni tugatgan bo‘lardim.",
    focus: "Qisqartmalar",
    tip: "“I would have” → “I would’ve”. Tabiiy nutqda “have” deyarli “v” bo‘lib qoladi.",
    level: "B2"
  },
  {
    text: "Not everybody can understand the difference between these two sounds.",
    uz: "Har kim ham bu ikki tovush orasidagi farqni tushuna olmaydi.",
    focus: "Bog‘lanish (linking)",
    tip: "“Not everybody” → “no-tevrybody”. So‘zlar orasida to‘xtamang, bir-biriga ulang.",
    level: "B2"
  },
  {
    text: "What are you going to do about it?",
    uz: "Bu haqda nima qilmoqchisiz?",
    focus: "Tabiiy tezlik",
    tip: "Tabiiy nutqda “what are you” → “whatcha”, “going to” → “gonna”. Avval aniq, keyin tez ayting.",
    level: "A2"
  },
  {
    text: "The results were surprising, but the researchers were not surprised.",
    uz: "Natijalar hayratlanarli edi, lekin tadqiqotchilar hayratlanmadi.",
    focus: "Urg‘u (stress)",
    tip: "“surprising”da urg‘u ikkinchi bo‘g‘inda: sur-PRI-sing. “surprised” qisqaroq aytiladi.",
    level: "C1"
  },
  {
    text: "I’m going to apply for a scholarship next autumn.",
    uz: "Kelasi kuzda stipendiyaga hujjat topshiraman.",
    focus: "Ohang (intonatsiya)",
    tip: "“I’m going to” bir blok bo‘lib aytiladi. Gap oxirida ohang tushadi, chunki bu xabar.",
    level: "B1"
  },
  {
    text: "Honestly, I’d never thought about it in that way before.",
    uz: "Rostini aytsam, avval bu haqda hech shunday o‘ylamagan edim.",
    focus: "Ohang va pauza",
    tip: "“Honestly”dan keyin qisqa pauza qiling. Qolgan gap bir tekis, oxiriga tomon pasayadi.",
    level: "B2"
  }
];

type TalkTurn = { ask: string; keys: string[]; good: string; neutral: string };

const TALK: TalkTurn[] = [
  {
    ask: "Hi! I’m Alex, your speaking partner. Let’s start simple: tell me a little about yourself. What do you do?",
    keys: ["student", "work", "study", "job", "school", "university", "teacher", "learn"],
    good: "That sounds great — thanks for telling me. It’s always good to know how someone spends their day.",
    neutral: "Okay, thank you. Let’s keep going — I’d like to hear a bit more detail next time."
  },
  {
    ask: "Nice. How did you start learning English, and what is the hardest part for you?",
    keys: ["school", "film", "music", "teacher", "grammar", "speak", "listen", "pronounce", "words", "years"],
    good: "That’s really common. Most learners say speaking is the part that needs the most practice.",
    neutral: "I see. Try to add one small example next time — for example a film, a teacher or a song."
  },
  {
    ask: "Imagine you have a free weekend and no obligations. What would you do?",
    keys: ["travel", "friend", "family", "sleep", "read", "walk", "movie", "cook", "gym", "home"],
    good: "That sounds like a lovely weekend. I can almost picture it.",
    neutral: "Alright. Tell me why next time — the reason makes your answer much stronger."
  },
  {
    ask: "Now something more serious: what is one skill you would like to learn this year, and why?",
    keys: ["english", "speak", "code", "cook", "drive", "design", "music", "guitar", "language", "work"],
    good: "Good choice. A clear goal with a reason is exactly what examiners like to hear.",
    neutral: "Interesting. Try to say how you would start, and how long it might take."
  },
  {
    ask: "Last question. Where do you see yourself in five years, and what are you doing today to get there?",
    keys: ["work", "study", "abroad", "university", "job", "family", "english", "practice", "learn", "business"],
    good: "That’s a strong answer — you connected the future with what you do now. Well done!",
    neutral: "Thank you. Remember: future answers sound better when you add one action you take today."
  }
];

const HISTORY_KEY = "ptg-shadowing-history";
type HistoryRow = { at: number; text: string; score: number; accent: string };

function readHistory(): HistoryRow[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(raw) ? raw.slice(0, 24) : [];
  } catch {
    return [];
  }
}

function pickVoice(lang: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const lower = lang.toLowerCase();
  const exact = voices.find((voice) => voice.lang.replace("_", "-").toLowerCase() === lower);
  if (exact) return exact;
  return voices.find((voice) => voice.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())) || null;
}

function speak(text: string, lang: string, rate: number) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  utterance.pitch = 1;
  const voice = pickVoice(lang);
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

const tokenize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[’‘ʻ`´]/g, "'")
    .replace(/[^a-z' ]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

function markWords(target: string[], heard: string[]) {
  const n = target.length;
  const m = heard.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = target[i] === heard[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ok = new Array<boolean>(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (target[i] === heard[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return ok;
}

function useVoice(lang: string) {
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [notice, setNotice] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const recognition = useRef<any>(null);
  const timer = useRef<number | null>(null);
  const audioRef = useRef("");

  const stop = useCallback(() => {
    if (recorder.current && recorder.current.state === "recording") recorder.current.stop();
    try {
      recognition.current?.stop();
    } catch {}
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
    setRecording(false);
  }, []);

  const start = useCallback(async () => {
    if (recorder.current && recorder.current.state === "recording") return;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setNotice("");
    setTranscript("");
    chunks.current = [];
    if (audioRef.current) {
      URL.revokeObjectURL(audioRef.current);
      audioRef.current = "";
      setAudioUrl("");
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      const rec = new MediaRecorder(media);
      recorder.current = rec;
      rec.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size) {
          const url = URL.createObjectURL(blob);
          audioRef.current = url;
          setAudioUrl(url);
        }
        media.getTracks().forEach((track) => track.stop());
        stream.current = null;
      };
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SR) {
        const sr = new SR();
        sr.lang = lang;
        sr.continuous = true;
        sr.interimResults = true;
        sr.onresult = (event: any) => {
          let text = "";
          for (let index = 0; index < event.results.length; index++) {
            text += event.results[index][0].transcript + " ";
          }
          setTranscript(text.trim());
        };
        sr.onerror = () => {
          setNotice("Ovozni matnga aylantirish ishlamadi. Yozuvni tinglab, pastdagi maydonga o‘zingiz yozing.");
        };
        recognition.current = sr;
        try {
          sr.start();
        } catch {}
      } else {
        setNotice("Bu brauzer ovozni matnga aylantira olmaydi. Yozib oling, tinglang va matnni o‘zingiz yozing.");
      }
      rec.start();
      setRecording(true);
      setSeconds(0);
      timer.current = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    } catch (error: any) {
      setNotice(
        error?.name === "NotAllowedError"
          ? "Mikrofon ruxsati berilmadi. Brauzer sozlamalarida ruxsat bering va qayta urinib ko‘ring."
          : "Mikrofonni ishga tushirib bo‘lmadi. Quloqchin yoki mikrofon borligini tekshiring."
      );
    }
  }, [lang]);

  const reset = useCallback(() => {
    stop();
    setTranscript("");
    setSeconds(0);
    setNotice("");
    if (audioRef.current) {
      URL.revokeObjectURL(audioRef.current);
      audioRef.current = "";
    }
    setAudioUrl("");
  }, [stop]);

  useEffect(() => {
    return () => {
      stop();
      if (audioRef.current) URL.revokeObjectURL(audioRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [stop]);

  return { recording, transcript, setTranscript, notice, audioUrl, seconds, start, stop, reset };
}

const pointOf = (ok: boolean[]) => (ok.length ? Math.round((ok.filter(Boolean).length / ok.length) * 100) : 0);

const verdictOf = (score: number) => {
  if (score >= 90) return { title: "Ajoyib — aynan takrorladingiz", note: "Talaffuz aniq. Endi tezroq sur’atda urinib ko‘ring.", tone: "ok" };
  if (score >= 75) return { title: "Yaxshi natija", note: "Bir-ikki so‘z tushib qoldi. O‘sha so‘zlarni alohida takrorlang.", tone: "ok" };
  if (score >= 50) return { title: "Yarim yo‘l", note: "Sekin eshitib, bo‘g‘inlarga bo‘lib aytib ko‘ring, keyin yana takrorlang.", tone: "mid" };
  return { title: "Yana bir bor", note: "Avval “Sekin” bilan tinglang, keyin gapni ikki qismga bo‘lib ayting.", tone: "bad" };
};

export default function Shadowing({ onBack }: { onBack?: () => void }) {
  const [mode, setMode] = useState<"shadow" | "talk">("shadow");
  const [accentId, setAccentId] = useState<string>(() => {
    try {
      return localStorage.getItem("ptg-shadowing-accent") || "en-GB";
    } catch {
      return "en-GB";
    }
  });
  const [rate, setRate] = useState(0.9);
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState<{ score: number; ok: boolean[]; heard: string[] } | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>(() => readHistory());

  const accent = ACCENTS.find((item) => item.id === accentId) || ACCENTS[0];
  const line = LINES[index];
  const targetWords = useMemo(() => tokenize(line.text), [line]);
  const voice = useVoice(accent.id);

  const [talkOn, setTalkOn] = useState(false);
  const [turn, setTurn] = useState(0);
  const [talk, setTalk] = useState<{ who: "ai" | "me"; text: string }[]>([]);
  const [draft, setDraft] = useState("");
  const [talkDone, setTalkDone] = useState(false);
  const [stats, setStats] = useState({ words: 0, answers: 0, hits: 0 });
  const talkVoice = useVoice(accent.id);

  useEffect(() => {
    try {
      localStorage.setItem("ptg-shadowing-accent", accentId);
    } catch {}
  }, [accentId]);

  const best = history.length ? Math.max(...history.map((row) => row.score)) : 0;
  const average = history.length ? Math.round(history.reduce((sum, row) => sum + row.score, 0) / history.length) : 0;

  const listen = (speed: number) => speak(line.text, accent.id, speed);

  const check = () => {
    const heard = tokenize(voice.transcript);
    if (!heard.length) {
      setChecked(null);
      return;
    }
    const ok = markWords(targetWords, heard);
    const score = pointOf(ok);
    setChecked({ score, ok, heard });
    if (score < 90) {
      const misses = targetWords.filter((word, position) => !ok[position]).slice(0, 2);
      misses.forEach((word) =>
        logMistake({
          source: "Soya gapirish · Talaffuz",
          level: line.level,
          question: `“${word}” so‘zini aniq talaffuz qiling`,
          answer: word,
          explanationUz: line.tip
        })
      );
    }
    try {
      const row: HistoryRow = { at: Date.now(), text: line.text, score, accent: accent.label };
      const next = [row, ...readHistory()].slice(0, 24);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setHistory(next);
    } catch {}
  };

  const next = () => {
    voice.reset();
    setChecked(null);
    setIndex((value) => (value + 1) % LINES.length);
  };

  const switchAccent = (id: string) => {
    voice.reset();
    talkVoice.reset();
    setAccentId(id);
    setChecked(null);
  };

  const changeMode = (nextMode: "shadow" | "talk") => {
    voice.reset();
    talkVoice.reset();
    setChecked(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setMode(nextMode);
  };

  const startTalk = () => {
    setTalkOn(true);
    setTalkDone(false);
    setTurn(0);
    setStats({ words: 0, answers: 0, hits: 0 });
    setDraft("");
    talkVoice.reset();
    const first = TALK[0];
    setTalk([{ who: "ai", text: first.ask }]);
    speak(first.ask, accent.id, 0.95);
  };

  const endTalk = () => {
    setTalkOn(false);
    setTalkDone(false);
    setTalk([]);
    setTurn(0);
    setStats({ words: 0, answers: 0, hits: 0 });
    setDraft("");
    talkVoice.reset();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  };

  const answerTalk = () => {
    const text = (talkVoice.transcript || draft).trim();
    if (!text) return;
    const current = TALK[turn];
    const lower = text.toLowerCase();
    const hit = current.keys.some((key) => lower.includes(key));
    const words = text.split(/\s+/).filter(Boolean).length;
    const reaction = hit ? current.good : current.neutral;
    const nextTurn = TALK[turn + 1];
    talkVoice.reset();
    setDraft("");
    setStats((value) => ({ words: value.words + words, answers: value.answers + 1, hits: value.hits + (hit ? 1 : 0) }));
    if (nextTurn) {
      setTalk((value) => [...value, { who: "me", text }, { who: "ai", text: reaction }, { who: "ai", text: nextTurn.ask }]);
      setTurn((value) => value + 1);
      speak(`${reaction} ... ${nextTurn.ask}`, accent.id, 0.95);
    } else {
      setTalk((value) => [...value, { who: "me", text }, { who: "ai", text: reaction }]);
      setTalkDone(true);
      setTurn(TALK.length);
      speak(reaction, accent.id, 0.95);
    }
  };

  const renderWords = () =>
    line.text.split(/\s+/).map((word, position) => {
      const ok = checked?.ok[position];
      return (
        <span key={`${word}-${position}`}>
          {typeof ok === "boolean" ? <span className={ok ? "sh-word ok" : "sh-word bad"}>{word}</span> : word}{" "}
        </span>
      );
    });

  const missedWords = checked ? targetWords.filter((word, position) => !checked.ok[position]) : [];

  return (
    <div className="sh-wrap">
      <button className="back" onClick={onBack}>
        <ArrowLeft size={16} /> Bosh sahifa
      </button>
      <small className="limeText">SOYA GAPIRISH · AKSENT</small>
      <h1>Ovoz bilan mashq qiling</h1>
      <p className="sub">
        Gapni eshiting, orqasidan takrorlang va o‘z ovozingizni asl talaffuz bilan solishtiring. Mikrofon kerak — lekin
        ruxsat bermasangiz ham matn orqali mashq qilish mumkin.
      </p>

      <div className="sh-tabs">
        <button className={mode === "shadow" ? "on" : ""} onClick={() => changeMode("shadow")}>
          <Sparkles size={15} /> Soya gapirish
        </button>
        <button className={mode === "talk" ? "on" : ""} onClick={() => changeMode("talk")}>
          <MessageCircle size={15} /> Ovozli suhbat
        </button>
      </div>

      <div className="sh-card">
        <div className="sh-accent-row">
          <small>AKSENT</small>
          <div className="sh-accent-buttons">
            {ACCENTS.map((item) => (
              <button key={item.id} className={item.id === accentId ? "on" : ""} onClick={() => switchAccent(item.id)}>
                <span>{item.flag}</span> {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sh-accent-row" style={{ marginTop: 12 }}>
          <small>TEZLIK</small>
          <div className="sh-accent-buttons">
            {[{ value: 0.7, label: "Sekin" }, { value: 0.9, label: "Oddiy" }, { value: 1.1, label: "Tez" }].map((item) => (
              <button key={item.value} className={rate === item.value ? "on" : ""} onClick={() => setRate(item.value)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sh-tip">
          <b>{accent.flag} {accent.label} talaffuzi:</b> {accent.tip}
        </div>
      </div>

      {mode === "shadow" ? (
        <>
          <div className="sh-card">
            <div className="sh-line-head">
              <small>
                {line.level} · {line.focus}
              </small>
              <span className="sh-counter">
                {index + 1}/{LINES.length}
              </span>
            </div>
            <p className="sh-line">{renderWords()}</p>
            <p className="sh-uz">{line.uz}</p>
            <div className="sh-actions">
              <button className="lime" onClick={() => listen(rate)}>
                <Volume2 size={15} /> Eshitish
              </button>
              <button onClick={() => listen(0.7)}>
                <Play size={15} /> Sekin
              </button>
              <button
                className={voice.recording ? "danger" : ""}
                onClick={() => (voice.recording ? voice.stop() : void voice.start())}
              >
                {voice.recording ? <Square size={15} /> : <Mic size={15} />}
                {voice.recording ? `To‘xtatish · ${voice.seconds}s` : "Takrorlashni yozish"}
              </button>
              {voice.audioUrl && (
                <button onClick={() => new Audio(voice.audioUrl).play()}>
                  <Play size={15} /> O‘zimni eshitish
                </button>
              )}
            </div>

            {voice.notice && <div className="sh-notice">{voice.notice}</div>}

            <div className="sh-heard">
              <small>AYTGANINGIZ (mikrofon ishlamasa, shu yerga yozing)</small>
              <textarea
                className="mx-input"
                value={voice.transcript}
                onChange={(event) => {
                  voice.setTranscript(event.target.value);
                  setChecked(null);
                }}
                placeholder="Masalan: I think this weather is rather wonderful…"
              />
              <div className="sh-actions">
                <button className="lime" onClick={check} disabled={!voice.transcript.trim()}>
                  Solishtirish
                </button>
              </div>
            </div>

            {checked && (
              <div className={"sh-result " + verdictOf(checked.score).tone}>
                <div className="sh-score">
                  <b>{checked.score}%</b>
                  <small>moslik</small>
                </div>
                <div className="sh-result-text">
                  <b>{verdictOf(checked.score).title}</b>
                  <p>{verdictOf(checked.score).note}</p>
                  {missedWords.length > 0 && (
                    <p className="sh-missed">
                      E’tibor bering: {missedWords.slice(0, 5).map((word) => `“${word}”`).join(", ")}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="sh-tip">
              <b>Maslahat:</b> {line.tip}
            </div>
            <div className="sh-actions">
              <button onClick={next}>
                <RotateCcw size={15} /> Keyingi gap
              </button>
            </div>
          </div>

          <div className="sh-card">
            <div className="sh-stats">
              <div>
                <small>URINISHLAR</small>
                <b>{history.length}</b>
              </div>
              <div>
                <small>ENG YAXSHI</small>
                <b>{best}%</b>
              </div>
              <div>
                <small>O‘RTACHA</small>
                <b>{average}%</b>
              </div>
            </div>
            {history.length > 0 && (
              <div className="sh-history">
                {history.slice(0, 5).map((row) => (
                  <div className="sh-history-row" key={row.at}>
                    <span>{row.text}</span>
                    <b className={row.score >= 75 ? "ok" : row.score >= 50 ? "mid" : "bad"}>{row.score}%</b>
                    <small>{row.accent}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="sh-card">
            {!talkOn && !talkDone && (
              <>
                <h2>Ovozli suhbat · 5 savol</h2>
                <p>
                  Alex siz bilan jonli suhbatlashadi: savol beradi, javobingizni eshitadi va davom ettiradi. Mikrofon
                  bilan gapiring yoki javobni yozing — ikkalasi ham hisobga olinadi.
                </p>
                <div className="sh-actions">
                  <button className="lime" onClick={startTalk}>
                    <Mic size={15} /> Suhbatni boshlash
                  </button>
                </div>
              </>
            )}

            {talkOn && (
              <>
                <div className="sh-chat">
                  {talk.map((bubble, position) => (
                    <div key={position} className={"sh-bubble " + (bubble.who === "ai" ? "ai" : "me")}>
                      {bubble.who === "ai" && <span className="sh-avatar">A</span>}
                      <p>{bubble.text}</p>
                      {bubble.who === "ai" && (
                        <button
                          className="sh-speak"
                          title="Yana eshitish"
                          onClick={() => speak(bubble.text, accent.id, 0.95)}
                        >
                          <Volume2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {!talkDone && (
                  <div className="sh-answer">
                    <div className="sh-actions">
                      <button
                        className={talkVoice.recording ? "danger" : "lime"}
                        onClick={() => (talkVoice.recording ? talkVoice.stop() : void talkVoice.start())}
                      >
                        {talkVoice.recording ? <Square size={15} /> : <Mic size={15} />}
                        {talkVoice.recording ? `Tinglayapman · ${talkVoice.seconds}s` : "Javob berish"}
                      </button>
                      <small className="sh-mini">Savol {turn + 1}/{TALK.length}</small>
                    </div>
                    {(talkVoice.transcript || draft) && (
                      <textarea
                        className="mx-input"
                        value={talkVoice.transcript || draft}
                        onChange={(event) => {
                          const text = event.target.value;
                          if (talkVoice.transcript) talkVoice.setTranscript(text);
                          else setDraft(text);
                        }}
                        placeholder="Javobingiz…"
                      />
                    )}
                    {!talkVoice.transcript && !draft && (
                      <textarea
                        className="mx-input"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        placeholder="Yoki javobni yozing…"
                      />
                    )}
                    {talkVoice.notice && <div className="sh-notice">{talkVoice.notice}</div>}
                    <div className="sh-actions">
                      <button className="lime" onClick={answerTalk} disabled={!(talkVoice.transcript || draft).trim()}>
                        <CheckCircle2 size={15} /> Javobni yuborish
                      </button>
                      <button onClick={endTalk}>Suhbatni tugatish</button>
                    </div>
                  </div>
                )}

                {talkDone && (
                  <div className="sh-summary">
                    <h2>Suhbat yakunlandi</h2>
                    <div className="sh-stats">
                      <div>
                        <small>JAVOBLAR</small>
                        <b>
                          {stats.answers}/{TALK.length}
                        </b>
                      </div>
                      <div>
                        <small>AYTILGAN SO‘ZLAR</small>
                        <b>{stats.words}</b>
                      </div>
                      <div>
                        <small>MAVZUGA TUSHDI</small>
                        <b>{stats.hits} marta</b>
                      </div>
                    </div>
                    <p>
                      Har javobga o‘rtacha {stats.answers ? Math.round(stats.words / stats.answers) : 0} so‘z ishlatdingiz.
                      {stats.answers && stats.words / stats.answers < 15
                        ? " Keyingi safar kamida 2–3 gap bilan javob bering — bu IELTS uchun muhim."
                        : " Yaxshi hajm. Endi ohang va pauzalarga e’tibor bering."}
                    </p>
                    <div className="sh-tip">
                      <b>{accent.flag} {accent.label} aksenti uchun:</b> {accent.tip}
                    </div>
                    <div className="sh-actions">
                      <button className="lime" onClick={startTalk}>
                        <RotateCcw size={15} /> Yana suhbat
                      </button>
                      <button onClick={endTalk}>Yopish</button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
