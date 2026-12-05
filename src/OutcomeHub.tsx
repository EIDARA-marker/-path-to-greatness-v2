import { useEffect, useState } from "react";
import { supabaseClient } from "./lib/supabase";
import { ArrowLeft, BadgeCheck, Briefcase, CheckCircle2, Copy, Download, Flame, GraduationCap, Landmark, Share2, Star, Trophy, UserRound } from "lucide-react";

type Tab = "passport" | "path" | "cert";

const CEFR_BANDS = [
  { level: "A1", min: 0, label: "Beginner" },
  { level: "A2", min: 40, label: "Pre-Intermediate" },
  { level: "B1", min: 55, label: "Intermediate" },
  { level: "B2", min: 70, label: "Upper-Intermediate" },
  { level: "C1", min: 85, label: "Advanced" }
];

const TRACKS = [
  {
    icon: <GraduationCap />,
    title: "Grant va universitet",
    desc: "Chet elda bepul o‘qish uchun ingliz tili eng katta to‘siq. Bu yo‘l sizni qadam-baqadam tayyorlaydi.",
    steps: ["CEFR darajangizni o‘lchang (Reading mock)", "IELTS 6.0+ uchun Reading va Writing mashqlari", "Motivation letter va essay yozishni mashq qiling", "Universitetlar bazasi va muddatlarni tekshiring"]
  },
  {
    icon: <Briefcase />,
    title: "Xorijiy ish va freelance",
    desc: "Remote ish va xalqaro kompaniyalar ingliz tilida suhbat talab qiladi.",
    steps: ["Speaking va Listening’ni har kuni mashq qiling", "CV va interview savollariga inglizcha tayyorlaning", "English Passport havolasini ish beruvchiga yuboring", "LinkedIn profilini ingliz tilida to‘ldiring"]
  },
  {
    icon: <Landmark />,
    title: "IELTS va Milliy sertifikat",
    desc: "Rasmiy imtihon uchun format, vaqt va ball bilan tanishib boring.",
    steps: ["To‘liq Reading mock’larni vaqt bilan yeching", "Writing feedback orqali xatolarni tuzating", "Speaking topshiriqlarida 2 daqiqa javob bering", "Har hafta bitta to‘liq mock yakunlang"]
  },
  {
    icon: <Trophy />,
    title: "O‘z natijangizni isbotlang",
    desc: "Passport — darajangiz, streak va yutuqlaringiz bir joyda.",
    steps: ["Darajangizni yangilab turing", "Yutuq va sertifikatlarni to‘plang", "Havolani nusxalab, do‘st yoki ish beruvchiga yuboring", "Streak’ni saqlab, odatni mustahkamlang"]
  }
];

const cefrFor = (percent: number) => [...CEFR_BANDS].reverse().find((band) => percent >= band.min) ?? CEFR_BANDS[0];

