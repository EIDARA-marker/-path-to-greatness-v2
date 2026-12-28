import {lazy,Suspense,useCallback,useEffect,useRef,useState} from "react";
import {ArrowLeft,Clock,CheckCircle2,XCircle,Trophy,FileText,ChevronRight,ChevronLeft} from "lucide-react";
import mock5 from "./data/public/readingMocks5.json";
import mock6 from "./data/public/readingMocks6.json";
import mock7 from "./data/public/readingMocks7.json";
import mock8 from "./data/public/readingMocks8.json";
import mock9 from "./data/public/readingMocks9.json";
import mock10 from "./data/public/readingMocks10.json";
import ieltsReadingMock from "./data/public/ieltsReadingMock.json";
import cefrReadingMockV1 from "./data/public/cefrReadingMockV1.json";
import ieltsAcademicReadingV1 from "./data/public/ieltsAcademicReadingV1.json";
import ieltsGeneralReadingV1 from "./data/public/ieltsGeneralReadingV1.json";
import "./reading-exam.css";
import {logMistake} from "./lib/mistakes";
import {submitReadingAttempt, type ReadingAttemptResult} from "./lib/progress";

export type ExamItem={n:number;kind:"gap"|"mcq"|"letter"|"tfng";text:string;choices?:string[];wordLimit?:string|null};
export type ExamPart={number:number;title:string;instruction:string;passage?:string;optionsTitle?:string;options?:{key:string;text:string}[];texts?:{key:string;title:string;body:string}[];items:ExamItem[]};
export type ExamMock={id:string;title:string;durationMin:number;parts:ExamPart[];partLabel?:"Part"|"Section";track?:"cefr"|"ielts-academic"|"ielts-general"};

const ieltsAcademicMock: ExamMock = {
 id: "ielts-academic-v50",
 title: "IELTS Academic · Full Reading v50",
 durationMin: 60,
 track: "ielts-academic",
 parts: ieltsReadingMock.parts.map((part) => {
  const shared = part.questions.find((q) => (q.type === "matching_headings" || q.type === "matching_information") && q.options?.length);
  return {
   number: part.part,
   title: part.title,
   instruction: "Read the passage and answer all questions in this section.",
   passage: part.passage,
   optionsTitle: shared?.type === "matching_headings" ? "List of headings" : shared ? "Paragraph options" : undefined,
   options: shared?.options?.map(option => ({key:option.value,text:option.label.replace(/^([A-H]\.\s*|Paragraph\s+[A-H]\s*)/i, "")})),
   items: part.questions.map(q => ({
    n: q.number,
    kind: (q.type === "multiple_choice" ? "mcq" : q.type === "true_false_not_given" || q.type === "yes_no_not_given" ? "tfng" : q.type === "matching_headings" || q.type === "matching_information" ? "letter" : "gap") as ExamItem["kind"],
    text: q.prompt,
    choices: q.type === "multiple_choice" ? q.options?.map(option=>option.label) : q.type === "true_false_not_given" || q.type === "yes_no_not_given" ? q.options?.map(option=>option.value) : q.type === "matching_headings" || q.type === "matching_information" ? q.options?.map(option=>option.value) : undefined,
    wordLimit:q.wordLimit
   }))
  };
 })
};

