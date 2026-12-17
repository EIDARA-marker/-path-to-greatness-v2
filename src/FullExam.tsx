import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,BookOpen,Clock,Headphones,Mic,PenLine,Play,Square,CheckCircle2,AlertTriangle,Loader2} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import "./full-exam.css";

type Track="CEFR"|"IELTS";
type ExamItem={id:string;type?:string;prompt?:string;question?:string;options?:string[];choices?:string[];passage?:string;audio_url?:string;transcript?:string;followUps?:string[];min_words?:number;max_words?:number;title?:string;};
type AudioSegment={id:string;title?:string;audio_url:string;transcript?:string;};
type Section={id:"listening"|"reading"|"writing"|"speaking";title:string;duration_seconds:number;items:ExamItem[];plays_allowed?:number;instructions?:string;passage?:string;passages?:{id:string;title?:string;text:string}[];audio_url?:string;transcript?:string;audio_segments?:AudioSegment[];};
type Attempt={id:string;track:Track;status:string;paper_snapshot:{title:string;sections:Section[]};responses:Record<string,Record<string,any>>;section_index:number;section_deadline:string;started_at:string;objective_correct:number|null;objective_total:number|null;objective_percent:number|null;};
const labels={listening:"Listening",reading:"Reading",writing:"Writing",speaking:"Speaking"};
const fmt=(n:number)=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const words=(s:string)=>s.trim()?s.trim().split(/\s+/).filter(Boolean).length:0;

