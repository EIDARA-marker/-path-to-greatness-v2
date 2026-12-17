import {useEffect,useState} from "react";
import {CheckCircle2,FileJson,RefreshCw,Upload} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import "./full-exam.css";

type Track="CEFR_MULTILEVEL"|"IELTS";
const makeTemplate=(track:Track)=>{
 const isCefr=track==="CEFR_MULTILEVEL";
 const listeningCount=isCefr?35:40,readingCount=isCefr?35:40,audioCount=isCefr?6:4;
 const readingParts=isCefr?5:3;
 const listening=Array.from({length:listeningCount},(_,i)=>{
  const part=Math.floor(i*audioCount/listeningCount)+1;
  return {stage:"listening",part_number:part,sequence_number:i+1,question_type:"multiple_choice",prompt:"REPLACE WITH LISTENING QUESTION "+(i+1),stimulus:null,options:["Option A","Option B","Option C","Option D"],points:1,metadata:{audio_path:"",audio_part:"part-"+part},answer:"A",explanation:""};
 });
 const reading=Array.from({length:readingCount},(_,i)=>{
  const part=Math.floor(i*readingParts/readingCount)+1;
  return {stage:"reading",part_number:part,sequence_number:i+1,question_type:"multiple_choice",prompt:"REPLACE WITH READING QUESTION "+(i+1),stimulus:"REPLACE WITH READING PASSAGE "+part,options:["Option A","Option B","Option C","Option D"],points:1,metadata:{passage_id:"passage-"+part},answer:"A",explanation:""};
 });
 const writing=isCefr?[
  {stage:"writing",part_number:1,sequence_number:1,question_type:"writing_task",prompt:"Replace with CEFR Task 1.1 informal email prompt.",stimulus:null,options:null,points:1,metadata:{min_words:50,max_words:70,task_label:"Task 1.1"}},
  {stage:"writing",part_number:1,sequence_number:2,question_type:"writing_task",prompt:"Replace with CEFR Task 1.2 formal email prompt.",stimulus:null,options:null,points:1,metadata:{min_words:120,max_words:150,task_label:"Task 1.2"}},
  {stage:"writing",part_number:2,sequence_number:3,question_type:"writing_task",prompt:"Replace with CEFR Part 2 discussion post prompt.",stimulus:null,options:null,points:1,metadata:{min_words:180,max_words:200,task_label:"Part 2"}}
 ]:[
  {stage:"writing",part_number:1,sequence_number:1,question_type:"writing_task",prompt:"Replace with IELTS Academic Task 1 chart/report prompt.",stimulus:null,options:null,points:1,metadata:{min_words:150,task_label:"Task 1"}},
  {stage:"writing",part_number:2,sequence_number:2,question_type:"writing_task",prompt:"Replace with IELTS Academic Task 2 essay prompt.",stimulus:null,options:null,points:1,metadata:{min_words:250,task_label:"Task 2"}}
 ];
 const speaking=Array.from({length:3},(_,i)=>({stage:"speaking",part_number:i+1,sequence_number:i+1,question_type:"speaking_prompt",prompt:"Replace with "+(isCefr?"CEFR speaking task ":"IELTS Speaking Part ")+(i+1)+" prompt.",stimulus:null,options:null,points:1,metadata:{task_label:"Part "+(i+1)}}));
 return JSON.stringify({questions:[...listening,...reading,...writing,...speaking]},null,2);
};

