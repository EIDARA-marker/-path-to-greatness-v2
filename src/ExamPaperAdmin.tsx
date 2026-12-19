import {useEffect,useState} from "react";
import {CheckCircle2,FileJson,RefreshCw,Upload} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import "./full-exam.css";

type Track="CEFR_MULTILEVEL"|"IELTS";
const makeTemplate=(track:Track)=>{
 const isCefr=track==="CEFR_MULTILEVEL";
 const listeningCounts=isCefr?[8,6,4,5,6,6]:[10,10,10,10];
 const readingCounts=isCefr?[6,8,6,9,6]:[14,14,12];
 const listeningTypes=(part:number,index:number)=>{
  if(isCefr)return part===1||part===5?"multiple_choice":part===2||part===6?"note_completion":"matching";
  if(part===1)return "form_completion";
  if(part===2)return index<5?"map_label":"multiple_choice";
  if(part===3)return "multiple_choice";
  return "note_completion";
 };
 const mcOptions=[{label:"Option A",value:"A"},{label:"Option B",value:"B"},{label:"Option C",value:"C"}];
 const matchOptions=["A","B","C","D","E","F","G","H"];
 let listenSequence=0;
 const listening=listeningCounts.flatMap((count,partIndex)=>Array.from({length:count},(_,i)=>{
  listenSequence++;
  const part=partIndex+1,type=listeningTypes(part,i);
  const metadata:Record<string,any>={audio_part:"part-"+part,audio_path:"",task_label:"Part "+part};
  if(["form_completion","note_completion"].includes(type))metadata.word_limit=isCefr?"ONE WORD OR A NUMBER":"NO MORE THAN TWO WORDS";
  if(type==="matching")metadata.option_group_title=part===3?"Speaker reasons":"Facilities";
  if(type==="map_label"&&i===0)metadata.map_layout=[["A · Place A","B · Place B","Lake"],["E · Place E","Central path","F · Place F"],["Entrance","D · Place D","C · Place C"]];
  return {stage:"listening",part_number:part,sequence_number:listenSequence,question_type:type,prompt:"REPLACE WITH LISTENING QUESTION "+listenSequence,stimulus:null,options:type==="multiple_choice"?mcOptions:type==="matching"?matchOptions:null,points:1,metadata,answer:type==="map_label"?"A":"A",explanation:"",scoring_rubric:{evidence:""}};
 }));
 const readingType=(part:number,index:number)=>{
  if(isCefr){
   if(part===1)return "short_answer";
   if(part===2||part===3)return "matching";
   if(part===4)return index<6?"multiple_choice":"true_false_not_given";
   return index<4?"multiple_choice":"short_answer";
  }
  if(part===1)return index<4?"multiple_choice":index<8?"true_false_not_given":index<11?"matching_headings":"short_answer";
  if(part===2)return index<4?"multiple_choice":index<8?"matching_information":index<11?"true_false_not_given":"sentence_completion";
  return index<4?"multiple_choice":index<7?"matching_headings":index<10?"sentence_completion":"short_answer";
 };
 let readingSequence=0;
 const reading=readingCounts.flatMap((count,partIndex)=>Array.from({length:count},(_,i)=>{
  readingSequence++;
  const part=partIndex+1,type=readingType(part,i);
  const options=type==="multiple_choice"?mcOptions:
   type==="true_false_not_given"?["TRUE","FALSE","NOT GIVEN"]:
   type==="yes_no_not_given"?["YES","NO","NOT GIVEN"]:
   ["matching","matching_headings","matching_information","matching_features","matching_sentence_endings","matching_people","matching_statements"].includes(type)?matchOptions:null;
  const metadata:Record<string,any>={passage_id:"passage-"+part};
  if(type==="matching"||type.startsWith("matching_"))metadata.option_group_title="Passage "+part+" options";
  if(type==="short_answer"||type==="sentence_completion")metadata.word_limit="NO MORE THAN TWO WORDS";
  return {stage:"reading",part_number:part,sequence_number:readingSequence,question_type:type,prompt:"REPLACE WITH READING QUESTION "+readingSequence,stimulus:"REPLACE WITH READING PASSAGE "+part,options,points:1,metadata,answer:type==="true_false_not_given"?"TRUE":"A",explanation:""};
 }));
 const writing=isCefr?[
  {stage:"writing",part_number:1,sequence_number:1,question_type:"writing_task",prompt:"Replace with CEFR Task 1.1 informal email prompt.",stimulus:null,options:null,points:1,metadata:{min_words:50,max_words:70,task_label:"Task 1.1"}},
  {stage:"writing",part_number:1,sequence_number:2,question_type:"writing_task",prompt:"Replace with CEFR Task 1.2 formal email prompt.",stimulus:null,options:null,points:1,metadata:{min_words:120,max_words:150,task_label:"Task 1.2"}},
  {stage:"writing",part_number:2,sequence_number:3,question_type:"writing_task",prompt:"Replace with CEFR Part 2 discussion post prompt.",stimulus:null,options:null,points:1,metadata:{min_words:180,max_words:200,task_label:"Part 2"}}
 ]:[
  {stage:"writing",part_number:1,sequence_number:1,question_type:"writing_task",prompt:"Replace with IELTS Academic Task 1 chart/report prompt.",stimulus:null,options:null,points:1,metadata:{min_words:150,task_label:"Task 1"}},
  {stage:"writing",part_number:2,sequence_number:2,question_type:"writing_task",prompt:"Replace with IELTS Academic Task 2 essay prompt.",stimulus:null,options:null,points:1,metadata:{min_words:250,task_label:"Task 2"}}
 ];
 const speaking=Array.from({length:3},(_,i)=>({stage:"speaking",part_number:i+1,sequence_number:i+1,question_type:"speaking_prompt",prompt:"Replace with "+(isCefr?"CEFR speaking task ":"IELTS Speaking Part ")+(i+1)+" prompt.",stimulus:null,options:null,points:1,metadata:{task_label:"Part "+(i+1)}}));
 const listeningScripts=listeningCounts.map((_,i)=>({
  part_number:i+1,
  part_title:"Replace with Listening Part "+(i+1)+" title",
  part_instructions:isCefr
   ?(["Choose the best answer A, B or C for each short dialogue.","Complete the notes. Write ONE WORD OR A NUMBER for each answer.","Match each speaker with the correct reason. Extra options are included.","Match each question with the correct facility. Extra options are included.","Choose the best answer A, B or C for each question.","Complete the notes. Write ONE WORD OR A NUMBER for each answer."][i])
   :(["Complete the form. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.","Questions 11–15: label the map. Questions 16–20: choose A, B or C.","Choose the correct answer A, B or C for each question.","Complete the notes. Write NO MORE THAN TWO WORDS for each answer."][i]),
  audio_turns:[{speaker:"Speaker 1",text:"REPLACE WITH THE COMPLETE AUDIO SCRIPT FOR PART "+(i+1)}]
 }));
 return JSON.stringify({questions:[...listening,...reading,...writing,...speaking],listening_scripts:listeningScripts},null,2);
};

