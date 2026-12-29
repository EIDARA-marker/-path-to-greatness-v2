import {useEffect,useMemo,useRef,useState} from "react";
import bank from "./data/examSkillsBank.json";
import {saveSpeakingSubmission,requestSpeakingFeedback} from "./lib/progress";
import {supabaseClient} from "./lib/supabase";
import {ArrowLeft,Mic,Square,Volume2,CheckCircle2,RotateCcw,Send,BookOpen,Clock,ChevronRight} from "lucide-react";
type Props={mode:"Reading"|"Speaking";onBack:()=>void};
const all=(bank as any).items as any[];
const clean=(s:string)=>s.toLowerCase().trim().replace(/[^a-z0-9 ]/g,"").replace(/\s+/g," ");
const readingWordLimitCount=(q:any)=>{
 if(typeof q.wordLimit==="number")return q.wordLimit;
 const match=String(q.wordLimit??"").match(/(?:NO MORE THAN\s+)?(ONE|TWO|THREE|FOUR|FIVE)\s+WORDS?/i);
 return match?({ONE:1,TWO:2,THREE:3,FOUR:4,FIVE:5} as Record<string,number>)[match[1].toUpperCase()]:null;
};
const isReadingCorrect=(q:any,raw:string|undefined)=>{
 const picked=String(raw??"").startsWith("text:")?String(raw).slice(5):String(raw??"");
 if(!picked.trim())return false;
 const accepted=Array.isArray(q.answer)?q.answer:[q.answer];
 if(q.kind==="mcq"||q.kind==="tfng"){
  return accepted.some((answer:any)=>{
   const target=typeof answer==="number"||/^\d+$/.test(String(answer))?q.choices?.[Number(answer)]??String(answer):String(answer);
   const selected=q.kind==="mcq"&&/^\d+$/.test(picked)?q.choices?.[Number(picked)]??picked:picked;
   return clean(selected)===clean(target)||String(answer)===picked;
  });
 }
 return accepted.some((answer:any)=>clean(picked)===clean(String(answer)));
};