export default function ExamPaperAdmin(){
 const [track,setTrack]=useState<Track>("CEFR_MULTILEVEL");
 const [title,setTitle]=useState("CEFR Multilevel · Full Paper");
 const [json,setJson]=useState(()=>makeTemplate("CEFR_MULTILEVEL"));
 const [publish,setPublish]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [savedId,setSavedId]=useState("");
 const [sets,setSets]=useState<any[]>([]);
 const [refreshing,setRefreshing]=useState(false);
 const [audioBusy,setAudioBusy]=useState<number|null>(null);
 const audioCount=track==="CEFR_MULTILEVEL"?6:4;

 const refresh=async()=>{
  if(!supabaseClient)return;setRefreshing(true);
  try{const {data,error}=await supabaseClient.from("exam_question_sets").select("id,track,ielts_module,level,version,title,status,published_at,created_at").order("created_at",{ascending:false}).limit(20);if(error)throw error;setSets(data??[]);}
  catch(e:any){setNotice(e.message??"Savollar banki ro‘yxatini yuklab bo‘lmadi.");}
  finally{setRefreshing(false);}
 };
 useEffect(()=>{void refresh();},[]);

 const uploadAudio=async(part:number,file?:File)=>{
  if(!file||!supabaseClient)return;
  if(file.size>50*1024*1024){setNotice("Audio fayl 50 MB dan katta bo‘lmasligi kerak.");return;}
  setAudioBusy(part);setNotice("");
  try{
   const {data:{user}}=await supabaseClient.auth.getUser();if(!user)throw new Error("Admin hisobiga kiring.");
   const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
   const path="full-papers/"+track.toLowerCase()+"/"+Date.now()+"/part-"+part+"-"+safe;
   const {data,error}=await supabaseClient.storage.from("exam-listening-audio").upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;
   const paper=JSON.parse(json);
   paper.questions=paper.questions.map((q:any)=>q.stage==="listening"&&Number(q.part_number)===part?{...q,metadata:{...(q.metadata??{}),audio_path:data.path}}:q);
   setJson(JSON.stringify(paper,null,2));setNotice("Listening Part "+part+" audio yuklandi va savollarga biriktirildi.");
  }catch(e:any){setNotice(e.message??"Audio yuklanmadi.");}
  finally{setAudioBusy(null);}
 };

 const save=async()=>{
  if(!supabaseClient){setNotice("Supabase ulanishi sozlanmagan.");return;}
  setBusy(true);setNotice("");setSavedId("");
  try{
   const paper=JSON.parse(json);
   if(!Array.isArray(paper.questions))throw new Error("JSON ichida questions array bo‘lishi shart.");
   const {data,error}=await supabaseClient.rpc("admin_import_exam_paper",{p_track:track,p_title:title,p_questions:paper.questions,p_publish:publish});
   if(error)throw error;
   setSavedId(String(data));setNotice("Savollar to‘plami "+(publish?"nashr qilindi.":"draft sifatida saqlandi.")+" ID: "+data);
   await refresh();
  }catch(e:any){setNotice(e.message??"Savollar to‘plami saqlanmadi.");}
  finally{setBusy(false);}
 };

 return <section className="word exam-paper-admin full-exam">
  <small className="limeText">EXAM CONTENT STUDIO</small><h2>Full Exam savollar banki</h2>
  <p className="sub">Mavjud exam_question_sets / exam_questions / exam_answer_keys jadvallari ishlatiladi. To‘g‘ri javoblar alohida jadvalda saqlanadi.</p>
  <div className="tabs">
   <button className={track==="CEFR_MULTILEVEL"?"sel":""} onClick={()=>{setTrack("CEFR_MULTILEVEL");setTitle("CEFR Multilevel · Full Paper");setJson(makeTemplate("CEFR_MULTILEVEL"));}}>CEFR Multilevel</button>
   <button className={track==="IELTS"?"sel":""} onClick={()=>{setTrack("IELTS");setTitle("IELTS Academic · Full Paper");setJson(makeTemplate("IELTS"));}}>IELTS Academic</button>
  </div>
  <label className="field-label">To‘plam nomi<input value={title} onChange={e=>setTitle(e.target.value)}/></label>
  <b>Listening audio fayllari</b>
  <div className="audio-upload-grid">{Array.from({length:audioCount},(_,i)=><label key={i} className="audio-upload"><span>Part {i+1}</span><input type="file" accept="audio/*" disabled={audioBusy!==null} onChange={e=>void uploadAudio(i+1,e.target.files?.[0])}/>{audioBusy===i+1&&<small>Yuklanmoqda…</small>}</label>)}</div>
  <label className="field-label">Savollar JSON<textarea className="mx-textarea" rows={22} value={json} onChange={e=>setJson(e.target.value)} spellCheck={false}/></label>
  <label className="field-label" style={{display:"flex",alignItems:"center",gap:9}}><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)}/> Tekshiruvdan o‘tdi — nashr qilish</label>
  <button className="lime full" disabled={busy||audioBusy!==null} onClick={()=>void save()}>{busy?<><Upload size={16}/> Saqlanmoqda…</>:<><FileJson size={16}/> JSON tekshirish va bankka qo‘shish</>}</button>
  {notice&&<div className="notice">{savedId&&<CheckCircle2 size={16}/>} {notice}</div>}
  <div className="section-row"><b>Oxirgi savollar to‘plamlari</b><button onClick={()=>void refresh()} disabled={refreshing}><RefreshCw size={14}/></button></div>
  {sets.map(s=><div className="mx-meta" key={s.id}><b>{s.title}</b><span>{s.track} · v{s.version} · {s.status}</span></div>)}
  <p className="sub">CEFR: 35 Listening, 35 Reading, 3 Writing javobi, 3 Speaking topshirig‘i. IELTS Academic: 40 Listening, 40 Reading, 2 Writing topshirig‘i, 3 Speaking qismi. Audio fayllar yopiq exam-listening-audio bucket'ida saqlanadi.</p>
 </section>;
}
