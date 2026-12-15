import {lazy,Suspense,useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,Clock,CheckCircle2,XCircle,Trophy,FileText,ChevronRight,ChevronLeft} from "lucide-react";
import mock5 from "./data/readingMocks5.json";
import mock6 from "./data/readingMocks6.json";
import mock7 from "./data/readingMocks7.json";
import mock8 from "./data/readingMocks8.json";
import mock9 from "./data/readingMocks9.json";
import mock10 from "./data/readingMocks10.json";
import "./reading-exam.css";
import {logMistake} from "./lib/mistakes";
import {saveReadingAttempt} from "./lib/progress";
import {createActiveStudyTimer} from "./lib/studyTimer";

export type ExamItem={n:number;kind:"gap"|"mcq"|"letter"|"tfng";text:string;choices?:string[];answer:string};
export type ExamPart={number:number;title:string;instruction:string;passage?:string;optionsTitle?:string;options?:{key:string;text:string}[];texts?:{key:string;title:string;body:string}[];items:ExamItem[]};
export type ExamMock={id:string;title:string;durationMin:number;parts:ExamPart[]};

const mocks=[mock5,mock6,mock7,mock8,mock9,mock10] as unknown as ExamMock[];
const SkillsPractice=lazy(()=>import("./SkillsPractice"));
const norm=(value:string)=>String(value??"").toLowerCase().replace(/[’‘ʻ`´']/g,"'").replace(/[.,!?;:()\[\]]/g,"").replace(/\s+/g," ").trim();
const isCorrect=(item:ExamItem,value:string|undefined)=>{
  if(!value)return false;
  const accepted=String(item.answer).split("|").map(norm);
  const picked=item.choices&&/^[A-J]$/.test(value)?(item.choices[value.charCodeAt(0)-65]??value):value;
  return accepted.includes(norm(value))||accepted.includes(norm(picked));
};
const totalItems=(mock:ExamMock)=>mock.parts.reduce((sum,part)=>sum+part.items.length,0);

const CEFR_BANDS=[
 {level:"A1",min:0,label:"Eng boshlang‘ich",note:"Qisqa va sodda matnlardagi asosiy ma’noni topasiz."},
 {level:"A2",min:40,label:"Boshlang‘ich",note:"Kundalik mavzudagi oddiy matnlarni tushunasiz."},
 {level:"B1",min:55,label:"O‘rta",note:"Ko‘p uchraydigan mavzulardagi matnlarni yaxshi tushunasiz."},
 {level:"B2",min:70,label:"Yuqori o‘rta",note:"Murakkabroq matnlarda asosiy fikr va tafsilotlarni ilg‘aysiz."},
 {level:"C1",min:85,label:"Erkin foydalanuvchi",note:"Uzun va murakkab matnlarni bemalol tushunasiz."}
];
const cefrOf=(percent:number)=>[...CEFR_BANDS].reverse().find(band=>percent>=band.min)??CEFR_BANDS[0];
const nextBandOf=(percent:number)=>CEFR_BANDS.find(band=>band.min>percent);

type Props={onBack?:()=>void};

export default function ReadingExam({onBack}:Props){
 const [active,setActive]=useState<ExamMock|null>(null);
 const [partIndex,setPartIndex]=useState(0);
 const [answers,setAnswers]=useState<Record<number,string>>({});
 const [submitted,setSubmitted]=useState(false);
 const [remaining,setRemaining]=useState(0);
 const [practice,setPractice]=useState(false);
 const studyTimerRef=useRef<ReturnType<typeof createActiveStudyTimer>|null>(null);

 useEffect(()=>()=>{studyTimerRef.current?.finish();studyTimerRef.current=null;},[]);

 useEffect(()=>{
  if(!active||submitted)return;
  const timer=setInterval(()=>{
   setRemaining(value=>{
    if(value<=1){setSubmitted(true);return 0;}
    return value-1;
   });
  },1000);
  return()=>clearInterval(timer);
 },[active,submitted]);

 const start=(mock:ExamMock)=>{
  studyTimerRef.current?.finish();
  studyTimerRef.current=createActiveStudyTimer(180_000,"reading_mock");
  setActive(mock);setPartIndex(0);setAnswers({});setSubmitted(false);
  setRemaining(mock.durationMin*60);
  if(typeof window!=="undefined")window.scrollTo({top:0,behavior:"smooth"});
 };

 const score=useMemo(()=>{
  if(!active)return {correct:0,total:0,percent:0,perPart:[] as {part:number;correct:number;total:number}[]};
  let correct=0,total=0;
  const perPart=active.parts.map(part=>{
   const partCorrect=part.items.filter(item=>isCorrect(item,answers[item.n])).length;
   correct+=partCorrect;total+=part.items.length;
   return {part:part.number,correct:partCorrect,total:part.items.length};
  });
  return {correct,total,percent:total?Math.round(correct/total*100):0,perPart};
 },[active,answers]);

 useEffect(()=>{
  if(!submitted||!active)return;
  active.parts.forEach(part=>part.items.forEach(item=>{
   const given=answers[item.n];
   if(isCorrect(item,given))return;
   const correctAnswer=String(item.answer).split("|")[0];
   logMistake({source:"Reading imtihoni",level:"Multilevel",question:item.text,options:item.choices,answer:correctAnswer,picked:given,explanationUz:part.title+" · To‘g‘ri javob: "+correctAnswer});
  }));
  const durationSeconds=studyTimerRef.current?.finish()??Math.max(0,active.durationMin*60-remaining);
  studyTimerRef.current=null;
  void saveReadingAttempt(String(active.id),score.percent,{durationSeconds,metadata:{activity:"reading_mock",title:active.title}}).catch(error=>console.warn("Reading natijasini saqlab bo‘lmadi",error));
 },[submitted,active,answers,score.percent,remaining]);

 if(practice)return <Suspense fallback={<div className="route-loading"><span className="lugat-spinner"/>Yuklanmoqda…</div>}><SkillsPractice mode="Reading" onBack={()=>setPractice(false)}/></Suspense>;
 if(!active)return <div className="rex-hub">
  <div className="rex-hub-head">
   <small>MULTILEVEL · READING</small>
   <h1>To‘liq reading imtihoni</h1>
   <p>Rasmiy Multilevel formatidagi {mocks.length} ta to‘liq mock test. Har birida 5 qism va 35 savol bor. Imtihon kabi ishlang: vaqt hisoblanadi, javoblar varag‘i alohida.</p>
  </div>
  <div className="rex-mock-grid">
   {mocks.map(mock=><div className="rex-mock-card" key={mock.id}>
    <div className="rex-mock-top"><FileText size={18}/><span>{mock.parts.length} qism · {totalItems(mock)} savol</span></div>
    <h3>{mock.title}</h3>
    <p>Part 1–5 · bo‘shliqlar, moslashtirish, sarlavhalar, tushunish</p>
    <div className="rex-mock-meta"><span><Clock size={14}/>{mock.durationMin} daqiqa</span><span>35 savol</span></div>
    <button className="rex-start" onClick={()=>start(mock)}>Imtihonni boshlash <ChevronRight size={16}/></button>
   </div>)}
  </div>
  <div className="rex-hub-foot">
   <button className="rex-back" onClick={()=>setPractice(true)}>Qisqa mashq matnlari</button>
   {onBack&&<button className="rex-back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button>}
  </div>
 </div>;

 const part=active.parts[partIndex];
 const answered=Object.keys(answers).length;

 if(submitted)return <div className="rex-sheet-page">
  <div className="rex-result-head">
   <Trophy size={22}/>
   <div><small>{active.title}</small><h1>Natija: {score.correct}/{score.total} ({score.percent}%)</h1></div>
  </div>
  {(()=>{const band=cefrOf(score.percent);const next=nextBandOf(score.percent);const need=next?Math.max(0,Math.ceil(next.min/100*score.total)-score.correct):0;return <>
   <div className="rex-cefr">
    <div className="rex-cefr-badge">{band.level}</div>
    <div className="rex-cefr-info">
     <small>CEFR DARAJASI · TAXMINIY</small>
     <h2>{band.level} — {band.label}</h2>
     <p>{band.note}</p>
     {next?<p className="rex-cefr-next">Keyingi <b>{next.level}</b> darajaga {need} ta to‘g‘ri javob yetmayapti.</p>:<p className="rex-cefr-next">Eng yuqori darajaga yetdingiz 🎉</p>}
    </div>
   </div>
   <div className="rex-scale">{CEFR_BANDS.map(item=><span key={item.level} className={item.level===band.level?"on":""} style={{flexGrow:item.level===band.level?1.6:1}}>{item.level}</span>)}</div>
  </>;})()}
  <div className="rex-part-scores">{score.perPart.map(row=><div key={row.part}><b>Part {row.part}</b><span>{row.correct}/{row.total}</span></div>)}</div>
  <div className="rex-review">
   {active.parts.map(partItem=><div key={partItem.number}>
    <h3>Part {partItem.number} · {partItem.title}</h3>
    {partItem.items.map(item=>{const given=answers[item.n];const ok=isCorrect(item,given);return <div className={"rex-review-row "+(ok?"ok":"bad")} key={item.n}>
     <b>{item.n}.</b>
     <div>
      <p>{item.text}</p>
      <small>Sizning javobingiz: <b>{given||"—"}</b></small>
      {!ok&&<small className="rex-answer">To‘g‘ri javob: <b>{String(item.answer).split("|")[0]}</b></small>}
     </div>
     {ok?<CheckCircle2 size={18}/>:<XCircle size={18}/>}
    </div>;})}
   </div>)}
  </div>
  <div className="rex-result-actions">
   <button className="rex-start" onClick={()=>{setActive(null);setSubmitted(false);setAnswers({});}}>Boshqa testni tanlash</button>
   <button className="rex-back" onClick={()=>{setSubmitted(false);setAnswers({});setPartIndex(0);setRemaining(active.durationMin*60);}}>Qayta ishlash</button>
  </div>
 </div>;

 return <div className="rex-run">
  <header className="rex-bar">
   <div className="rex-bar-left">
    <button className="rex-back" onClick={()=>{studyTimerRef.current?.finish();studyTimerRef.current=null;setActive(null);setAnswers({});}}><ArrowLeft size={16}/> Chiqish</button>
    <div><small>MULTILEVEL · READING</small><b>{active.title}</b></div>
   </div>
   <div className="rex-bar-right">
    <span className={"rex-timer "+(remaining<300?"urgent":"")}><Clock size={15}/>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,"0")}</span>
    <span className="rex-counter">{answered}/{score.total} javob</span>
   </div>
  </header>

  <div className="rex-paper">
   <div className="rex-parts">
    {active.parts.map((p,i)=><button key={p.number} className={i===partIndex?"on":""} onClick={()=>setPartIndex(i)}>Part {p.number}</button>)}
   </div>

   <div className="rex-instruction"><b>Part {part.number} · {part.title}</b><p>{part.instruction}</p></div>

   {part.options&&<div className="rex-options-letter"><b>{part.optionsTitle??"List of Headings"}</b>{part.options.map(o=><div key={o.key}><span>{o.key}</span>{o.text}</div>)}</div>}

   {part.passage&&<article className="rex-passage">{part.passage.split("\n").filter(Boolean).map((line,index)=><p key={index}>{line}</p>)}</article>}

   {part.texts&&<div className="rex-texts">{part.texts.map(text=><div key={text.key}><b>{text.key}. {text.title}</b><p>{text.body}</p></div>)}</div>}

   <div className="rex-questions">
    {part.items.map(item=><div className="rex-question" key={item.n}>
     <div className="rex-q-head"><span className="rex-q-num">{item.n}</span><p>{item.text}</p></div>
     {item.kind==="gap"&&<input className="rex-gap" value={answers[item.n]??""} onChange={e=>setAnswers(a=>({...a,[item.n]:e.target.value}))} placeholder="Javobni yozing" autoComplete="off"/>}
     {(item.kind==="mcq"||item.kind==="letter")&&<div className={item.kind==="letter"?"rex-letters":"rex-choices"}>
      {(item.choices??[]).map((choice,index)=>{
       const letter=item.kind==="letter"?String.fromCharCode(65+index):String.fromCharCode(65+index);
       const value=item.kind==="letter"?letter:String.fromCharCode(65+index);
       return <button key={choice} className={answers[item.n]===value?"chosen":""} onClick={()=>setAnswers(a=>({...a,[item.n]:value}))}>
        <b>{letter}</b>{item.kind==="mcq"&&choice}
       </button>;
      })}
     </div>}
     {item.kind==="tfng"&&<div className="rex-tfng">
      {(item.choices??["True","False","Not Given"]).map(choice=><button key={choice} className={answers[item.n]===choice?"chosen":""} onClick={()=>setAnswers(a=>({...a,[item.n]:choice}))}>{choice}</button>)}
     </div>}
    </div>)}
   </div>

   <div className="rex-nav-row">
    <button className="rex-back" disabled={partIndex===0} onClick={()=>setPartIndex(i=>Math.max(0,i-1))}><ChevronLeft size={16}/> Oldingi qism</button>
    {partIndex<active.parts.length-1
     ?<button className="rex-start" onClick={()=>setPartIndex(i=>i+1)}>Keyingi qism <ChevronRight size={16}/></button>
     :<button className="rex-start" onClick={()=>setSubmitted(true)}>Imtihonni yakunlash <CheckCircle2 size={16}/></button>}
   </div>
  </div>

  <aside className="rex-sheet">
   <b>Javoblar varag‘i</b>
   <div className="rex-sheet-grid">
    {active.parts.flatMap(p=>p.items).map(item=><button key={item.n} className={answers[item.n]?"filled":""} onClick={()=>{
      const target=active.parts.findIndex(p=>p.items.some(i=>i.n===item.n));
      if(target>=0)setPartIndex(target);
     }}>{item.n}</button>)}
   </div>
   <small>{score.total-answered} ta savol qoldi</small>
   <button className="rex-start" onClick={()=>setSubmitted(true)}>Yakunlash</button>
  </aside>
 </div>;
}