export default function ExamPaperAdmin(){
 const [track,setTrack]=useState<Track>("CEFR_MULTILEVEL");
 const [title,setTitle]=useState("CEFR Multilevel · Full Paper");
 const [json,setJson]=useState(()=>makeTemplate("CEFR_MULTILEVEL"));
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
   if(!Array.isArray(paper.listening_scripts))throw new Error("JSON ichida listening_scripts array bo‘lishi shart.");
   const {data,error}=await supabaseClient.rpc("admin_import_exam_paper_with_scripts",{p_track:track,p_title:title,p_questions:paper.questions,p_listening_scripts:paper.listening_scripts,p_publish:true});
   if(error)throw error;
   setSavedId(String(data));setNotice("Savollar to‘plami avtomatik nashr qilindi va imtihonlarda faollashtirildi. ID: "+data);
   await refresh();
  }catch(e:any){setNotice(e.message??"Savollar to‘plami saqlanmadi.");}
  finally{setBusy(false);}
 };

 return <section className="word exam-paper-admin full-exam">
  <small className="limeText">EXAM CONTENT STUDIO</small><h2>Full Exam savollar banki</h2>
  <p className="sub">Savollar va audio skriptlar birgalikda tekshiriladi. Audio fayl ixtiyoriy: skript bo‘lsa qurilma ovozi ishlatiladi.</p>
  <div className="tabs">
   <button className={track==="CEFR_MULTILEVEL"?"sel":""} onClick={()=>{setTrack("CEFR_MULTILEVEL");setTitle("CEFR Multilevel · Full Paper");setJson(makeTemplate("CEFR_MULTILEVEL"));}}>CEFR Multilevel</button>
   <button className={track==="IELTS"?"sel":""} onClick={()=>{setTrack("IELTS");setTitle("IELTS Academic · Full Paper");setJson(makeTemplate("IELTS"));}}>IELTS Academic</button>
  </div>
  <label className="field-label">To‘plam nomi<input value={title} onChange={e=>setTitle(e.target.value)}/></label>
  <b>Listening audio fayllari</b>
  <div className="audio-upload-grid">{Array.from({length:audioCount},(_,i)=><label key={i} className="audio-upload"><span>Part {i+1}</span><input type="file" accept="audio/*" disabled={audioBusy!==null} onChange={e=>void uploadAudio(i+1,e.target.files?.[0])}/>{audioBusy===i+1&&<small>Yuklanmoqda…</small>}</label>)}</div>
  <label className="field-label">Savollar va listening_scripts JSON (audio matni va javob dalillari to‘ldirilishi shart)<textarea className="mx-textarea" rows={22} value={json} onChange={e=>setJson(e.target.value)} spellCheck={false}/></label>
  <button className="lime full" disabled={busy||audioBusy!==null} onClick={()=>void save()}>{busy?<><Upload size={16}/> Saqlanmoqda…</>:<><FileJson size={16}/> Tekshirish va avtomatik faollashtirish</>}</button>
  {notice&&<div className="notice">{savedId&&<CheckCircle2 size={16}/>} {notice}</div>}
  <div className="section-row"><b>Oxirgi savollar to‘plamlari</b><button onClick={()=>void refresh()} disabled={refreshing}><RefreshCw size={14}/></button></div>
  {sets.map(s=><div className="mx-meta" key={s.id}><b>{s.title}</b><span>{s.track} · v{s.version} · {s.status}</span></div>)}
  <p className="sub">CEFR: 35 Listening, 35 Reading, 3 Writing javobi, 3 Speaking topshirig‘i. IELTS Academic: 40 Listening, 40 Reading, 2 Writing topshirig‘i, 3 Speaking qismi. Audio fayl ixtiyoriy; skript qurilma ovozi orqali o‘qilishi mumkin.</p>
 </section>;
}
