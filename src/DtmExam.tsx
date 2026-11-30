import {useCallback,useEffect,useRef,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {ArrowLeft,ArrowRight,Clock,Flag,Play,RefreshCw,Save,Trophy} from "lucide-react";

type DtmQuestion={n:number;subject:string;topic:string|null;prompt:string;options:string[]};
type DtmResult={finished?:boolean;done?:boolean;id?:string;deadline?:string;kind?:"sample"|"past";main1?:string;main2?:string;questions?:DtmQuestion[];answers?:Record<string,number>;score?:number;correct?:number;blocks?:Array<{key:string;correct:number;score:number;max:number}>};
const subjects=[["ingliz","Ingliz tili"],["matematika","Matematika"],["fizika","Fizika"],["kimyo","Kimyo"],["biologiya","Biologiya"],["ona_tili","Ona tili"],["tarix","Tarix"],["geografiya","Geografiya"]] as const;
const subjectName=(key:string)=>subjects.find(x=>x[0]===key)?.[1]??(key==="ozb_tarixi"?"O‘zbekiston tarixi":key);
const blockName=(index:number)=>index<30?"Majburiy fanlar":index<60?"1-asosiy fan":"2-asosiy fan";

export default function DtmExam(){
 const [kind,setKind]=useState<"sample"|"past">("sample");
 const [main1,setMain1]=useState("ingliz");
 const [main2,setMain2]=useState("matematika");
 const [attemptId,setAttemptId]=useState("");
 const [questions,setQuestions]=useState<DtmQuestion[]>([]);
 const [answers,setAnswers]=useState<Record<string,number>>({});
 const answersRef=useRef(answers);answersRef.current=answers;
 const [index,setIndex]=useState(0);
 const [deadline,setDeadline]=useState("");
 const [seconds,setSeconds]=useState(0);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [saveState,setSaveState]=useState("Javoblar avtomatik saqlanadi");
 const [result,setResult]=useState<DtmResult|null>(null);
 const [recent,setRecent]=useState<any[]>([]);
 const current=questions[index];

 const loadRecent=useCallback(async()=>{
  if(!supabaseClient)return;
  const {data,error}=await supabaseClient.from("dtm_attempts").select("id,kind,main1,main2,started_at,finished_at,score,correct").order("started_at",{ascending:false}).limit(5);
  if(!error)setRecent(data??[]);
 },[]);
 useEffect(()=>{void loadRecent();},[loadRecent]);

 const finish=useCallback(async()=>{
  if(!supabaseClient||!attemptId||busy)return;
  setBusy(true);setSaveState("Yakuniy javoblar saqlanmoqda...");
  const {data,error}=await supabaseClient.rpc("dtm_finish",{p_attempt_id:attemptId,p_answers:answersRef.current});
  if(error){setNotice(error.message);setBusy(false);return;}
  setResult(data as DtmResult);setAttemptId("");setSaveState("Natija saqlandi");setBusy(false);await loadRecent();
 },[attemptId,busy,loadRecent]);

 useEffect(()=>{
  if(!deadline||!attemptId)return;
  const update=()=>{const left=Math.max(0,Math.ceil((new Date(deadline).getTime()-Date.now())/1000));setSeconds(left);if(left===0)void finish();};
  update();const timer=setInterval(update,1000);return()=>clearInterval(timer);
 },[deadline,attemptId,finish]);

 useEffect(()=>{
  if(!attemptId||!questions.length||!supabaseClient)return;
  setSaveState("Saqlanmoqda...");
  const timer=setTimeout(async()=>{
   const {error}=await supabaseClient!.rpc("dtm_save",{p_attempt_id:attemptId,p_answers:answers});
   setSaveState(error?"Saqlashda xatolik":"Barcha javoblar saqlandi");
   if(error)setNotice(error.message);
  },500);
  return()=>clearTimeout(timer);
 },[answers,attemptId,questions.length]);

 async function start(){
  if(!supabaseClient){setNotice("Supabase ulanishi sozlanmagan.");return;}
  if(main1===main2){setNotice("Ikkita turli asosiy fanni tanlang.");return;}
  setBusy(true);setNotice("");setResult(null);
  const {data,error}=await supabaseClient.rpc("dtm_start",{p_kind:kind,p_main1:main1,p_main2:main2});
  if(error){setNotice(error.message);setBusy(false);return;}
  const payload=data as DtmResult;
  setAttemptId(payload.id??"");setDeadline(payload.deadline??"");setQuestions(payload.questions??[]);setAnswers({});setIndex(0);setSaveState("Imtihon boshlandi");
  setBusy(false);
 }

 async function resume(id:string){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("dtm_load",{p_attempt_id:id});
  if(error){setNotice(error.message);setBusy(false);return;}
  const payload=data as DtmResult;
  if(payload.done){setResult(payload);setBusy(false);await loadRecent();return;}
  setAttemptId(payload.id??id);setKind(payload.kind??"sample");setMain1(payload.main1??"ingliz");setMain2(payload.main2??"matematika");setDeadline(payload.deadline??"");setQuestions(payload.questions??[]);setAnswers(payload.answers??{});setIndex(0);setSaveState("Davom ettirilyapti");setBusy(false);
 }

 const formatTime=(value:number)=>String(Math.floor(value/3600)).padStart(2,"0")+":"+String(Math.floor(value%3600/60)).padStart(2,"0")+":"+String(value%60).padStart(2,"0");
 const answered=Object.keys(answers).length;
 if(result)return <div className="content narrow"><div className="word"><Trophy size={28}/><small className="limeText">DTM · NATIJA</small><h1>{result.score??0} / 189 ball</h1><h2>{result.correct??0} / 90 ta to‘g‘ri</h2><p>Natija serverda hisoblandi va saqlandi.</p>{result.blocks?.map((b,i)=><div className="example" key={b.key}><b>{["Ona tili","Matematika","O‘zbekiston tarixi","1-asosiy fan","2-asosiy fan"][i]}</b><p>{b.correct} ta to‘g‘ri · {b.score}/{b.max} ball</p></div>)}<button className="lime full" onClick={()=>{setResult(null);setQuestions([]);setAnswers({});setNotice("");}}>Yangi sinov boshlash</button></div></div>;

 if(attemptId&&questions.length)return <div className="content narrow dtm-exam"><div className="section-row"><div><small className="limeText">DTM · {kind==="sample"?"NAMUNAVIY TEST":"OLDINGI YILLAR TESTI"}</small><h1>Imtihon</h1></div><div className="dtm-clock"><Clock size={16}/><b>{formatTime(seconds)}</b></div></div><div className="word"><div className="section-row"><b>{index+1} / 90</b><small>{answered} ta javob belgilangan</small></div><div className="progress-track"><div className="progress-fill" style={{width:(answered/90*100)+"%"}}/></div><small className="purpletag">{blockName(index)} · {subjectName(current?.subject??"")}</small><h2>{current?.topic||"Savol "+(index+1)}</h2><p className="dtm-prompt">{current?.prompt}</p><div className="dtm-options">{(current?.options??[]).map((option,i)=><button key={i} className={answers[String(index)]===i?"selected":""} onClick={()=>setAnswers(a=>({...a,[String(index)]:i}))}><b>{String.fromCharCode(65+i)}</b><span>{option}</span></button>)}</div><div className="dtm-question-nav"><button disabled={index===0} onClick={()=>setIndex(v=>Math.max(0,v-1))}><ArrowLeft size={16}/> Oldingi</button><button disabled={index===89} onClick={()=>setIndex(v=>Math.min(89,v+1))}>Keyingi <ArrowRight size={16}/></button></div></div><div className="word"><b>Savollar xaritasi</b><div className="dtm-grid">{questions.map((q,i)=><button key={q.n} className={(index===i?"current ":"")+(answers[String(i)]!==undefined?"answered":"")} onClick={()=>setIndex(i)}>{i+1}</button>)}</div><small>{saveState}</small><button className="lime full" disabled={busy} onClick={()=>{if(window.confirm("Imtihonni yakunlaysizmi? Javobsiz savollar noto‘g‘ri hisoblanadi."))void finish();}}><Flag size={16}/> Imtihonni yakunlash</button></div></div>;

 return <div className="content narrow dtm-home"><button className="back" onClick={()=>window.scrollTo({top:0,behavior:"smooth"})}><ArrowLeft size={16}/> DTM markazi</button><small className="limeText">PATH TO GREATNESS · DTM</small><h1>DTM imtihon markazi</h1><p className="sub">90 ta savol · 3 soat · 189 ballgacha. Natijalar serverda hisoblanadi.</p><div className="word"><b>Imtihon turini tanlang</b><div className="tabs"><button className={kind==="sample"?"sel":""} onClick={()=>setKind("sample")}>Namunaviy test</button><button className={kind==="past"?"sel":""} onClick={()=>setKind("past")}>Oldingi yillar</button></div><label className="field-label">1-asosiy fan<select value={main1} onChange={e=>setMain1(e.target.value)}>{subjects.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><label className="field-label">2-asosiy fan<select value={main2} onChange={e=>setMain2(e.target.value)}>{subjects.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><div className="example"><b>Imtihon tarkibi</b><p>Ona tili — 10 · Matematika — 10 · O‘zbekiston tarixi — 10 · 1-asosiy fan — 30 · 2-asosiy fan — 30</p></div><button className="lime full" disabled={busy||main1===main2} onClick={()=>void start()}><Play size={16}/> {busy?"Tayyorlanmoqda...":"Imtihonni boshlash"}</button></div>{recent.length>0&&<div className="word"><b>So‘nggi urinishlar</b>{recent.map(row=><div className="section-row" key={row.id}><div><b>{row.finished_at?((row.score??0)+" ball"):"Davom etayotgan imtihon"}</b><small>{new Date(row.started_at).toLocaleString("uz-UZ")}</small></div>{row.finished_at?<span>{row.correct}/90</span>:<button onClick={()=>void resume(row.id)} disabled={busy}>Davom ettirish</button>}</div>)}</div>}{notice&&<div className="notice">{notice}</div>}</div>;
}
