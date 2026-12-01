import {useMemo,useState} from "react";
import {ArrowLeft,BookOpen,CheckCircle2,FileText,PenLine,Send} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import {saveWritingSubmission} from "./lib/progress";
import examSkills from "./data/examSkillsBank.json";
import battleLabBank from "./data/battleLabSkillsBank.json";
import writingGuides from "./data/writingGuides.json";
import successfulWritingCourse from "./data/successfulWritingCourse.json";

type Track="CEFR"|"IELTS"|"Course";
const cefrTasks=(examSkills.items as any[]).filter(x=>x.type==="writing").map((task:any)=>({...task,min:task.level==="A2"?50:task.level==="B1"?100:task.level==="B2"?180:250,max:task.level==="A2"?70:task.level==="B1"?140:task.level==="B2"?220:300,range:task.wordRange}));
const ieltsTasks=[
 ...((battleLabBank.writing_task1 as any[]).map((t:any)=>({id:"battlelab-"+t.id,level:"IELTS",kind:"Task 1 · "+t.type,title:t.title,prompt:t.prompt+"\n\n"+t.data,range:"At least 150 words",min:150,max:220,criteria:["Accurate overview","Key features and comparisons","Data selection","Coherence and lexical accuracy"],guidance:t.tip_uz}))),
 ...((battleLabBank.writing_task2 as any[]).map((t:any)=>({id:"battlelab-"+t.id,level:"IELTS",kind:"Task 2 · "+t.type,title:t.theme+" — "+t.type,prompt:t.prompt,range:"At least 250 words",min:250,max:350,criteria:["Clear position","Developed arguments","Relevant examples","Cohesion and vocabulary","Grammar range and accuracy"],guidance:t.tip_uz}))),
 {id:"ielts-academic-1",level:"IELTS",kind:"Task 1 · Academic",title:"Changes in public transport",prompt:"The table below shows the percentage of commuters using four forms of transport in a city in 2000 and 2025.\n\nCar: 2000 — 48%, 2025 — 35%\nBus: 2000 — 30%, 2025 — 32%\nTrain: 2000 — 15%, 2025 — 24%\nBicycle: 2000 — 7%, 2025 — 9%\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.",range:"At least 150 words",min:150,max:220,criteria:["Accurate overview","Key features and comparisons","Data selection","Coherence and lexical accuracy"]},
 {id:"ielts-general-1",level:"IELTS",kind:"Task 1 · General Training",title:"Letter about a course",prompt:"You recently completed a short course at a local college. Write a letter to the course director.\n\n• Explain which course you attended.\n• Describe what you enjoyed about it.\n• Suggest one improvement for future students.\n\nWrite in an appropriate tone.",range:"At least 150 words",min:150,max:220,criteria:["Purpose clearly stated","All bullet points covered","Appropriate tone","Organisation and language"]},
 {id:"ielts-task-2",level:"IELTS",kind:"Task 2 · Essay",title:"Technology and education",prompt:"Some people believe that online learning will eventually replace traditional classroom education. To what extent do you agree or disagree?\n\nGive reasons for your answer and include relevant examples from your knowledge or experience.",range:"At least 250 words",min:250,max:350,criteria:["Clear position","Developed arguments","Relevant examples","Cohesion and vocabulary","Grammar range and accuracy"]}
];

