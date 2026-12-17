import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,Clock,Headphones,Loader2,Mic,PenLine,Play,Square,AlertTriangle} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import "./full-exam.css";

type Track="CEFR_MULTILEVEL"|"IELTS";
type Stage="listening"|"reading"|"writing"|"speaking";
type Question={id:string;stage:Stage;part_number:number;sequence_number:number;question_type:string;prompt:string;stimulus:string|null;options:any;points:number;metadata:Record<string,any>};
type Session={id:string;track:Track;ielts_module:string|null;status:string;current_stage:Stage;stage_progress:Record<string,any>;final_result:any;started_at:string|null;completed_at:string|null;stage_deadline:string|null;stage_started_at:string|null;question_set_version:number|null};
const STAGES:Stage[]=["listening","reading","writing","speaking"];
const LABELS:Record<Stage,string>={listening:"Listening",reading:"Reading",writing:"Writing",speaking:"Speaking"};
const timeLabel=(n:number)=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const countWords=(value:string)=>value.trim()?value.trim().split(/\s+/).filter(Boolean).length:0;
const durations=(track:Track)=>track==="CEFR_MULTILEVEL"?{listening:2700,reading:3600,writing:3600,speaking:900}:{listening:1800,reading:3600,writing:3600,speaking:840};

export default function FullExam({onBack}:{onBack?:()=>void}){
 const [track,setTrack]=useState<Track>("CEFR_MULTILEVEL");
 const [session,setSession]=useState<Session|null>(null);
 const [questions,setQuestions]=useState<Question[]>([]);
 const [answers,setAnswers]=useState<Record<string,any>>({});
 const [transcripts,setTranscripts]=useState<Record<string,string>>({});
 const [audioUrls,setAudioUrls]=useState<Record<number,string>>({});
 const [audioPlays,setAudioPlays]=useState<Record<number,number>>({});
 const [seconds,setSeconds]=useState(0);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [userId,setUserId]=useState("");
 const [recordingQuestionId,setRecordingQuestionId]=useState<string|null>(null);
 const [previews,setPreviews]=useState<Record<string,string>>({});
 const [report,setReport]=useState<any>(null);
 const recorder=useRef<MediaRecorder|null>(null);
 const stream=useRef<MediaStream|null>(null);
 const recognition=useRef<any>(null);
 const chunks=useRef<Blob[]>([]);
 const blobs=useRef<Record<string,Blob>>({});
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const autoAdvance=useRef(false);
 const saveTimers=useRef<Record<string,ReturnType<typeof setTimeout>>>({});

 const stage=session?.current_stage??"listening";
 const stageQuestions=useMemo(()=>questions.filter(q=>q.stage===stage).sort((a,b)=>a.part_number-b.part_number||a.sequence_number-b.sequence_number),[questions,stage]);
 const partGroups=useMemo(()=>{const groups=new Map<number,Question[]>();stageQuestions.forEach(q=>groups.set(q.part_number,[...(groups.get(q.part_number)??[]),q]));return Array.from(groups.values());},[stageQuestions]);
 const isActive=session?.status==="in_progress";
 const isWaiting=session?.status==="awaiting_speaking";
 const isComplete=session?.status==="completed";
 const remainingPlays=track==="CEFR_MULTILEVEL"?2:1;

 const loadSession=useCallback(async(id:string)=>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data:s,error:sessionError}=await supabaseClient.from("exam_mode_sessions").select("id,track,ielts_module,status,current_stage,stage_progress,final_result,started_at,completed_at,stage_deadline,stage_started_at,question_set_version").eq("id",id).single();
  if(sessionError)throw sessionError;
  const current=s as Session;setSession(current);setTrack(current.track);
  if(current.status==="completed"){setReport(current.final_result);setQuestions([]);setAnswers({});return current;}
  const {data:form,error:formError}=await supabaseClient.from("exam_session_forms").select("set_id").eq("session_id",id).single();
  if(formError)throw formError;
  const {data:qRows,error:qError}=await supabaseClient.from("exam_questions").select("id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata").eq("set_id",form.set_id).eq("stage",current.current_stage).order("part_number",{ascending:true}).order("sequence_number",{ascending:true});
  if(qError)throw qError;
  const qs=(qRows??[]) as Question[];setQuestions(qs);
  const {data:responses,error:responseError}=await supabaseClient.from("exam_responses").select("question_id,response").eq("session_id",id);
  if(responseError)throw responseError;
  const responseMap:Record<string,any>={};const transcriptMap:Record<string,string>={};
  (responses??[]).forEach((row:any)=>{responseMap[row.question_id]=row.response;if(current.current_stage==="speaking"&&row.response&&typeof row.response==="object")transcriptMap[row.question_id]=String(row.response.transcript??"");});
  setAnswers(responseMap);setTranscripts(transcriptMap);
  const signed:Record<number,string>={};
  if(current.current_stage==="listening"){
   const paths=new Map<number,string>();
   qs.forEach(q=>{const p=q.metadata?.audio_path;if(p)paths.set(q.part_number,p);});
   for(const [part,path] of paths){const {data,error}=await supabaseClient.storage.from("exam-listening-audio").createSignedUrl(path,3600);if(!error&&data?.signedUrl)signed[part]=data.signedUrl;}
   setAudioUrls(signed);setAudioPlays({});
  }else setAudioUrls({});
  return current;
 },[]);

 useEffect(()=>{let alive=true;(async()=>{
  if(!supabaseClient)return;
  const {data:{user},error}=await supabaseClient.auth.getUser();
  if(error||!user){if(alive)setNotice("To‘liq imtihon uchun hisobingizga kiring.");return;}
  if(!alive)return;setUserId(user.id);
  const {data,error:loadError}=await supabaseClient.from("exam_mode_sessions").select("id").in("status",["in_progress","awaiting_speaking"]).order("created_at",{ascending:false}).limit(1);
  if(loadError){if(alive)setNotice(loadError.message);return;}
  if(data?.[0]&&alive){try{await loadSession(data[0].id);}catch(e:any){if(alive)setNotice(e.message??"Imtihonni tiklab bo‘lmadi.");}}
 })();return()=>{alive=false;};},[loadSession]);

 useEffect(()=>{if(!session?.stage_deadline||!isActive)return;const tick=()=>setSeconds(Math.max(0,Math.ceil((new Date(session.stage_deadline!).getTime()-Date.now())/1000)));tick();const id=setInterval(tick,1000);return()=>clearInterval(id);},[session?.id,session?.current_stage,session?.stage_deadline,session?.status,isActive]);

 const saveResponse=useCallback(async(questionId:string,response:any)=>{
  if(!supabaseClient||!session)throw new Error("Imtihon sessiyasi topilmadi.");
  const {error}=await supabaseClient.rpc("save_full_exam_response",{p_session_id:session.id,p_question_id:questionId,p_response:response});
  if(error)throw error;
 },[session]);

 const changeAnswer=(questionId:string,value:any)=>{
  setAnswers(prev=>({...prev,[questionId]:value}));
  if(saveTimers.current[questionId])clearTimeout(saveTimers.current[questionId]);
  saveTimers.current[questionId]=setTimeout(()=>{void saveResponse(questionId,value).catch(e=>setNotice(e.message??"Javob saqlanmadi."));},650);
 };

 const flushAnswers=async()=>{
  if(!session||!isActive||!session.stage_deadline||Date.now()>new Date(session.stage_deadline).getTime())return;
  for(const q of stageQuestions){if(answers[q.id]!==undefined)await saveResponse(q.id,answers[q.id]);}
 };

 const evaluateStage=async(which:"writing"|"speaking")=>{
  if(!supabaseClient||!session)return;
  let body="";
  if(which==="writing"){
   body=stageQuestions.map((q,i)=>"Task "+(i+1)+": "+q.prompt+"\nResponse:\n"+String(answers[q.id]??"")).join("\n\n");
  }else{
   body=stageQuestions.map((q,i)=>"Part "+(i+1)+": "+q.prompt+"\nTranscript:\n"+String(transcripts[q.id]??"")).join("\n\n");
  }
  if(!body.trim())return;
  const trackLabel=session.track==="IELTS"?"IELTS Academic":"Uzbekistan CEFR Multilevel";
  const criteria=which==="writing"
   ?(session.track==="IELTS"?"Task Achievement/Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy.":"Task fulfilment, coherence, vocabulary range, grammatical range and accuracy.")
   :(session.track==="IELTS"?"Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy. Pronunciation must not be scored from transcript alone.":"Task fulfilment, fluency, vocabulary, grammar and interaction. Pronunciation must not be scored from transcript alone.");
  try{
   const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Full exam "+which+" evaluation",prompt:"Evaluate this "+trackLabel+" "+which+" response using these assessment criteria: "+criteria+" Give criterion-level evidence, specific corrections and actionable feedback. Any score/level is an AI estimate, never an official certificate result. If speaking, explicitly say pronunciation cannot be reliably assessed from transcript alone.\n\n"+body}});
   if(error)throw error;
   const text=String(data?.answer??"").trim();if(!text)throw new Error("AI baholash javobi bo‘sh.");
   const {error:saveError}=await supabaseClient.rpc("save_full_exam_ai_feedback",{p_session_id:session.id,p_stage:which,p_feedback:{text,evaluated_at:new Date().toISOString(),source:"AI estimate"}});
   if(saveError)throw saveError;
  }catch(e:any){setNotice(which+" javoblari saqlandi, lekin AI baholashi yakunlanmadi: "+(e.message??""));}
 };

 const advanceStage=useCallback(async(deferSpeaking=false)=>{
  if(!session||!supabaseClient)return;
  setBusy(true);setNotice("");stopAllMedia();
  try{
   await flushAnswers();
   Object.values(saveTimers.current).forEach(clearTimeout);saveTimers.current={};
   if(stage==="writing")await evaluateStage("writing");
   if(stage==="speaking"){
    await evaluateStage("speaking");
    const {data,error}=await supabaseClient.rpc("finish_full_exam",{p_session_id:session.id});if(error)throw error;
    setReport(data);await loadSession(session.id);return;
   }
   const {error}=await supabaseClient.rpc("advance_full_exam_stage",{p_session_id:session.id,p_defer_speaking:deferSpeaking});if(error)throw error;
   await loadSession(session.id);
  }catch(e:any){setNotice(e.message??"Keyingi bo‘limga o‘tib bo‘lmadi.");}
  finally{setBusy(false);}
 },[session,stage,flushAnswers,evaluateStage,loadSession]);

 useEffect(()=>{
  if(!session||!isActive||seconds!==0||!session.stage_deadline||Date.now()<new Date(session.stage_deadline).getTime())return;
  if(autoAdvance.current)return;
  autoAdvance.current=true;
  void advanceStage(false);
 },[session?.id,session?.current_stage,session?.stage_deadline,session?.status,seconds,isActive,advanceStage]);
 useEffect(()=>{autoAdvance.current=false;},[session?.id,session?.current_stage]);

 function stopAllMedia(){
  if(typeof window!=="undefined"&&"speechSynthesis"in window)window.speechSynthesis.cancel();
  if(recorder.current?.state==="recording")recorder.current.stop();
  recognition.current?.stop();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;
 }
 useEffect(()=>()=>{stopAllMedia();Object.values(saveTimers.current).forEach(clearTimeout);Object.values(previews).forEach(url=>URL.revokeObjectURL(url));},[]);

 const startExam=async()=>{
  if(!supabaseClient)return;setBusy(true);setNotice("");setReport(null);
  try{const {data,error}=await supabaseClient.rpc("start_full_exam",{p_track:track});if(error)throw error;await loadSession(String(data));}
  catch(e:any){const message=String(e.message??e);if(message.includes("NO_PUBLISHED_EXAM_BANK"))setNotice("Bu format uchun admin hali to‘liq tasdiqlangan savollar bankini nashr qilmagan.");else if(message.includes("ACTIVE_EXAM_EXISTS"))setNotice("Sizda davom ettirilmagan imtihon bor. Avval uni yakunlang.");else setNotice(message);}
  finally{setBusy(false);}
 };

 const startSpeakingLater=async()=>{
  if(!supabaseClient||!session)return;setBusy(true);setNotice("");
  try{const {error}=await supabaseClient.rpc("start_full_exam_speaking",{p_session_id:session.id});if(error)throw error;await loadSession(session.id);}
  catch(e:any){setNotice(e.message??"Speaking sessiyasini boshlashda xatolik.");}
  finally{setBusy(false);}
 };

 const playPart=(part:number)=>{
  const limit=remainingPlays;const used=audioPlays[part]??0;
  if(used>=limit){setNotice("Bu audio qismi uchun tinglash limiti tugadi.");return;}
  setAudioPlays(prev=>({...prev,[part]:used+1}));audioRef.current?.pause();
  const url=audioUrls[part];
  if(url){const audio=new Audio(url);audioRef.current=audio;void audio.play().catch(()=>setNotice("Audio ijro etilmadi."));return;}
  const script=stageQuestions.find(q=>q.part_number===part&&q.stimulus)?.stimulus;
  if(!script||!("speechSynthesis"in window)){setNotice("Listening audio yoki matnni ovozli o‘qish mavjud emas.");return;}
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(script);
  utterance.lang="en-GB";utterance.rate=0.94;
  const voices=window.speechSynthesis.getVoices();
  const british=voices.find(v=>v.lang.toLowerCase()==="en-gb");
  if(british)utterance.voice=british;
  utterance.onerror=()=>setNotice("Qurilmadagi inglizcha ovoz ishga tushmadi.");
  window.speechSynthesis.speak(utterance);
 };

 const startRecording=async(questionId:string)=>{
  try{
   setNotice("");chunks.current=[];
   const media=await navigator.mediaDevices.getUserMedia({audio:true});stream.current=media;
   const mime=MediaRecorder.isTypeSupported("audio/webm")?"audio/webm":"audio/mp4";
   const r=new MediaRecorder(media,{mimeType:mime});recorder.current=r;
   r.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data);};
   r.onstop=()=>{const blob=new Blob(chunks.current,{type:r.mimeType});blobs.current[questionId]=blob;setPreviews(prev=>({...prev,[questionId]:URL.createObjectURL(blob)}));media.getTracks().forEach(t=>t.stop());stream.current=null;};
   const SR=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
   if(SR){const sr=new SR();sr.lang="en-GB";sr.continuous=true;sr.interimResults=true;sr.onresult=(e:any)=>{let text="";for(let i=0;i<e.results.length;i++)text+=e.results[i][0].transcript+" ";setTranscripts(prev=>({...prev,[questionId]:text.trim()}));};recognition.current=sr;try{sr.start();}catch{}}
   r.start();setRecordingQuestionId(questionId);
  }catch(e:any){setNotice(e.message??"Mikrofonni ishga tushirib bo‘lmadi.");}
 };
 const stopRecording=()=>{recorder.current?.stop();recognition.current?.stop();setRecordingQuestionId(null);};

 const submitSpeakingAnswer=async(q:Question)=>{
  if(!supabaseClient||!session||!userId)return;
  setBusy(true);setNotice("");
  try{
   let audioPath=answers[q.id]?.audio_path??null;
   const blob=blobs.current[q.id];
   if(blob){const ext=blob.type.includes("mp4")?"mp4":"webm";const path=userId+"/"+session.id+"/"+q.id+"-"+Date.now()+"."+ext;const {data,error}=await supabaseClient.storage.from("speaking-recordings").upload(path,blob,{contentType:blob.type,upsert:false});if(error)throw error;audioPath=data.path;}
   const response={transcript:transcripts[q.id]??"",audio_path:audioPath,audio_mime_type:blob?.type??null};
   await saveResponse(q.id,response);setAnswers(prev=>({...prev,[q.id]:response}));delete blobs.current[q.id];
   setNotice("Speaking javobi saqlandi.");
  }catch(e:any){setNotice(e.message??"Speaking javobi saqlanmadi.");}
  finally{setBusy(false);}
 };

 const trackLabel=track==="CEFR_MULTILEVEL"?"CEFR Multilevel":"IELTS Academic";
 const duration=durations(track);
 const partGroupsByStage=partGroups;
 const stageIndex=STAGES.indexOf(stage);
 const currentDeadline=seconds>0?timeLabel(seconds):"00:00";
 const resultData=report??session?.final_result;

 if(!session){
  return <div className="content narrow full-exam"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><small className="limeText">LVLUP · FULL EXAM</small><h1>To‘liq imtihon</h1><p className="sub">Rasmiy formatga mos vaqt va bo‘limlar. IELTS uchun Academic formati avtomatik tanlanadi.</p><div className="tabs"><button className={track==="CEFR_MULTILEVEL"?"sel":""} onClick={()=>setTrack("CEFR_MULTILEVEL")}>CEFR Multilevel</button><button className={track==="IELTS"?"sel":""} onClick={()=>setTrack("IELTS")}>IELTS Academic</button></div><div className="word"><h2>{trackLabel}</h2><div className="cards"><div><b>Listening</b><p>{track==="CEFR_MULTILEVEL"?"35 savol · 45 daqiqa":"40 savol · 30 daqiqa"}</p></div><div><b>Reading</b><p>{track==="CEFR_MULTILEVEL"?"35 savol · 60 daqiqa":"40 savol · 60 daqiqa"}</p></div><div><b>Writing</b><p>{track==="CEFR_MULTILEVEL"?"2 qism · 3 yozma javob · 60 daqiqa":"2 topshiriq · 60 daqiqa"}</p></div><div><b>Speaking</b><p>{track==="CEFR_MULTILEVEL"?"3 topshiriq · 15 daqiqa":"3 qism · 11–14 daqiqa"}</p></div></div><div className="mx-warn"><AlertTriangle size={16}/><span>Imtihon to‘liq savollar banki mavjud bo‘lganda boshlanadi. Listening matni ko‘rsatilmaydi; audio yoki qurilmadagi inglizcha ovoz orqali eshittiriladi.</span></div><button className="lime full" disabled={busy||!userId} onClick={()=>void startExam()}>{busy?<><Loader2 size={16}/> Tekshirilmoqda…</>:"Imtihonni boshlash"}</button>{notice&&<div className="notice">{notice}</div>}</div></div>;
 }

 if(isWaiting||isComplete){
  const r=resultData??{};
  return <div className="content narrow full-exam"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><small className="limeText">LVLUP · EXAM REPORT</small><h1>{isWaiting?"Speaking kutilmoqda":"Imtihon yakunlandi"}</h1><div className="word"><h2>{trackLabel}</h2><div className="cards"><div><b>Listening</b><p>{r.listening_correct??"—"} / {r.listening_total??"—"}</p></div><div><b>Reading</b><p>{r.reading_correct??"—"} / {r.reading_total??"—"}</p></div><div><b>Jami</b><p>{r.objective_correct??"—"} / {r.objective_total??"—"}</p></div><div><b>Foiz</b><p>{r.objective_percent??"—"}%</p></div></div><p className="sub">Bu xom test natijasi. U rasmiy IELTS bandi yoki CEFR sertifikat natijasi emas.</p>{r.writing_ai_feedback?.text&&<div className="example"><b>WRITING AI FEEDBACK</b><p style={{whiteSpace:"pre-wrap"}}>{r.writing_ai_feedback.text}</p></div>}{r.speaking_ai_feedback?.text&&<div className="example"><b>SPEAKING AI FEEDBACK</b><p style={{whiteSpace:"pre-wrap"}}>{r.speaking_ai_feedback.text}</p></div>}{isWaiting&&<button className="lime full" disabled={busy} onClick={()=>void startSpeakingLater()}>{busy?"Yuklanmoqda…":"Speaking'ni davom ettirish"}</button>}<button className="full" onClick={()=>{setSession(null);setQuestions([]);setAnswers({});setReport(null);setNotice("");}}>Yangi imtihon</button></div>{notice&&<div className="notice">{notice}</div>}</div>;
 }

 if(!isActive)return <div className="content narrow full-exam"><div className="notice">Imtihon holati: {session.status}</div><button onClick={onBack}>Bosh sahifa</button></div>;

 return <div className="content full-exam"><div className="mx-top"><div><small className="limeText">{session.track} · FULL EXAM</small><h1>{trackLabel}</h1></div><div className={"mx-timer"+(seconds<300?" low":"")}><Clock size={16}/>{currentDeadline}</div></div><div className="mx-steps">{STAGES.map((s,i)=><div key={s} className={"mx-step"+(i===stageIndex?" on":i<stageIndex?" done":"")}>{LABELS[s]}</div>)}</div><div className="word"><div className="section-row"><h2>{LABELS[stage]}</h2><small>{stageQuestions.length} topshiriq · {Math.round(duration[stage]/60)} daqiqa</small></div>
 {stage==="listening"&&<div className="mx-warn"><Headphones size={16}/><span>Audio matni ko‘rsatilmaydi. CEFR audiosi ikki marta, IELTS audiosi bir marta tinglanadi.</span></div>}
 {stage==="writing"&&<div className="mx-warn"><PenLine size={16}/><span>Yozma javoblar avtomatik saqlanadi. Vaqt tugaganda bo‘lim yopiladi.</span></div>}
 {stage==="speaking"&&<div className="mx-warn"><Mic size={16}/><span>Har bir speaking topshirig‘iga javob yozib, ovozingizni alohida saqlang. Talaffuzni transkriptdan baholab bo‘lmaydi.</span></div>}
 {stage==="reading"&&partGroupsByStage.map(group=>group[0]?.stimulus&&<div className="mx-passage" key={"passage-"+group[0].part_number}><b>Passage {group[0].part_number}</b><p>{group[0].stimulus}</p></div>)}
 {stage==="listening"&&partGroupsByStage.map(group=>{const part=group[0]?.part_number;return <div className="exam-audio-segment" key={"audio-"+part}><span>Listening Part {part}</span><button className="battle-ghost" onClick={()=>playPart(part)}><Play size={15}/> Tinglash ({audioPlays[part]??0}/{remainingPlays})</button></div>;})}
 {stageQuestions.map(q=>{
  const opts=Array.isArray(q.options)?q.options:[];
  const selected=answers[q.id];
  return <div className="mx-q" key={q.id}><small>PART {q.part_number} · QUESTION {q.sequence_number}</small><b>{q.prompt}</b>
   {q.question_type==="writing_task"?<><textarea className="mx-textarea" value={String(selected??"")} onChange={e=>changeAnswer(q.id,e.target.value)} placeholder="Javobingizni yozing..."/><small>{countWords(String(selected??""))} so‘z · minimum {q.metadata?.min_words??"—"}</small></>
   :q.question_type==="speaking_prompt"?<div className="recorder-panel"><p>{q.stimulus}</p><div className="recorder-controls"><button className={recordingQuestionId===q.id?"recording-button":"record-button"} onClick={()=>recordingQuestionId===q.id?stopRecording():void startRecording(q.id)}>{recordingQuestionId===q.id?<><Square/> To‘xtatish</>:<><Mic/> Ovoz yozish</>}</button>{recordingQuestionId===q.id&&<span>● REC</span>}</div>{previews[q.id]&&<audio controls src={previews[q.id]}/>}<textarea className="mx-textarea" value={transcripts[q.id]??""} onChange={e=>setTranscripts(prev=>({...prev,[q.id]:e.target.value}))} placeholder="Javob transkripti (ixtiyoriy, qo‘lda ham yozishingiz mumkin)..."/><button className="battle-ghost" disabled={busy} onClick={()=>void submitSpeakingAnswer(q)}>Javobni saqlash</button></div>
   :q.question_type==="short_answer"?<input className="mx-input" value={String(selected??"")} onChange={e=>changeAnswer(q.id,e.target.value)} placeholder="Javobingiz..."/>
   :q.question_type==="multi_select"?<div>{opts.map((option:any,i:number)=>{const value=typeof option==="string"?String.fromCharCode(65+i):String(option.value??option.id??String.fromCharCode(65+i));const label=typeof option==="string"?option:String(option.label??option.text??option.value??"");const current=Array.isArray(selected)?selected:[];return <button key={i} className={"mx-opt"+(current.includes(value)?" sel":"")} onClick={()=>changeAnswer(q.id,current.includes(value)?current.filter((v:string)=>v!==value):[...current,value])}>{current.includes(value)?"☑":"☐"} {value}. {label}</button>;})}</div>
   :<div>{opts.map((option:any,i:number)=>{const value=typeof option==="string"?String.fromCharCode(65+i):String(option.value??option.id??String.fromCharCode(65+i));const label=typeof option==="string"?option:String(option.label??option.text??option.value??"");return <button key={i} className={"mx-opt"+(String(selected??"")===value?" sel":"")} onClick={()=>changeAnswer(q.id,value)}>{value}. {label}</button>;})}{opts.length===0&&<input className="mx-input" value={String(selected??"")} onChange={e=>changeAnswer(q.id,e.target.value)} placeholder="Javobingiz..."/>}</div>}
  </div>;
 })}
 <div className="mx-actions">{stage==="writing"?<><button className="lime" disabled={busy} onClick={()=>void advanceStage(false)}>{busy?"Saqlanmoqda…":"Speaking'ni hozir boshlash"}</button><button disabled={busy} onClick={()=>void advanceStage(true)}>Speaking'ni keyinroq topshirish</button></>:<button className="lime" disabled={busy} onClick={()=>void advanceStage(false)}>{busy?"Saqlanmoqda…":stage==="speaking"?"Imtihonni yakunlash":"Keyingi bo‘lim"}</button>}</div>
 {notice&&<div className="notice">{notice}</div>}
 </div></div>;
}
