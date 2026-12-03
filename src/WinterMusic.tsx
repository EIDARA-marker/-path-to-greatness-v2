import {useEffect, useRef, useState} from "react";
import {Music2,Pause,Play,Volume2,X} from "lucide-react";
import "./winter-music.css";

type TrackId = "sokin" | "yulduz" | "bayram" | "jang" | "lofi";

type Track = {
  id: TrackId;
  name: string;
  desc: string;
  chordDur: number;
  chords: number[][];
  melody: number[];
  wave: OscillatorType;
  melodyWave: OscillatorType;
};

/**
 * 5 xil kayfiyat: sokin, sirli, quvnoq, epik va lo-fi.
 * Hammasi brauzer ichida (WebAudio) yasaladi — audio fayl yuklanmaydi.
 */
const TRACKS: Track[] = [
  {
    id: "sokin",
    name: "Sokin qor",
    desc: "Yumshoq akkordlar, sekin qo‘ng‘iroq ovozlari",
    chordDur: 4.8,
    chords: [
      [48, 55, 59, 64],
      [45, 52, 55, 60],
      [41, 48, 52, 57],
      [43, 50, 55, 59],
    ],
    melody: [72, 76, 79, 76, 74, 79, 84, 79],
    wave: "sine",
    melodyWave: "triangle",
  },
  {
    id: "yulduz",
    name: "Yulduzli tun",
    desc: "Chuqur, xotirjam va biroz sirli",
    chordDur: 5.6,
    chords: [
      [45, 52, 57, 60],
      [41, 48, 53, 60],
      [43, 50, 55, 59],
      [40, 47, 52, 55],
    ],
    melody: [81, 84, 88, 84, 79, 83, 86, 83],
    wave: "sine",
    melodyWave: "sine",
  },
  {
    id: "bayram",
    name: "Bayram vals",
    desc: "Yengil, quvnoq vals — yangi yil kayfiyati",
    chordDur: 3.8,
    chords: [
      [48, 55, 64],
      [53, 57, 60],
      [55, 59, 62],
      [48, 55, 64],
    ],
    melody: [72, 76, 79, 76, 74, 77, 81, 77],
    wave: "triangle",
    melodyWave: "triangle",
  },
  {
    id: "jang",
    name: "Jang (epik)",
    desc: "Tez, kuchli — Battle va musobaqalar uchun",
    chordDur: 2.8,
    chords: [
      [38, 45, 50, 53],
      [36, 43, 48, 51],
      [41, 48, 53, 57],
      [38, 45, 50, 53],
    ],
    melody: [74, 77, 81, 86, 81, 77, 74, 72],
    wave: "sawtooth",
    melodyWave: "square",
  },
  {
    id: "lofi",
    name: "Lo-fi oqshom",
    desc: "Iliq, sekin, o‘qish va yozishga mos",
    chordDur: 5.2,
    chords: [
      [41, 52, 57, 60, 64],
      [38, 50, 53, 57, 60],
      [43, 55, 59, 62, 65],
      [36, 48, 52, 55, 59],
    ],
    melody: [76, 79, 83, 86, 81, 79, 76, 74],
    wave: "sine",
    melodyWave: "triangle",
  },
];

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const read = (key: string, fallback: string) => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* xotira yopiq bo'lsa ham kuyni almashtiramiz */
  }
};