export default function SkillsPractice({mode,onBack}:Props){
 const [level,setLevel]=useState("All"),[task,setTask]=useState<any>(null),[answers,setAnswers]=useState<Record<number,string>>({}),[done,setDone]=useState(false);
 const [transcript,setTranscript]=useState(""),[recording,setRecording]=useState(false),[audioUrl,setAudioUrl]=useState(""),[seconds,setSeconds]=useState(0),[notice,setNotice]=useState(""),[feedback,setFeedback]=useState(""),[busy,setBusy]=useState(false),[speakingSubmissionId,setSpeakingSubmissionId]=useState<number|null>(null);
 const recorder=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),chunks=useRef<Blob[]>([]),recordedBlob=useRef<Blob|null>(null),recognition=useRef<any>(null),timer=useRef<any>(null);
 const items=useMemo(()=>all.filter(x=>x.type===mode.toLowerCase()&&(level==="All"||x.level===level)),[mode,level]);
 const readingCorrectCount=task?.questions?.filter((q:any,i:number)=>isReadingCorrect(q,answers[i])).length??0;
 useEffect(()=>()=>{if(timer.current)clearInterval(timer.current);stream.current?.getTracks().forEach(t=>t.stop());recognition.current?.stop();if(audioUrl)URL.revokeObjectURL(audioUrl);},[audioUrl]);
 const reset=()=>{if(recording&&recorder.current?.state==="recording")recorder.current.stop();recognition.current?.stop();if(timer.current)clearInterval(timer.current);setTask(null);setAnswers({});setDone(false);setTranscript("");setNotice("");setFeedback("");setAudioUrl("");setSeconds(0);setRecording(false);setSpeakingSubmissionId(null);recordedBlob.current=null;};
 const start=async()=>{try{setNotice("");setTranscript("");chunks.current=[];recordedBlob.current=null;const s=await navigator.mediaDevices.getUserMedia({audio:true});stream.current=s;const r=new MediaRecorder(s);recorder.current=r;r.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data)};r.onstop=()=>{const blob=new Blob(chunks.current,{type:r.mimeType||"audio/webm"});if(blob.size){recordedBlob.current=blob;setAudioUrl(URL.createObjectURL(blob));}s.getTracks().forEach(t=>t.stop());stream.current=null};const SR=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;if(SR){const sr=new SR();sr.lang="en-US";sr.continuous=true;sr.interimResults=true;sr.onresult=(e:any)=>{let t="";for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript+" ";setTranscript(t.trim())};sr.onerror=()=>setNotice("Avtomatik transkripsiya ishlamadi. Ovozni tinglab, matnni o‘zingiz yozing.");recognition.current=sr;try{sr.start()}catch{}}r.start();setRecording(true);setSeconds(0);timer.current=setInterval(()=>setSeconds(v=>v+1),1000)}catch(e:any){setNotice(e?.name==="NotAllowedError"?"Mikrofon ruxsati berilmadi. Matn orqali javob berishingiz mumkin.":"Mikrofonni ishga tushirib bo‘lmadi. Matn orqali javob bering.")}};
 const stop=()=>{if(recorder.current?.state==="recording")recorder.current.stop();recognition.current?.stop();if(timer.current)clearInterval(timer.current);setRecording(false)};
 const submit=async()=>{if(!task||!transcript.trim())return;if(recording){setNotice("Avval audio yozuvni to‘xtating.");return;}if(transcript.trim().split(/\s+/).filter(Boolean).length<3){setNotice("Javob kamida 3 ta so‘zdan iborat bo‘lsin.");return;}setBusy(true);setNotice("");let uploadedPath:string|null=null;let submissionSaved=false;try{if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");if(speakingSubmissionId){const f=await requestSpeakingFeedback(speakingSubmissionId,task.prompt,transcript);setFeedback(f);setNotice(recordedBlob.current?"Audio va matn qayta tekshirildi.":"Matn qayta tekshirildi; talaffuz baholanmadi.");return;}const {data:{user},error:userError}=await supabaseClient.auth.getUser();if(userError)throw userError;if(!user)throw new Error("Speaking javobini saqlash uchun tizimga kiring.");const blob=recordedBlob.current;if(blob&&blob.size>12*1024*1024)throw new Error("Audio 12 MB dan katta. Qisqaroq yozuv yuboring.");const mimeType=(blob?.type||"audio/webm").split(";")[0].trim().toLowerCase();if(blob&&blob.size){const ext=mimeType.includes("mp4")?"mp4":mimeType.includes("ogg")?"ogg":"webm";const suffix=typeof crypto!=="undefined"&&"randomUUID" in crypto?crypto.randomUUID():String(Date.now())+"-"+Math.random().toString(36).slice(2);uploadedPath=user.id+"/practice/"+suffix+"."+ext;const {error:uploadError}=await supabaseClient.storage.from("speaking-recordings").upload(uploadedPath,blob,{contentType:mimeType,upsert:false});if(uploadError)throw uploadError;}const id=await saveSpeakingSubmission(Number.isFinite(Number(task.id))?Number(task.id):null,task.title,transcript,uploadedPath,mimeType,seconds*1000);submissionSaved=true;setSpeakingSubmissionId(id);const f=await requestSpeakingFeedback(id,task.prompt,transcript);setFeedback(f);setNotice(uploadedPath?"Javob va audio saqlandi. AI yozuvning talaffuzini ham tahlil qildi.":"Javob matn sifatida saqlandi. Audio bo‘lmagani uchun talaffuz baholanmadi.");}catch(e:any){if(uploadedPath&&!submissionSaved&&supabaseClient)await supabaseClient.storage.from("speaking-recordings").remove([uploadedPath]).catch(()=>undefined);setNotice(e?.message||"Javobni saqlash yoki AI tekshiruvida xatolik. Saqlangan javobni qayta tekshirish mumkin.")}finally{setBusy(false)}};
 const finishReading=async()=>{
  if(!task)return;
  const correct=task.questions.filter((q:any,i:number)=>isReadingCorrect(q,answers[i])).length;
  const score=Math.round(correct/task.questions.length*100);
  setDone(true);setNotice("");
  if(!supabaseClient)return;
  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user)return;
  const {error}=await supabaseClient.from("reading_attempts").upsert({user_id:user.id,task_id:String(task.id),score},{onConflict:"user_id,task_id"});
  if(error)setNotice("Reading natijasini saqlashda xatolik: "+error.message);
  else setNotice("Reading natijasi saqlandi. Bilim kartalari uchun progress yangilandi.");
 };
 if(!task)return <div className="content skills-practice"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><div className="skills-heading"><small className="limeText">{mode.toUpperCase()} · CEFR</small><h1>{mode==="Reading"?"Reading — o‘qib tushunish":"Speaking — gapirish mashqi"}</h1><p>{mode==="Reading"?"Matnni o‘qing, savollarga javob bering va natijani ko‘ring.":"O‘zingiz mavzu tanlang, mikrofon yoki matn orqali javob bering."}</p></div><div className="tabs">{["All","A2","B1","B2","C1"].map(x=><button key={x} className={level===x?"sel":""} onClick={()=>setLevel(x)}>{x==="All"?"Barcha daraja":x}</button>)}</div><div className="skills-task-grid">{items.map(x=><button className="skills-task-card" key={x.id} onClick={()=>{reset();setTask(x)}}><span className="skill-task-icon">{mode==="Reading"?<BookOpen/>:<Mic/>}</span><small>{x.level} · {mode.toUpperCase()}</small><h3>{x.title}</h3><p>{mode==="Reading"?String(x.passage??x.texts?.[0]?.body??x.partLabel??"").slice(0,130)+"…":x.prompt}</p><b>{mode==="Reading"?x.questions.length+" ta savol":(x.durationSec??60)+" soniya"} <ChevronRight size={16}/></b></button>)}</div></div>;
 return <div className="content skills-practice"><button className="back" onClick={reset}><ArrowLeft size={16}/> Mavzular ro‘yxati</button><div className="skills-heading"><small className="limeText">{task.level} · {mode.toUpperCase()} {mode==="Reading"&&task.partLabel?"· "+task.partLabel:""}</small><h1>{task.title}</h1></div>{mode==="Reading"?<>
 <div className="reading-passage">
  <div className="passage-toolbar"><b><BookOpen size={16}/> {task.partLabel??"Reading passage"}</b>
   {task.passage&&<button onClick={()=>{const u=new SpeechSynthesisUtterance(task.passage);u.lang="en-US";speechSynthesis.cancel();speechSynthesis.speak(u)}}><Volume2 size={16}/> Tinglash</button>}
  </div>
  {task.passage&&String(task.passage).split(/\n\s*\n/).filter(Boolean).map((paragraph:string,i:number)=><p key={i}>{paragraph}</p>)}
  {task.texts?.length>0&&<div className="reading-short-texts">{task.texts.map((item:any)=><article key={item.key}><b>{item.key}. {item.title}</b><p>{item.body}</p></article>)}</div>}
 </div>
 {task.options?.length>0&&<div className="reading-shared-options"><b>{task.optionsTitle??"Options"}</b>{task.options.map((option:any)=><div key={option.key}><strong>{option.key}</strong><span>{option.text}</span></div>)}</div>}
 <div className="reading-questions">
  <div className="section-row"><h2>Savollar</h2><small>{Object.keys(answers).length}/{task.questions.length} javob</small></div>
  {task.questions.map((q:any,i:number)=>{
   const selected=answers[i]??"";
   const choices=q.kind==="mcq"||q.kind==="tfng"?q.choices??[]:(q.kind==="matching"||q.kind==="heading")?(task.options??[]).map((option:any)=>option.key):[];
   const correct=isReadingCorrect(q,selected);
   const correctLabel=(q.kind==="mcq"||q.kind==="tfng")?q.choices?.[Number(q.answer)]??q.answer:(q.kind==="matching"||q.kind==="heading")?String(q.answer)+" — "+((task.options??[]).find((option:any)=>option.key===q.answer)?.text??""):q.answer;
   return <div className="reading-question" key={i}>
    <small>QUESTION {i+1} {q.kind?"· "+q.kind.replace("_"," ").toUpperCase():""}</small>
    <h3>{q.q}</h3>
    {q.kind==="gap"
     ?<label className="reading-type-answer">Javobingiz<input disabled={done} value={selected.startsWith("text:")?selected.slice(5):selected} onChange={e=>{const value=e.target.value;const limit=readingWordLimitCount(q);if(limit&&value.trim()&&value.trim().split(/\s+/).length>limit)return;setAnswers(a=>({...a,[i]:"text:"+value}));}} placeholder={q.wordLimit??"Matndan so‘zni yozing..."}/></label>
     :<div className="reading-options">{choices.map((choice:any,j:number)=>{
       const value=q.kind==="mcq"?String(j):String(choice);
       const label=q.kind==="mcq"?String(choice):String(choice);
       return <button key={j} disabled={done} className={selected===value?"chosen":""} onClick={()=>setAnswers(a=>({...a,[i]:value}))}><span>{q.kind==="mcq"?String.fromCharCode(65+j):value}</span>{q.kind==="matching"||q.kind==="heading"?"":label}{done&&correct&&selected===value?<CheckCircle2 size={17}/>:null}</button>;
      })}</div>}
    {done&&<div className="answer-explanation"><b>{correct?"To‘g‘ri javob":"To‘g‘ri javob: "+correctLabel}</b><p>{q.explanationUz}</p></div>}
   </div>;
  })}
 </div>
 {!done?<button className="lime full" disabled={Object.keys(answers).length!==task.questions.length||task.questions.some((q:any,i:number)=>!String(answers[i]??"").trim())} onClick={()=>void finishReading()}>Javoblarni tekshirish</button>
 :<div className="reading-result">{notice&&<div className="notice">{notice}</div>}<small>NATIJA</small><h2>{readingCorrectCount}/{task.questions.length}</h2><p>{Math.round(readingCorrectCount/task.questions.length*100)}% to‘g‘ri</p><button className="lime" onClick={reset}><RotateCcw size={16}/> Boshqa matn</button></div>}
 </>:<><div className="speaking-prompt"><small>YOUR SPEAKING TASK</small><h2>{task.prompt}</h2><div><Clock size={15}/> {task.durationSec??60} soniya · {task.level}</div>{task.followUps?.map((q:string,i:number)=><p key={i}>{i+1}. {q}</p>)}</div><div className="recorder-panel"><h2><Mic size={18}/> Ovozli javob</h2><div className="recorder-controls"><button className={recording?"recording-button":"record-button"} onClick={recording?stop:start}>{recording?<><Square/> To‘xtatish</>:<><Mic/> Yozishni boshlash</>}</button><b>{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</b>{recording&&<span>● REC</span>}</div>{audioUrl&&<audio controls src={audioUrl}/>}<small>Ovoz yozuvi hozircha faqat shu qurilmada tinglanadi, serverga yuklanmaydi.</small><label className="field-label">Javob matni / Transkript<textarea rows={6} value={transcript} onChange={e=>setTranscript(e.target.value)} placeholder="Gapiring yoki javobingizni shu yerga yozing..."/></label><button className="lime full" disabled={busy||!transcript.trim()} onClick={submit}>{busy?"AI tekshirmoqda...":<><Send size={16}/> Javobni yuborish va tekshirish</>}</button><p className="assessment-note">AI matn asosida savolga moslik, grammatika, lug‘at va fikr rivojini tekshiradi. Talaffuz va ovoz ravonligi maxsus audio tahlil xizmati ulanmaguncha baholanmaydi.</p>{notice&&<div className="notice">{notice}</div>}{feedback&&<div className="speaking-feedback"><b>AI SPEAKING FEEDBACK</b><p style={{whiteSpace:"pre-wrap"}}>{feedback}</p></div>}</div></>}</div>;
}
