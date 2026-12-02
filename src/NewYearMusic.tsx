import {useEffect, useRef, useState} from "react";
import {Music, VolumeX} from "lucide-react";

/* ==========================================================================
   Sokin Yangi yil musiqasi ("Jingle Bells" — xalq kuyi, mualliflik huquqi yo'q)
   Ovoz brauzerda Web Audio bilan yasaladi: audio fayl yuklanmaydi.
   Foydalanuvchi pastdagi tugma bilan o'chirib/yoqib qo'yadi (tanlov eslab qolinadi).
   Speaking yozuvi paytida musiqa avtomatik pasayadi (ptg-music-pause).
   ========================================================================== */

const SEMITONE: Record<string, number> = {C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11};

function toFreq(note: string): number {
  const match = /^([A-G]#?)(-?\d)$/.exec(note);
  if (!match) return 0;
  const semitone = SEMITONE[match[1]];
  if (semitone === undefined) return 0;
  return 440 * Math.pow(2, (semitone - 9) / 12 + (Number(match[2]) - 4));
}

const MELODY: Array<[string, number]> = [
  ["E4", 1], ["E4", 1], ["E4", 2],
  ["E4", 1], ["E4", 1], ["E4", 2],
  ["E4", 1], ["G4", 1], ["C4", 1.5], ["D4", 0.5], ["E4", 4],
  ["F4", 1], ["F4", 1], ["F4", 1.5], ["F4", 0.5],
  ["F4", 1], ["E4", 1], ["E4", 1], ["E4", 0.5], ["E4", 0.5],
  ["E4", 1], ["D4", 1], ["D4", 1], ["E4", 1], ["D4", 2], ["G4", 2],
  ["E4", 1], ["E4", 1], ["E4", 2],
  ["E4", 1], ["E4", 1], ["E4", 2],
  ["E4", 1], ["G4", 1], ["C4", 1.5], ["D4", 0.5], ["E4", 4],
  ["F4", 1], ["F4", 1], ["F4", 1.5], ["F4", 0.5],
  ["F4", 1], ["E4", 1], ["E4", 1], ["E4", 0.5], ["E4", 0.5],
  ["G4", 1], ["G4", 1], ["F4", 1], ["D4", 1], ["C4", 4],
];

const BEAT = 0.74;
const MASTER_VOLUME = 0.055;
const STORAGE_KEY = "ptg-new-year-music";

function playBell(ctx: AudioContext, out: AudioNode, freq: number, at: number, length: number) {
  const end = at + Math.max(2, length * 2.4);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(0.9, at + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0008, at + Math.max(1.5, length * 2.2));

  const body = ctx.createOscillator();
  body.type = "triangle";
  body.frequency.value = freq;

  const shimmer = ctx.createOscillator();
  shimmer.type = "sine";
  shimmer.frequency.value = freq * 2.01;
  const shimmerGain = ctx.createGain();
  shimmerGain.gain.value = 0.28;

  body.connect(env);
  shimmer.connect(shimmerGain);
  shimmerGain.connect(env);
  env.connect(out);

  body.start(at);
  shimmer.start(at);
  body.stop(end);
  shimmer.stop(end);
}

export default function NewYearMusic() {
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
      return true;
    }
  });

  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const timerRef = useRef<number | null>(null);
  const nextRef = useRef(0);
  const runningRef = useRef(false);
  const pausedRef = useRef(false);

  const ensureContext = (): AudioContext | null => {
    let ctx = ctxRef.current;
    if (!ctx) {
      const Ctor = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0.0001;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 2600;
      master.connect(filter);
      filter.connect(ctx.destination);
      ctxRef.current = ctx;
      masterRef.current = master;
      nextRef.current = ctx.currentTime + 0.25;
    }
    return ctx;
  };

  const scheduleLoop = () => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master) return;

    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    let at = Math.max(nextRef.current, ctx.currentTime + 0.15);
    for (const [note, beats] of MELODY) {
      const freq = toFreq(note);
      if (freq) playBell(ctx, master, freq, at, beats * BEAT);
      at += beats * BEAT;
    }
    nextRef.current = at + 0.5;

    const delay = Math.max(700, (at - ctx.currentTime - 1.4) * 1000);
    timerRef.current = window.setTimeout(scheduleLoop, delay);
  };

  const start = () => {
    if (pausedRef.current) return;
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();

    const master = masterRef.current;
    if (master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), ctx.currentTime);
      master.gain.linearRampToValueAtTime(MASTER_VOLUME, ctx.currentTime + 1.8);
    }
    if (!runningRef.current) {
      runningRef.current = true;
      scheduleLoop();
    }
  };

  const stop = () => {
    runningRef.current = false;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
    }
  };

  // Ovoz faqat foydalanuvchi sahifaga tekkanidan keyin boshlanadi (brauzer qoidasi).
  useEffect(() => {
    if (!enabled) {
      stop();
      return;
    }
    let kicked = false;
    const kick = () => {
      if (kicked) return;
      kicked = true;
      start();
    };
    window.addEventListener("pointerdown", kick, {once: true});
    window.addEventListener("keydown", kick, {once: true});
    start();
    return () => {
      window.removeEventListener("pointerdown", kick);
      window.removeEventListener("keydown", kick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // Speaking yozuvi paytida musiqani jimgina pasaytirish.
  useEffect(() => {
    const pause = () => {
      pausedRef.current = true;
      const ctx = ctxRef.current;
      const master = masterRef.current;
      if (ctx && master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
      }
    };
    const resume = () => {
      pausedRef.current = false;
      if (enabled) start();
    };
    window.addEventListener("ptg-music-pause", pause);
    window.addEventListener("ptg-music-resume", resume);
    return () => {
      window.removeEventListener("ptg-music-pause", pause);
      window.removeEventListener("ptg-music-resume", resume);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      const ctx = ctxRef.current;
      ctxRef.current = null;
      masterRef.current = null;
      if (ctx) void ctx.close().catch(() => undefined);
    };
  }, []);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch {
      /* localStorage yopilgan bo'lsa ham musiqa ishlayveradi */
    }
  };

  return (
    <button
      type="button"
      className={"ynew-music" + (enabled ? "" : " off")}
      onClick={toggle}
      aria-pressed={enabled}
      title={enabled ? "Yangi yil musiqasini o‘chirish" : "Yangi yil musiqasini yoqish"}
    >
      <span className="ynew-dot" />
      {enabled ? <Music /> : <VolumeX />}
      <span>{enabled ? "Yangi yil musiqasi" : "Musiqa o‘chirilgan"}</span>
    </button>
  );
}