export default function WinterMusic() {
  const [open, setOpen] = useState(false);
  const [track, setTrack] = useState<TrackId>(() => {
    const saved = read("ptg-music-track", "bayram") as TrackId;
    return TRACKS.some((t) => t.id === saved) ? saved : "bayram";
  });
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(() => Number(read("ptg-music-volume", "45")) || 45);
  const [notice, setNotice] = useState("");

  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const timerRef = useRef<number | null>(null);
  const voicesRef = useRef<{osc: OscillatorNode; gain: GainNode}[]>([]);

  const ensureAudio = () => {
    if (!ctxRef.current || ctxRef.current.state === "closed") {
      const Ctor =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = (volume / 100) * 0.2;
      const soft = ctx.createBiquadFilter();
      soft.type = "lowpass";
      soft.frequency.value = 2600;
      master.connect(soft);
      soft.connect(ctx.destination);
      ctxRef.current = ctx;
      masterRef.current = master;
    }
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return ctxRef.current;
  };

  const silence = (fade: boolean) => {
    const ctx = ctxRef.current;
    const now = ctx?.currentTime ?? 0;
    voicesRef.current.forEach(({osc, gain}) => {
      try {
        if (fade && ctx) {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setTargetAtTime(0.0001, now, 0.06);
          osc.stop(now + 0.25);
        } else {
          osc.stop();
        }
      } catch {
        /* allaqachon to'xtagan */
      }
    });
    voicesRef.current = [];
  };

  const stop = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    silence(true);
    setPlaying(false);
  };

  const start = (id: TrackId) => {
    const ctx = ensureAudio();
    if (!ctx || !masterRef.current) {
      setNotice("Brauzeringiz ovoz ijrosini qo‘llab-quvvatlamayapti.");
      return;
    }
    if (timerRef.current) window.clearTimeout(timerRef.current);
    silence(false);

    const master = masterRef.current;
    master.gain.setTargetAtTime((volume / 100) * 0.2, ctx.currentTime, 0.2);

    const conf = TRACKS.find((t) => t.id === id) ?? TRACKS[0];

    const voice = (
      freq: number,
      at: number,
      dur: number,
      peak: number,
      wave: OscillatorType,
      detune = 0,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(peak, at + Math.min(1.4, dur * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(at);
      osc.stop(at + dur + 0.05);
      voicesRef.current.push({osc, gain});
      if (voicesRef.current.length > 120) {
        voicesRef.current = voicesRef.current.slice(-60);
      }
    };

    let bar = 0;
    const step = () => {
      if (!ctxRef.current) return;
      const now = ctxRef.current.currentTime + 0.1;
      const chord = conf.chords[bar % conf.chords.length];
      const chordPeak = conf.id === "jang" ? 0.1 : 0.14;
      chord.forEach((note, i) => voice(midi(note), now + i * 0.05, conf.chordDur * 0.95, chordPeak, conf.wave));
      if (conf.id === "jang") {
        // Epik kuyda pastki "baraban" urg'usi
        chord.slice(0, 2).forEach((note, i) =>
          voice(midi(note - 12), now + i * 0.02, conf.chordDur * 0.35, 0.12, "sine"),
        );
      }
      const beat = conf.chordDur / 4;
      conf.melody.forEach((note, i) => {
        if ((bar + i) % 3 === 0) {
          voice(midi(note), now + i * beat, beat * 1.6, conf.id === "jang" ? 0.05 : 0.055, conf.melodyWave);
        }
      });
      bar += 1;
      timerRef.current = window.setTimeout(step, Math.max(800, (conf.chordDur - 0.08) * 1000));
    };

    step();
    setPlaying(true);
    setNotice("");
  };

  const choose = (id: TrackId) => {
    setTrack(id);
    save("ptg-music-track", id);
    start(id);
  };

  const toggle = () => {
    if (playing) {
      stop();
      return;
    }
    start(track);
  };

  useEffect(() => {
    if (masterRef.current && ctxRef.current) {
      masterRef.current.gain.setTargetAtTime((volume / 100) * 0.2, ctxRef.current.currentTime, 0.15);
    }
    save("ptg-music-volume", String(volume));
  }, [volume]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      silence(false);
      void ctxRef.current?.close();
      ctxRef.current = null;
      masterRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = TRACKS.find((t) => t.id === track) ?? TRACKS[0];

  return (
    <div className="wm">
      {open && (
        <div className="wm-panel" role="dialog" aria-label="Musiqa pleyeri">
          <div className="wm-head">
            <b>Musiqa</b>
            <button onClick={() => setOpen(false)} aria-label="Panelni yopish">
              <X size={14} />
            </button>
          </div>
          <p className="wm-hint">5 xil kayfiyat. Tanlang — darhol yangraydi.</p>
          <div className="wm-list">
            {TRACKS.map((t) => (
              <button
                key={t.id}
                className={"wm-track" + (track === t.id ? " active" : "")}
                onClick={() => choose(t.id)}
                aria-pressed={track === t.id}
              >
                <span className="wm-icon">
                  {track === t.id && playing ? <Play size={13} /> : <Music2 size={13} />}
                </span>
                <span className="wm-text">
                  <b>{t.name}</b>
                  <small>{t.desc}</small>
                </span>
              </button>
            ))}
          </div>
          <label className="wm-volume">
            <Volume2 size={14} />
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Ovoz balandlighi"
            />
            <span>{volume}</span>
          </label>
          {notice && <div className="wm-notice">{notice}</div>}
        </div>
      )}
      <button
        className={"wm-toggle" + (playing ? " playing" : "")}
        onClick={toggle}
        aria-label={playing ? "Musiqani to‘xtatish" : "Musiqa qo‘yish"}
      >
        {playing ? <Pause size={18} /> : <Music2 size={18} />}
        <span className="wm-label">
          {playing ? current.name : "Musiqa"}
        </span>
        <span
          className="wm-gear"
          role="button"
          tabIndex={0}
          aria-label="Kuyni tanlash"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              setOpen((v) => !v);
            }
          }}
        >
          ▾
        </span>
      </button>
    </div>
  );
}
