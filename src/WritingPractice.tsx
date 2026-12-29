import {useEffect,useMemo,useState} from "react";
import {ArrowLeft,BookOpen,CheckCircle2,FileText,PenLine,Send} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import examSkills from "./data/examSkillsBank.json";

type Track="CEFR"|"IELTS";
const cefrTasks=(examSkills.items as any[]).filter(x=>x.type==="writing").map((task:any)=>({...task,min:task.level==="A2"?50:task.level==="B1"?100:task.level==="B2"?180:250,max:task.level==="A2"?70:task.level==="B1"?140:task.level==="B2"?220:300,range:task.wordRange}));
const ieltsTasks=[
 {id:"ielts-academic-1",level:"IELTS",kind:"Task 1 · Academic",title:"Changes in public transport",prompt:"The table below shows the percentage of commuters using four forms of transport in a city in 2000 and 2025.\n\nCar: 2000 — 48%, 2025 — 35%\nBus: 2000 — 30%, 2025 — 32%\nTrain: 2000 — 15%, 2025 — 24%\nBicycle: 2000 — 7%, 2025 — 9%\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.",range:"At least 150 words",min:150,max:220,criteria:["Accurate overview","Key features and comparisons","Data selection","Coherence and lexical accuracy"]},
 {id:"ielts-general-1",level:"IELTS",kind:"Task 1 · General Training",title:"Letter about a course",prompt:"You recently completed a short course at a local college. Write a letter to the course director.\n\n• Explain which course you attended.\n• Describe what you enjoyed about it.\n• Suggest one improvement for future students.\n\nWrite in an appropriate tone.",range:"At least 150 words",min:150,max:220,criteria:["Purpose clearly stated","All bullet points covered","Appropriate tone","Organisation and language"]},
 {id:"ielts-task-2",level:"IELTS",kind:"Task 2 · Essay",title:"Technology and education",prompt:"Some people believe that online learning will eventually replace traditional classroom education. To what extent do you agree or disagree?\n\nGive reasons for your answer and include relevant examples from your knowledge or experience.",range:"At least 250 words",min:250,max:350,criteria:["Clear position","Developed arguments","Relevant examples","Cohesion and vocabulary","Grammar range and accuracy"]}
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
 const [submissionId,setSubmissionId]=useState<number|null>(null);
 const [history,setHistory]=useState<any[]>([]);
 const [tasksHistoryLoading,setTasksHistoryLoading]=useState(false);
 const loadHistory=async()=>{
  if(!supabaseClient)return;
  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user){setHistory([]);return;}
  setTasksHistoryLoading(true);
  const {data,error}=await supabaseClient.from("writing_practice_submissions")
   .select("id,track,task_key,task_title,task_kind,task_prompt,response_text,word_count,feedback,submitted_at")
   .eq("user_id",user.id).order("submitted_at",{ascending:false}).limit(10);
  if(!error)setHistory(data??[]);
  setTasksHistoryLoading(false);
 };
 useEffect(()=>{void loadHistory();},[]);
 const tasks=useMemo(()=>track==="CEFR"?cefrTasks.filter((t:any)=>level==="All"||t.level===level):ieltsTasks,[track,level]);
 const task=tasks.find((t:any)=>String(t.id)===taskId)??tasks[0];
 const count=answer.trim()?answer.trim().split(/\s+/).filter(Boolean).length:0;
 const changeTrack=(next:Track)=>{setTrack(next);setLevel("All");setTaskId(next==="CEFR"?String(cefrTasks[0]?.id??"write-a2-01"):ieltsTasks[0].id);setAnswer("");setFeedback("");setNotice("");setSubmitted(false);setSubmissionId(null);};
 const chooseTask=(id:string)=>{setTaskId(id);setAnswer("");setFeedback("");setNotice("");setSubmitted(false);setSubmissionId(null);};
 const retryHistoryFeedback=async(row:any)=>{
  if(!supabaseClient||busy)return;
  setBusy(true);setNotice("");
  try{
   const {data:{user},error:userError}=await supabaseClient.auth.getUser();
   if(userError)throw userError;
   if(!user)throw new Error("Yozuvni qayta tekshirish uchun tizimga kiring.");
   const rowTrack=row.track==="IELTS"?"IELTS":"CEFR";
   const instruction=rowTrack==="IELTS"
    ?"Assess this IELTS Writing response using IELTS public band descriptors. Give an estimated overall band (0-9) and separate Task Achievement/Response, Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy feedback. Do not claim an official score."
    :"Assess this CEFR writing response. Give a cautious CEFR level estimate (A1-C2), task completion, organisation, vocabulary, grammar, specific corrections and 3 actionable improvements. Do not claim an official certificate.";
   const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Writing feedback",prompt:instruction+"\\n\\nTask type: "+String(row.task_kind??"Writing")+"\\nTask: "+String(row.task_prompt??"")+"\\n\\nLearner response:\\n"+String(row.response_text??"").slice(0,20000)}});
   if(error)throw error;
   const result=String(data?.answer??"").trim();
   if(!result)throw new Error("AI tekshiruv javob qaytarmadi.");
   const checkedAt=new Date().toISOString();
   const {data:updated,error:updateError}=await supabaseClient.from("writing_practice_submissions").update({feedback:{text:result,checked_at:checkedAt}}).eq("id",row.id).eq("user_id",user.id).select("id").maybeSingle();
   if(updateError)throw updateError;
   if(!updated)throw new Error("Yozuv bahosini saqlab bo‘lmadi.");
   setHistory(old=>old.map(item=>item.id===row.id?{...item,feedback:{text:result,checked_at:checkedAt}}:item));
   if(submissionId===Number(row.id))setFeedback(result);
   setNotice("Oldingi Writing javobi qayta tekshirildi.");
  }catch(error:any){setNotice(error?.message??"Oldingi javobni qayta tekshirib bo‘lmadi.");}
  finally{setBusy(false);}
 };
 const submit=async()=>{
  if(!task||!answer.trim()){setNotice("Avval javobingizni yozing.");return;}
  if(answer.trim().length>20000){setNotice("Javob 20 000 belgidan oshmasligi kerak.");return;}
  if(count<(task.min??50)){setNotice("Javob so‘zlari yetarli emas. Tavsiya etilgan minimum: "+(task.min??50));return;}
  setBusy(true);setNotice("");setFeedback("");
  let currentSubmissionId=submissionId;
  try{
   if(!supabaseClient)throw new Error("AI tekshiruvi uchun Supabase ulanishi kerak.");
   const {data:{user},error:userError}=await supabaseClient.auth.getUser();
   if(userError)throw userError;
   if(!user)throw new Error("Yozuvni saqlash uchun tizimga kiring.");
   if(!currentSubmissionId){
    const {data:submission,error:saveError}=await supabaseClient.from("writing_practice_submissions").insert({
     user_id:user.id,track,task_key:String(task.id),task_title:String(task.title??"Writing task"),
     task_kind:String(task.kind??("CEFR · "+task.level)),task_prompt:String(task.prompt??""),
     response_text:answer.trim(),word_count:count
    }).select("id").single();
    if(saveError)throw saveError;
    currentSubmissionId=Number(submission.id);
    setSubmissionId(currentSubmissionId);
   }
   const instruction=track==="IELTS"
    ?"Assess this IELTS Writing response using IELTS public band descriptors. Give an estimated overall band (0-9) and separate Task Achievement/Response, Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy feedback. For Task 1, check overview and data selection; for Task 2, check position, argument development and examples. Do not pretend this is an official score."
    :"Assess this CEFR writing response. Give a cautious CEFR level estimate (A1-C2), task completion, organisation, vocabulary, grammar, specific corrections and 3 actionable improvements. Do not pretend this is an official certificate.";
   const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Writing feedback",prompt:instruction+"\\n\\nTask type: "+(task.kind??"CEFR writing")+"\\nTask: "+task.prompt+"\\n\\nLearner response:\\n"+answer}});
   if(error)throw error;
   const result=String(data?.answer??"").trim();
   if(!result)throw new Error("AI tekshiruv javob qaytarmadi.");
   const {data:updated,error:feedbackError}=await supabaseClient.from("writing_practice_submissions")
    .update({feedback:{text:result,checked_at:new Date().toISOString()}})
    .eq("id",currentSubmissionId).eq("user_id",user.id).select("id").maybeSingle();
   if(feedbackError)throw feedbackError;
   if(!updated)throw new Error("AI bahosini saqlab bo‘lmadi.");
   setFeedback(result);setNotice("Javob tekshirildi.");setSubmitted(true);await loadHistory();
  }catch(e:any){setNotice((currentSubmissionId?"Saqlangan javobni qayta tekshirishda xatolik: ":"Yuborishda xatolik: ")+(e?.message??"Qayta urinib ko‘ring."));void loadHistory();}
  finally{setBusy(false);}
 };
 return <div className="content narrow writing-practice">
  <button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifaga</button>
  <small className="limeText">WRITING · YOZMA KO‘NIKMA</small><h1>Writing Practice</h1>
  <p className="sub">CEFR va IELTS uchun alohida topshiriqlar, alohida baholash mezonlari.</p>
  <div className="tabs writing-track-tabs"><button className={track==="CEFR"?"sel":""} onClick={()=>changeTrack("CEFR")}>CEFR Writing</button><button className={track==="IELTS"?"sel":""} onClick={()=>changeTrack("IELTS")}>IELTS Writing</button></div>
  {track==="CEFR"? <div className="tabs">{["All","A2","B1","B2","C1"].map(x=><button key={x} className={level===x?"sel":""} onClick={()=>{setLevel(x);const first=cefrTasks.find((t:any)=>x==="All"||t.level===x);if(first)chooseTask(String(first.id));}}>{x}</button>)}</div>:<div className="writing-track-note"><b>IELTS format</b><p>Task 1 Academic, Task 1 General Training va Task 2 Essay — alohida format va mezonlarda tekshiriladi.</p></div>}
  <details className="writing-history"><summary>Oxirgi yuborilgan javoblar {tasksHistoryLoading?"· yuklanmoqda":history.length?"("+history.length+")":""}</summary>
   {history.length?<div className="writing-history-list">{history.map(row=><article key={row.id}><div><b>{row.task_title}</b><small>{row.track} · {row.word_count} so‘z · {new Date(row.submitted_at).toLocaleDateString()}</small></div><p>{row.feedback?.text?String(row.feedback.text).slice(0,240)+(String(row.feedback.text).length>240?"…":""):"AI bahosi hali saqlanmagan."}</p>{!row.feedback?.text&&<button disabled={busy} onClick={()=>void retryHistoryFeedback(row)}>AI bahosini qayta olish</button>}</article>)}</div>:<p className="sub">Hali saqlangan Writing javoblari yo‘q.</p>}
  </details>
  <div className="writing-task-list">{tasks.map((t:any)=><button key={t.id} className={String(task?.id)===String(t.id)?"writing-task selected":"writing-task"} onClick={()=>chooseTask(String(t.id))}><span><FileText size={17}/></span><div><small>{t.kind??t.level}</small><b>{t.title}</b><small>{t.range??t.wordRange??"Writing task"}</small></div>{String(task?.id)===String(t.id)&&<CheckCircle2 size={18}/>}</button>)}</div>
  {task&&<section className="word writing-editor"><small className="purpletag">{task.kind??("CEFR · "+task.level)}</small><h2>{task.title}</h2><p className="writing-prompt">{task.prompt}</p><div className="writing-criteria"><b>Baholashda tekshiriladi</b><ul>{(task.criteria??[]).map((c:string)=><li key={c}>{c}</li>)}</ul></div><label className="field-label">Javobingiz<textarea value={answer} onChange={e=>{setAnswer(e.target.value);setFeedback("");setSubmitted(false);setSubmissionId(null);}} rows={12} placeholder="Write your answer in English..."/></label><div className="writing-word-count"><span>So‘zlar: <b>{count}</b></span><span>{task.range??task.wordRange??"Tavsiya etilgan hajm"}</span></div><button className="lime full" disabled={busy||!answer.trim()} onClick={submit}>{busy?"AI tekshirmoqda...":<><Send size={16}/> {submissionId?"Qayta tekshirish":"Yuborish va baholatish"}</>}</button>{notice&&<div className="notice">{notice}</div>}{feedback&&<div className="example writing-feedback"><b>{track==="IELTS"?"IELTS WRITING FEEDBACK":"CEFR WRITING FEEDBACK"}</b><p style={{whiteSpace:"pre-wrap"}}>{feedback}</p></div>}{submitted&&<button className="full" onClick={()=>{setAnswer("");setFeedback("");setNotice("");setSubmitted(false);setSubmissionId(null);}}>Yangi javob yozish</button>}</section>}
 </div>;
}
