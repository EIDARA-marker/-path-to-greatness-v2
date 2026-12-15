import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, CalendarClock, Clock, Headphones, Mic, PenLine, Play, ShieldCheck, AlertCircle, RefreshCw } from "lucide-react";
import { getExamConfig, type ExamStage, type ExamTrack, type IeltsModule } from "./lib/examSession";
import { supabaseClient } from "./lib/supabase";
import "./mock-exam.css";

type SessionStatus = "draft" | "awaiting_bank" | "in_progress" | "awaiting_speaking" | "completed" | "cancelled";
type StageState = { status: "locked" | "active" | "completed"; answersSaved: boolean; remainingSeconds: number };
type ExamSessionRow = {
  id: string;
  track: ExamTrack;
  ielts_module: IeltsModule | null;
  status: SessionStatus;
  current_stage: ExamStage;
  speaking_scheduled_at: string | null;
  stage_progress: Record<ExamStage, StageState>;
  created_at: string;
  updated_at: string;
};

const stageOrder: ExamStage[] = ["listening", "reading", "writing", "speaking"];
const stageMeta: Record<ExamStage, { title: string; uz: string; icon: typeof Headphones }> = {
  listening: { title: "Listening", uz: "Audio tinglash va imtihon savollariga javob berish", icon: Headphones },
  reading: { title: "Reading", uz: "Matnlar va ularga bog‘langan savollar", icon: BookOpen },
  writing: { title: "Writing", uz: "Imtihon topshiriqlariga yozma javob va AI tahlili", icon: PenLine },
  speaking: { title: "Speaking", uz: "Imtihon qismlari bo‘yicha og‘zaki javob va AI tahlili", icon: Mic },
};

function emptyProgress(config: ReturnType<typeof getExamConfig>): Record<ExamStage, StageState> {
  return Object.fromEntries(config.stages.map((item, index) => [item.stage, {
    status: index === 0 ? "active" : "locked",
    answersSaved: false,
    remainingSeconds: item.durationSeconds,
  }])) as Record<ExamStage, StageState>;
}

function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return minutes + " daqiqa";
}

