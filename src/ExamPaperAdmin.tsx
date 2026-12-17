import {useState} from "react";
import {CheckCircle2,FileJson,Upload} from "lucide-react";
import {supabaseClient} from "./lib/supabase";

const example=JSON.stringify({
 title:"CEFR Multilevel · Paper 1",
 sections:[
  {id:"listening",title:"Listening",duration_seconds:2700,plays_allowed:2,audio_segments:[{id:"part-1",title:"Part 1",audio_url:"https://..."}],items:[{id:"L1Q1",type:"choice",question:"Question text",options:["A","B","C","D"],audio_url:"https://..."}]},
  {id:"reading",title:"Reading",duration_seconds:3600,items:[{id:"R1Q1",type:"choice",question:"Question text",passage:"Reading passage",options:["A","B","C","D"]}]},
  {id:"writing",title:"Writing",duration_seconds:3600,items:[{id:"W1.1",type:"text",title:"Task 1.1 · Informal email",prompt:"Writing prompt",min_words:50},{id:"W1.2",type:"text",title:"Task 1.2 · Formal email",prompt:"Writing prompt",min_words:120},{id:"W2",type:"text",title:"Part 2 · Discussion post",prompt:"Writing prompt",min_words:180}]},
  {id:"speaking",title:"Speaking",duration_seconds:900,items:[{id:"S1",prompt:"Part 1 prompts"},{id:"S2",prompt:"Long turn cue card"},{id:"S3",prompt:"Discussion prompts"}]}
 ],
 answer_keys:{listening:{L1Q1:"A"},reading:{R1Q1:"B"}}
},null,2);

export default function ExamPaperAdmin(){
 const [track,setTrack]=useState<"CEFR"|"IELTS">("CEFR");
 const [title,setTitle]=useState("CEFR Multilevel · Paper 1");
 const [json,setJson]=useState(example);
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
  <div className="tabs"><button className={track==="CEFR"?"sel":""} onClick={()=>{setTrack("CEFR");setTitle("CEFR Multilevel · Paper");}}>CEFR Multilevel</button><button className={track==="IELTS"?"sel":""} onClick={()=>{setTrack("IELTS");setTitle("IELTS Academic · Paper");}}>IELTS Academic</button></div>
  <label className="field-label">Paper nomi<input value={title} onChange={e=>setTitle(e.target.value)}/></label>
  <label className="field-label">To‘liq paper JSON<textarea className="mx-textarea" rows={18} value={json} onChange={e=>setJson(e.target.value)} spellCheck={false}/></label>
  <label className="field-label" style={{display:"flex",alignItems:"center",gap:9}}><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)}/> Tekshiruvdan o‘tdi — darhol nashr qilish</label>
  <button className="lime full" disabled={busy} onClick={()=>void save()}>{busy?<><Upload size={16}/> Saqlanmoqda…</>:<><FileJson size={16}/> Paper'ni tekshirish va saqlash</>}</button>
  {notice&&<div className="notice">{saved&&<CheckCircle2 size={16}/>} {notice}</div>}
  <p className="sub">Talablar: CEFR Listening 35, Reading 35; IELTS Listening 40, Reading 40; ikkala formatda CEFR Writing 3 (2 qism), IELTS Writing 2 va Speaking 3 topshiriq. Vaqtlar formatga qarab avtomatik tekshiriladi.</p>
 </section>;
}
