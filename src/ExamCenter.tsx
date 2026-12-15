import { useMemo, useState } from "react";
import { ArrowLeft, Headphones, BookOpen, PenLine, Mic, Clock, ShieldCheck, CalendarClock, Play, CheckCircle2 } from "lucide-react";
import { getExamConfig, type ExamStage, type ExamTrack, type IeltsModule } from "./lib/examSession";

const stageMeta: Record<ExamStage, { title: string; uz: string; icon: typeof Headphones }> = {
  listening: { title: "Listening", uz: "Audio orqali tinglab tushunish", icon: Headphones },
  reading: { title: "Reading", uz: "Matnlarni o‘qib tushunish", icon: BookOpen },
  writing: { title: "Writing", uz: "Yozma topshiriqlar — AI tekshiruvi", icon: PenLine },
  speaking: { title: "Speaking", uz: "Og‘zaki topshiriqlar — AI tahlili", icon: Mic },
};

const stageOrder: ExamStage[] = ["listening", "reading", "writing", "speaking"];

export default function ExamCenter({ onBack }: { onBack?: () => void }) {
  const [track, setTrack] = useState<ExamTrack>("CEFR_MULTILEVEL");
  const [module, setModule] = useState<IeltsModule>("ACADEMIC");
  const [started, setStarted] = useState(false);
  const [speakingSeparately, setSpeakingSeparately] = useState(false);
  const [speakingDateTime, setSpeakingDateTime] = useState("");

  const config = useMemo(() => getExamConfig(track, module), [track, module]);
  const isIelts = track === "IELTS";

  const formatDuration = (seconds: number) => {
    const minutes = Math.round(seconds / 60);
    return minutes + " daqiqa";
  };

  if (started) {
    return <main className="content narrow exam-center mx-wrap">
      <button className="back" onClick={() => setStarted(false)}><ArrowLeft size={16}/> Imtihon sozlamalariga qaytish</button>
      <small className="limeText">EXAM MODE · {config.title.toUpperCase()}</small>
      <h1>Imtihon tuzilmasi</h1>
      <p className="sub">Bu yagona imtihon oqimi. Alohida Listening, Reading, Writing yoki Speaking mashq sahifalariga olib chiqilmaydi.</p>
      <div className="mx-steps">
        {stageOrder.map((stage, index) => {
          const meta = stageMeta[stage];
          const item = config.stages.find(s => s.stage === stage);
          return <div className="mx-step" key={stage}>
            <b>{index + 1}. {meta.title}</b>
            <div>{item ? formatDuration(item.durationSeconds) : "—"}</div>
          </div>;
        })}
      </div>
      <section className="mx-card">
        <h2>Savollar banki ulanadigan joy</h2>
        <p>Imtihon savollari hozircha ataylab kiritilmagan. Sen keyin 90 ta variant savollarini bazaga joylaysan. Har bir variantda aynan shu imtihon turiga mos Listening, Reading, Writing va Speaking materiallari bo‘lishi kerak.</p>
        <div className="mx-empty">
          <ShieldCheck size={26}/>
          <p>Hozircha savollar banki bo‘sh. Savollar ulanmaguncha haqiqiy imtihon boshlanmaydi — soxta yoki tasodifiy savollar ko‘rsatilmaydi.</p>
        </div>
      </section>
      <section className="mx-card">
        <h2>Imtihon bosqichlari</h2>
        <div className="mx-list">
          {stageOrder.map((stage, index) => {
            const meta = stageMeta[stage];
            const item = config.stages.find(s => s.stage === stage);
            const Icon = meta.icon;
            return <div className="mx-row" key={stage}>
              <div className="mx-top">
                <b><Icon size={17} style={{ verticalAlign: "middle", marginRight: 8 }}/>{index + 1}. {meta.title}</b>
                <span className="mx-timer"><Clock size={14}/>{item ? formatDuration(item.durationSeconds) : "—"}</span>
              </div>
              <p>{meta.uz}</p>
              <div className="mx-meta">
                {item?.requiredResponses ? <span>{item.requiredResponses} ta javob</span> : null}
                {item?.taskCount ? <span>{item.taskCount} ta topshiriq/qism</span> : null}
                {stage === "listening" ? <span>Matn/audio bankdan olinadi, ovozli o‘qish qo‘llanadi</span> : null}
                {stage === "writing" || stage === "speaking" ? <span>AI baholaydi; inson tekshiruvchisi talab qilinmaydi</span> : null}
              </div>
            </div>;
          })}
        </div>
      </section>
      <p className="sub">Bu hozircha imtihon interfeysi va bosqichlar karkasi. Savollar banki, audio/ovoz va AI baholash ulanmaguncha natija yoki rasmiy imtihon deb ko‘rsatilmaydi.</p>
    </main>;
  }

  return <main className="content narrow exam-center mx-wrap">
    <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button>
    <small className="limeText">EXAM MODE · FULL TEST SIMULATION</small>
    <h1>Imtihon simulyatsiyasi</h1>
    <p className="sub">Bu bo‘lim alohida ko‘nikma mashqi emas. Haqiqiy imtihon tartibi, topshiriq turlari, darajasi va vaqtiga mos yagona to‘liq sinov uchun.</p>

    <section className="mx-card">
      <h2>Imtihon turini tanlang</h2>
      <div className="tabs" role="tablist" aria-label="Imtihon turi">
        <button className={track === "CEFR_MULTILEVEL" ? "sel" : ""} onClick={() => setTrack("CEFR_MULTILEVEL")}>CEFR · Multilevel</button>
        <button className={track === "IELTS" ? "sel" : ""} onClick={() => setTrack("IELTS")}>IELTS</button>
      </div>
      {isIelts && <div className="tabs" role="tablist" aria-label="IELTS moduli">
        <button className={module === "ACADEMIC" ? "sel" : ""} onClick={() => setModule("ACADEMIC")}>Academic</button>
        <button className={module === "GENERAL_TRAINING" ? "sel" : ""} onClick={() => setModule("GENERAL_TRAINING")}>General Training</button>
      </div>}
      <div className="mx-grid2">
        <div className="mx-kpi"><small>FORMAT</small><b>{config.title}</b></div>
        <div className="mx-kpi"><small>BOSQICHLAR</small><b>4 ta</b></div>
      </div>
    </section>

    <section className="mx-card">
      <h2>Imtihon tarkibi</h2>
      <div className="mx-list">
        {stageOrder.map((stage, index) => {
          const meta = stageMeta[stage];
          const item = config.stages.find(s => s.stage === stage);
          const Icon = meta.icon;
          return <div className="mx-row" key={stage}>
            <div className="mx-top">
              <b><Icon size={17} style={{ verticalAlign: "middle", marginRight: 8 }}/>{index + 1}. {meta.title}</b>
              <span className="mx-timer"><Clock size={14}/>{item ? formatDuration(item.durationSeconds) : "—"}</span>
            </div>
            <p>{meta.uz}</p>
            <div className="mx-meta">
              {item?.requiredResponses ? <span>{item.requiredResponses} ta savol</span> : null}
              {item?.taskCount ? <span>{item.taskCount} ta topshiriq/qism</span> : null}
            </div>
          </div>;
        })}
      </div>
    </section>

    <section className="mx-card">
      <h2><CalendarClock size={19} style={{ verticalAlign: "middle", marginRight: 8 }}/>Speaking vaqtini belgilash</h2>
      <p>Speaking boshqa bosqichlardan keyin shu sessiyada yoki alohida belgilangan vaqtda topshirilishi mumkin.</p>
      <label className="mx-check"><input type="checkbox" checked={speakingSeparately} onChange={e => setSpeakingSeparately(e.target.checked)}/> Speaking’ni alohida vaqtga rejalashtirish</label>
      {speakingSeparately && <input aria-label="Speaking sanasi va vaqti" type="datetime-local" value={speakingDateTime} onChange={e => setSpeakingDateTime(e.target.value)} className="mx-input"/>}
    </section>

    <div className="mx-warn">
      <ShieldCheck size={18}/>
      <span>Savollar banki hozircha kiritilmaydi. 90 ta variantni keyin o‘zing bazaga qo‘shasan. Har bir variantdagi savollar bir xil imtihon formati va tegishli darajaga mos bo‘lishi kerak. Listening matnini ovoz chiqarib o‘qish, Writing va Speaking’ni AI orqali tahlil qilish keyingi ulanish bosqichida bajariladi.</span>
    </div>
    <div className="mx-actions">
      <button className="primary" onClick={() => setStarted(true)}><Play size={16}/> Imtihon tuzilmasini ko‘rish</button>
    </div>
    <p className="sub">Hozir bu tugma faqat imtihon tuzilmasini ochadi. Savollar ulanmagani uchun vaqt hisoblagichi va haqiqiy topshirish oqimi hali ishga tushmaydi.</p>
  </main>;
}