function formatDate(value: string | null) {
  if (!value) return "Belgilanmagan";
  return new Intl.DateTimeFormat("uz-UZ", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function ExamCenter({ onBack }: { onBack?: () => void }) {
  const [track, setTrack] = useState<ExamTrack>("CEFR_MULTILEVEL");
  const [module, setModule] = useState<IeltsModule>("ACADEMIC");
  const [speakingSeparately, setSpeakingSeparately] = useState(false);
  const [speakingDateTime, setSpeakingDateTime] = useState("");
  const [session, setSession] = useState<ExamSessionRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [checks, setChecks] = useState({ internet: false, audio: false, microphone: false, quietPlace: false });

  const config = useMemo(() => getExamConfig(track, module), [track, module]);
  const isIelts = track === "IELTS";

  async function loadSession() {
    if (!supabaseClient) {
      setNotice("Supabase ulanishi topilmadi. Imtihon sessiyasini hisoblar orasida saqlash uchun ulanish sozlangan bo‘lishi kerak.");
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      setNotice("Exam Mode sessiyasini saqlash uchun akkauntga kirish kerak.");
      setSession(null);
      setLoading(false);
      return;
    }
    const { data, error } = await supabaseClient
      .from("exam_mode_sessions")
      .select("id,track,ielts_module,status,current_stage,speaking_scheduled_at,stage_progress,created_at,updated_at")
      .eq("user_id", user.id)
      .in("status", ["draft", "awaiting_bank", "in_progress", "awaiting_speaking"])
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      setNotice(error.message.includes("exam_mode_sessions")
        ? "Imtihon sessiyasi jadvali hali bazaga ulanmagan. Migratsiya qo‘llangach, sessiyalar akkauntda saqlanadi."
        : "Sessiyani yuklashda xatolik: " + error.message);
      setSession(null);
    } else {
      setSession(data as ExamSessionRow | null);
      if (data) {
        setTrack(data.track);
        setModule(data.ielts_module || "ACADEMIC");
        setSpeakingSeparately(Boolean(data.speaking_scheduled_at));
        setSpeakingDateTime(data.speaking_scheduled_at ? new Date(data.speaking_scheduled_at).toISOString().slice(0, 16) : "");
      }
    }
    setLoading(false);
  }

  useEffect(() => { void loadSession(); }, []);

  async function saveSession() {
    if (!supabaseClient) {
      setNotice("Supabase ulanmagan. Sessiya akkauntga saqlanmadi.");
      return;
    }
    if (speakingSeparately) {
      const scheduled = new Date(speakingDateTime);
      if (!speakingDateTime || Number.isNaN(scheduled.getTime()) || scheduled.getTime() <= Date.now()) {
        setNotice("Speaking uchun kelajakdagi sana va vaqtni tanlang.");
        return;
      }
    }
    setSaving(true);
    setNotice("");
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      setNotice("Sessiyani saqlash uchun akkauntga kiring.");
      setSaving(false);
      return;
    }
    const now = new Date().toISOString();
    const payload = {
      user_id: user.id,
      track,
      ielts_module: isIelts ? module : null,
      status: "awaiting_bank" as const,
      current_stage: "listening" as const,
      speaking_scheduled_at: speakingSeparately ? new Date(speakingDateTime).toISOString() : null,
      stage_progress: emptyProgress(config),
      updated_at: now,
    };
    if (session) {
      const { error } = await supabaseClient.from("exam_mode_sessions")
        .update(payload).eq("id", session.id).eq("user_id", user.id);
      if (error) setNotice("Sessiyani saqlab bo‘lmadi: " + error.message);
      else {
        await loadSession();
        setNotice("Imtihon sozlamalari saqlandi.");
      }
    } else {
      const { data, error } = await supabaseClient.from("exam_mode_sessions")
        .insert(payload)
        .select("id,track,ielts_module,status,current_stage,speaking_scheduled_at,stage_progress,created_at,updated_at")
        .single();
      if (error) setNotice("Sessiyani saqlab bo‘lmadi: " + error.message);
      else if (data) {
        setSession(data as ExamSessionRow);
        setNotice("Imtihon sessiyasi akkauntingizga saqlandi. Savollar banki ulanmagani uchun vaqt hisoblagichi va topshirish hali boshlanmadi.");
      }
    }
    setSaving(false);
  }

  async function cancelSession() {
    if (!session || !supabaseClient) return;
    setSaving(true);
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) { setSaving(false); return; }
    const { error } = await supabaseClient.from("exam_mode_sessions")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", session.id).eq("user_id", user.id);
    if (error) setNotice("Sessiyani bekor qilishda xatolik: " + error.message);
    else { setSession(null); setNotice("Saqlangan imtihon sessiyasi bekor qilindi."); }
    setSaving(false);
  }

  const activeConfig = session ? getExamConfig(session.track, session.ielts_module || "ACADEMIC") : config;
  const formatDetails: Record<ExamStage, string> = track === "CEFR_MULTILEVEL"
    ? {
        listening: "6 qism · 35 savol · turli audio matnlar va moslashtirish, tanlash, bo‘sh joyni to‘ldirish kabi topshiriqlar.",
        reading: "5 qism · 35 savol · turli matnlar, asosiy fikr, detal va mantiqiy bog‘lanishni tushunish.",
        writing: "2 qism · jami 3 ta yozma matn. Har bir topshiriq uchun alohida javob maydoni va vaqt nazorati.",
        speaking: "4 qism: shaxsiy savollar, rasmlarni taqqoslash, tajriba haqida gapirish va fikrni asoslash.",
      }
    : {
        listening: "4 audio qism · 40 savol. Kundalik suhbat, monolog, ta’limiy suhbat va akademik monolog.",
        reading: module === "ACADEMIC"
          ? "3 ta uzun akademik matn · 40 savol."
          : "3 bo‘lim · 40 savol. Kundalik e’lonlar, ishga oid matnlar va umumiy mavzudagi uzun matn.",
        writing: module === "ACADEMIC"
          ? "2 task: grafik/jadval/diagramma bo‘yicha hisobot va argumentativ essay."
          : "2 task: vaziyatga mos xat va argumentativ essay.",
        speaking: "3 part: tanish mavzulardagi savollar, 1–2 daqiqalik individual nutq va chuqurroq muhokama. Umumiy vaqt 11–14 daqiqa.",
      };

  return <main className="content narrow exam-center mx-wrap">
    <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button>
    <small className="limeText">EXAM MODE · FULL EXAM ENGINE</small>
    <h1>To‘liq imtihon simulyatsiyasi</h1>
    <p className="sub">CEFR Multilevel yoki IELTS imtihonini bitta sessiyada topshirish uchun tayyorlangan oqim. Alohida ko‘nikma mashqlari bu yerdan ochilmaydi.</p>

    {session && <section className="mx-card">
      <div className="mx-top"><h2>Saqlangan imtihon sessiyasi</h2><span className="mx-timer"><RefreshCw size={14}/> {session.status === "awaiting_speaking" ? "Speaking kutilmoqda" : "Savollar banki kutilmoqda"}</span></div>
      <p><b>{getExamConfig(session.track, session.ielts_module || "ACADEMIC").title}</b></p>
      <p>Yaratilgan: {formatDate(session.created_at)}</p>
      {session.speaking_scheduled_at && <p>Speaking vaqti: <b>{formatDate(session.speaking_scheduled_at)}</b></p>}
      <div className="mx-steps">{stageOrder.map((stage, index) => {
        const state = session.stage_progress?.[stage];
        return <div className={"mx-step " + (state?.status === "completed" ? "done" : state?.status === "active" ? "on" : "")} key={stage}>
          <b>{index + 1}. {stageMeta[stage].title}</b><div>{state?.status === "completed" ? "Tugallangan" : state?.status === "active" ? "Keyingi bosqich" : "Kutilmoqda"}</div>
        </div>;
      })}</div>
      <div className="mx-warn"><AlertCircle size={18}/><span>Yakuniy ball va CEFR/IELTS taxminiy darajasi Speaking ham topshirilib, barcha bo‘limlar yakunlanmaguncha ko‘rsatilmaydi. Hozircha savollar banki ulanmagan.</span></div>
      <div className="mx-actions"><button className="secondary" onClick={cancelSession} disabled={saving}>Sessiyani bekor qilish</button></div>
    </section>}

    <section className="mx-card">
      <h2>1. Imtihon turini tanlang</h2>
      <div className="tabs" role="tablist" aria-label="Imtihon turi">
        <button className={track === "CEFR_MULTILEVEL" ? "sel" : ""} onClick={() => { if (!session) setTrack("CEFR_MULTILEVEL"); }}>CEFR · Multilevel</button>
        <button className={track === "IELTS" ? "sel" : ""} onClick={() => { if (!session) setTrack("IELTS"); }}>IELTS</button>
      </div>
      {isIelts && <div className="tabs" role="tablist" aria-label="IELTS moduli">
        <button className={module === "ACADEMIC" ? "sel" : ""} onClick={() => { if (!session) setModule("ACADEMIC"); }}>Academic</button>
        <button className={module === "GENERAL_TRAINING" ? "sel" : ""} onClick={() => { if (!session) setModule("GENERAL_TRAINING"); }}>General Training</button>
      </div>}
      <div className="mx-grid2">
        <div className="mx-kpi"><small>FORMAT</small><b>{config.title}</b></div>
        <div className="mx-kpi"><small>BO‘LIMLAR</small><b>4 ta · bir sessiya</b></div>
      </div>
    </section>

    <section className="mx-card">
      <h2>2. Imtihon tartibi va vaqti</h2>
      <div className="mx-list">{stageOrder.map((stage, index) => {
        const meta = stageMeta[stage];
        const item = config.stages.find(s => s.stage === stage);
        const Icon = meta.icon;
        return <div className="mx-row" key={stage}>
          <div className="mx-top"><b><Icon size={17} style={{ verticalAlign: "middle", marginRight: 8 }}/>{index + 1}. {meta.title}</b><span className="mx-timer"><Clock size={14}/>{item ? formatDuration(item.durationSeconds) : "—"}</span></div>
          <p>{meta.uz}</p>
          <p className="sub">{formatDetails[stage]}</p>
          <div className="mx-meta">
            {item?.requiredResponses ? <span>{item.requiredResponses} ta javob</span> : null}
            {item?.taskCount ? <span>{item.taskCount} ta topshiriq/qism</span> : null}
          </div>
        </div>;
      })}</div>
      <p className="sub">Tartib o‘zgarmaydi: Listening → Reading → Writing → Speaking. Har bir bo‘lim tugagach, javoblar va qolgan vaqt sessiyada saqlanadi.</p>
    </section>

    <section className="mx-card">
      <h2><CalendarClock size={19} style={{ verticalAlign: "middle", marginRight: 8 }}/>3. Speaking vaqtini rejalashtirish</h2>
      <p>Agar Speaking ertaga yoki boshqa vaqtda bo‘lsa, qolgan bo‘limlar tugagach sessiya saqlanadi. Foydalanuvchi qayta kirib Speaking’ni davom ettiradi.</p>
      <label className="mx-check"><input type="checkbox" checked={speakingSeparately} disabled={Boolean(session)} onChange={e => setSpeakingSeparately(e.target.checked)}/> Speaking’ni alohida vaqtga belgilash</label>
      {speakingSeparately && <input aria-label="Speaking sanasi va vaqti" type="datetime-local" value={speakingDateTime} disabled={Boolean(session)} onChange={e => setSpeakingDateTime(e.target.value)} className="mx-input"/>}
    </section>

    <section className="mx-card">
      <h2>4. Imtihondan oldingi tayyorgarlik</h2>
      <p>Imtihon boshlanishidan oldin quyidagilarni tekshiring:</p>
      {([
        ["internet", "Internet aloqasi barqaror"],
        ["audio", "Listening uchun quloqchin yoki ovoz chiqargich tayyor"],
        ["microphone", "Speaking uchun mikrofon ishlaydi"],
        ["quietPlace", "Tinch joy va yetarli vaqt bor"],
      ] as const).map(([key, label]) => <label className="mx-check" key={key}><input type="checkbox" checked={checks[key]} onChange={e => setChecks(prev => ({ ...prev, [key]: e.target.checked }))}/>{label}</label>)}
    </section>

    <div className="mx-warn"><ShieldCheck size={18}/><span>Savollar bankiga tegilmadi va yangi savol qo‘shilmadi. Hozirgi bosqichda faqat imtihon sessiyasi, sozlamalar, Speaking jadvali va natijani bloklash qoidasi tayyorlanmoqda. Bank ulanmaguncha haqiqiy test, vaqt hisoblagichi va ball hisoblash ishga tushmaydi.</span></div>
    {notice && <p className="sub" role="status">{notice}</p>}
    <div className="mx-actions">
      <button className="primary" onClick={saveSession} disabled={saving || loading || Boolean(session) || !Object.values(checks).every(Boolean)}>
        {saving ? "Saqlanmoqda…" : <><Play size={16}/> Imtihon sessiyasini saqlash</>}
      </button>
      <button className="secondary" onClick={loadSession} disabled={loading || saving}><RefreshCw size={16}/> Qayta yuklash</button>
    </div>
    <p className="sub">Saqlash tugmasi barcha 4 ta tayyorgarlik tekshiruvi belgilanganidan keyin faollashadi. Bu hozircha imtihonni boshlamaydi — savollar banki ataylab ulanmagan.</p>
    {loading && <p className="sub">Saqlangan sessiya tekshirilmoqda…</p>}
  </main>;
}
