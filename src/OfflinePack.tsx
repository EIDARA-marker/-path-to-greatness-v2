import { useEffect, useState } from "react";
import { CheckCircle2, Download, Loader2, WifiOff } from "lucide-react";

const loaders: Array<() => Promise<unknown>> = [
  () => import("./Battle"),
  () => import("./Shop"),
  () => import("./Profile"),
  () => import("./Cards"),
  () => import("./QuestPass"),
  () => import("./WorldMap"),
  () => import("./Achievements"),
  () => import("./Messenger"),
  () => import("./BattleLabVocabulary"),
  () => import("./SkillsPractice"),
  () => import("./ReadingExam"),
  () => import("./WritingPractice"),
  () => import("./ListeningPractice"),
  () => import("./OutcomeHub"),
  () => import("./LevelTest"),
  () => import("./MockExam"),
  () => import("./MistakeBook"),
  () => import("./Shadowing"),
  () => import("./AdminPanel"),
  () => import("./AITutor")
];

const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];
const CACHE_NAME = "lvlup-shell-v2";

async function cacheShell() {
  for (const url of SHELL) {
    try {
      const response = await fetch(url, { cache: "reload" });
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(url, response.clone());
      }
    } catch {}
  }
}

async function cacheCount() {
  try {
    const names = await caches.keys();
    let total = 0;
    for (const name of names) {
      const cache = await caches.open(name);
      total += (await cache.keys()).length;
    }
    return total;
  } catch {
    return 0;
  }
}

export default function OfflinePack() {
  const [state, setState] = useState<"idle" | "working" | "done">("idle");
  const [count, setCount] = useState(0);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    try {
      if (localStorage.getItem("ptg-offline-pack") === "1") setState("done");
    } catch {}
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const download = async () => {
    if (state === "working" || !online) return;
    setState("working");
    for (const load of loaders) {
      try {
        await load();
      } catch {}
    }
    await cacheShell();
    if ("serviceWorker" in navigator) {
      try {
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => setTimeout(resolve, 2500))
        ]);
      } catch {}
    }
    setCount(await cacheCount());
    try {
      localStorage.setItem("ptg-offline-pack", "1");
    } catch {}
    setState("done");
  };

  return (
    <section
      style={{
        marginTop: 14,
        padding: 16,
        borderRadius: 16,
        background: "#160f2b",
        border: "1px solid #33245a",
        display: "flex",
        gap: 14,
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap"
      }}
    >
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start", maxWidth: 520 }}>
        {state === "done" ? (
          <CheckCircle2 size={20} color="#a5ff32" />
        ) : online ? (
          <Download size={20} color="#a5ff32" />
        ) : (
          <WifiOff size={20} color="#ffb4b4" />
        )}
        <div>
          <b style={{ fontSize: 14 }}>Oflayn rejim</b>
          <div style={{ fontSize: 12, color: "#bdb6d4", lineHeight: 1.5, marginTop: 2 }}>
            {state === "done"
              ? `Darslar va testlar telefonga yuklangan${count ? ` (${count} fayl)` : ""}. Internetsiz ham ochiladi.`
              : "Barcha darslar, daraja testi va mock imtihonlarni telefonga yuklab oling — keyin internetsiz ham ishlaydi."}
          </div>
          <div style={{ fontSize: 11, color: "#8a82a8", marginTop: 4 }}>
            AI ustoz va yangi onlayn ma’lumotlar internet talab qiladi.
          </div>
        </div>
      </div>
      <button
        className="lime"
        onClick={download}
        disabled={state === "working" || !online}
        style={{ display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}
      >
        {state === "working" ? (
          <>
            <Loader2 size={15} /> Yuklanmoqda…
          </>
        ) : (
          <>
            <Download size={15} /> {state === "done" ? "Yangilash" : "Yuklab olish"}
          </>
        )}
      </button>
    </section>
  );
}