export default function FullExam({onBack}:{onBack?:()=>void}){
 const [track,setTrack]=useState<Track>("CEFR");
 const [attempt,setAttempt]=useState<Attempt|null>(null);
 const [answers,setAnswers]=useState<Record<string,any>>({});
 const [seconds,setSeconds]=useState(0);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [result,setResult]=useState<any>(null);
 const [recording,setRecording]=useState(false);
 const [transcript,setTranscript]=useState("");
 const [audioUrl,setAudioUrl]=useState("");
 const [listeningPlays,setListeningPlays]=useState<Record<string,number>>({});
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const [aiFeedback,setAiFeedback]=useState<Record<string,string>>({});
 const recorder=useRef<MediaRecorder|null>(null);
 const stream=useRef<MediaStream|null>(null);
 const chunks=useRef<Blob[]>([]);
 const recognition=useRef<any>(null);
 const saving=useRef<Record<string,boolean>>({});
 const section=attempt?.paper_snapshot.sections[attempt.section_index]??null;
 const sectionKey=section?.id??"";
 const currentItems=section?.items??[];
 const currentAnswers=answers;
 const itemText=(item:ExamItem)=>item.question??item.prompt??"";

 const loadAttempt=useCallback(async(id:string)=>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data,error}=await supabaseClient.from("exam_attempts").select("id,track,status,paper_snapshot,responses,section_index,section_deadline,started_at,objective_correct,objective_total,objective_percent").eq("id",id).single();
  if(error)throw error;
  const row=data as Attempt;setAttempt(row);setTrack(row.track);setAnswers(row.responses?.[row.paper_snapshot.sections[row.section_index]?.id]??{});return row;
 },[]);

 useEffect(()=>{let alive=true;(async()=>{
  if(!supabaseClient)return;
  const {data:{user}}=await supabaseClient.auth.getUser();if(!alive||!user)return;
  const {data,error}=await supabaseClient.from("exam_attempts").select("id,status").in("status",["in_progress","awaiting_speaking"]).order("started_at",{ascending:false}).limit(1);
  if(!error&&data?.[0]&&alive){try{await loadAttempt(data[0].id);}catch(e:any){if(alive)setNotice(e.message??"Imtihonni yuklab bo‘lmadi.");}}
 })();return()=>{alive=false;};},[loadAttempt]);

 useEffect(()=>{if(section?.id==="listening")setListeningPlays({});},[attempt?.section_index]);
 useEffect(()=>{if(!attempt||!section)return;const tick=()=>{const left=Math.max(0,Math.ceil((new Date(attempt.section_deadline).getTime()-Date.now())/1000));setSeconds(left);};tick();const id=setInterval(tick,1000);return()=>clearInterval(id);},[attempt?.id,attempt?.section_index,attempt?.section_deadline,section]);

 const saveAnswer=useCallback(async(questionId:string,value:any)=>{
  if(!supabaseClient||!attempt||!section)return;
  const {error}=await supabaseClient.rpc("save_full_exam_answer",{p_attempt:attempt.id,p_section:section.id,p_question:questionId,p_answer:value});
  if(error)throw error;
 },[attempt,section]);

 useEffect(()=>{
  if(!attempt||!section||!supabaseClient)return;
  const pending=Object.entries(answers).filter(([id])=>!saving.current[id]);
  if(!pending.length)return;
  const timer=setTimeout(()=>{pending.forEach(([id,value])=>{saving.current[id]=true;void saveAnswer(id,value).catch(e=>setNotice(e.message??"Javobni saqlashda xatolik.")).finally(()=>{delete saving.current[id];});});},700);
  return()=>clearTimeout(timer);
 },[answers,attempt?.id,section?.id,saveAnswer]);

 const stopMedia=useCallback(()=>{
  if(typeof window!=="undefined"&&"speechSynthesis"in window)window.speechSynthesis.cancel();
  if(recorder.current?.state==="recording")recorder.current.stop();
  recognition.current?.stop();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;
  setRecording(false);
 },[]);
 useEffect(()=>()=>stopMedia(),[stopMedia]);

 const start=async()=>{
  if(!supabaseClient){setNotice("Supabase sozlanmagan.");return;}
  setBusy(true);setNotice("");setResult(null);
  try{const {data,error}=await supabaseClient.rpc("start_full_exam",{p_track:track});if(error)throw error;await loadAttempt(String(data));}
  catch(e:any){setNotice(e?.message?.includes("NO_PUBLISHED_PAPER")?"Bu imtihon uchun admin hali tasdiqlangan to‘liq savollar to‘plamini nashr qilmagan.":e.message??"Imtihonni boshlashda xatolik.");}
  finally{setBusy(false);}
 };

 const changeAnswer=(id:string,value:any)=>setAnswers(prev=>({...prev,[id]:value}));
 const advance=async()=>{
  if(!attempt||!section||!supabaseClient)return;
  setBusy(true);setNotice("");stopMedia();
  try{
   if(Date.now()<new Date(attempt.section_deadline).getTime())for(const [questionId,value] of Object.entries(answers))await saveAnswer(questionId,value);
   if(section.id==="writing")await evaluateWriting();
   if(section.id==="speaking"){await finishExam();return;}
   const {data,error}=await supabaseClient.rpc("advance_full_exam_section",{p_attempt:attempt.id});if(error)throw error;
   const {data:latest,error:loadError}=await supabaseClient.from("exam_attempts").select("id,track,status,paper_snapshot,responses,section_index,section_deadline,started_at,objective_correct,objective_total,objective_percent").eq("id",attempt.id).single();
   if(loadError)throw loadError;
   const row=latest as Attempt;setAttempt(row);setAnswers(row.responses?.[row.paper_snapshot.sections[row.section_index]?.id]??{});
  }catch(e:any){setNotice(e.message??"Keyingi bo‘limga o‘tib bo‘lmadi.");}
  finally{setBusy(false);}
 };

 const evaluateWriting=async()=>{
  if(!supabaseClient||!attempt||!section)return;
  const texts=section.items.map(i=>({task:i.prompt??i.title??"",answer:String(answers[i.id]??"")}));
  const combined=texts.map((x,i)=>"Task "+(i+1)+": "+x.task+"\nResponse:\n"+x.answer).join("\n\n");
  if(!combined.trim())return;
  try{
   const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Full exam writing evaluation",prompt:"Evaluate this "+attempt.track+" "+(attempt.track==="IELTS"?"Academic IELTS Writing":"Uzbekistan CEFR Multilevel Writing")+" response using the appropriate public assessment criteria. Return criterion-level feedback, specific evidence from the response, corrections, and an estimated score/level only when the response supports it. Clearly label the result as an AI estimate, never an official result.\n\n"+combined}});
   if(error)throw error;
   const text=String(data?.answer??"").trim();if(text)setAiFeedback(prev=>({...prev,writing:text}));
  }catch(e:any){setNotice("Writing javobi saqlandi, ammo AI baholashi bajarilmadi: "+(e.message??"")); }
 };

 const finishExam=async()=>{
  if(!supabaseClient||!attempt)return;
  setBusy(true);stopMedia();
  try{const {data,error}=await supabaseClient.rpc("finish_full_exam",{p_attempt:attempt.id});if(error)throw error;setResult(data);const {data:row}=await supabaseClient.from("exam_attempts").select("id,track,status,paper_snapshot,responses,section_index,section_deadline,started_at,objective_correct,objective_total,objective_percent").eq("id",attempt.id).single();if(row)setAttempt(row as Attempt);}
  catch(e:any){setNotice(e.message??"Imtihonni yakunlab bo‘lmadi.");}
  finally{setBusy(false);}
 };

 useEffect(()=>{
  if(!attempt||!section||attempt.status!=="in_progress"||seconds!==0)return;
  let cancelled=false;
  const expire=async()=>{if(cancelled)return;if(section.id==="speaking"){await finishExam();}else{await advance();}};
  void expire();
  return()=>{cancelled=true;};
 },[seconds,attempt?.id,attempt?.status,section?.id]);

 const startSpeaking=async()=>{
  try{
   setNotice("");chunks.current=[];const s=await navigator.mediaDevices.getUserMedia({audio:true});stream.current=s;
   const mime=MediaRecorder.isTypeSupported("audio/webm")?"audio/webm":"audio/mp4";
   const r=new MediaRecorder(s,{mimeType:mime});recorder.current=r;r.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data);};
   r.onstop=()=>{const blob=new Blob(chunks.current,{type:r.mimeType});setAudioUrl(URL.createObjectURL(blob));s.getTracks().forEach(t=>t.stop());stream.current=null;};
   const SR=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
   if(SR){const sr=new SR();sr.lang="en-GB";sr.continuous=true;sr.interimResults=true;sr.onresult=(e:any)=>{let out="";for(let i=0;i<e.results.length;i++)out+=e.results[i][0].transcript+" ";setTranscript(out.trim());};recognition.current=sr;try{sr.start();}catch{}}
   r.start();setRecording(true);
  }catch(e:any){setNotice(e.message??"Mikrofonni ishga tushirib bo‘lmadi.");}
 };
 const stopSpeaking=()=>{recorder.current?.stop();recognition.current?.stop();setRecording(false);};

 const submitSpeaking=async()=>{
  if(!supabaseClient||!attempt)return;
  setBusy(true);setNotice("");
  try{
   let path:string|null=null;
   if(chunks.current.length){const blob=new Blob(chunks.current,{type:chunks.current[0]?.type||"audio/webm"});const ext=blob.type.includes("mp4")?"mp4":"webm";const {data:authData}=await supabaseClient.auth.getUser();if(!authData.user)throw new Error("AUTH_REQUIRED");const {data:uploadData,error:uploadError}=await supabaseClient.storage.from("exam-speaking").upload(authData.user.id+"/"+attempt.id+"/speaking."+ext,blob,{contentType:blob.type,upsert:true});if(uploadError)throw uploadError;path=uploadData.path;}
   const {error:finishError}=await supabaseClient.rpc("finish_full_exam",{p_attempt:attempt.id});if(finishError)throw finishError;
   const {error}=await supabaseClient.rpc("complete_full_exam_speaking",{p_attempt:attempt.id,p_transcript:transcript,p_audio_path:path});if(error)throw error;
   const prompt=section?.items.map(i=>i.prompt).join("\n")??"";
   if(transcript.trim()){
    try{const {data, error:aiError}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Full exam speaking evaluation",prompt:"Assess this "+attempt.track+" speaking transcript using public speaking assessment criteria. Give criterion-level feedback and a cautious AI estimate. Do not claim to assess pronunciation from transcript alone; state that pronunciation requires audio analysis.\nTask:\n"+prompt+"\nTranscript:\n"+transcript}});if(!aiError&&data?.answer)setAiFeedback(prev=>({...prev,speaking:String(data.answer)}));}catch{}
   }
   await loadAttempt(attempt.id);setNotice("Speaking javobi saqlandi. Imtihon yakunlandi.");
  }catch(e:any){setNotice(e.message??"Speaking javobini saqlab bo‘lmadi.");}
  finally{setBusy(false);}
 };

 const playListeningSegment=(segment:AudioSegment)=>{
  const limit=section?.plays_allowed??(attempt?.track==="CEFR"?2:1);
  const used=listeningPlays[segment.id]??0;
  if(used>=limit){setNotice("Bu audio uchun tinglash limiti tugadi.");return;}
  setListeningPlays(prev=>({...prev,[segment.id]:used+1}));
  if(segment.audio_url){audioRef.current?.pause();const audio=new Audio(segment.audio_url);audioRef.current=audio;void audio.play().catch(()=>setNotice("Audio ijro etilmadi."));}
  else if(segment.transcript&&"speechSynthesis"in window){window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(segment.transcript);utterance.lang="en-GB";utterance.rate=.95;window.speechSynthesis.speak(utterance);}
  else setNotice("Audio fayli biriktirilmagan.");
 };
 const title=attempt?.paper_snapshot.title??(track==="CEFR"?"CEFR Multilevel":"IELTS Academic");
 const writingWordCount=useMemo(()=>Object.values(answers).reduce((n,v)=>n+(typeof v==="string"?words(v):0),0),[answers]);

 if(result||attempt?.status==="completed"||attempt?.status==="awaiting_speaking"){
  const r=result??{status:attempt?.status,objective_correct:attempt?.objective_correct,objective_total:attempt?.objective_total,objective_percent:attempt?.objective_percent};
  return <div className="content narrow full-exam"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><small className="limeText">LVLUP · EXAM REPORT</small><h1>{title}</h1><div className="word"><h2>{r.status==="awaiting_speaking"?"Speaking kutilmoqda":"Imtihon yakunlandi"}</h2><p>{r.objective_correct??"—"} / {r.objective_total??"—"} Listening va Reading javoblari to‘g‘ri.</p>{r.objective_percent!==null&&r.objective_percent!==undefined&&<h2>{r.objective_percent}%</h2>}<p className="sub">Bu xom natija. Rasmiy IELTS bandi yoki CEFR sertifikat darajasi deb talqin qilinmaydi.</p>{aiFeedback.writing&&<div className="example"><b>WRITING AI FEEDBACK</b><p style={{whiteSpace:"pre-wrap"}}>{aiFeedback.writing}</p></div>}{aiFeedback.speaking&&<div className="example"><b>SPEAKING AI FEEDBACK</b><p style={{whiteSpace:"pre-wrap"}}>{aiFeedback.speaking}</p></div>}{r.status==="awaiting_speaking"&&<button className="lime full" onClick={()=>{setResult(null);setAttempt(a=>a?{...a,section_index:3}:a);setAnswers({});}}>Speaking'ni keyinroq topshirish</button>}<button className="full" onClick={onBack}>Yakunlash</button></div></div>;
 }

 if(!attempt)return <div className="content narrow full-exam"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><small className="limeText">LVLUP · OFFICIAL-FORMAT SIMULATION</small><h1>To‘liq imtihon</h1><p className="sub">CEFR Multilevel va IELTS Academic. Har bir bo‘lim alohida rasmiy vaqt bilan ishlaydi.</p><div className="tabs"><button className={track==="CEFR"?"sel":""} onClick={()=>setTrack("CEFR")}>CEFR Multilevel</button><button className={track==="IELTS"?"sel":""} onClick={()=>setTrack("IELTS")}>IELTS Academic</button></div><div className="word"><h2>{track==="CEFR"?"CEFR Multilevel":"IELTS Academic"}</h2><div className="cards"><div><b>Listening</b><p>{track==="CEFR"?"35 savol · 45 daqiqa":"40 savol · 30 daqiqa"}</p></div><div><b>Reading</b><p>{track==="CEFR"?"35 savol · 60 daqiqa":"40 savol · 60 daqiqa"}</p></div><div><b>Writing</b><p>{track==="CEFR"?"2 qism · 3 yozma javob · 60 daqiqa":"2 topshiriq · 60 daqiqa"}</p></div><div><b>Speaking</b><p>{track==="CEFR"?"3 tur · ~15 daqiqa":"3 qism · 11–14 daqiqa"}</p></div></div><div className="mx-warn"><AlertTriangle size={16}/><span>To‘liq imtihon faqat admin tasdiqlagan savollar banki nashr qilingandan keyin ochiladi. Hozirgi mashq savollari rasmiy savollar o‘rniga avtomatik qo‘shilmaydi.</span></div><button className="lime full" disabled={busy} onClick={()=>void start()}>{busy?<><Loader2 size={16}/> Tekshirilmoqda…</>:"Imtihonni boshlash"}</button>{notice&&<div className="notice">{notice}</div>}</div></div>;

 if(!section)return <div className="content"><div className="notice">Imtihon bo‘limi topilmadi. Admin savollar bankini tekshirishi kerak.</div></div>;
 const isLast=section.id==="speaking";
 const sectionAnswers=answers;
 return <div className="content full-exam"><div className="mx-top"><div><small className="limeText">{attempt.track} · FULL EXAM</small><h1>{title}</h1></div><div className={"mx-timer"+(seconds<300?" low":"")}><Clock size={16}/>{fmt(seconds)}</div></div><div className="mx-steps">{attempt.paper_snapshot.sections.map((s,i)=><div key={s.id} className={"mx-step"+(i===attempt.section_index?" on":i<attempt.section_index?" done":"")}>{labels[s.id]}</div>)}</div><div className="word"><div className="section-row"><h2>{section.title||labels[section.id]}</h2><small>{attempt.section_index+1}/4 · {currentItems.length} topshiriq</small></div>{section.instructions&&<p>{section.instructions}</p>}
 {section.id==="listening"&&<><div className="mx-warn"><Headphones size={16}/><span>Audio matni ko‘rsatilmaydi. CEFR audiosi ikki marta, IELTS audiosi bir marta tinglanadi.</span></div><div className="exam-audio-segments">{(section.audio_segments??[]).map(segment=><div className="exam-audio-segment" key={segment.id}><span>{segment.title??segment.id}</span><button className="battle-ghost" onClick={()=>playListeningSegment(segment)}><Play size={15}/> Tinglash ({listeningPlays[segment.id]??0}/{section.plays_allowed??(attempt.track==="CEFR"?2:1)})</button></div>)}</div></>}
 {section.id==="reading"&&section.passage&&<div className="mx-passage">{section.passage}</div>}{section.id==="reading"&&section.passages?.map(p=><div className="mx-passage" key={p.id}><b>{p.title??p.id}</b><p>{p.text}</p></div>)}{section.id==="reading"&&currentItems.map(item=>item.passage&&<div className="mx-passage" key={item.id}>{item.passage}</div>)}
 {currentItems.map((item,index)=><div className="mx-q" key={item.id}><small>QUESTION {index+1}</small><b>{itemText(item)}</b>{}{section.id==="writing"?<><textarea className="mx-textarea" value={String(sectionAnswers[item.id]??"")} onChange={e=>changeAnswer(item.id,e.target.value)} placeholder="Javobingizni ingliz tilida yozing..."/><small>{words(String(sectionAnswers[item.id]??""))} so‘z {item.min_words?"/ kamida "+item.min_words:""}</small></>:item.type==="text"||item.type==="gap_fill"?<input className="mx-input" value={String(sectionAnswers[item.id]??"")} onChange={e=>changeAnswer(item.id,e.target.value)} placeholder="Javobingiz..."/>:<div>{item.type==="multi_select"?(item.options??item.choices??[]).map((option,i)=>{const selected=Array.isArray(sectionAnswers[item.id])?sectionAnswers[item.id]:[];const letter=String.fromCharCode(65+i);return <button key={i} className={"mx-opt"+(selected.includes(letter)?" sel":"")} onClick={()=>changeAnswer(item.id,selected.includes(letter)?selected.filter((v:string)=>v!==letter):[...selected,letter])}>{selected.includes(letter)?"☑":"☐"} {letter}. {option}</button>}):(item.options??item.choices??[]).map((option,i)=>{const letter=String.fromCharCode(65+i);return <button key={i} className={"mx-opt"+(String(sectionAnswers[item.id]??"")===letter?" sel":"")} onClick={()=>changeAnswer(item.id,letter)}>{letter}. {option}</button>})}{!item.options&&!item.choices&&<input className="mx-input" value={String(sectionAnswers[item.id]??"")} onChange={e=>changeAnswer(item.id,e.target.value)} placeholder="Javobingiz..."/>}</div>}</div>)}
 {section.id==="writing"&&<div className="mx-meta"><span>Jami yozilgan so‘zlar: {writingWordCount}</span><span>Javoblar avtomatik saqlanadi</span></div>}
 {section.id==="speaking"&&<div className="recorder-panel"><h3><Mic size={17}/> Speaking audio</h3><p>Ovozingizni yozib oling. Brauzer transkripsiyasi mavjud bo‘lmasa, javob matnini qo‘lda kiriting.</p><div className="recorder-controls"><button className={recording?"recording-button":"record-button"} onClick={recording?stopSpeaking:startSpeaking}>{recording?<><Square/> To‘xtatish</>:<><Mic/> Yozishni boshlash</>}</button>{recording&&<span>● REC</span>}</div>{audioUrl&&<audio controls src={audioUrl}/>}<textarea className="mx-textarea" value={transcript} onChange={e=>setTranscript(e.target.value)} placeholder="Speaking javobingiz transkripti..."/></div>}
 <div className="mx-actions"><button className="lime" disabled={busy} onClick={()=>void (isLast?submitSpeaking():advance())}>{busy?"Saqlanmoqda…":isLast?"Speaking'ni topshirish":attempt.section_index===2?"Writing'ni tugatish":"Keyingi bo‘lim"}</button>{section.id==="speaking"&&<button onClick={()=>void finishExam()} disabled={busy}>Hozircha yakunlash</button>}</div>
 {seconds===0&&<div className="notice">Bo‘lim vaqti tugadi. Javoblar saqlanmoqda.</div>}
 {notice&&<div className="notice">{notice}</div>}
 </div></div>;
}
