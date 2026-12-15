import { useState } from "react";
import { ArrowLeft, Headphones, BookOpen, PenLine, Mic, Clock, ShieldCheck } from "lucide-react";
import ReadingExam from "./ReadingExam";
import ListeningPractice from "./ListeningPractice";
import WritingPractice from "./WritingPractice";
import SkillsPractice from "./SkillsPractice";

type Track = "CEFR" | "IELTS";
type Skill = "Listening" | "Reading" | "Writing" | "Speaking";
const skillInfo = [
  { id: "Listening" as const, title: "Listening", uz: "Tinglab tushunish", icon: Headphones, cefr: "45 daqiqa", ielts: "30 daqiqa" },
  { id: "Reading" as const, title: "Reading", uz: "O‘qib tushunish", icon: BookOpen, cefr: "60 daqiqa", ielts: "60 daqiqa" },
  { id: "Writing" as const, title: "Writing", uz: "Yozma nutq", icon: PenLine, cefr: "60 daqiqa", ielts: "60 daqiqa" },
  { id: "Speaking" as const, title: "Speaking", uz: "Og‘zaki nutq", icon: Mic, cefr: "15 daqiqa", ielts: "11–14 daqiqa" },
];

export default function ExamCenter({ onBack }: { onBack?: () => void }) {
  const [track, setTrack] = useState<Track>("CEFR");
  const [skill, setSkill] = useState<Skill | null>(null);
  if (skill === "Reading" && track === "CEFR") return <ReadingExam onBack={() => setSkill(null)} />;
  if (skill === "Reading" && track === "IELTS") return <main className="content narrow"><button className="back" onClick={() => setSkill(null)}><ArrowLeft size={16}/> Orqaga</button><h1>IELTS Reading</h1><p className="sub">To‘liq IELTS Reading mock hali tayyor emas. Rasmiy format 60 daqiqada 40 savol va Academic yoki General Training matnlarini talab qiladi. Hozirgi qisqa mockni to‘liq imtihon deb ko‘rsatmaymiz.</p></main>;
  if (skill === "Listening") return <ListeningPractice onBack={() => setSkill(null)} />;
  if (skill === "Writing") return <WritingPractice onBack={() => setSkill(null)} />;
  if (skill === "Speaking") return <SkillsPractice mode="Speaking" onBack={() => setSkill(null)} />;

  return <main className="content narrow exam-center">
    <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button>
    <small className="limeText">EXAM CENTRE · FOUR SKILLS</small>
    <h1>To‘liq imtihon markazi</h1>
    <p className="sub">CEFR Multilevel va IELTS alohida yo‘nalishlarda. Har bir ko‘nikma alohida mashq qilinadi.</p>
    <div className="tabs" role="tablist" aria-label="Imtihon turi">
      <button className={track === "CEFR" ? "sel" : ""} onClick={() => setTrack("CEFR")}>CEFR · Multilevel</button>
      <button className={track === "IELTS" ? "sel" : ""} onClick={() => setTrack("IELTS")}>IELTS</button>
    </div>
    {track === "CEFR" ? <section className="word">
      <b>O‘zbekiston Multilevel</b>
      <p>Listening 35 savol · Reading 35 savol · Writing 2 topshiriq · Speaking 4 qism. Har bir ko‘nikma uchun alohida vaqt.</p>
      <small>Umumiy natija faqat to‘rtta ko‘nikma baholangandan keyin hisoblanadi.</small>
    </section> : <section className="word">
      <b>IELTS · Academic / General Training</b>
      <p>Listening 40 savol · Reading 40 savol · Writing 2 task · Speaking 3 part. Listening va Speaking ikkala modulda bir xil.</p>
      <small>Reading va Writing topshiriqlari Academic yoki General Training turiga mos bo‘lishi kerak.</small>
    </section>}
    <div className="grid-cards">
      {skillInfo.map(item => {
        const Icon = item.icon;
        return <button className="word exam-skill-card" key={item.id} onClick={() => setSkill(item.id)}>
          <Icon size={22}/><span><b>{item.title}</b><small>{item.uz}</small></span>
          <small><Clock size={13}/> {track === "CEFR" ? item.cefr : item.ielts}</small>
        </button>;
      })}
    </div>
    <div className="word exam-disclaimer">
      <ShieldCheck size={18}/>
      <p><b>Baholash haqida</b><br/>Mashq natijalari taxminiy. Ular rasmiy CEFR sertifikati yoki IELTS Test Report Form o‘rnini bosmaydi.</p>
    </div>
    {track === "IELTS" && <p className="sub">Eslatma: mavjud IELTS qisqa mock to‘liq IELTS imtihoni emas. IELTS uchun to‘liq 40 savolli Listening/Reading banki va haqiqiy vaqtli imtihon oqimi keyingi ishlab chiqish bosqichida to‘ldiriladi.</p>}
  </main>;
}
