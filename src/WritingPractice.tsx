import {useEffect,useMemo,useState} from "react";
import {ArrowLeft,BookOpen,CheckCircle2,FileText,PenLine,Send} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import {saveWritingSubmission} from "./lib/progress";
import {resolvePublishedTaskId} from "./lib/learningMetrics.js";
import examSkills from "./data/examSkillsBank.json";

type Track="CEFR"|"IELTS";
const cefrTasks=(examSkills.items as any[]).filter(x=>x.type==="writing").map((task:any)=>({...task,min:task.level==="A2"?50:task.level==="B1"?100:task.level==="B2"?180:250,max:task.level==="A2"?70:task.level==="B1"?140:task.level==="B2"?220:300,range:task.wordRange,taskType:"CEFR"}));
const ieltsTasks=[
 {id:"ielts-academic-1",level:"IELTS",taskType:"IELTS",kind:"Task 1 · Academic",title:"Changes in public transport",prompt:"The table below shows the percentage of commuters using four forms of transport in a city in 2000 and 2025.\n\nCar: 2000 — 48%, 2025 — 35%\nBus: 2000 — 30%, 2025 — 32%\nTrain: 2000 — 15%, 2025 — 24%\nBicycle: 2000 — 7%, 2025 — 9%\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.",range:"At least 150 words",min:150,max:220,criteria:["Accurate overview","Key features and comparisons","Data selection","Coherence and lexical accuracy"]},
 {id:"ielts-general-1",level:"IELTS",taskType:"IELTS",kind:"Task 1 · General Training",title:"Letter about a course",prompt:"You recently completed a short course at a local college. Write a letter to the course director.\n\n• Explain which course you attended.\n• Describe what you enjoyed about it.\n• Suggest one improvement for future students.\n\nWrite in an appropriate tone.",range:"At least 150 words",min:150,max:220,criteria:["Purpose clearly stated","All bullet points covered","Appropriate tone","Organisation and language"]},
 {id:"ielts-task-2",level:"IELTS",taskType:"IELTS",kind:"Task 2 · Essay",title:"Technology and education",prompt:"Some people believe that online learning will eventually replace traditional classroom education. To what extent do you agree or disagree?\n\nGive reasons for your answer and include relevant examples from your knowledge or experience.",range:"At least 250 words",min:250,max:350,criteria:["Clear position","Developed arguments","Relevant examples","Cohesion and vocabulary","Grammar range and accuracy"]}
];

