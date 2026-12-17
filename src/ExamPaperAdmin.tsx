import {useState} from "react";
import {CheckCircle2,FileJson,Upload} from "lucide-react";
import {supabaseClient} from "./lib/supabase";

const makeTemplate=(track:"CEFR"|"IELTS")=>{
 const listeningCount=track==="CEFR"?35:40, readingCount=track==="CEFR"?35:40;
 const audioCount=track==="CEFR"?6:4;
 const writingCount=track==="CEFR"?3:2;
 const listening=Array.from({length:listeningCount},(_,i)=>({id:"L"+(i+1),type:"choice",question:"REPLACE WITH LISTENING QUESTION "+(i+1),options:["Option A","Option B","Option C","Option D"],audio_segment_id:"part-"+(Math.floor(i*audioCount/listeningCount)+1)}));
 const reading=Array.from({length:readingCount},(_,i)=>({id:"R"+(i+1),type:"choice",question:"REPLACE WITH READING QUESTION "+(i+1),options:["Option A","Option B","Option C","Option D"]}));
 const writing=track==="CEFR"?[
  {id:"W1.1",type:"text",title:"Task 1.1 · Informal email",prompt:"Replace with the official-format task prompt.",min_words:50,max_words:70},
  {id:"W1.2",type:"text",title:"Task 1.2 · Formal email",prompt:"Replace with the official-format task prompt.",min_words:120,max_words:150},
  {id:"W2",type:"text",title:"Part 2 · Discussion post",prompt:"Replace with the official-format task prompt.",min_words:180,max_words:200}
 ]:[
  {id:"W1",type:"text",title:"Task 1 · Academic report",prompt:"Replace with the Academic Task 1 prompt.",min_words:150},
  {id:"W2",type:"text",title:"Task 2 · Essay",prompt:"Replace with the essay prompt.",min_words:250}
 ];
 const speaking=track==="CEFR"?[
  {id:"S1",prompt:"Replace with CEFR Speaking task type 1 prompt."},
  {id:"S2",prompt:"Replace with CEFR Speaking task type 2 prompt."},
  {id:"S3",prompt:"Replace with CEFR Speaking task type 3 prompt."}
 ]:[
  {id:"S1",prompt:"Replace with IELTS Speaking Part 1 prompts."},
  {id:"S2",prompt:"Replace with IELTS Speaking Part 2 cue card."},
  {id:"S3",prompt:"Replace with IELTS Speaking Part 3 discussion prompts."}
 ];
 const audioSegments=Array.from({length:audioCount},(_,i)=>({id:"part-"+(i+1),title:"Part "+(i+1),audio_url:""}));
 const answerKeys=(items:any[])=>Object.fromEntries(items.map((q:any)=>[q.id,"A"]));
 return JSON.stringify({
  title:track==="CEFR"?"CEFR Multilevel · Paper":"IELTS Academic · Paper",
  sections:[
   {id:"listening",title:"Listening",duration_seconds:track==="CEFR"?2700:1800,plays_allowed:track==="CEFR"?2:1,audio_segments:audioSegments,items:listening},
   {id:"reading",title:"Reading",duration_seconds:3600,passages:Array.from({length:track==="CEFR"?5:3},(_,i)=>({id:"passage-"+(i+1),title:"Passage "+(i+1),text:"REPLACE WITH THE READING PASSAGE."})),items:reading},
   {id:"writing",title:"Writing",duration_seconds:3600,items:writing},
   {id:"speaking",title:"Speaking",duration_seconds:track==="CEFR"?900:840,items:speaking}
  ],
  answer_keys:{listening:answerKeys(listening),reading:answerKeys(reading)}
 },null,2);
};