const choiceLetter=(index:number)=>String.fromCharCode(65+index);
const ieltsGeneralMock: ExamMock = {
 id:"ielts-general-v1",
 title:"IELTS General Training · Full Reading v1",
 durationMin:60,
 partLabel:"Section",
 track:"ielts-general",
 parts:ieltsGeneralReadingV1.parts.map(part=>{
  const offset=ieltsGeneralReadingV1.parts.filter(p=>p.part<part.part).reduce((sum,p)=>sum+p.questions.length,0);
  return {
   number:part.part,title:part.title,instruction:"Read the texts and answer all questions in this section.",
   passage:part.part===3?part.passage:undefined,
   texts:part.part===1
    ?part.passage.split(/\n\s*\n/).filter(Boolean).reduce((groups,paragraph,index)=>{
      const groupIndex=index===0?0:index===1?1:index<=3?2:index<=5?3:4;
      (groups[groupIndex]??=[]).push(paragraph);
      return groups;
     },[] as string[][]).map((paragraphs,index)=>({key:String.fromCharCode(65+index),title:["Health and library services","Sport and community activities","Online information and public transport","Recycling and family facilities","Accessibility and council services"][index]??"Information",body:paragraphs.join("\n\n")}))
    :part.part===2
     ?[{key:"A",title:"Training and development",body:part.passage.split(/\n\s*\n/).slice(0,4).join("\n\n")},{key:"B",title:"Workplace procedures",body:part.passage.split(/\n\s*\n/).slice(4).join("\n\n")}]
     :undefined,
   items:part.questions.map(q=>({
    n:offset+q.number,
    kind:(q.type==="multiple_choice"?"mcq":q.type==="true_false_not_given"?"tfng":"gap") as ExamItem["kind"],
    text:q.prompt,
    choices:q.type==="short_answer"?undefined:q.options?.map(option=>option.label),
    wordLimit:q.wordLimit
   }))
  };
 })
};
const cefrDatabaseMock: ExamMock = {
 id:"cefr-database-v1",
 title:"CEFR Multilevel · Full Reading v1",
 durationMin:60,
 track:"cefr",
 parts:cefrReadingMockV1.parts.map(part=>{
  const heading=part.questions.find(q=>q.type==="headings");
  const offset=cefrReadingMockV1.parts.filter(p=>p.part<part.part).reduce((sum,p)=>sum+p.questions.length,0);
  return {
   number:part.part,title:part.title,instruction:({1:"Read the text and complete each gap using ONE WORD from the passage.",2:"Read the eight short texts. Match each text to one statement A–J. TWO statements are extra.",3:"Choose the best heading for each paragraph. There are more headings than paragraphs.",4:"Read the passage and answer the multiple-choice and TRUE/FALSE/NOT GIVEN questions.",5:"Read the passage. Complete the summary using ONE WORD for questions 30–33, then answer the multiple-choice questions 34–35."} as Record<number,string>)[part.part],passage:part.passage,
   optionsTitle:part.optionsTitle??(heading?"List of headings":undefined),
    options:part.options?.length?part.options:heading?.choices?.map((text,index)=>({key:choiceLetter(index),text})),
    texts:part.texts?.length?part.texts:undefined,
    items:part.questions.map((q,index)=>{
    const type=q.type??(q.choices?.length?"mcq":"short");
    const kind=(type==="short"?"gap":type==="tfng"?"tfng":type==="matching"||type==="headings"?"letter":"mcq") as ExamItem["kind"];
    const choices=type==="mcq"||type==="tfng"?q.choices:type==="matching"?q.choices:type==="headings"?q.choices?.map((_,i)=>choiceLetter(i)):undefined;
    return {n:offset+index+1,kind,text:q.q,choices,wordLimit:(q as {wordLimit?:string}).wordLimit??(type==="short"?"ONE WORD":undefined)};
   })
  };
 })
};
const ieltsAcademicDatabaseMock: ExamMock = {
 id:"ielts-academic-v1",
 title:"IELTS Academic · Full Reading v1",
 durationMin:60,
 track:"ielts-academic",
 parts:ieltsAcademicReadingV1.parts.map(part=>{
  const offset=ieltsAcademicReadingV1.parts.filter(p=>p.part<part.part).reduce((sum,p)=>sum+p.questions.length,0);
  return {
   number:part.part,title:part.title,instruction:"Read the passage and answer all questions in this section.",passage:part.passage,
   items:part.questions.map((q,index)=>{
    const type=q.type??(q.choices?.length===3&&q.choices.every((choice:string)=>["TRUE","FALSE","NOT GIVEN"].includes(String(choice).toUpperCase()))?"tfng":q.choices?.length?"mcq":"short");
    const kind=(type==="short"?"gap":type==="tfng"?"tfng":"mcq") as ExamItem["kind"];
    const choices=type==="short"?undefined:q.choices;
    return {n:offset+index+1,kind,text:q.q,choices};
   })
  };
 })
};
const withDefaultGapLimits=(mock:ExamMock):ExamMock=>({...mock,parts:mock.parts.map(part=>({...part,items:part.items.map(item=>item.kind==="gap"&&!item.wordLimit&&/ONE WORD/i.test(part.instruction)?{...item,wordLimit:"ONE WORD"}:item)}))});
const mocks=[mock5,mock6,mock7,mock8,mock9,mock10,cefrDatabaseMock,ieltsAcademicDatabaseMock,ieltsAcademicMock,ieltsGeneralMock].map(mock=>withDefaultGapLimits(mock as ExamMock));
const SkillsPractice=lazy(()=>import("./SkillsPractice"));
const totalItems=(mock:ExamMock)=>mock.parts.reduce((sum,part)=>sum+part.items.length,0);
const wordLimitCount=(limit?:string|null)=>{
 if(!limit)return null;
 const match=limit.match(/(ONE|TWO|THREE|FOUR|FIVE)/i);
 return match?({ONE:1,TWO:2,THREE:3,FOUR:4,FIVE:5} as Record<string,number>)[match[1].toUpperCase()]:null;
};
const pickedLabel=(item:ExamItem,value:string|undefined,part:ExamPart)=>{
 if(!value)return "—";
 if(item.kind==="mcq"&&/^[A-J]$/.test(value))return value+". "+(item.choices?.[value.charCodeAt(0)-65]??"");
 if(item.kind==="letter"){
  const text=part.options?.find(option=>option.key===value)?.text;
  return text?.trim()?value+" — "+text:value;
 }
 return value;
};
const answerLabel=(item:ExamItem,part:ExamPart,answer:string)=>{
 if(!answer)return "—";
 if(item.kind==="mcq"&&/^[A-J]$/.test(answer))return item.choices?.[answer.charCodeAt(0)-65]??answer;
 if(item.kind==="letter"){const text=part.options?.find(option=>option.key===answer)?.text;return text?.trim()?answer+" — "+text:answer;}
 return answer;
};