export default function WritingPractice({onBack}:{onBack:()=>void}){
 const [track,setTrack]=useState<Track>("CEFR");
 const [level,setLevel]=useState("All");
 const [taskId,setTaskId]=useState<string>(String(cefrTasks[0]?.id??"write-a2-01"));
 const [answer,setAnswer]=useState("");
 const [busy,setBusy]=useState(false);
 const [feedback,setFeedback]=useState("");
 const [notice,setNotice]=useState("");
 const [submitted,setSubmitted]=useState(false);
 const [databaseTasks,setDatabaseTasks]=useState<any[]|null>(null);
 const [tasksLoading,setTasksLoading]=useState(true);
 const [taskLoadNotice,setTaskLoadNotice]=useState("");

 useEffect(()=>{
  let active=true;
  if(!supabaseClient){setTasksLoading(false);setTaskLoadNotice("Supabase ulanishi yo‘q. Topshiriqlarni saqlash imkoni mavjud emas.");return;}
  (async()=>{
   const {data,error}=await supabaseClient.from("writing_tasks")
    .select("id,title,prompt,cefr_level,task_type,task_kind,min_words,max_words,guidance_uz,criteria,published,sort_order")
    .eq("published",true).order("sort_order",{ascending:true});
   if(!active)return;
   if(error){setDatabaseTasks(null);setTaskLoadNotice("Writing topshiriqlari bazadan yuklanmadi: "+error.message);}
   else{
    setDatabaseTasks((data??[]).map((row:any)=>({
     id:String(row.id),level:row.task_type==="IELTS"?"IELTS":row.cefr_level,
     taskType:row.task_type??"CEFR",kind:row.task_kind??"CEFR Writing",
     title:row.title,prompt:row.prompt,min:row.min_words,max:row.max_words,
     range:row.min_words&&row.max_words?row.min_words+"–"+row.max_words+" words":"Writing task",
     criteria:Array.isArray(row.criteria)?row.criteria:[],guidanceUz:row.guidance_uz,
     published:row.published===true
    })));
    setTaskLoadNotice("");
   }
   setTasksLoading(false);
  })();
  return()=>{active=false;};
 },[]);

 const tasks=useMemo(()=>{
  const source=databaseTasks?.length?databaseTasks:[...cefrTasks,...ieltsTasks];
  return track==="CEFR"
   ?source.filter((t:any)=>t.taskType==="CEFR"&&(level==="All"||t.level===level))
   :source.filter((t:any)=>t.taskType==="IELTS");
 },[track,level,databaseTasks]);
 const task=tasks.find((t:any)=>String(t.id)===taskId)??tasks[0];
 const count=answer.trim()?answer.trim().split(/\s+/).filter(Boolean).length:0;
 useEffect(()=>{
  if(!tasks.length){setTaskId("");return;}
  if(!tasks.some((t:any)=>String(t.id)===taskId))setTaskId(String(tasks[0].id));
 },[tasks,taskId]);
 const changeTrack=(next:Track)=>{
  setTrack(next);setLevel("All");setTaskId("");
  setAnswer("");setFeedback("");setNotice("");setSubmitted(false);
 };
 const chooseTask=(id:string)=>{setTaskId(id);setAnswer("");setFeedback("");setNotice("");setSubmitted(false);};
 const submit=async()=>{
  if(!task||!answer.trim()){setNotice("Avval javobingizni yozing.");return;}
  if(tasksLoading){setNotice("Topshiriqlar yuklanishini kuting.");return;}
  if(count<(task.min??50)){setNotice("Javob so‘zlari yetarli emas. Tavsiya etilgan minimum: "+(task.min??50));return;}
  if(!supabaseClient){setNotice("AI tekshiruvi va saqlash uchun Supabase ulanishi kerak.");return;}
  const resolvedTaskId=resolvePublishedTaskId(databaseTasks,task.title);
  if(resolvedTaskId===null){setNotice("Bu topshiriq Supabase’da e’lon qilinmagan. Javob saqlanmadi.");return;}
  setBusy(true);setNotice("");setFeedback("");
  let submissionId:number|null=null;
  try{
   submissionId=await saveWritingSubmission(resolvedTaskId,answer);
   setNotice("Javob bazaga saqlandi. AI tekshiruvi boshlanmoqda...");
   const instruction=track==="IELTS"
    ? "Assess this IELTS Writing response using IELTS public band descriptors. Give an estimated overall band (0-9) and separate Task Achievement/Response, Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy feedback. For Task 1, check overview and data selection; for Task 2, check position, argument development and examples. Do not pretend this is an official score."
    : "Assess this CEFR writing response. Give a cautious CEFR level estimate (A1-C2), task completion, organisation, vocabulary, grammar, specific corrections and 3 actionable improvements. Do not pretend this is an official certificate.";
   const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Writing feedback",prompt:instruction+"\n\nTask type: "+(task.kind??"CEFR writing")+"\nTask: "+task.prompt+"\n\nLearner response:\n"+answer}});
   if(error)throw error;
   const result=String(data?.answer??"").trim();
   if(!result)throw new Error("AI tekshiruv javob qaytarmadi.");
   const {error:feedbackError}=await supabaseClient.from("writing_submissions")
    .update({feedback:{text:result,checked_at:new Date().toISOString()}}).eq("id",submissionId);
   if(feedbackError){setFeedback(result);setSubmitted(true);setNotice("Javob saqlandi va AI feedback tayyor, ammo feedback bazaga yozilmadi: "+feedbackError.message);return;}
   setFeedback(result);setNotice("Javob va AI feedback bazaga saqlandi.");setSubmitted(true);
  }catch(e:any){
   setNotice(submissionId!==null
    ?"Javob saqlandi, lekin AI tekshiruvida xatolik: "+(e?.message??"Noma’lum xato")
    :(e?.message??"Yuborishda xatolik yuz berdi."));
  }finally{setBusy(false);}
 };
 return <div className="content narrow writing-practice">
  <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifaga</button>
  <small className="limeText">WRITING · YOZMA KO‘NIKMA</small><h1>Writing Practice</h1>
  <p className="sub">CEFR va IELTS uchun alohida topshiriqlar, alohida baholash mezonlari.</p>
  {taskLoadNotice&&<div className="notice">{taskLoadNotice}</div>}
  <div className="tabs writing-track-tabs"><button className={track==="CEFR"?"sel":""} onClick={()=>changeTrack("CEFR")}>CEFR Writing</button><button className={track==="IELTS"?"sel":""} onClick={()=>changeTrack("IELTS")}>IELTS Writing</button></div>
  {track==="CEFR"? <div className="tabs">{["All","A2","B1","B2","C1"].map(x=><button key={x} className={level===x?"sel":""} onClick={()=>{setLevel(x);const first=(databaseTasks??[]).find((t:any)=>t.taskType==="CEFR"&&(x==="All"||t.level===x));if(first)chooseTask(String(first.id));}}>{x}</button>)}</div>:<div className="writing-track-note"><b>IELTS format</b><p>Task 1 Academic, Task 1 General Training va Task 2 Essay — alohida format va mezonlarda tekshiriladi.</p></div>}
  <div className="writing-task-list">{tasks.map((t:any)=><button key={t.id} className={String(task?.id)===String(t.id)?"writing-task selected":"writing-task"} onClick={()=>chooseTask(String(t.id))}><span><FileText size={17}/></span><div><small>{t.kind??t.level}</small><b>{t.title}</b><small>{t.range??t.wordRange??"Writing task"}</small></div>{String(task?.id)===String(t.id)&&<CheckCircle2 size={18}/>}</button>)}</div>
  {task&&<section className="word writing-editor"><small className="purpletag">{task.kind??("CEFR · "+task.level)}</small><h2>{task.title}</h2><p className="writing-prompt">{task.prompt}</p>{task.guidanceUz&&<p>{task.guidanceUz}</p>}<div className="writing-criteria"><b>Baholashda tekshiriladi</b><ul>{(task.criteria??[]).map((c:string)=><li key={c}>{c}</li>)}</ul></div><label className="field-label">Javobingiz<textarea value={answer} onChange={e=>{setAnswer(e.target.value);setFeedback("");setSubmitted(false);}} rows={12} placeholder="Write your answer in English..."/></label><div className="writing-word-count"><span>So‘zlar: <b>{count}</b></span><span>{task.range??task.wordRange??"Tavsiya etilgan hajm"}</span></div><button className="lime full" disabled={busy||tasksLoading||!answer.trim()||!databaseTasks?.length} onClick={submit}>{tasksLoading?"Topshiriqlar yuklanmoqda...":busy?"AI tekshirmoqda...":<><Send size={16}/> Yuborish va baholatish</>}</button>{notice&&<div className="notice">{notice}</div>}{feedback&&<div className="example writing-feedback"><b>{track==="IELTS"?"IELTS WRITING FEEDBACK":"CEFR WRITING FEEDBACK"}</b><p style={{whiteSpace:"pre-wrap"}}>{feedback}</p></div>}{submitted&&<button className="full" onClick={()=>{setAnswer("");setFeedback("");setNotice("");setSubmitted(false);}}>Yangi javob yozish</button>}</section>}
 </div>;
}