export default function ExamPaperAdmin(){
 const [track,setTrack]=useState<"CEFR"|"IELTS">("CEFR");
 const [title,setTitle]=useState("CEFR Multilevel · Paper 1");
 const [json,setJson]=useState(()=>makeTemplate("CEFR"));
 const [publish,setPublish]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [saved,setSaved]=useState(false);
 const validate=(paper:any)=>{
  const expected=track==="CEFR"?{listening:35,reading:35,writing:3,speaking:3}:{listening:40,reading:40,writing:2,speaking:3};
  const durations=track==="CEFR"?{listening:2700,reading:3600,writing:3600,speaking:900}:{listening:1800,reading:3600,writing:3600,speaking:840};
  const ids=["listening","reading","writing","speaking"];
  if(!Array.isArray(paper.sections)||paper.sections.length!==4)throw new Error("4 ta bo‘lim bo‘lishi shart.");
  ids.forEach((id,i)=>{
   const s=paper.sections[i];
   if(s.id!==id)throw new Error("Bo‘limlar tartibi noto‘g‘ri: Listening → Reading → Writing → Speaking.");
   if(!Array.isArray(s.items)||s.items.length!==expected[id as keyof typeof expected])throw new Error(id+" bo‘limida "+expected[id as keyof typeof expected]+" ta topshiriq bo‘lishi shart; hozir "+(s.items?.length??0)+".");
   if(Number(s.duration_seconds)!==durations[id as keyof typeof durations])throw new Error(id+" vaqti "+Math.round(durations[id as keyof typeof durations]/60)+" daqiqa bo‘lishi kerak.");
   if(s.items.some((q:any)=>!q.id||(!q.prompt&&!q.question&&!q.title)))throw new Error(id+" bo‘limida ID yoki savol matni yetishmaydi.");
   if(id==="listening"){const segmentCount=track==="CEFR"?6:4;const plays=track==="CEFR"?2:1;if(!Array.isArray(s.audio_segments)||s.audio_segments.length!==segmentCount)throw new Error("Listening uchun "+segmentCount+" ta audio segment kerak.");if(Number(s.plays_allowed)!==plays)throw new Error("Listening audio "+plays+" marta ijro etilishi kerak.");if(s.audio_segments.some((segment:any)=>!segment.id||!segment.audio_url))throw new Error("Har bir listening segmentiga audio URL biriktiring.");}
   if(s.items.some((q:any)=>q.answer!==undefined||q.correct_answer!==undefined))throw new Error("To‘g‘ri javoblar items ichida emas, answer_keys ichida saqlanishi shart.");
   if(id==="reading"){const passages=track==="CEFR"?5:3;if(!Array.isArray(s.passages)||s.passages.length!==passages||s.passages.some((p:any)=>!p.id||!p.text))throw new Error("Reading uchun "+passages+" ta to‘liq matn kerak.");}
   if(id==="listening"){const segmentIds=new Set(s.audio_segments.map((segment:any)=>segment.id));if(s.audio_segments.some((segment:any)=>segment.transcript))throw new Error("Listening transcript foydalanuvchiga yuborilmasligi kerak; audio fayl ishlating.");if(s.items.some((q:any)=>!segmentIds.has(q.audio_segment_id)))throw new Error("Har bir Listening savoliga audio_segment_id biriktiring.");}
   if(id==="writing"){const mins=track==="CEFR"?[50,120,180]:[150,250];s.items.forEach((q:any,i:number)=>{if(Number(q.min_words)!==mins[i])throw new Error("Writing topshiriq "+(i+1)+" uchun minimum "+mins[i]+" so‘z bo‘lishi kerak.");});}
  });
  for(const id of ["listening","reading"]){const keys=paper.answer_keys?.[id]??{};for(const q of paper.sections.find((s:any)=>s.id===id).items){if(keys[q.id]===undefined)throw new Error(id+" javob kalitida "+q.id+" yo‘q.");}}
  return paper;
 };
 const save=async()=>{
  if(!supabaseClient){setNotice("Supabase ulanishi mavjud emas.");return;}
  setBusy(true);setNotice("");setSaved(false);
  try{
   const paper=validate(JSON.parse(json));
   const {data:{user}}=await supabaseClient.auth.getUser();if(!user)throw new Error("Admin hisobiga kiring.");
   const {data:versions,error:versionError}=await supabaseClient.from("exam_papers").select("version").eq("track",track).order("version",{ascending:false}).limit(1);
   if(versionError)throw versionError;
   const version=(versions?.[0]?.version??0)+1;
   const {error}=await supabaseClient.from("exam_papers").insert({track,title:title||paper.title,version,sections:paper.sections,answer_keys:paper.answer_keys,published:publish,created_by:user.id});
   if(error)throw error;
   setSaved(true);setNotice("Paper v"+version+" saqlandi. "+(publish?"Nashr qilindi.":"Draft holatida saqlandi."));
  }catch(e:any){setNotice(e.message??"Paper saqlanmadi.");}
  finally{setBusy(false);}
 };
 return <section className="word exam-paper-admin">
  <small className="limeText">EXAM CONTENT STUDIO</small><h2>Full Exam savollar banki</h2>
  <p className="sub">Faqat admin tasdiqlagan original yoki litsenziyalangan materiallar kiritiladi. Savollar javob kalitlaridan alohida saqlanadi.</p>
  <div className="tabs"><button className={track==="CEFR"?"sel":""} onClick={()=>{setTrack("CEFR");setTitle("CEFR Multilevel · Paper");setJson(makeTemplate("CEFR"));}}>CEFR Multilevel</button><button className={track==="IELTS"?"sel":""} onClick={()=>{setTrack("IELTS");setTitle("IELTS Academic · Paper");setJson(makeTemplate("IELTS"));}}>IELTS Academic</button></div>
  <label className="field-label">Paper nomi<input value={title} onChange={e=>setTitle(e.target.value)}/></label>
  <label className="field-label">To‘liq paper JSON<textarea className="mx-textarea" rows={18} value={json} onChange={e=>setJson(e.target.value)} spellCheck={false}/></label>
  <label className="field-label" style={{display:"flex",alignItems:"center",gap:9}}><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)}/> Tekshiruvdan o‘tdi — darhol nashr qilish</label>
  <button className="lime full" disabled={busy} onClick={()=>void save()}>{busy?<><Upload size={16}/> Saqlanmoqda…</>:<><FileJson size={16}/> Paper'ni tekshirish va saqlash</>}</button>
  {notice&&<div className="notice">{saved&&<CheckCircle2 size={16}/>} {notice}</div>}
  <p className="sub">Talablar: CEFR Listening 35, Reading 35; IELTS Listening 40, Reading 40; ikkala formatda CEFR Writing 3 (2 qism), IELTS Writing 2 va Speaking 3 topshiriq. Vaqtlar formatga qarab avtomatik tekshiriladi.</p>
 </section>;
}