const ieltsGeneralBand=(correct:number)=>{
 if(correct>=40)return 9;if(correct>=39)return 8.5;if(correct>=37)return 8;if(correct>=36)return 7.5;
 if(correct>=34)return 7;if(correct>=32)return 6.5;if(correct>=30)return 6;if(correct>=27)return 5.5;
 if(correct>=23)return 5;if(correct>=19)return 4.5;if(correct>=15)return 4;if(correct>=12)return 3.5;
 if(correct>=9)return 3;if(correct>=6)return 2.5;if(correct>=3)return 2;return correct?1.5:0;
};
const ieltsBand=(correct:number)=>{
 if(correct>=39)return 9;if(correct>=37)return 8.5;if(correct>=35)return 8;if(correct>=33)return 7.5;
 if(correct>=30)return 7;if(correct>=27)return 6.5;if(correct>=23)return 6;if(correct>=19)return 5.5;
 if(correct>=15)return 5;if(correct>=13)return 4.5;if(correct>=10)return 4;if(correct>=8)return 3.5;
 if(correct>=6)return 3;if(correct>=4)return 2.5;if(correct>=2)return 2;if(correct===1)return 1;return 0;
};

type Props={onBack?:()=>void};

export default function ReadingExam({onBack}:Props){
 const [active,setActive]=useState<ExamMock|null>(null);
 const [partIndex,setPartIndex]=useState(0);
 const [answers,setAnswers]=useState<Record<number,string>>({});
 const [submitted,setSubmitted]=useState(false);
 const [remaining,setRemaining]=useState(0);
 const [practice,setPractice]=useState(false);
 const [serverResult,setServerResult]=useState<ReadingAttemptResult|null>(null);
 const [isSubmitting,setIsSubmitting]=useState(false);
 const [submitError,setSubmitError]=useState<string|null>(null);
 const submitLock=useRef(false);
 const timerExpired=useRef(false);

 const score={
  ...(serverResult?.score??{correct:0,total:active?totalItems(active):0,percent:0}),
  perPart:serverResult?.perPart??[]
 };
 const verifiedAnswers=serverResult?.answers??{};

 const finishExam=useCallback(async()=>{
  if(!active||submitted||submitLock.current)return;
  submitLock.current=true;
  timerExpired.current=true;
  setIsSubmitting(true);
  setSubmitError(null);
  try{
   const verified=await submitReadingAttempt(active.id,answers);
   setServerResult(verified);
   active.parts.forEach(part=>part.items.forEach(item=>{
    const given=answers[item.n];
    const itemResult=verified.answers[String(item.n)];
    if(itemResult?.correct)return;
    const correctText=answerLabel(item,part,itemResult?.answer??"");
    logMistake({
     source:"Reading imtihoni",
     level:active.id.startsWith("ielts-")?"IELTS":"Multilevel",
     question:item.text,
     options:item.choices,
     answer:correctText,
     picked:given,
     explanationUz:part.title+" · To‘g‘ri javob: "+correctText
    });
   }));
   setSubmitted(true);
  }catch(error){
   setSubmitError(error instanceof Error?error.message:"Reading natijasini serverda tekshirib bo‘lmadi. Qayta urinib ko‘ring.");
  }finally{
   submitLock.current=false;
   setIsSubmitting(false);
  }
 },[active,answers,submitted]);

 useEffect(()=>{
  if(!active||submitted||isSubmitting||remaining<=0)return;
  const timer=setInterval(()=>setRemaining(value=>Math.max(0,value-1)),1000);
  return()=>clearInterval(timer);
 },[active,submitted,isSubmitting,remaining>0]);

 useEffect(()=>{
  if(active&&!submitted&&remaining===0&&!isSubmitting&&!timerExpired.current){
   timerExpired.current=true;
   void finishExam();
  }
 },[active,submitted,remaining,isSubmitting,finishExam]);

 const start=(mock:ExamMock)=>{
  submitLock.current=false;
  timerExpired.current=false;
  setActive(mock);setPartIndex(0);setAnswers({});setSubmitted(false);
  setServerResult(null);setSubmitError(null);setIsSubmitting(false);
  setRemaining(mock.durationMin*60);
  if(typeof window!=="undefined")window.scrollTo({top:0,behavior:"smooth"});
 };
 if(practice)return <Suspense fallback={<div className="route-loading"><span className="lugat-spinner"/>Yuklanmoqda…</div>}><SkillsPractice mode="Reading" onBack={()=>setPractice(false)}/></Suspense>;

 if(!active)return <div className="rex-hub">
  <div className="rex-hub-head">
   <small>CEFR + IELTS · READING</small>
   <h1>To‘liq Reading imtihonlari</h1>
   <p>7 ta CEFR Multilevel, 2 ta IELTS Academic va 1 ta IELTS General Training to‘liq Reading sinovi. Har birida 40/35 savol, alohida vaqt va javoblar tahlili mavjud.</p>
  </div>
  <div className="rex-mock-grid">
   {mocks.map(mock=><div className="rex-mock-card" key={mock.id}>
    <div className="rex-mock-top"><FileText size={18}/><span>{mock.parts.length} qism · {totalItems(mock)} savol</span></div>
    <h3>{mock.title}</h3>
    <p>{mock.track==="ielts-general"?"3 section · 40 savol · Matching, Multiple Choice, True/False/Not Given va gap completion":mock.id.startsWith("ielts-")?"3 passage · 40 savol · IELTS Academic savol turlari":"5 part · bo‘shliqlar, moslashtirish, sarlavhalar va tushunish"}</p>
    <div className="rex-mock-meta"><span><Clock size={14}/>{mock.durationMin} daqiqa</span><span>{totalItems(mock)} savol</span></div>
    <button className="rex-start" onClick={()=>start(mock)}>Imtihonni boshlash <ChevronRight size={16}/></button>
   </div>)}
  </div>
  <div className="rex-hub-foot">
   <button className="rex-back" onClick={()=>setPractice(true)}>Reading bo‘lim mashqlari</button>
   {onBack&&<button className="rex-back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button>}
  </div>
 </div>;

 const part=active.parts[partIndex];
 const answered=Object.values(answers).filter(value=>value.trim().length>0).length;

 if(submitted)return <div className="rex-sheet-page">
  <div className="rex-result-head">
   <Trophy size={22}/>
   <div><small>{active.title}</small><h1>Natija: {score.correct}/{score.total} ({score.percent}%)</h1></div>
  </div>
  {active.id.startsWith("ielts-") ? <div className="rex-cefr">
    <div className="rex-cefr-badge">{(active.track==="ielts-general"?ieltsGeneralBand(score.correct):ieltsBand(score.correct)).toFixed(1)}</div>
    <div className="rex-cefr-info"><small>{active.track==="ielts-general"?"IELTS GENERAL TRAINING READING":"IELTS ACADEMIC READING"} · TAXMINIY BAND</small><h2>Band {(active.track==="ielts-general"?ieltsGeneralBand(score.correct):ieltsBand(score.correct)).toFixed(1)}</h2><p>{score.correct}/40 raw score asosidagi taxminiy konvertatsiya. Rasmiy band chegaralari test variantiga qarab farq qilishi mumkin.</p></div>
   </div> : <div className="rex-cefr">
    <div className="rex-cefr-badge">{score.correct}/{score.total}</div>
    <div className="rex-cefr-info"><small>CEFR MULTILEVEL READING · XOM NATIJA</small><h2>{score.percent}% to‘g‘ri</h2><p>Bu faqat Reading mashqining xom natijasi. Rasmiy Multilevel darajasi xom foizdan bevosita aniqlanmaydi: Reading balli Rasch usulida standartlashtiriladi, yakuniy CEFR darajasi esa to‘rt ko‘nikma natijasi asosida belgilanadi.</p></div>
   </div>}
  <div className="rex-part-scores">{score.perPart.map(row=><div key={row.part}><b>{active.partLabel??"Part"} {row.part}</b><span>{row.correct}/{row.total}</span></div>)}</div>
  <div className="rex-review">
   {active.parts.map(partItem=><div key={partItem.number}>
    <h3>{active.partLabel??"Part"} {partItem.number} · {partItem.title}</h3>
    {partItem.items.map(item=>{const given=answers[item.n];const itemResult=verifiedAnswers[String(item.n)];const ok=itemResult?.correct===true;const correctText=answerLabel(item,partItem,itemResult?.answer??"");return <div className={"rex-review-row "+(ok?"ok":"bad")} key={item.n}>
     <b>{item.n}.</b>
     <div>
      <p>{item.text}</p>
      <small>Sizning javobingiz: <b>{pickedLabel(item,given,partItem)}</b></small>
      {!ok&&<small className="rex-answer">To‘g‘ri javob: <b>{correctText}</b></small>}
     </div>
     {ok?<CheckCircle2 size={18}/>:<XCircle size={18}/>}
    </div>;})}
   </div>)}
  </div>
  <div className="rex-result-actions">
   <button className="rex-start" onClick={()=>{setActive(null);setSubmitted(false);setAnswers({});setServerResult(null);setSubmitError(null);}}>Boshqa testni tanlash</button>
   <button className="rex-back" onClick={()=>{timerExpired.current=false;setSubmitted(false);setAnswers({});setServerResult(null);setSubmitError(null);setPartIndex(0);setRemaining(active.durationMin*60);}}>Qayta ishlash</button>
  </div>
 </div>;

 return <div className="rex-run">
  <header className="rex-bar">
   <div className="rex-bar-left">
    <button className="rex-back" onClick={()=>{setActive(null);setAnswers({});setServerResult(null);setSubmitError(null);setSubmitted(false);}}><ArrowLeft size={16}/> Chiqish</button>
    <div><small>{active.track==="ielts-general"?"IELTS GENERAL TRAINING · READING":active.id.startsWith("ielts-")?"IELTS ACADEMIC · READING":"MULTILEVEL · READING"}</small><b>{active.title}</b></div>
   </div>
   <div className="rex-bar-right">
    <span className={"rex-timer "+(remaining<300?"urgent":"")}><Clock size={15}/>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,"0")}</span>
    <span className="rex-counter">{answered}/{score.total} javob</span>
   </div>
  </header>

  <div className="rex-paper">
   <div className="rex-parts">
    {active.parts.map((p,i)=><button key={p.number} className={i===partIndex?"on":""} onClick={()=>setPartIndex(i)}>{active.partLabel??"Part"} {p.number}</button>)}
   </div>

   <div className="rex-instruction"><b>{active.partLabel??"Part"} {part.number} · {part.title}</b><p>{part.instruction}</p></div>

   {part.options&&<div className="rex-options-letter"><b>{part.optionsTitle??"List of Headings"}</b>{part.options.map(o=><div key={o.key}><span>{o.key}</span>{o.text}</div>)}</div>}

    {part.passage&&<article className="rex-passage">{part.passage.split("\n").filter(Boolean).map((line,index)=><p key={index}>{line}</p>)}</article>}

   {part.texts&&<div className="rex-texts">{part.texts.map(text=><div key={text.key}><b>{text.key}. {text.title}</b><p>{text.body}</p></div>)}</div>}

   <div className="rex-questions">
    {part.items.map(item=><div className="rex-question" key={item.n}>
     <div className="rex-q-head"><span className="rex-q-num">{item.n}</span><p>{item.text}</p></div>
     {item.kind==="gap"&&<input className="rex-gap" value={answers[item.n]??""} onChange={e=>{
       const value=e.target.value;const limit=wordLimitCount(item.wordLimit);
       if(limit&&value.trim()&&value.trim().split(/\s+/).length>limit)return;
       setAnswers(a=>({...a,[item.n]:value}));
      }} placeholder={item.wordLimit?item.wordLimit:"Javobni yozing"} autoComplete="off"/>}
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
      {(item.choices??["True","False","No Information"]).map(choice=><button key={choice} className={answers[item.n]===choice?"chosen":""} onClick={()=>setAnswers(a=>({...a,[item.n]:choice}))}>{choice}</button>)}
     </div>}
    </div>)}
   </div>

   {submitError&&<div className="rex-submit-error" role="alert">{submitError} Natijani qayta tekshirish uchun yakunlash tugmasini bosing.</div>}
   <div className="rex-nav-row">
    <button className="rex-back" disabled={partIndex===0} onClick={()=>setPartIndex(i=>Math.max(0,i-1))}><ChevronLeft size={16}/> Oldingi qism</button>
    {partIndex<active.parts.length-1
     ?<button className="rex-start" onClick={()=>setPartIndex(i=>i+1)}>Keyingi qism <ChevronRight size={16}/></button>
     :<button className="rex-start" disabled={isSubmitting} onClick={()=>void finishExam()}>{isSubmitting?"Natija tekshirilmoqda...":"Imtihonni yakunlash"} <CheckCircle2 size={16}/></button>}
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
   <button className="rex-start" disabled={isSubmitting} onClick={()=>void finishExam()}>{isSubmitting?"Tekshirilmoqda...":"Yakunlash"}</button>
  </aside>
 </div>;
}
