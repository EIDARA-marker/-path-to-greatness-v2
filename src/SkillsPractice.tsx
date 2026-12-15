import {useEffect,useMemo,useRef,useState} from "react";
import bank from "./data/examSkillsBank.json";
import {saveSpeakingSubmission,requestSpeakingFeedback,saveReadingAttempt,uploadSpeakingRecording} from "./lib/progress";
import {logMistake} from "./lib/mistakes";
import {supabaseClient} from "./lib/supabase";
import {createActiveStudyTimer} from "./lib/studyTimer";
import {ArrowLeft,Mic,Square,Volume2,CheckCircle2,RotateCcw,Send,BookOpen,Clock,ChevronRight} from "lucide-react";

type Props={mode:"Reading"|"Speaking";onBack:()=>void};
const all=(bank as any).items as any[];
const clean=(s:string)=>s.toLowerCase().trim().replace(/[^a-z0-9 ]/g,"").replace(/\s+/g," ");

export default function SkillsPractice({mode,onBack}:Props){
 const [level,setLevel]=useState("All");
 const [task,setTask]=useState<any>(null);
 const [answers,setAnswers]=useState<Record<number,string>>({});
 const [done,setDone]=useState(false);
 const [transcript,setTranscript]=useState("");
 const [recording,setRecording]=useState(false);
 const [audioUrl,setAudioUrl]=useState("");
 const [seconds,setSeconds]=useState(0);
 const [notice,setNotice]=useState("");
 const [feedback,setFeedback]=useState("");
 const [busy,setBusy]=useState(false);
 const [databaseItems,setDatabaseItems]=useState<any[]|null>(null);
 const [contentNotice,setContentNotice]=useState("");
 const recorder=useRef<MediaRecorder|null>(null);
 const stream=useRef<MediaStream|null>(null);
 const chunks=useRef<Blob[]>([]);
 const audioBlob=useRef<Blob|null>(null);
 const recognition=useRef<any>(null);
 const timer=useRef<any>(null);
 const studyTimerRef=useRef<ReturnType<typeof createActiveStudyTimer>|null>(null);

 useEffect(()=>{
  let active=true;
  if(!supabaseClient)return;
  void (async()=>{
   const query=mode==="Speaking"
    ?supabaseClient.from("speaking_prompts").select("id,title,prompt,cefr_level,suggested_duration_seconds,follow_up_questions,guidance_uz,published,sort_order").eq("published",true).order("sort_order",{ascending:true})
    :supabaseClient.from("reading_materials").select("id,title,cefr_level,passage,questions,published,sort_order").eq("published",true).order("sort_order",{ascending:true});
   const {data,error}=await query;
   if(!active)return;
   if(error){setContentNotice("Kontent bazadan yuklanmadi; mavjud mashqlar vaqtincha ko‘rsatilmoqda.");return;}
   if(mode==="Speaking"){
    const rows=(data??[]).map((row:any)=>({
     id:String(row.id),type:"speaking",level:row.cefr_level,title:row.title,prompt:row.prompt,
     durationSec:row.suggested_duration_seconds??60,
     followUps:Array.isArray(row.follow_up_questions)?row.follow_up_questions:[],
     guidanceUz:row.guidance_uz??"",
    }));
    if(rows.length)setDatabaseItems(rows);
   }else{
    const rows=(data??[]).filter((row:any)=>Array.isArray(row.questions)&&row.questions.length>0).map((row:any)=>({
     id:String(row.id),type:"reading",level:row.cefr_level,title:row.title,
     passage:row.passage,questions:row.questions,
    }));
    if(rows.length)setDatabaseItems(rows);
   }
  })();
  return()=>{active=false;};
 },[mode]);

 const sourceItems=databaseItems?.length?databaseItems:all.filter(x=>x.type===mode.toLowerCase());
 const items=useMemo(()=>sourceItems.filter((x:any)=>level==="All"||x.level===level),[sourceItems,level]);
 useEffect(()=>()=>{studyTimerRef.current?.finish();studyTimerRef.current=null;if(timer.current)clearInterval(timer.current);stream.current?.getTracks().forEach(t=>t.stop());recognition.current?.stop();},[]);
 useEffect(()=>()=>{if(audioUrl)URL.revokeObjectURL(audioUrl);},[audioUrl]);

 const stop=()=>{
  if(recorder.current?.state==="recording")recorder.current.stop();
  recognition.current?.stop();
  if(timer.current)clearInterval(timer.current);
  setRecording(false);
 };
 const reset=()=>{
  stop();studyTimerRef.current?.finish();studyTimerRef.current=null;audioBlob.current=null;chunks.current=[];
  setTask(null);setAnswers({});setDone(false);setTranscript("");setNotice("");setFeedback("");setAudioUrl("");setSeconds(0);
 };
 const start=async()=>{
  try{
   setNotice("");setTranscript("");audioBlob.current=null;chunks.current=[];
   const media=await navigator.mediaDevices.getUserMedia({audio:true});
   stream.current=media;
   const options=MediaRecorder.isTypeSupported("audio/webm;codecs=opus")?{mimeType:"audio/webm;codecs=opus"}:undefined;
   const recorderInstance=new MediaRecorder(media,options);
   recorder.current=recorderInstance;
   recorderInstance.ondataavailable=(event)=>{if(event.data.size)chunks.current.push(event.data);};
   recorderInstance.onstop=()=>{
    const blob=new Blob(chunks.current,{type:recorderInstance.mimeType||"audio/webm"});
    if(blob.size){audioBlob.current=blob;setAudioUrl(URL.createObjectURL(blob));}
    media.getTracks().forEach(track=>track.stop());stream.current=null;
   };
   const SpeechRecognition=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
   if(SpeechRecognition){
    const speech=new SpeechRecognition();speech.lang="en-GB";speech.continuous=true;speech.interimResults=true;
    speech.onresult=(event:any)=>{let text="";for(let i=0;i<event.results.length;i++)text+=event.results[i][0].transcript+" ";setTranscript(text.trim());};
    speech.onerror=()=>setNotice("Avtomatik transkripsiya ishlamadi. Ovozni tinglab, matnni o‘zingiz yozing.");
    recognition.current=speech;try{speech.start();}catch{}
   }
   recorderInstance.start();setRecording(true);setSeconds(0);
   timer.current=setInterval(()=>setSeconds(value=>value+1),1000);
  }catch(error:any){
   setNotice(error?.name==="NotAllowedError"?"Mikrofon ruxsati berilmadi. Matn orqali javob berishingiz mumkin.":"Mikrofonni ishga tushirib bo‘lmadi. Matn orqali javob bering.");
  }
 };
 const submit=async()=>{
  if(!task||!transcript.trim())return;
  setBusy(true);setNotice("");let submissionId:number|null=null;let audioSaved=false;let audioWarning="";
  try{
   const durationSeconds=studyTimerRef.current?.finish()??0;studyTimerRef.current=null;
   submissionId=await saveSpeakingSubmission(Number.isFinite(Number(task.id))?Number(task.id):null,task.title,transcript,durationSeconds);
   let audioPath:string|undefined;
   if(audioBlob.current){
    try{audioPath=await uploadSpeakingRecording(submissionId,audioBlob.current,seconds*1000);audioSaved=true;}
    catch(error:any){audioWarning=" Audio yozuvi bazaga yuklanmadi: "+(error?.message??"Noma’lum xato");}
   }
   const result=await requestSpeakingFeedback(submissionId,task.prompt,transcript,audioPath);
   setFeedback(result);
   setNotice(audioWarning
    ?"Matn va AI feedback saqlandi, ammo audio saqlanmadi."+audioWarning
    :audioSaved?"Matn, audio yozuvi va AI feedback shaxsiy hisobingizga saqlandi.":"Matn va AI feedback saqlandi. Audio yozuvi mavjud emas; matn orqali javob yuborildi.");
  }catch(error:any){
   setNotice(submissionId!==null
    ?"Javob bazaga saqlandi, ammo AI tahlilida xatolik: "+(error?.message??"Noma’lum xato")
    :(error?.message??"Javobni saqlashda xatolik."));
  }finally{setBusy(false);}
 };
 const finishReading=async()=>{
  if(!task||!task.questions?.length)return;
  const mistakes:any[]=[];
  const correct=task.questions.filter((question:any,index:number)=>{
   const right=answers[index]===String(question.answer)||(answers[index]?.startsWith("text:")&&clean(answers[index].slice(5))===clean(question.choices[question.answer]));
   if(!right){
    const mistake={source:"Reading",level:task.level,question:question.q,options:question.choices,answer:question.choices[question.answer],picked:answers[index]?.startsWith("text:")?answers[index].slice(5):question.choices[Number(answers[index])],explanationUz:question.explanationUz};
    mistakes.push(mistake);logMistake(mistake);
   }
   return right;
  }).length;
  const score=Math.round(correct/task.questions.length*100);
  const durationSeconds=studyTimerRef.current?.finish()??0;studyTimerRef.current=null;
  setDone(true);setNotice("");
  try{
   await saveReadingAttempt(String(task.id),score,{correctCount:correct,questionCount:task.questions.length,durationSeconds,response:{answers},mistakes,metadata:{title:task.title,level:task.level}});
   setNotice("Reading natijasi saqlandi va xatolar Review tizimiga yuborildi.");
  }catch(error:any){setNotice("Natija ko‘rsatildi, ammo hisobingizga saqlanmadi: "+(error?.message??"Noma’lum xato"));}
 };

 if(!task)return <div className="content skills-practice">
  <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button>
  <div className="skills-heading"><small className="limeText">{mode.toUpperCase()} · CEFR</small><h1>{mode==="Reading"?"Reading — o‘qib tushunish":"Speaking — gapirish mashqi"}</h1><p>{mode==="Reading"?"Matnni o‘qing, savollarga javob bering va natijani ko‘ring.":"O‘zingiz mavzu tanlang, mikrofon yoki matn orqali javob bering."}</p></div>
  {contentNotice&&<div className="notice">{contentNotice}</div>}
  <div className="tabs">{["All","A2","B1","B2","C1"].map(value=><button key={value} className={level===value?"sel":""} onClick={()=>setLevel(value)}>{value==="All"?"Barcha daraja":value}</button>)}</div>
  <div className="skills-task-grid">{items.map((item:any)=><button className="skills-task-card" key={item.id} onClick={()=>{reset();studyTimerRef.current=createActiveStudyTimer(180_000,"skills_practice");setTask(item);}}><span className="skill-task-icon">{mode==="Reading"?<BookOpen/>:<Mic/>}</span><small>{item.level} · {mode.toUpperCase()}</small><h3>{item.title}</h3><p>{mode==="Reading"?(item.passage??"").slice(0,130)+"…":item.prompt}</p><b>{mode==="Reading"?(item.questions?.length??0)+" ta savol":(item.durationSec??60)+" soniya"} <ChevronRight size={16}/></b></button>)}</div>
  {!items.length&&<div className="notice">Bu darajada topshiriq yo‘q.</div>}
 </div>;

 return <div className="content skills-practice">
  <button className="back" onClick={reset}><ArrowLeft size={16}/> Mavzular ro‘yxati</button>
  <div className="skills-heading"><small className="limeText">{task.level} · {mode.toUpperCase()}</small><h1>{task.title}</h1></div>
  {mode==="Reading"?<>
   <div className="reading-passage"><div className="passage-toolbar"><b><BookOpen size={16}/> Reading passage</b><button onClick={()=>{const utterance=new SpeechSynthesisUtterance(task.passage);utterance.lang="en-GB";speechSynthesis.cancel();speechSynthesis.speak(utterance);}}><Volume2 size={16}/> Tinglash</button></div><p>{task.passage}</p></div>
   {task.guidanceUz&&<p className="sub">{task.guidanceUz}</p>}
   <div className="reading-questions"><div className="section-row"><h2>Savollar</h2><small>{Object.keys(answers).length}/{task.questions.length} javob</small></div>
    {task.questions.map((question:any,index:number)=><div className="reading-question" key={index}><small>QUESTION {index+1}</small><h3>{question.q}</h3><div className="reading-options">{question.choices.map((choice:string,choiceIndex:number)=><button key={choiceIndex} disabled={done} className={answers[index]===String(choiceIndex)?"chosen":""} onClick={()=>setAnswers(current=>({...current,[index]:String(choiceIndex)}))}><span>{String.fromCharCode(65+choiceIndex)}</span>{choice}{done&&choiceIndex===question.answer?<CheckCircle2 size={17}/>:null}</button>)}</div><label className="reading-type-answer">Yoki javobni yozing<input disabled={done} value={answers[index]?.startsWith("text:")?answers[index].slice(5):""} onChange={event=>setAnswers(current=>({...current,[index]:"text:"+event.target.value}))} placeholder="Javobingizni ingliz tilida yozing..."/></label>{done&&<div className="answer-explanation"><b>{(answers[index]===String(question.answer)||(answers[index]?.startsWith("text:")&&clean(answers[index].slice(5))===clean(question.choices[question.answer])))?"To‘g‘ri javob":"To‘g‘ri javob: "+question.choices[question.answer]}</b><p>{question.explanationUz}</p></div>}</div>)}
   </div>
   {!done?<button className="lime full" disabled={Object.keys(answers).length!==task.questions.length} onClick={()=>void finishReading()}>Javoblarni tekshirish</button>:<div className="reading-result">{notice&&<div className="notice">{notice}</div>}<small>NATIJA</small><h2>{task.questions.filter((question:any,index:number)=>answers[index]===String(question.answer)||(answers[index]?.startsWith("text:")&&clean(answers[index].slice(5))===clean(question.choices[question.answer]))).length}/{task.questions.length}</h2><p>{Math.round(task.questions.filter((question:any,index:number)=>answers[index]===String(question.answer)||(answers[index]?.startsWith("text:")&&clean(answers[index].slice(5))===clean(question.choices[question.answer]))).length/task.questions.length*100)}% to‘g‘ri</p><button className="lime" onClick={reset}><RotateCcw size={16}/> Boshqa matn</button></div>}
  </>:<>
   <div className="speaking-prompt"><small>YOUR SPEAKING TASK</small><h2>{task.prompt}</h2><div><Clock size={15}/> {task.durationSec??60} soniya · {task.level}</div>{task.guidanceUz&&<p>{task.guidanceUz}</p>}{task.followUps?.map((question:string,index:number)=><p key={index}>{index+1}. {question}</p>)}</div>
   <div className="recorder-panel"><h2><Mic size={18}/> Ovozli javob</h2><div className="recorder-controls"><button className={recording?"recording-button":"record-button"} onClick={recording?stop:start}>{recording?<><Square/> To‘xtatish</>:<><Mic/> Yozishni boshlash</>}</button><b>{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</b>{recording&&<span>● REC</span>}</div>
    {audioUrl&&<audio controls src={audioUrl}/>}
    <small>Ovoz yozuvi shaxsiy hisobingizga himoyalangan tarzda yuklanadi. AI feedback esa hozircha transkript matnini tahlil qiladi.</small>
    <label className="field-label">Javob matni / Transkript<textarea rows={6} value={transcript} onChange={event=>setTranscript(event.target.value)} placeholder="Gapiring yoki javobingizni shu yerga yozing..."/></label>
    <button className="lime full" disabled={busy||!transcript.trim()} onClick={submit}>{busy?"AI tekshirmoqda...":<><Send size={16}/> Javobni yuborish va tekshirish</>}</button>
    <p className="assessment-note">AI matn asosida savolga moslik, grammatika, lug‘at va fikr rivojini tekshiradi. Talaffuz va ovoz ravonligi maxsus audio tahlil xizmati ulanmaguncha baholanmaydi.</p>
    {notice&&<div className="notice">{notice}</div>}{feedback&&<div className="speaking-feedback"><b>AI SPEAKING FEEDBACK</b><p style={{whiteSpace:"pre-wrap"}}>{feedback}</p></div>}
   </div>
  </>}
 </div>;
}