export default function OutcomeHub({ onBack }: { onBack?: () => void }) {
  const [tab, setTab] = useState<Tab>("passport");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("O‘quvchi");
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [streak, setStreak] = useState(0);
  const [achievements, setAchievements] = useState(0);
  const [bestScore, setBestScore] = useState<number | null>(null);
  const [chosenLevel, setChosenLevel] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      if (!supabaseClient) {
        setLoading(false);
        return;
      }
      try {
        setChosenLevel(localStorage.getItem("ptg-cefr-level") || "");
      } catch {}
      try {
        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) {
          if (live) setNotice("Passport to‘liq ko‘rinishi uchun tizimga kiring. Mehmon rejimida namuna ko‘rsatiladi.");
          if (live) setLoading(false);
          return;
        }
        const [profileRes, statRes, achRes, readRes] = await Promise.all([
          supabaseClient.from("profiles").select("display_name,username").eq("id", user.id).maybeSingle(),
          supabaseClient.from("learner_stats").select("xp,level,streak_days").eq("user_id", user.id).maybeSingle(),
          supabaseClient.from("user_achievements").select("achievement_id", { count: "exact", head: true }).eq("user_id", user.id).not("completed_at", "is", null),
          supabaseClient.from("reading_attempts").select("score").eq("user_id", user.id)
        ]);
        if (!live) return;
        setName(profileRes.data?.display_name || profileRes.data?.username || user.email?.split("@")[0] || "O‘quvchi");
        setXp(Number(statRes.data?.xp || 0));
        setLevel(Number(statRes.data?.level || 1));
        setStreak(Number(statRes.data?.streak_days || 0));
        setAchievements(achRes.count || 0);
        const scores = (readRes.data || []).map((row: any) => Number(row.score)).filter((n: number) => Number.isFinite(n));
        setBestScore(scores.length ? Math.max(...scores) : null);
      } catch (e: any) {
        if (live) setNotice(e?.message || "Ma’lumotlarni yuklab bo‘lmadi.");
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => { live = false; };
  }, []);

  const cefr = bestScore !== null ? cefrFor(bestScore) : chosenLevel ? cefrFor(CEFR_BANDS.find((b) => b.level === chosenLevel)?.min ?? 0) : null;
  const bandCount = cefr ? CEFR_BANDS.find((b) => b.level === cefr.level)?.min ?? 0 : 0;

  const copyPassport = async () => {
    const text = `LVLUP English Passport\nIsm: ${name}\nCEFR daraja: ${cefr ? cefr.level + " (" + cefr.label + ")" : "hali aniqlanmagan"}\nXP: ${xp} · Level: ${level} · Streak: ${streak} kun\nYutuqlar: ${achievements}\nTekshirish: lvlup.uz/passport`;
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Passport matni nusxalandi. Endi uni yuborishingiz mumkin.");
    } catch {
      setNotice("Nusxalab bo‘lmadi. Matnni qo‘lda belgilab oling.");
    }
  };

  const printCertificate = () => {
    const levelText = cefr ? `${cefr.level} — ${cefr.label}` : "Ingliz tili o‘quvchisi";
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>LVLUP Sertifikat</title>
<style>
body{font-family:Georgia,serif;margin:0;padding:40px;background:#f6f4ee}
.cert{max-width:820px;margin:0 auto;background:#fffdf7;border:10px double #b08d2e;padding:56px 60px;text-align:center;color:#231f17}
.brand{letter-spacing:6px;font-size:13px;color:#8a6d20}
h1{font-size:34px;margin:26px 0 6px}
.sub{color:#6b6151;font-size:15px;letter-spacing:2px}
.name{font-size:40px;margin:26px 0 6px;border-bottom:2px solid #b08d2e;display:inline-block;padding:0 18px 6px}
p{font-size:16px;line-height:1.7;color:#3a342a}
.level{font-size:24px;color:#8a6d20;font-weight:bold;margin:14px 0 26px}
.foot{display:flex;justify-content:space-between;margin-top:46px;font-size:13px;color:#6b6151}
</style></head><body>
<div class="cert">
<div class="brand">LVLUP · PATH TO GREATNESS</div>
<h1>Ingliz tili yutuq sertifikati</h1>
<div class="sub">CERTIFICATE OF ACHIEVEMENT</div>
<div class="name">${name.replace(/[<>&]/g, "")}</div>
<p>quyidagi darajani egallagani uchun taqdim etiladi</p>
<div class="level">${levelText}</div>
<p>XP: ${xp} · Level: ${level} · Kunlik streak: ${streak} kun · Yutuqlar: ${achievements}</p>
<div class="foot"><span>${new Date().toLocaleDateString("uz-UZ")}</span><span>LVLUP</span></div>
</div>
</body></html>`;
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) { setNotice("Sertifikat oynasi bloklandi. Brauzer ruxsatini bering."); return; }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  };

  const body = (
    <>
      {notice && <div className="notice">{notice}</div>}
      {tab === "passport" && (
        <div className="passport-wrap">
          <div className="passport-card">
            <div className="passport-top"><span>LVLUP · ENGLISH PASSPORT</span><BadgeCheck size={18} /></div>
            <div className="passport-id">
              <div className="passport-avatar"><UserRound size={34} /></div>
              <div>
                <small>ISM</small>
                <h2>{name}</h2>
                <span className="passport-level">{cefr ? `${cefr.level} · ${cefr.label}` : "Daraja aniqlanmagan"}</span>
              </div>
            </div>
            <div className="passport-stats">
              <div><Star size={15} /><b>{xp}</b><small>XP</small></div>
              <div><Trophy size={15} /><b>{level}</b><small>Level</small></div>
              <div><Flame size={15} /><b>{streak}</b><small>Streak</small></div>
              <div><BadgeCheck size={15} /><b>{achievements}</b><small>Yutuq</small></div>
            </div>
            <div className="passport-meter"><i style={{ width: (cefr ? bandCount : 0) + "%" }} /></div>
            <p className="passport-note">Daraja Reading mock natijasidan hisoblanadi. Har yangi natijada passport avtomatik yangilanadi.</p>
            <div className="passport-actions">
              <button onClick={copyPassport}><Copy size={15} /> Nusxalash</button>
              <button onClick={() => setTab("path")}><Share2 size={15} /> Natija yo‘li</button>
            </div>
          </div>
          <div className="passport-verify">
            <BadgeCheck size={18} />
            <div>
              <b>Tekshiriladigan natija</b>
              <p>Passport — daraja, XP, streak va yutuqlaringiz bir joyda. Uni ish beruvchi yoki universitetga yuborishingiz mumkin. Rasmiy hamkorlik yoqilgach, har bir passport unikal kod bilan tasdiqlanadi.</p>
            </div>
          </div>
        </div>
      )}

      {tab === "path" && (
        <div className="outcome-tracks">
          {TRACKS.map((track) => (
            <article key={track.title}>
              <div className="outcome-track-head"><span>{track.icon}</span><h3>{track.title}</h3></div>
              <p>{track.desc}</p>
              <ol>
                {track.steps.map((step) => (
                  <li key={step}><CheckCircle2 size={14} /> {step}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      )}

      {tab === "cert" && (
        <div className="cert-preview-wrap">
          <div className="cert-preview">
            <div className="cert-preview-brand">LVLUP · PATH TO GREATNESS</div>
            <h2>Ingliz tili yutuq sertifikati</h2>
            <small>CERTIFICATE OF ACHIEVEMENT</small>
            <div className="cert-preview-name">{name}</div>
            <p>ushbu sertifikat quyidagi darajani egallagani uchun beriladi</p>
            <div className="cert-preview-level">{cefr ? `${cefr.level} — ${cefr.label}` : "Ingliz tili o‘quvchisi"}</div>
            <div className="cert-preview-foot"><span>{new Date().toLocaleDateString("uz-UZ")}</span><span>LVLUP</span></div>
          </div>
          <button className="lime full" onClick={printCertificate}><Download size={16} /> Sertifikatni yuklab olish / chop etish</button>
          <p className="sub" style={{ marginTop: 10, fontSize: 12 }}>Rasmiy hamkorlik hali yo‘q — bu hozircha LVLUP ichki sertifikati. Hamkorlik yoqilganda u tekshiriladigan rasmiy hujjatga aylanadi.</p>
        </div>
      )}
    </>
  );

  return (
    <div className="content narrow">
      <button className="back" onClick={onBack}><ArrowLeft size={16} /> Bosh sahifa</button>
      <small className="limeText">PASSPORT · NATIJA</small>
      <h1>English Passport</h1>
      <p className="sub">Darajangiz, yutuqlaringiz va ingliz tili bilan ish/o‘qishga chiqish yo‘li — bir joyda.</p>
      <div className="tabs" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        <button className={tab === "passport" ? "sel" : ""} onClick={() => setTab("passport")}>Passport</button>
        <button className={tab === "path" ? "sel" : ""} onClick={() => setTab("path")}>Natija yo‘li</button>
        <button className={tab === "cert" ? "sel" : ""} onClick={() => setTab("cert")}>Sertifikat</button>
      </div>
      {loading ? <div className="notice">Yuklanmoqda…</div> : body}
    </div>
  );
}