export default function WritingPractice({onBack}:{onBack:()=>void}){
 const [track,setTrack]=useState<Track>("CEFR");
 const [level,setLevel]=useState("All");
 const [ieltsFilter,setIeltsFilter]=useState("All");
 const [taskId,setTaskId]=useState<string>(String(cefrTasks[0]?.id??"write-a2-01"));
 const [answer,setAnswer]=useState("");
 const [busy,setBusy]=useState(false);
 const [feedback,setFeedback]=useState("");
 const [notice,setNotice]=useState("");
 const [submitted,setSubmitted]=useState(false);
 const courseTasks=(successfulWritingCourse.units as any[]).map((unit:any)=>({...unit,level:"B2–C1",kind:"B2–C1 Course · "+unit.category,range:`${unit.min}–${unit.max} words`,wordRange:`${unit.min}–${unit.max} words`,criteria:["Task fulfilment and relevant detail","Clear paragraph structure and cohesion","Appropriate vocabulary and register","Grammar range, accuracy and punctuation"],guidance:unit.focus}));
 const tasks=useMemo(()=>track==="CEFR"?cefrTasks.filter((t:any)=>level==="All"||t.level===level):track==="IELTS"?ieltsTasks.filter((t:any)=>ieltsFilter==="All"||(ieltsFilter==="Task 1"&&String(t.kind).startsWith("Task 1"))||(ieltsFilter==="Task 2"&&String(t.kind).startsWith("Task 2"))):courseTasks,[track,level,ieltsFilter]);
 const task=tasks.find((t:any)=>String(t.id)===taskId)??tasks[0];
 const count=answer.trim()?answer.trim().split(/\s+/).filter(Boolean).length:0;
 const guideKey=track==="CEFR"?"cefr":(String(task?.kind??"").toLowerCase().includes("letter")||String(task?.title??"").toLowerCase().includes("letter"))?"letter":String(task?.kind??"").toLowerCase().includes("task 1")?"task1":"task2";
 const guide=(writingGuides as any)[guideKey];
 const changeTrack=(next:Track)=>{setTrack(next);setLevel("All");setIeltsFilter("All");setTaskId(next==="CEFR"?String(cefrTasks[0]?.id??"write-a2-01"):next==="IELTS"?ieltsTasks[0].id:String(courseTasks[0]?.id??"sw-01"));setAnswer("");setFeedback("");setNotice("");setSubmitted(false);};
 const chooseTask=(id:string)=>{setTaskId(id);setAnswer("");setFeedback("");setNotice("");setSubmitted(false);};
 const submit=async()=>{
  if(!task||!answer.trim()){setNotice("Avval javobingizni yozing.");return;}
  if(count<(task.min??50)){setNotice("Javob so‘zlari yetarli emas. Tavsiya etilgan minimum: "+(task.min??50));return;}
  setBusy(true);setNotice("");setFeedback("");
  try{
   let submissionId:number|null=null;
   if(track==="CEFR"&&/^\d+$/.test(String(task.id))) submissionId=await saveWritingSubmission(Number(task.id),answer);
   if(!supabaseClient)throw new Error("AI tekshiruvi uchun Supabase ulanishi kerak.");
   const instruction=track==="IELTS"
    ? "You are a careful IELTS Writing tutor. Assess only the supplied task and learner response. Use the four public IELTS criteria: (1) Task Achievement for Task 1 OR Task Response for Task 2, (2) Coherence and Cohesion, (3) Lexical Resource, (4) Grammatical Range and Accuracy. Give a cautious estimated band for each criterion and an estimated overall band to one decimal place; explain that it is practice feedback, not an official IELTS result. For Academic Task 1, check whether the overview identifies the main trends, whether comparisons and figures are accurate, and whether the response avoids unsupported opinions. For General Training Task 1, check purpose, all three bullet points, tone and letter conventions. For Task 2, check every part of the question, a clear position, developed arguments and relevant examples. Identify specific language errors by quoting short phrases from the learner response, explain the correction in Uzbek, and give 3 priority improvements. Do not invent errors, facts, data or task requirements. If the response is below 150/250 words, explain the likely impact without automatically assigning an artificially low band."
    : track==="Course"
    ? "You are a B2-C1 academic and functional writing tutor. Assess only the supplied unit task and learner response against an upper-intermediate to advanced standard. Evaluate whether the task is fully addressed, whether the register and text type are appropriate, how effectively paragraphs and ideas are organised, the range and precision of vocabulary, and grammatical complexity and accuracy. Do not award an official CEFR certificate or invent a numerical score. Quote short exact phrases from the learner response, explain corrections in Uzbek, identify missing or weak elements in the requested format, and give 3 specific improvements. Respect the unit structure supplied with the task; do not invent requirements."
    : "You are a CEFR writing tutor. Assess the response against the supplied task and its stated CEFR target. Give a cautious estimated level (A1-C2), but do not claim it is an official certificate. Evaluate task completion, organisation, vocabulary range and accuracy, grammar range and accuracy, and spelling/punctuation. Quote exact short phrases from the learner response, correct them, and explain in Uzbek. Point out missing task points and give 3 practical next steps. Do not invent errors or praise unsupported by the response.";
   const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Writing feedback",prompt:instruction+"\n\nTask type: "+(task.kind??"CEFR writing")+"\nTask: "+task.prompt+"\n\nLearner response:\n"+answer}});
   if(error)throw error;
   const result=String(data?.answer??"").trim();
   if(!result)throw new Error("AI tekshiruv javob qaytarmadi.");
   if(submissionId!==null)await supabaseClient.from("writing_submissions").update({feedback:{text:result,checked_at:new Date().toISOString()}}).eq("id",submissionId);
   setFeedback(result);setNotice("Javob tekshirildi.");setSubmitted(true);
  }catch(e:any){setNotice(e?.message??"Yuborishda xatolik yuz berdi.");}
  finally{setBusy(false);}
 };
 return <div className="content narrow writing-practice">
  <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifaga</button>
  <small className="limeText">WRITING · YOZMA KO‘NIKMA</small><h1>Writing Practice</h1>
  <p className="sub">CEFR va IELTS uchun alohida topshiriqlar, alohida baholash mezonlari.</p>
  <div className="tabs writing-track-tabs"><button className={track==="CEFR"?"sel":""} onClick={()=>changeTrack("CEFR")}>CEFR Writing</button><button className={track==="IELTS"?"sel":""} onClick={()=>changeTrack("IELTS")}>IELTS Writing</button><button className={track==="Course"?"sel":""} onClick={()=>changeTrack("Course")}>B2–C1 Course · 19 units</button></div>
  {track==="CEFR"? <div className="tabs">{["All","A2","B1","B2","C1"].map(x=><button key={x} className={level===x?"sel":""} onClick={()=>{setLevel(x);const first=cefrTasks.find((t:any)=>x==="All"||t.level===x);if(first)chooseTask(String(first.id));}}>{x}</button>)}</div>:track==="IELTS"?<><div className="writing-track-note"><b>IELTS format</b><p>Task 1 Academic, Task 1 General Training va Task 2 Essay — alohida format va mezonlarda tekshiriladi.</p></div><div className="tabs writing-task-filters">{["All","Task 1","Task 2"].map(x=><button key={x} className={ieltsFilter===x?"sel":""} onClick={()=>{setIeltsFilter(x);const first=ieltsTasks.find((t:any)=>x==="All"||String(t.kind).startsWith(x));if(first)chooseTask(String(first.id));}}>{x==="All"?"Barcha topshiriqlar":x}</button>)}</div></>:null}
  {track==="Course"&&<div className="writing-track-note"><b>Successful Writing B2–C1 · Virginia Evans</b><p>Kitob mundarijasidagi 19 yo‘nalish asosida tuzilgan kurs. Har bir bo‘limda yangidan yozilgan tushuntirish, reja va mustaqil topshiriq bor.</p><small>Manba: Express Publishing, 138 sahifa. Kitobning to‘liq matni ko‘chirilmagan.</small></div>}
  <div className="writing-task-list">{tasks.map((t:any)=><button key={t.id} className={String(task?.id)===String(t.id)?"writing-task selected":"writing-task"} onClick={()=>chooseTask(String(t.id))}><span><FileText size={17}/></span><div><small>{t.kind??t.level}</small><b>{t.title}</b><small>{t.range??t.wordRange??"Writing task"}</small></div>{String(task?.id)===String(t.id)&&<CheckCircle2 size={18}/>}</button>)}</div>
  {task&&track!=="Course"&&<section className="writing-guide word"><small className="limeText">HOW TO WRITE</small><h2>{guide.title}</h2>{guide.sections.map((s:any,i:number)=><div className="guide-step" key={i}><b>{s.heading}</b><p>{s.body}</p></div>)}<div className="guide-sample"><b>{guide.sampleTitle}</b><pre style={{whiteSpace:"pre-wrap"}}>{guide.sample}</pre><small>{guide.note}</small></div></section>}
  {task&&track==="Course"&&<section className="word writing-guide"><small className="limeText">UNIT {String((successfulWritingCourse.units as any[]).findIndex((u:any)=>u.id===task.id)+1).padStart(2,"0")} · {task.category.toUpperCase()}</small><h2>{task.title}</h2><p>{task.focus}</p><b>Yozish rejasi</b>{task.structure.map((step:string,i:number)=><div className="guide-step" key={i}><b>{i+1}. {step.split(":")[0]}</b><p>{step.includes(":")?step.slice(step.indexOf(":")+1).trim():step}</p></div>)}</section>}
  {task&&task.guidance&&<section className="writing-track-note"><b>Topshiriq bo‘yicha maslahat</b><p>{task.guidance}</p></section>}
  {task&&<section className="word writing-editor"><small className="purpletag">{task.kind??("CEFR · "+task.level)}</small><h2>{task.title}</h2><p className="writing-prompt">{task.prompt}</p>{track==="IELTS"&&String(task.kind).startsWith("Task 1")&&<small className="writing-source-note">Manba ma’lumoti: quyidagi raqamlar / jarayon tavsifi topshiriqning bir qismi. Faqat berilgan ma’lumotdan foydalaning.</small>}<div className="writing-criteria"><b>Baholashda tekshiriladi</b><ul>{(task.criteria??[]).map((c:string)=><li key={c}>{c}</li>)}</ul></div><label className="field-label">Javobingiz<textarea value={answer} onChange={e=>{setAnswer(e.target.value);setFeedback("");setSubmitted(false);}} rows={12} placeholder="Write your answer in English..."/></label><div className="writing-word-count"><span>So‘zlar: <b>{count}</b></span><span>{task.range??task.wordRange??"Tavsiya etilgan hajm"}</span></div><button className="lime full" disabled={busy||!answer.trim()} onClick={submit}>{busy?"AI tekshirmoqda...":<><Send size={16}/> Yuborish va baholatish</>}</button>{notice&&<div className="notice">{notice}</div>}{feedback&&<div className="example writing-feedback"><b>{track==="IELTS"?"IELTS WRITING FEEDBACK":"CEFR WRITING FEEDBACK"}</b><p style={{whiteSpace:"pre-wrap"}}>{feedback}</p></div>}{submitted&&<button className="full" onClick={()=>{setAnswer("");setFeedback("");setNotice("");setSubmitted(false);}}>Yangi javob yozish</button>}</section>}
 </div>;
}
