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
const cefrLevel=(score:number)=>score>=65?"C1":score>=51?"B2":score>=38?"B1":"B1 dan past";
const cefrReadingListeningScore=(correct:number)=>{const table=[0,4,8,11,15,19,23,27,30,34,38,40,41,43,44,46,48,49,51,52,54,55,57,58,59,61,62,64,65,66,68,69,71,72,74,75];return table[Math.max(0,Math.min(35,Math.round(correct)))];};
const ieltsListeningBand=(correct:number)=>{const n=Math.max(0,Math.min(40,Math.round(correct)));if(n>=39)return 9;if(n>=37)return 8.5;if(n>=35)return 8;if(n>=32)return 7.5;if(n>=30)return 7;if(n>=26)return 6.5;if(n>=23)return 6;if(n>=18)return 5.5;if(n>=16)return 5;if(n>=13)return 4.5;if(n>=10)return 4;if(n>=8)return 3.5;if(n>=6)return 3;if(n>=4)return 2.5;return 2;};
const ieltsReadingBand=(correct:number)=>{const n=Math.max(0,Math.min(40,Math.round(correct)));if(n>=39)return 9;if(n>=37)return 8.5;if(n>=35)return 8;if(n>=33)return 7.5;if(n>=30)return 7;if(n>=27)return 6.5;if(n>=23)return 6;if(n>=19)return 5.5;if(n>=15)return 5;if(n>=13)return 4.5;if(n>=10)return 4;if(n>=8)return 3.5;if(n>=6)return 3;if(n>=4)return 2.5;return 2;};
const overallIelts=(scores:number[])=>Math.round((scores.reduce((a,b)=>a+b,0)/scores.length)*2)/2;
const durations=(track:Track)=>track==="CEFR_MULTILEVEL"?{listening:2700,reading:3600,writing:3600,speaking:900}:{listening:1800,reading:3600,writing:3600,speaking:840};

function CefrCommunityProjectVisual(){
 return <div className="mx-speaking-visual-card mx-speaking-community" aria-label="Illustrative picture prompt for a community project">
  <div className="mx-speaking-visual-title">Visual prompt · Community project</div>
  <svg viewBox="0 0 720 250" role="img" aria-label="Young volunteers planting trees and flowers together in a local park">
   <rect width="720" height="250" rx="12" fill="#dcecf2"/>
   <circle cx="635" cy="47" r="27" fill="#f1c76f"/>
   <path d="M0 160q120-55 245 0t245 0t230 0v90H0z" fill="#8dbb82"/>
   <path d="M0 190q150-40 310 0t410-2v62H0z" fill="#679d6d"/>
   <g><rect x="78" y="83" width="15" height="89" rx="6" fill="#8c6546"/><circle cx="85" cy="68" r="43" fill="#4f9166"/><circle cx="55" cy="83" r="27" fill="#6aa876"/><circle cx="113" cy="90" r="30" fill="#5b9b6c"/></g>
   <g><rect x="615" y="105" width="12" height="68" rx="5" fill="#8c6546"/><circle cx="621" cy="91" r="34" fill="#4f9166"/><circle cx="596" cy="103" r="22" fill="#6aa876"/><circle cx="644" cy="108" r="24" fill="#5b9b6c"/></g>
   <path d="M185 204q20-42 48 0M480 204q22-43 50 0" fill="none" stroke="#e9d17a" strokeWidth="8" strokeLinecap="round"/>
   <g>
    <circle cx="245" cy="111" r="18" fill="#c98968"/><path d="M227 111q2-27 19-27t19 27" fill="#4b3d37"/><path d="M220 158q3-29 25-29t24 29v18h-49z" fill="#5d88a9"/><path d="M230 171l-13 32M256 171l18 25" stroke="#c98968" strokeWidth="9" strokeLinecap="round"/>
    <circle cx="373" cy="103" r="18" fill="#d9a078"/><path d="M355 103q3-26 19-26t18 26" fill="#5b473b"/><path d="M349 150q3-28 24-28t25 28v21h-49z" fill="#d38b62"/><path d="M360 164l-13 33M385 164l18 29" stroke="#d9a078" strokeWidth="9" strokeLinecap="round"/>
    <circle cx="455" cy="130" r="16" fill="#b97c5c"/><path d="M439 130q2-23 17-23t16 23" fill="#2f3d49"/><path d="M433 168q3-23 22-23t22 23v15h-44z" fill="#e3c16d"/><path d="M441 177l-10 22M469 177l12 21" stroke="#b97c5c" strokeWidth="8" strokeLinecap="round"/>
   </g>
   <path d="M300 197h105" stroke="#8c6546" strokeWidth="8" strokeLinecap="round"/>
   <path d="M328 196q-12-20 0-34q14 12 0 34M354 196q-11-20 0-34q14 12 0 34M379 196q-10-18 0-31q12 11 0 31" fill="#4c925f"/>
   <path d="M300 204q50-12 105 0" fill="none" stroke="#a56f48" strokeWidth="8" strokeLinecap="round"/>
  </svg>
  <div className="mx-speaking-visual-caption">Volunteers improving a local park by planting and caring for greenery</div>
 </div>;
}

export default function FullExam({onBack}:{onBack?:()=>void}){
 const [track,setTrack]=useState<Track>("CEFR_MULTILEVEL");
 const [session,setSession]=useState<Session|null>(null);
 const [questions,setQuestions]=useState<Question[]>([]);
 const [answers,setAnswers]=useState<Record<string,any>>({});
 const [transcripts,setTranscripts]=useState<Record<string,string>>({});


 const [audioPlays,setAudioPlays]=useState<Record<number,number>>({});
 const [listeningPreview,setListeningPreview]=useState<{part:number;seconds:number}|null>(null);
 const [listeningReadyPart,setListeningReadyPart]=useState<number|null>(null);
 const [seconds,setSeconds]=useState(0);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [userId,setUserId]=useState("");
 const [recordingQuestionId,setRecordingQuestionId]=useState<string|null>(null);
 const [recordingStartingQuestionId,setRecordingStartingQuestionId]=useState<string|null>(null);
 const [previews,setPreviews]=useState<Record<string,string>>({});
 const [report,setReport]=useState<any>(null);
 const [variantProgress,setVariantProgress]=useState<Record<Track,{total:number;completed:number;remaining:number;versions:number[];rows:any[]}>>({CEFR_MULTILEVEL:{total:0,completed:0,remaining:0,versions:[],rows:[]},IELTS:{total:0,completed:0,remaining:0,versions:[],rows:[]}});
 const [progressLoaded,setProgressLoaded]=useState(false);
 const [candidateName,setCandidateName]=useState("LvlUp learner");
 const [candidateProfile,setCandidateProfile]=useState<{username:string|null;player_number:string|null;avatar_url:string|null}>({username:null,player_number:null,avatar_url:null});
 const [speakingPart2Phase,setSpeakingPart2Phase]=useState<"ready"|"prep"|"answer"|"done">("ready");
 const [speakingPart2Seconds,setSpeakingPart2Seconds]=useState(60);
 const [cefrSpeakingTimers,setCefrSpeakingTimers]=useState<Record<string,{phase:"ready"|"prep"|"answer"|"done";seconds:number}>>({});
 const [selectedCertificate,setSelectedCertificate]=useState<any>(null);
 const [verification,setVerification]=useState<any>(null);
 const [verifyLoading,setVerifyLoading]=useState(false);
 const recorder=useRef<MediaRecorder|null>(null);
 const recordingStart=useRef(false);
 const stream=useRef<MediaStream|null>(null);
 const recognition=useRef<any>(null);
 const chunks=useRef<Blob[]>([]);
 const blobs=useRef<Record<string,Blob>>({});
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const startingAudioParts=useRef<Set<number>>(new Set());
 const preloadingAudioParts=useRef<Set<number>>(new Set());
 const preloadedAudioUrls=useRef<Record<number,string>>({});
 const activeSessionId=useRef<string|null>(null);
 activeSessionId.current=session?.id??null;
 const autoAdvance=useRef(false);
 const saveTimers=useRef<Record<string,ReturnType<typeof setTimeout>>>({});
 const pendingAnswers=useRef<Record<string,any>>({});
 const responseSaveQueues=useRef<Record<string,Promise<void>>>({});
 const submitSpeakingAnswerRef=useRef<((q:Question)=>Promise<void>)|null>(null);

 const stage=session?.current_stage??"listening";
 const stageQuestions=useMemo(()=>questions.filter(q=>q.stage===stage).sort((a,b)=>a.part_number-b.part_number||a.sequence_number-b.sequence_number),[questions,stage]);
 const isActive=session?.status==="in_progress";
 const isWaiting=session?.status==="awaiting_speaking";
 const isComplete=session?.status==="completed";
 const remainingPlays=track==="CEFR_MULTILEVEL"?2:1;
 const timerSyncInFlight=useRef<Set<string>>(new Set());
 const requestSpeakingTimer=async(sessionId:string,activeTrack:Track,questionId:string,action:"sync"|"start"|"recording_start"="sync")=>{
  const client=supabaseClient;if(!client)return null;
  const key=sessionId+":"+questionId+":"+action;
  if(timerSyncInFlight.current.has(key))return null;
  timerSyncInFlight.current.add(key);
  try{
   const {data,error}=await client.rpc("full_exam_speaking_task_timer",{p_session_id:sessionId,p_question_id:questionId,p_action:action});
   if(error){
    if(action!=="sync")setNotice(String(error.message??error).includes("SPEAKING_ANSWER_TIME_EXPIRED")?"Javob berish vaqti tugadi.":"Speaking taymerini yangilab bo‘lmadi.");
    return null;
   }
   const phase=String(data?.phase??"ready") as "ready"|"prep"|"answer"|"done";
   const seconds=Math.max(0,Number(data?.seconds??0));
   if(activeTrack==="IELTS"){setSpeakingPart2Phase(phase);setSpeakingPart2Seconds(seconds);}
   else setCefrSpeakingTimers(prev=>({...prev,[questionId]:{phase,seconds}}));
   return data;
  }finally{timerSyncInFlight.current.delete(key);}
 };


 useEffect(()=>{
  if(stage!=="speaking"||session?.track!=="IELTS"||(speakingPart2Phase!=="prep"&&speakingPart2Phase!=="answer"))return;
  const timer=setInterval(()=>setSpeakingPart2Seconds(value=>Math.max(0,value-1)),1000);
  return ()=>clearInterval(timer);
 },[stage,session?.id,session?.track,speakingPart2Phase]);

 useEffect(()=>{
  if((speakingPart2Phase!=="prep"&&speakingPart2Phase!=="answer")||speakingPart2Seconds!==0||!session||stage!=="speaking")return;
  const question=stageQuestions.find(q=>q.part_number===2);
  if(question)void requestSpeakingTimer(session.id,session.track,question.id,"sync");
 },[speakingPart2Phase,speakingPart2Seconds,session?.id,session?.track,stage,stageQuestions]);

 useEffect(()=>{
  if(stage!=="speaking"||session?.track!=="CEFR_MULTILEVEL")return;
  const timer=setInterval(()=>setCefrSpeakingTimers(previous=>{
   let changed=false;const next={...previous};
   Object.entries(previous).forEach(([id,value])=>{
    if(value.phase!=="prep"&&value.phase!=="answer")return;
    changed=true;
    next[id]={...value,seconds:Math.max(0,value.seconds-1)};
   });
   return changed?next:previous;
  }),1000);
  return ()=>clearInterval(timer);
 },[stage,session?.id,session?.track]);

 useEffect(()=>{
  if(stage!=="speaking"||session?.track!=="CEFR_MULTILEVEL")return;
  Object.entries(cefrSpeakingTimers).forEach(([id,value])=>{
   if((value.phase==="prep"||value.phase==="answer")&&value.seconds===0)void requestSpeakingTimer(session.id,session.track,id,"sync");
  });
 },[stage,session?.id,session?.track,cefrSpeakingTimers]);

 useEffect(()=>{
  if(!recordingQuestionId)return;
  const question=stageQuestions.find(q=>q.id===recordingQuestionId);
  if(session?.track==="IELTS"&&question?.part_number===2&&speakingPart2Phase==="done")stopRecording();
  if(session?.track==="CEFR_MULTILEVEL"&&cefrSpeakingTimers[recordingQuestionId]?.phase==="done")stopRecording();
 },[recordingQuestionId,session?.track,speakingPart2Phase,cefrSpeakingTimers,stageQuestions]);

 const loadSession=useCallback(async(id:string)=>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data:s,error:sessionError}=await supabaseClient.from("exam_mode_sessions").select("id,track,ielts_module,status,current_stage,stage_progress,final_result,started_at,completed_at,stage_deadline,stage_started_at,question_set_version").eq("id",id).single();
  if(sessionError)throw sessionError;
  const current=s as Session;setSession(current);setTrack(current.track);
  setSpeakingPart2Phase("ready");setSpeakingPart2Seconds(60);setCefrSpeakingTimers({});
  const savedAudioPlays=current.stage_progress?.listening?.audio_plays??{};
  setAudioPlays(Object.fromEntries(Object.entries(savedAudioPlays).map(([part,count])=>[Number(part),Number(count)||0])));
  if(current.status==="completed"){setReport(current.final_result);setQuestions([]);setAnswers({});return current;}
  if(current.status==="awaiting_speaking"){setQuestions([]);setAnswers({});setTranscripts({});return current;}
  const {data:form,error:formError}=await supabaseClient.from("exam_session_forms").select("set_id").eq("session_id",id).single();
  if(formError)throw formError;
  const {data:qRows,error:qError}=await supabaseClient.from("exam_questions").select("id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata").eq("set_id",form.set_id).eq("stage",current.current_stage).order("part_number",{ascending:true}).order("sequence_number",{ascending:true});
  if(qError)throw qError;
  const qs=(qRows??[]) as Question[];setQuestions(qs);
  if(current.current_stage==="speaking"){
   const timedQuestions=qs.filter(q=>q.part_number===2||(current.track==="CEFR_MULTILEVEL"&&q.part_number===3));
   for(const timedQuestion of timedQuestions)await requestSpeakingTimer(current.id,current.track,timedQuestion.id,"sync");
  }
  const {data:responses,error:responseError}=await supabaseClient.from("exam_responses").select("question_id,response").eq("session_id",id);
  if(responseError)throw responseError;
  const responseMap:Record<string,any>={};const transcriptMap:Record<string,string>={};
  (responses??[]).forEach((row:any)=>{responseMap[row.question_id]=row.response;if(current.current_stage==="speaking"&&row.response&&typeof row.response==="object")transcriptMap[row.question_id]=String(row.response.transcript??"");});
  setAnswers(responseMap);setTranscripts(transcriptMap);
  return current;
 },[]);

 useEffect(()=>{if(!supabaseClient||!userId)return;let alive=true;(async()=>{try{
  const [{data:sets,error:setError},{data:rows,error:rowsError},{data:profile}]=await Promise.all([
   supabaseClient.from("exam_question_sets").select("track,ielts_module,version").eq("status","published").in("track",["CEFR_MULTILEVEL","IELTS"]),
   supabaseClient.from("exam_mode_sessions").select("id,track,ielts_module,status,question_set_version,final_result,completed_at,certificate_code").eq("user_id",userId).eq("status","completed").order("completed_at",{ascending:false}),
   supabaseClient.from("profiles").select("display_name,username,player_number,avatar_url").eq("id",userId).maybeSingle()
  ]);
  if(setError)throw setError;if(rowsError)throw rowsError;if(!alive)return;
  setCandidateName(profile?.display_name||profile?.username||"LvlUp learner");
  setCandidateProfile({username:profile?.username??null,player_number:profile?.player_number??null,avatar_url:profile?.avatar_url??null});
  const next:any={};
  (["CEFR_MULTILEVEL","IELTS"] as Track[]).forEach(t=>{
   const eligibleSets=(sets??[]).filter((x:any)=>x.track===t&&Number(x.version)>=(t==="CEFR_MULTILEVEL"?54:53)&&(t!=="IELTS"||["ACADEMIC","GENERAL_TRAINING"].includes(x.ielts_module)));
   const variantKey=(x:any)=>t==="IELTS"?`${x.ielts_module??"ACADEMIC"}:${Number(x.version??x.question_set_version)}`:String(Number(x.version??x.question_set_version));
   const latestByModule=new Map<string,any>();
   eligibleSets.forEach((x:any)=>{
    const moduleKey=t==="IELTS"?(x.ielts_module??"ACADEMIC"):"CEFR";
    const current=latestByModule.get(moduleKey);
    if(!current||Number(x.version)>Number(current.version))latestByModule.set(moduleKey,x);
   });
   const variants=[...latestByModule.values()].sort((a:any,b:any)=>Number(a.version)-Number(b.version)||String(a.ielts_module??"").localeCompare(String(b.ielts_module??"")));
   const validKeys=new Set(variants.map(variantKey));
   const trackRows=(rows??[]).filter((x:any)=>x.track===t);
   const doneVariants=new Set(trackRows.map(variantKey).filter((key:string)=>validKeys.has(key)));
   const attemptCounts=new Map<string,number>();
   const chronological=[...trackRows].sort((a:any,b:any)=>new Date(a.completed_at??0).getTime()-new Date(b.completed_at??0).getTime());
   const rowList=chronological.map((x:any)=>{const key=variantKey(x);const attemptNumber=(attemptCounts.get(key)??0)+1;attemptCounts.set(key,attemptNumber);const moduleLabel=t==="IELTS"?(x.ielts_module==="GENERAL_TRAINING"?"General Training":x.ielts_module==="ACADEMIC"?"Academic":"IELTS"):null;return {...x,variantNumber:variants.findIndex((v:any)=>variantKey(v)===key)+1,attemptNumber,moduleLabel};}).reverse();
   const versions=variants.map((x:any)=>Number(x.version));
   next[t]={total:variants.length,completed:doneVariants.size,remaining:Math.max(0,variants.length-doneVariants.size),versions,rows:rowList};
  });
  setVariantProgress(next);setProgressLoaded(true);
 }catch(e:any){if(alive){setNotice(e.message??"Variantlar holatini yuklab bo‘lmadi.");setProgressLoaded(true);}}})();return()=>{alive=false;};},[userId,session?.status]);
 useEffect(()=>{const code=new URLSearchParams(window.location.search).get("verify");if(!code||!supabaseClient)return;let alive=true;setVerifyLoading(true);void (async()=>{try{const {data,error}=await supabaseClient.rpc("verify_exam_certificate",{p_code:code});if(alive)setVerification(error?{valid:false}:data);}catch{if(alive)setVerification({valid:false});}finally{if(alive)setVerifyLoading(false);}})();return()=>{alive=false;};},[]);
 useEffect(()=>{let alive=true;(async()=>{
  if(!supabaseClient)return;
  const {data:{user},error}=await supabaseClient.auth.getUser();
  if(error||!user){if(alive)setNotice("To‘liq imtihon uchun hisobingizga kiring.");return;}
  if(!alive)return;setUserId(user.id);
  const {data,error:loadError}=await supabaseClient.from("exam_mode_sessions").select("id").eq("user_id",user.id).in("status",["in_progress","awaiting_speaking"]).order("created_at",{ascending:false}).limit(1);
  if(loadError){if(alive)setNotice(loadError.message);return;}
  if(data?.[0]&&alive){try{await loadSession(data[0].id);}catch(e:any){if(alive)setNotice(e.message??"Imtihonni tiklab bo‘lmadi.");}}
 })();return()=>{alive=false;};},[loadSession]);

 useEffect(()=>{if(!session?.stage_deadline||!isActive)return;const tick=()=>setSeconds(Math.max(0,Math.ceil((new Date(session.stage_deadline!).getTime()-Date.now())/1000)));tick();const id=setInterval(tick,1000);return()=>clearInterval(id);},[session?.id,session?.current_stage,session?.stage_deadline,session?.status,isActive]);
 useEffect(()=>{if(session?.current_stage==="speaking"){setSpeakingPart2Phase("ready");setSpeakingPart2Seconds(60);}},[session?.id,session?.current_stage]);
 useEffect(()=>{if(stage!=="speaking"||session?.track!=="IELTS"||(speakingPart2Phase!=="prep"&&speakingPart2Phase!=="answer"))return;const timer=setInterval(()=>setSpeakingPart2Seconds(value=>{if(value>1)return value-1;if(speakingPart2Phase==="prep"){setSpeakingPart2Phase("answer");return 120;}setSpeakingPart2Phase("done");return 0;}),1000);return()=>clearInterval(timer);},[stage,session?.track,speakingPart2Phase]);
 useEffect(()=>{if(stage==="speaking"&&session?.track==="CEFR_MULTILEVEL"){setCefrSpeakingTimers(Object.fromEntries(stageQuestions.filter(q=>q.part_number===2).map(q=>[q.id,{phase:"ready",seconds:60}])));}},[session?.id,stage,session?.track,stageQuestions]);
 useEffect(()=>{if(stage!=="speaking"||session?.track!=="CEFR_MULTILEVEL")return;const timer=setInterval(()=>setCefrSpeakingTimers(prev=>{let changed=false;const next={...prev};Object.entries(prev).forEach(([id,t])=>{if(t.phase==="prep"||t.phase==="answer"){changed=true;if(t.seconds>1)next[id]={...t,seconds:t.seconds-1};else if(t.phase==="prep")next[id]={phase:"answer",seconds:120};else next[id]={phase:"done",seconds:0};}});return changed?next:prev;}),1000);return()=>clearInterval(timer);},[stage,session?.track]);

 const saveResponse=useCallback(async(questionId:string,response:any)=>{
  if(!supabaseClient||!session)throw new Error("Imtihon sessiyasi topilmadi.");
  const {error}=await supabaseClient.rpc("save_full_exam_response",{p_session_id:session.id,p_question_id:questionId,p_response:response});
  if(error)throw error;
 },[session]);

 const queueResponseSave=useCallback((questionId:string,response:any)=>{
  const previous=responseSaveQueues.current[questionId]??Promise.resolve();
  const next=previous.catch(()=>undefined).then(()=>saveResponse(questionId,response));
  responseSaveQueues.current[questionId]=next;
  return next;
 },[saveResponse]);

 const changeAnswer=(questionId:string,value:any)=>{
  setAnswers(prev=>({...prev,[questionId]:value}));
  pendingAnswers.current[questionId]=value;
  if(saveTimers.current[questionId])clearTimeout(saveTimers.current[questionId]);
  saveTimers.current[questionId]=setTimeout(()=>{
   delete saveTimers.current[questionId];
   void queueResponseSave(questionId,value).then(()=>{
    if(pendingAnswers.current[questionId]===value)delete pendingAnswers.current[questionId];
   }).catch(e=>setNotice(e.message??"Javob saqlanmadi."));
  },650);
 };

 const flushAnswers=async()=>{
  if(!session||!isActive)return;
  await Promise.all(stageQuestions.map(async q=>{
   const timer=saveTimers.current[q.id];
   if(timer){clearTimeout(timer);delete saveTimers.current[q.id];}
   const hasPending=Object.prototype.hasOwnProperty.call(pendingAnswers.current,q.id);
   if(hasPending){
    const response=pendingAnswers.current[q.id];
    await queueResponseSave(q.id,response);
    if(pendingAnswers.current[q.id]===response)delete pendingAnswers.current[q.id];
   }else{
    const inFlight=responseSaveQueues.current[q.id];
    if(inFlight)await inFlight;
   }
  }));
 };

 const evaluateStage=async(which:"writing"|"speaking")=>{
  if(!supabaseClient||!session)return;
  try{
   const {data,error}=await supabaseClient.functions.invoke("exam-ai-assessment",{
    body:{session_id:session.id,stage:which}
   });
   if(error)throw error;
   const answer=String(data?.answer??"").trim();
   if(!answer)throw new Error("AI baholash javobi bo‘sh.");
   return answer;
  }catch(e:any){
   setNotice(which+" javoblari saqlandi, lekin server AI baholashi yakunlanmadi: "+(e.message??""));
   throw e;
  }
 };

 const advanceStage=useCallback(async(deferSpeaking=false)=>{
  if(!session||!supabaseClient)return;
  if(stage==="writing"){
   const writingTimeExpired=Boolean(session.stage_deadline&&Date.now()>=new Date(session.stage_deadline).getTime());
   if(!writingTimeExpired){
    const missing=stageQuestions.filter(q=>q.question_type==="writing_task"&&!String(answers[q.id]??"").trim());
    if(missing.length){setNotice("Writing bo‘limidagi barcha topshiriqlarga javob yozing. Bo‘sh javob AI bahosini bermaydi.");return;}
    const belowMinimum=stageQuestions.filter(q=>{
     if(q.question_type!=="writing_task")return false;
     const minimum=Number(q.metadata?.min_words??0);
     return minimum>0&&countWords(String(answers[q.id]??""))<minimum;
    });
    if(belowMinimum.length){
     const details=belowMinimum.map(q=>{
      const minimum=Number(q.metadata?.min_words??0);
      const actual=countWords(String(answers[q.id]??""));
      return (q.metadata?.task_label??("Task "+q.part_number))+": "+actual+"/"+minimum+" words";
     }).join(" · ");
     setNotice("Minimal so‘z soni bajarilmadi: "+details+". Javobni to‘ldiring.");
     return;
    }
    const aboveMaximum=stageQuestions.filter(q=>{
     if(q.question_type!=="writing_task")return false;
     const maximum=Number(q.metadata?.max_words??0);
     return maximum>0&&countWords(String(answers[q.id]??""))>maximum;
    });
    if(aboveMaximum.length){
     const details=aboveMaximum.map(q=>{
      const maximum=Number(q.metadata?.max_words??0);
      const actual=countWords(String(answers[q.id]??""));
      return (q.metadata?.task_label??("Task "+q.part_number))+": "+actual+"/"+maximum+" words";
     }).join(" · ");
     setNotice("So‘z soni belgilangan yuqori chegaradan oshdi: "+details+". Javobni qisqartiring.");
     return;
    }
   }
  }
  const speakingDeadline=session.stage_deadline;
  const speakingTimeExpired=stage==="speaking"&&Boolean(speakingDeadline)&&Date.now()>=new Date(speakingDeadline as string).getTime();
  if(stage==="speaking"){
   if(recordingQuestionId){
    if(speakingTimeExpired){stopRecording();setNotice("Vaqt tugadi. Ovoz yozuvi to‘xtatilmoqda…");}
    else setNotice("Avval faol ovoz yozuvini to‘xtating, so‘ng javobni saqlang.");
    return;
   }
   if(!speakingTimeExpired){
    const missingAudio=stageQuestions.filter(q=>!answers[q.id]?.audio_path&&!blobs.current[q.id]);
    if(missingAudio.length){
     setNotice("Har bir Speaking part uchun mikrofon orqali ovoz yozing va “Javobni saqlash” tugmasini bosing.");
     return;
    }
    const unsaved=stageQuestions.filter(q=>!answers[q.id]?.audio_path||Boolean(blobs.current[q.id]));
    if(unsaved.length){
     setNotice("Imtihonni tugatishdan oldin har bir Speaking Part uchun ovoz yozuvini “Javobni saqlash” orqali yuklang.");
     return;
    }
   }else{
    for(const q of stageQuestions){if(blobs.current[q.id])await submitSpeakingAnswerRef.current?.(q);}
   }
  }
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
 },[session,stage,flushAnswers,evaluateStage,loadSession,recordingQuestionId]);

 useEffect(()=>{
  if(!session||!isActive||seconds!==0||!session.stage_deadline||Date.now()<new Date(session.stage_deadline).getTime())return;
  if(recordingQuestionId){autoAdvance.current=false;stopRecording();return;}
  if(autoAdvance.current)return;
  autoAdvance.current=true;
  void advanceStage(false);
 },[session?.id,session?.current_stage,session?.stage_deadline,session?.status,seconds,isActive,advanceStage,recordingQuestionId]);
 useEffect(()=>{autoAdvance.current=false;},[session?.id,session?.current_stage]);

 function stopAllMedia(){
  if(typeof window!=="undefined"&&"speechSynthesis"in window)window.speechSynthesis.cancel();
  audioRef.current?.pause();audioRef.current=null;
  if(recorder.current?.state==="recording")recorder.current.stop();
  recognition.current?.stop();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;
 }
 useEffect(()=>()=>{stopAllMedia();Object.values(saveTimers.current).forEach(clearTimeout);Object.values(previews).forEach(url=>URL.revokeObjectURL(url));},[]);

 const startExam=async()=>{
  if(!supabaseClient)return;setBusy(true);setNotice("");setReport(null);
  try{const {data,error}=await supabaseClient.rpc("start_full_exam",{p_track:track});if(error)throw error;await loadSession(String(data));}
  catch(e:any){const message=String(e.message??e);if(message.includes("ALL_VARIANTS_COMPLETED"))setNotice("Bu yo‘nalishdagi barcha variantlarni ishlab bo‘ldingiz.");else if(message.includes("NO_PUBLISHED_EXAM_BANK"))setNotice("Bu format uchun to‘liq savollar banki mavjud emas.");else if(message.includes("ACTIVE_EXAM_EXISTS"))setNotice("Sizda davom ettirilmagan imtihon bor. Avval uni yakunlang.");else setNotice(message);}
  finally{setBusy(false);}
 };

 const retryExam=async(sourceSessionId:string)=>{
  if(!supabaseClient)return;setBusy(true);setNotice("");
  try{const {data,error}=await supabaseClient.rpc("start_full_exam_retry",{p_source_session_id:sourceSessionId});if(error)throw error;setSelectedCertificate(null);setReport(null);await loadSession(String(data));}
  catch(e:any){const message=String(e.message??e);setNotice(message.includes("ACTIVE_EXAM_EXISTS")?"Avval ochiq imtihonni yakunlang.":message.includes("SOURCE_EXAM_BANK_UNAVAILABLE")?"Ushbu eski variant hozir mavjud emas.":message);}
  finally{setBusy(false);}
 };

 const startSpeakingLater=async()=>{
  if(!supabaseClient||!session)return;setBusy(true);setNotice("");
  try{const {error}=await supabaseClient.rpc("start_full_exam_speaking",{p_session_id:session.id});if(error)throw error;await loadSession(session.id);}
  catch(e:any){setNotice(e.message??"Speaking sessiyasini boshlashda xatolik.");}
  finally{setBusy(false);}
 };

 const cancelExam=async()=>{
  if(!supabaseClient||!session)return;
  setBusy(true);setNotice("");
  try{
   stopAllMedia();
   const {error}=await supabaseClient.rpc("cancel_full_exam",{p_session_id:session.id});
   if(error)throw error;
   Object.values(saveTimers.current).forEach(clearTimeout);
   saveTimers.current={};pendingAnswers.current={};responseSaveQueues.current={};blobs.current={};
   Object.values(previews).forEach(url=>URL.revokeObjectURL(url));
   setPreviews({});setRecordingQuestionId(null);setRecordingStartingQuestionId(null);
   setAudioPlays({});setListeningPreview(null);setListeningReadyPart(null);preloadedAudioUrls.current={};preloadingAudioParts.current.clear();
   setQuestions([]);setAnswers({});setTranscripts({});setSession(null);setReport(null);
   setNotice("Imtihon urinish bekor qilindi. Endi yangi imtihon boshlashingiz mumkin.");
  }catch(e:any){setNotice(e.message??"Imtihonni bekor qilib bo‘lmadi.");}
  finally{setBusy(false);}
 };

 const beginListeningPreview=(part:number)=>{
  if(listeningPreview||startingAudioParts.current.has(part)||preloadingAudioParts.current.has(part))return;
  if(audioRef.current&&!audioRef.current.paused){setNotice("Avval joriy audio tugashini kuting.");return;}
  const limit=remainingPlays;const used=audioPlays[part]??0;
  if(used>=limit){setNotice("Bu audio qismi uchun tinglash limiti tugadi.");return;}
  const client=supabaseClient;
  if(!client||!session){setNotice("Imtihon sessiyasi topilmadi.");return;}
  const sessionId=session.id;
  setNotice("");
  setListeningReadyPart(preloadedAudioUrls.current[part]?part:null);
  setListeningPreview({part,seconds:20});
  if(preloadedAudioUrls.current[part])return;
  preloadingAudioParts.current.add(part);
  void client.functions.invoke("exam-question-delivery",{body:{action:"play_listening_part",sessionId,partNumber:part}})
   .then(({data,error})=>{
    if(error)throw error;
    const url=String(data?.audioUrl??"");
    if(!url)throw new Error(data?.error??"Listening audio tayyorlanmadi.");
    if(activeSessionId.current!==sessionId)return;
    preloadedAudioUrls.current[part]=url;
    setListeningReadyPart(part);
   })
   .catch((error:any)=>{
    if(activeSessionId.current!==sessionId)return;
    setListeningPreview(current=>current?.part===part?null:current);
    setListeningReadyPart(null);
    setNotice(error?.message??"Listening audio tayyorlanmadi.");
   })
   .finally(()=>preloadingAudioParts.current.delete(part));
 };
 const playPart=async(part:number,preloadedUrl?:string)=>{
  const limit=remainingPlays;const used=audioPlays[part]??0;
  if(startingAudioParts.current.has(part))return;
  const currentAudio=audioRef.current;
  if(currentAudio&&!currentAudio.paused)return;
  if(used>=limit){setNotice("Bu audio qismi uchun tinglash limiti tugadi.");return;}
  const client=supabaseClient;if(!client||!session){setNotice("Imtihon sessiyasi topilmadi.");return;}
  startingAudioParts.current.add(part);setNotice("");
  const consumePlay=async()=>{
   const {data,error}=await client.rpc("consume_full_exam_listening_play",{p_session_id:session.id,p_part_number:part});
   if(error){
    const message=String(error.message??error);
    throw new Error(message.includes("AUDIO_PLAY_LIMIT_REACHED")?"Bu audio qismi uchun tinglash limiti tugadi.":message);
   }
   const usedCount=Number(data??used+1);
   setAudioPlays(prev=>({...prev,[part]:usedCount}));
   return usedCount;
  };
  try{
   audioRef.current?.pause();
   let url=preloadedUrl??"";
   if(!url){
    const {data,error}=await client.functions.invoke("exam-question-delivery",{body:{action:"play_listening_part",sessionId:session.id,partNumber:part}});
    if(error)throw error;
    url=String(data?.audioUrl??"");
   }
   if(!url)throw new Error("Listening audio tayyorlanmadi.");
   const audio=new Audio(url);audio.preload="auto";audioRef.current=audio;
   let usedCount=used;let audioEnded=false;let nextLoaded=false;let playbackStarted=false;
   const loadNextPart=()=>{
    const maxParts=session.track==="CEFR_MULTILEVEL"?6:4;
    if(audioEnded&&usedCount>=limit&&part<maxParts&&!nextLoaded){
     nextLoaded=true;
     void loadSession(session.id).catch((error:any)=>setNotice(error?.message??"Keyingi Listening qismi yuklanmadi."));
    }
   };
   audio.onended=()=>{audioEnded=true;if(audioRef.current===audio)audioRef.current=null;loadNextPart();};
   try{
    await audio.play();
    playbackStarted=true;
    usedCount=await consumePlay();
    loadNextPart();
   }catch(error){
    audio.pause();if(audioRef.current===audio)audioRef.current=null;
    if(!playbackStarted&&preloadedUrl){
     setListeningPreview({part,seconds:0});
     setListeningReadyPart(part);
    }
    throw error;
   }
  }catch(error:any){setNotice(error?.message??"Listening audio ijro etilmadi.");}
  finally{startingAudioParts.current.delete(part);}
 };

 useEffect(()=>{
  if(!listeningPreview||listeningPreview.seconds<=0)return;
  const timer=setTimeout(()=>setListeningPreview(current=>current&&current.part===listeningPreview.part?{...current,seconds:current.seconds-1}:current),1000);
  return ()=>clearTimeout(timer);
 },[listeningPreview]);

 useEffect(()=>{
  preloadedAudioUrls.current={};
  preloadingAudioParts.current.clear();
  setListeningPreview(null);
  setListeningReadyPart(null);
 },[session?.id]);

 const startRecording=async(questionId:string)=>{
  if(!session||!supabaseClient||recordingStart.current||recordingQuestionId||busy)return;
  const speakingQuestion=stageQuestions.find(q=>q.id===questionId);
  if(session?.track==="IELTS"&&speakingQuestion?.part_number===2&&speakingPart2Phase!=="answer"){setNotice("Avval 1 daqiqalik tayyorgarlik tugashini kuting.");return;}
  if(session?.track==="CEFR_MULTILEVEL"&&speakingQuestion&&(speakingQuestion.part_number===2||speakingQuestion.part_number===3)&&cefrSpeakingTimers[questionId]?.phase!=="answer"){setNotice("Avval 1 daqiqalik tayyorgarlik tugashini kuting.");return;}
  const deadlineBeforePermission=session?.stage_deadline;
  if(deadlineBeforePermission&&Date.now()>=new Date(deadlineBeforePermission).getTime()){setNotice("Speaking vaqti tugadi. Bu urinishni bekor qilib, qayta boshlashingiz mumkin.");return;}
  recordingStart.current=true;setRecordingStartingQuestionId(questionId);
  let media:MediaStream|null=null;
  try{
   setNotice("");chunks.current=[];
   media=await navigator.mediaDevices.getUserMedia({audio:true});stream.current=media;
   const deadlineAfterPermission=session?.stage_deadline;
   if(deadlineAfterPermission&&Date.now()>=new Date(deadlineAfterPermission).getTime()){
    media.getTracks().forEach(t=>t.stop());if(stream.current===media)stream.current=null;
    setNotice("Speaking vaqti tugagan. Yangi yozuv boshlash mumkin emas.");
    return;
   }
   const mime=["audio/webm","audio/mp4","audio/ogg"].find(type=>MediaRecorder.isTypeSupported(type));
   const r=mime?new MediaRecorder(media,{mimeType:mime}):new MediaRecorder(media);recorder.current=r;
   r.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data);};
   r.onstop=()=>{const blob=new Blob(chunks.current,{type:r.mimeType});if(blob.size>0){blobs.current[questionId]=blob;setPreviews(prev=>{const old=prev[questionId];if(old)URL.revokeObjectURL(old);return {...prev,[questionId]:URL.createObjectURL(blob)};});}media?.getTracks().forEach(t=>t.stop());if(stream.current===media)stream.current=null;if(recorder.current===r)recorder.current=null;setRecordingQuestionId(current=>current===questionId?null:current);};
   const SR=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
   if(SR){const sr=new SR();sr.lang="en-GB";sr.continuous=true;sr.interimResults=true;sr.onresult=(e:any)=>{let text="";for(let i=0;i<e.results.length;i++)text+=e.results[i][0].transcript+" ";setTranscripts(prev=>({...prev,[questionId]:text.trim()}));};recognition.current=sr;try{sr.start();}catch{}}
   if(speakingQuestion&&(speakingQuestion.part_number===2||(session.track==="CEFR_MULTILEVEL"&&speakingQuestion.part_number===3))){
    const timerResult=await requestSpeakingTimer(session.id,session.track,questionId,"recording_start");
    if(!timerResult||timerResult.phase!=="answer"){
     media.getTracks().forEach(t=>t.stop());if(stream.current===media)stream.current=null;
     setNotice("Javob yozish vaqti tugagan yoki taymer boshlanmagan.");
     return;
    }
   }
   r.start();setRecordingQuestionId(questionId);
  }catch(e:any){media?.getTracks().forEach(t=>t.stop());if(stream.current===media)stream.current=null;setRecordingQuestionId(null);setNotice(e.message??"Mikrofonni ishga tushirib bo‘lmadi.");}
  finally{recordingStart.current=false;setRecordingStartingQuestionId(current=>current===questionId?null:current);}
 };
 const stopRecording=()=>{if(recorder.current?.state==="recording")recorder.current.stop();recognition.current?.stop();};

 const submitSpeakingAnswer=async(q:Question)=>{
  if(!supabaseClient||!session||!userId)return;
  if(recordingQuestionId===q.id||recordingStartingQuestionId===q.id){setNotice("Avval ovoz yozuvini to‘xtating.");return;}
  setBusy(true);setNotice("");
  let uploadedPath:string|null=null;
  try{
   let audioPath=answers[q.id]?.audio_path??null;
   const blob=blobs.current[q.id];
   if(!blob&&!audioPath)throw new Error("Bu Speaking part uchun avval ovoz yozing, keyin saqlang.");
   if(blob&&blob.size>8*1024*1024)throw new Error("Audio 8 MB dan katta. Qisqaroq yozib, qayta urinib ko‘ring.");
   if(blob){const ext=blob.type.includes("mp4")?"mp4":blob.type.includes("ogg")?"ogg":"webm";const path=userId+"/"+session.id+"/"+q.id+"-"+Date.now()+"."+ext;const {data,error}=await supabaseClient.storage.from("speaking-recordings").upload(path,blob,{contentType:blob.type,upsert:false});if(error)throw error;audioPath=data.path;uploadedPath=data.path;}
   const response={transcript:transcripts[q.id]??"",audio_path:audioPath,audio_mime_type:blob?.type??answers[q.id]?.audio_mime_type??null};
   await saveResponse(q.id,response);setAnswers(prev=>({...prev,[q.id]:response}));delete blobs.current[q.id];
   setNotice("Speaking javobi saqlandi.");
  }catch(e:any){if(uploadedPath)await supabaseClient.storage.from("speaking-recordings").remove([uploadedPath]);setNotice(e.message??"Speaking javobi saqlanmadi.");}
  finally{setBusy(false);}
 };

 submitSpeakingAnswerRef.current=submitSpeakingAnswer;
 const trackLabel=track==="CEFR_MULTILEVEL"?"CEFR Multilevel":session?.ielts_module==="GENERAL_TRAINING"?"IELTS General Training":session?.ielts_module==="ACADEMIC"?"IELTS Academic":"IELTS (Academic / General Training)";
 const duration=durations(track);
 const stageIndex=STAGES.indexOf(stage);
 const currentDeadline=seconds>0?timeLabel(seconds):"00:00";
 const resultData=report??session?.final_result;

 const verifyCode=new URLSearchParams(window.location.search).get("verify");
 if(verifyLoading)return <div className="content narrow full-exam"><p>QR-kod tekshirilmoqda…</p></div>;
 if(verifyCode&&verification)return <div className="content narrow full-exam"><small className="limeText">LVLUP · CERTIFICATE CHECK</small><h1>{verification.valid?"Sertifikat tasdiqlandi":"Sertifikat topilmadi"}</h1>{verification.valid?<div className="lvlup-certificate"><div className="certificate-brand">LVLUP <span>VERIFIED</span></div><h2>ASSESSMENT RECORD</h2><p className="certificate-sub">English language full examination</p><div className="certificate-profile">{verification.candidate_avatar_url&&<img src={verification.candidate_avatar_url} alt="Profile avatar"/>}<div className="certificate-name">{verification.candidate_name}</div><div className="certificate-profile-details">{verification.candidate_username&&<span>@{verification.candidate_username}</span>}{verification.candidate_player_number&&<span>Player ID · {verification.candidate_player_number}</span>}</div></div><p>Attempt · {verification.attempt_number??1}</p><p>has completed the LvlUp {verification.track==="IELTS"?(verification.ielts_module==="GENERAL_TRAINING"?"IELTS General Training":verification.ielts_module==="ACADEMIC"?"IELTS Academic":"IELTS"):"CEFR Multilevel"} assessment</p><div className="certificate-score"><strong>{verification.overall_score??"—"}</strong><span>Umumiy ball</span></div><div className="certificate-skill-scores">{["Listening","Reading","Writing","Speaking"].map((skill,i)=><div key={skill}><b>{skill}</b><strong>{verification.skill_scores?.[i]??"—"}</strong></div>)}</div><div className="certificate-meta"><span>Certificate ID: {verification.certificate_code}</span><span>Completed: {verification.completed_at?new Date(verification.completed_at).toLocaleDateString():"—"}</span></div><p className="certificate-disclaimer">This is a LvlUp platform assessment record, not an official IELTS or CEFR certificate.</p><div className="certificate-valid">✓ VERIFIED BY LVLUP</div></div>:<div className="word">Ushbu QR-kodga mos, yakunlangan imtihon sertifikati topilmadi.</div>}</div>;
 if(selectedCertificate){const cert=selectedCertificate;const r=cert.final_result??{};const verifyUrl=window.location.origin+"/?verify="+encodeURIComponent(cert.certificate_code??"");return <div className="content narrow full-exam"><button className="back" onClick={()=>setSelectedCertificate(null)}><ArrowLeft size={16}/> Natijalarga qaytish</button><small className="limeText">LVLUP · VERIFIED ASSESSMENT</small><div className="lvlup-certificate"><div className="certificate-brand">LVLUP <span>ASSESSMENT</span></div><h2>ASSESSMENT CERTIFICATE</h2><p className="certificate-sub">English language full examination</p><div className="certificate-profile">{candidateProfile.avatar_url&&<img src={candidateProfile.avatar_url} alt="Profile avatar"/>}<div className="certificate-name">{candidateName}</div><div className="certificate-profile-details">{candidateProfile.username&&<span>@{candidateProfile.username}</span>}{candidateProfile.player_number&&<span>Player ID · {candidateProfile.player_number}</span>}</div></div><p>has completed the LvlUp {cert.track==="IELTS"?(cert.ielts_module==="GENERAL_TRAINING"?"IELTS General Training":cert.ielts_module==="ACADEMIC"?"IELTS Academic":"IELTS"):"CEFR Multilevel"} assessment</p><div className="certificate-score"><strong>{r.overall_score??"—"}</strong><span>Umumiy ball</span></div><div className="certificate-skill-scores">{["Listening","Reading","Writing","Speaking"].map((skill,i)=><div key={skill}><b>{skill}</b><strong>{r.skill_scores?.[i]??"—"}</strong></div>)}</div><div className="certificate-meta"><span>Variant: {cert.variantNumber>0?cert.variantNumber:cert.question_set_version??"—"}</span><span>Date: {cert.completed_at?new Date(cert.completed_at).toLocaleDateString():"—"}</span><span>Attempt: {cert.attemptNumber??1}</span><span>Certificate ID: {cert.certificate_code??"Old record"}</span></div><p className="certificate-disclaimer">LvlUp platform assessment record. This document is not an official IELTS or CEFR certificate and does not replace an accredited examination result.</p>{cert.certificate_code&&<div className="certificate-qr"><img src={"https://api.qrserver.com/v1/create-qr-code/?size=180x180&data="+encodeURIComponent(verifyUrl)} alt="Sertifikatni tekshirish QR kodi"/><span>QR-kodni skanerlab sertifikatni tekshiring</span><a href={verifyUrl}>Tekshirish sahifasini ochish</a></div>}</div><button className="lime full no-print" onClick={()=>window.print()}>Sertifikatni chop etish / PDF</button>{cert.id&&<button className="full no-print" disabled={busy} onClick={()=>void retryExam(String(cert.id))}>{busy?"Yuklanmoqda…":"Qayta topshirish · "+(Number(cert.attemptNumber??1)+1)+"-urinish"}</button>}</div>;}
 if(!session){
  return <div className="content narrow full-exam"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><small className="limeText">LVLUP · FULL EXAM</small><h1>To‘liq imtihon</h1><p className="sub">Rasmiy formatga mos vaqt va bo‘limlar. IELTS Academic va General Training variantlari navbatma-navbat beriladi.</p><div className="tabs"><button className={track==="CEFR_MULTILEVEL"?"sel":""} onClick={()=>setTrack("CEFR_MULTILEVEL")}>CEFR Multilevel</button><button className={track==="IELTS"?"sel":""} onClick={()=>setTrack("IELTS")}>IELTS</button></div><div className="word"><h2>{trackLabel}</h2><div className="cards"><div><b>Listening</b><p>{track==="CEFR_MULTILEVEL"?"45 daqiqa":"30 daqiqa"}</p></div><div><b>Reading</b><p>60 daqiqa</p></div><div><b>Writing</b><p>60 daqiqa</p></div><div><b>Speaking</b><p>{track==="CEFR_MULTILEVEL"?"15 daqiqa":"11–14 daqiqa"}</p></div></div><div className="mx-warn"><AlertTriangle size={16}/><span>Imtihon to‘liq savollar banki mavjud bo‘lganda boshlanadi. Listening matni ko‘rsatilmaydi; audio yoki qurilmadagi inglizcha ovoz orqali eshittiriladi.</span></div><button className="lime full" disabled={busy||!userId||(progressLoaded&&variantProgress[track].remaining===0)} onClick={()=>void startExam()}>{busy?<><Loader2 size={16}/> Tekshirilmoqda…</>:progressLoaded&&variantProgress[track].remaining===0?"Barcha variantlar ishlangan":"Imtihonni boshlash"}</button><div className="variant-progress"><div><span>Jami variant / Total variants</span><strong>{variantProgress[track].total||"—"}</strong></div><div><span>Ishlangan / Completed</span><strong>{variantProgress[track].completed}</strong></div><div><span>Qolgan / Remaining</span><strong>{progressLoaded?variantProgress[track].remaining:"…"}</strong></div></div>{variantProgress[track].rows.length>0&&<div className="variant-history"><h3>Ishlangan variantlar / Completed variants</h3>{variantProgress[track].rows.map((row:any)=><button className="variant-history-row" key={row.id} onClick={()=>setSelectedCertificate({...row,track,final_result:row.final_result,certificate_code:row.certificate_code})}><span><b>{(row.variantNumber>0?"Variant "+row.variantNumber:"Oldingi variant")+(row.moduleLabel?" · "+row.moduleLabel:"")+" · "+(row.attemptNumber??1)+"-urinish"}</b><small>{row.completed_at?new Date(row.completed_at).toLocaleDateString():"Sana mavjud emas"}</small></span><span><strong>{row.final_result?.overall_score??"—"}</strong><small>Umumiy natija / Overall score →</small></span></button>)}</div>}{notice&&<div className="notice">{notice}</div>}</div></div>;
 }

 if(isWaiting||isComplete){
  const r=resultData??{};
  return <div className="content narrow full-exam"><button className="back" onClick={onBack}><ArrowLeft size={16}/> Bosh sahifa</button><small className="limeText">LVLUP · EXAM REPORT</small><h1>{isWaiting?"Speaking kutilmoqda":"Imtihon yakunlandi"}</h1><div className="word"><h2>{trackLabel}</h2><div className="exam-result-grid">{[{name:"Listening",score:r.listening_score,level:r.listening_level},{name:"Reading",score:r.reading_score,level:r.reading_level},{name:"Writing",score:r.writing_score,level:r.writing_level},{name:"Speaking",score:r.speaking_score,level:r.speaking_level}].map(item=><div key={item.name}><small>{item.name}</small><strong>{item.score??"—"}{session.track==="CEFR_MULTILEVEL"&&item.score!==undefined?" / 75":""}</strong><span>{item.level??(item.score===undefined?"AI baholashi mavjud emas":session.track==="IELTS"?"IELTS band":"")}</span></div>)}</div><div className="exam-objective-raw"><span>Listening: {r.listening_correct??"—"}/{r.listening_total??(session.track==="CEFR_MULTILEVEL"?35:40)} ta to‘g‘ri</span><span>Reading: {r.reading_correct??"—"}/{r.reading_total??(session.track==="CEFR_MULTILEVEL"?35:40)} ta to‘g‘ri</span></div><div className="exam-overall-result"><small>UMUMIY NATIJA</small><strong>{r.overall_score??"—"}{session.track==="CEFR_MULTILEVEL"?" / 75":""}</strong><span>{r.overall_level??(session.track==="IELTS"?"IELTS overall band":"Daraja aniqlanmadi")}</span></div><p className="sub">IELTS Reading bandlari Academic va General Training uchun alohida, taxminiy jadvallar orqali hisoblanadi; haqiqiy chegara test variantiga qarab biroz o‘zgaradi. CEFR Listening/Reading konvertatsiyasi ham taxminiy (rasmiy CEFR imtihonida Rasch usuli qo‘llanadi). Writing va Speaking AI bahosi; CEFR Speaking /75 natijasi ham simulyator taxminidir. Bu LvlUp simulyatsiyasi, rasmiy sertifikat emas.</p>{r.writing_ai_feedback?.text&&<div className="example"><b>WRITING AI FEEDBACK</b><p style={{whiteSpace:"pre-wrap"}}>{r.writing_ai_feedback.text}</p></div>}{r.speaking_ai_feedback?.text&&<div className="example"><b>SPEAKING AI FEEDBACK</b><p style={{whiteSpace:"pre-wrap"}}>{r.speaking_ai_feedback.text}</p></div>}{isComplete&&<button className="lime full" onClick={()=>setSelectedCertificate({id:session.id,track:session.track,ielts_module:session.ielts_module,question_set_version:session.question_set_version,completed_at:session.completed_at,attemptNumber:Number(session.stage_progress?.attempt_number??1),final_result:r,certificate_code:r.certificate_code??(session as any).certificate_code})}>Sertifikatni ko‘rish · QR-kod</button>}{isWaiting&&<><button className="lime full" disabled={busy} onClick={()=>void startSpeakingLater()}>{busy?"Yuklanmoqda…":"Speaking'ni davom ettirish"}</button><button className="full" disabled={busy} onClick={()=>void cancelExam()}>Imtihonni bekor qilish</button></>}{isComplete&&<button className="full" onClick={()=>{setSession(null);setQuestions([]);setAnswers({});setReport(null);setNotice("");}}>Yangi imtihon</button>}</div>{notice&&<div className="notice">{notice}</div>}</div>;
 }

 if(!isActive)return <div className="content narrow full-exam"><div className="notice">Imtihon holati: {session.status}</div><button onClick={onBack}>Bosh sahifa</button></div>;

 return <div className="content full-exam"><div className="mx-top"><div><small className="limeText">{session.track} · FULL EXAM</small><h1>{trackLabel}</h1></div><div className={"mx-timer"+(seconds<300?" low":"")}><Clock size={16}/>{currentDeadline}</div></div><div className="mx-steps">{STAGES.map((s,i)=><div key={s} className={"mx-step"+(i===stageIndex?" on":i<stageIndex?" done":"")}>{LABELS[s]}</div>)}</div><div className="word"><div className="section-row"><h2>{LABELS[stage]}</h2><small>{stageQuestions.length} topshiriq · {Math.round(duration[stage]/60)} daqiqa</small></div>
 {stage==="listening"&&<div className="mx-warn"><Headphones size={16}/><span>Audio matni ko‘rsatilmaydi. Har bir qism oldidan 20 soniya savollarni ko‘rib chiqing. CEFR audiosi ikki marta, IELTS audiosi bir marta tinglanadi.</span></div>}
 {stage==="writing"&&<div className="mx-warn"><PenLine size={16}/><span>Yozma javoblar avtomatik saqlanadi. Vaqt tugaganda bo‘lim yopiladi.</span></div>}
 {stage==="speaking"&&<div className="mx-warn"><Mic size={16}/><span>{session.track==="IELTS"?"Speaking 3 qismdan iborat. Part 2 uchun 1 daqiqa tayyorgarlik va 2 daqiqagacha uzluksiz javob vaqti ajratiladi.":"Har bir CEFR speaking topshirig‘iga javob yozib, ovozingizni alohida saqlang."} Ovoz yozuvi AI tomonidan bevosita baholanadi; transkript ixtiyoriy yordamchi ma’lumot sifatida saqlanadi.</span></div>}
 {stage==="reading"&&stageQuestions[0]?.metadata?.option_group_title&&<div className="mx-shared-options"><b>{stageQuestions[0].metadata.option_group_title}</b>{(Array.isArray(stageQuestions[0].options)?stageQuestions[0].options:[]).map((option:any,i:number)=>{const value=typeof option==="string"?option:String(option.value??option.id??String.fromCharCode(65+i));const label=typeof option==="string"?option:String(option.label??option.text??option.value??"");return <div key={i}><b>{value}</b><span>{label.replace(/^([A-J])\.\s*/, "")}</span></div>;})}</div>}
 {stageQuestions.map(q=>{
  const opts=Array.isArray(q.options)?q.options:[];
  const selected=answers[q.id];
  const firstInPart=stageQuestions.find(item=>item.part_number===q.part_number)?.id===q.id;
  const firstInPassage=!!q.stimulus&&stageQuestions.find(item=>item.part_number===q.part_number&&item.stimulus===q.stimulus)?.id===q.id;
  const chartData=q.metadata?.chart_data;
  const chartMax=chartData?Math.max(...chartData.series.flatMap((s:any)=>s.values)):0;
  const chartStep=Math.max(1,Math.ceil(chartMax/5));
  const chartAxisMax=chartStep*5;
  const chartY=(value:number)=>235-(value/chartAxisMax)*180;
  const chartX=(index:number)=>160+(index*260)/Math.max(1,(chartData?.years?.length??2)-1);
  return <div className="mx-q" key={q.id}>{stage==="reading"&&firstInPassage&&<div className="mx-passage"><b>{q.metadata?.source_title??("Reading · Passage "+q.part_number)}</b><p>{q.stimulus}</p></div>}{firstInPart&&stage==="listening"&&<><div className="exam-audio-segment"><span>Listening Part {q.part_number} · {q.metadata?.part_title??""}</span><button className="battle-ghost" disabled={startingAudioParts.current.has(q.part_number)||!!listeningPreview&&!(listeningPreview.part===q.part_number&&listeningPreview.seconds<=0&&listeningReadyPart===q.part_number)} onClick={()=>{if(listeningPreview?.part===q.part_number&&listeningPreview.seconds<=0&&listeningReadyPart===q.part_number){const url=preloadedAudioUrls.current[q.part_number];setListeningPreview(null);setListeningReadyPart(null);void playPart(q.part_number,url);}else beginListeningPreview(q.part_number);}}>{listeningPreview?.part===q.part_number?(listeningPreview.seconds>0?<><Clock size={15}/> Savollar bilan tanishing: {listeningPreview.seconds}s</>:listeningReadyPart===q.part_number?<><Play size={15}/> Tinglashni boshlash</>:<><Clock size={15}/> Audio tayyorlanmoqda…</>):<><Play size={15}/> 20 soniya tayyorgarlik · Tinglash ({audioPlays[q.part_number]??0}/{remainingPlays})</>}</button></div>{q.metadata?.part_instructions&&<p className="sub">{q.metadata.part_instructions}</p>}{Array.isArray(q.metadata?.map_layout)&&<div className="listening-map" aria-label="Map plan">{q.metadata.map_layout.map((row:any[],ri:number)=><div className="listening-map-row" key={ri}>{row.map((cell:any,ci:number)=><div className="listening-map-cell" key={ci}>{cell}</div>)}</div>)}</div>}</>}<small>{stage==="speaking"?(q.metadata?.task_label??("SPEAKING · PART "+q.part_number)):stage==="writing"?(q.metadata?.task_label??("WRITING · TASK "+q.part_number)):"PART "+q.part_number+" · QUESTION "+q.sequence_number}</small><b>{q.prompt}</b>{stage==="speaking"&&session.track==="CEFR_MULTILEVEL"&&q.part_number===2&&<CefrCommunityProjectVisual/>}
   {stage==="writing"&&chartData&&<div className="writing-chart"><b>{chartData.title}</b><svg viewBox="0 0 600 290" role="img" aria-label={chartData.title}><line x1="70" y1="235" x2="560" y2="235" stroke="currentColor" opacity=".5"/><line x1="70" y1="35" x2="70" y2="235" stroke="currentColor" opacity=".5"/>{Array.from({length:6},(_,i)=>i*chartStep).map(v=><g key={v}><line x1="65" y1={chartY(v)} x2="560" y2={chartY(v)} stroke="currentColor" opacity=".12"/><text x="52" y={chartY(v)+5} fontSize="11" textAnchor="end" fill="currentColor">{v}{chartData.unit??""}</text></g>)}{chartData.series.map((series:any,si:number)=><g key={series.name}><polyline points={series.values.map((v:number,i:number)=>`${chartX(i)},${chartY(v)}`).join(" ")} fill="none" stroke={["#a5ff32","#65b7ff","#d69bff","#ffb86b"][si%4]} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>{series.values.map((v:number,i:number)=><g key={i}><circle cx={chartX(i)} cy={chartY(v)} r="6" fill={["#a5ff32","#65b7ff","#d69bff","#ffb86b"][si%4]}/><text x={chartX(i)} y={chartY(v)-15} fontSize="12" textAnchor="middle" fill="currentColor">{v}{chartData.unit??""}</text></g>)}</g>)}{chartData.years.map((year:string,i:number)=><text key={year} x={chartX(i)} y="260" fontSize="13" textAnchor="middle" fill="currentColor">{year}</text>)}</svg><div className="writing-chart-legend">{chartData.series.map((series:any,si:number)=><span key={series.name}><i style={{background:["#a5ff32","#65b7ff","#d69bff","#ffb86b"][si%4]}}/>{series.name}</span>)}</div></div>}
   {q.question_type==="writing_task"?<><div className="writing-task-heading"><b>{q.metadata?.task_label??("Writing task "+q.part_number)}</b><span>{q.metadata?.min_words?("Minimum "+q.metadata.min_words+" words"):""}{q.metadata?.max_words?(" · Maximum "+q.metadata.max_words+" words"):""}</span></div><textarea className="mx-textarea" value={String(selected??"")} onChange={e=>changeAnswer(q.id,e.target.value)} placeholder="Javobingizni yozing..."/><small>{countWords(String(selected??""))} so‘z · minimum {q.metadata?.min_words??"—"}{q.metadata?.max_words?(" · maximum "+q.metadata.max_words):""}</small></>
   :q.question_type==="speaking_prompt"?<div className="recorder-panel"><div className="speaking-part-heading"><b>{q.metadata?.task_label??("Speaking · Part "+q.part_number)}</b>{session.track==="IELTS"&&q.part_number===2&&<div className="speaking-prep-timer"><strong>{timeLabel(speakingPart2Seconds)}</strong><span>{speakingPart2Phase==="ready"?"Tayyorgarlikni boshlash":speakingPart2Phase==="prep"?"1 daqiqalik tayyorgarlik":speakingPart2Phase==="answer"?"2 daqiqagacha javob":"Javob vaqti tugadi"}</span>{speakingPart2Phase==="ready"&&<button className="battle-ghost" onClick={()=>void requestSpeakingTimer(session.id,session.track,q.id,"start")}>1 daqiqani boshlash</button>}</div>}</div>{session.track==="CEFR_MULTILEVEL"&&q.part_number===1&&<div className="cefr-picture-pair"><div className="cefr-picture-card"><span>PICTURE A</span><svg viewBox="0 0 320 190" role="img" aria-label="Student studying in a library"><rect x="8" y="8" width="304" height="174" rx="14" fill="#1b2740"/><rect x="25" y="24" width="85" height="105" rx="5" fill="#314867"/><rect x="35" y="35" width="65" height="8" rx="2" fill="#f2c66d"/><rect x="35" y="52" width="65" height="8" rx="2" fill="#83c8ba"/><rect x="35" y="69" width="65" height="8" rx="2" fill="#df9d85"/><rect x="35" y="86" width="65" height="8" rx="2" fill="#a9a0e8"/><path d="M135 139h145" stroke="#c58d60" strokeWidth="10" strokeLinecap="round"/><path d="M156 139v30m104-30v30" stroke="#c58d60" strokeWidth="7"/><circle cx="206" cy="62" r="18" fill="#d9a77c"/><path d="M188 61q2-25 31-19l7 19" fill="#273047"/><path d="M184 121q4-42 24-42t24 42" fill="#6a9fc8"/><rect x="191" y="105" width="46" height="24" rx="3" fill="#f1e6c9"/><path d="M195 111h38m-38 7h30" stroke="#a28b6b" strokeWidth="2"/></svg><small>Quiet library study</small></div><div className="cefr-picture-card"><span>PICTURE B</span><svg viewBox="0 0 320 190" role="img" aria-label="Student attending an online lesson at home"><rect x="8" y="8" width="304" height="174" rx="14" fill="#1e3140"/><rect x="30" y="25" width="110" height="78" rx="6" fill="#375b70"/><path d="M42 91l26-27 17 14 17-23 27 36" fill="none" stroke="#9bd5c4" strokeWidth="5"/><path d="M26 137h270" stroke="#c58d60" strokeWidth="10" strokeLinecap="round"/><path d="M54 137v30m225-30v30" stroke="#c58d60" strokeWidth="7"/><circle cx="197" cy="61" r="18" fill="#d9a77c"/><path d="M179 60q2-25 31-19l7 19" fill="#273047"/><path d="M173 121q4-42 24-42t24 42" fill="#83b6a7"/><rect x="111" y="99" width="86" height="42" rx="5" fill="#263244" stroke="#9dc8d8" strokeWidth="3"/><rect x="119" y="105" width="70" height="28" rx="2" fill="#83b7c8"/><path d="M145 141h18" stroke="#9dc8d8" strokeWidth="4"/></svg><small>Online lesson at home</small></div></div>}{session.track==="CEFR_MULTILEVEL"&&(q.part_number===2||q.part_number===3)&&<div className="speaking-prep-timer"><strong>{timeLabel(cefrSpeakingTimers[q.id]?.seconds??60)}</strong><span>{cefrSpeakingTimers[q.id]?.phase==="ready"?"1 daqiqalik tayyorgarlik":cefrSpeakingTimers[q.id]?.phase==="prep"?"Tayyorgarlik":cefrSpeakingTimers[q.id]?.phase==="answer"?"2 daqiqagacha javob":"Vaqt tugadi"}</span>{cefrSpeakingTimers[q.id]?.phase==="ready"&&<button className="battle-ghost" onClick={()=>void requestSpeakingTimer(session.id,session.track,q.id,"start")}>Tayyorgarlikni boshlash</button>}</div>}<div className="recorder-controls"><button className={recordingQuestionId===q.id?"recording-button":"record-button"} disabled={busy||recordingStartingQuestionId!==null||(recordingQuestionId!==null&&recordingQuestionId!==q.id)||(session.track==="IELTS"&&q.part_number===2&&speakingPart2Phase!=="answer")||(session.track==="CEFR_MULTILEVEL"&&(q.part_number===2||q.part_number===3)&&cefrSpeakingTimers[q.id]?.phase!=="answer")} onClick={()=>recordingQuestionId===q.id?stopRecording():void startRecording(q.id)}>{recordingStartingQuestionId===q.id?"Mikrofon ulanmoqda…":recordingQuestionId===q.id?<><Square/> To‘xtatish</>:<><Mic/> Ovoz yozish</>}</button>{recordingQuestionId===q.id&&<span>● REC</span>}</div>{previews[q.id]&&<audio controls src={previews[q.id]}/>}<textarea className="mx-textarea" value={transcripts[q.id]??""} onChange={e=>setTranscripts(prev=>({...prev,[q.id]:e.target.value}))} placeholder="Ixtiyoriy: javob transkripti (ovoz yozuvi asosiy baholash manbai)..."/><button className="battle-ghost" disabled={busy||recordingQuestionId===q.id||recordingStartingQuestionId===q.id} onClick={()=>void submitSpeakingAnswer(q)}>Javobni saqlash</button></div>
   :q.question_type==="map_label"?<div className="mx-map-options">{["A","B","C","D","E","F"].map(letter=><button key={letter} className={"mx-opt"+(String(selected??"")===letter?" sel":"")} onClick={()=>changeAnswer(q.id,letter)}>{letter}</button>)}</div>
   :["short_answer","form_completion","note_completion","sentence_completion","summary_completion","table_completion","flow_chart_completion","diagram_label","gap_fill","summary_gap_fill"].includes(q.question_type)?<div className="reading-completion"><input className="mx-input" value={String(selected??"")} onChange={e=>changeAnswer(q.id,e.target.value)} placeholder={q.metadata?.word_limit??"Javobingiz..."}/>{q.metadata?.word_limit&&<small>{q.metadata.word_limit}</small>}</div>
   :q.question_type==="matching"&&q.metadata?.option_group_title?<div className="mx-map-options">{opts.map((option:any,i:number)=>{const value=typeof option==="string"?option:String(option.value??option.id??String.fromCharCode(65+i));return <button key={i} className={"mx-opt"+(String(selected??"")===value?" sel":"")} onClick={()=>changeAnswer(q.id,value)}>{value}</button>;})}</div>:["true_false_not_given","yes_no_not_given","matching","matching_headings","matching_information","matching_features","matching_sentence_endings","matching_people","matching_statements"].includes(q.question_type)?<div className="reading-match-options">{opts.map((option:any,i:number)=>{const value=typeof option==="string"?option:String(option.value??option.id??String.fromCharCode(65+i));const label=typeof option==="string"?option:String(option.label??option.text??option.value??"");return <button key={i} className={"mx-opt"+(String(selected??"")===value?" sel":"")} onClick={()=>changeAnswer(q.id,value)}>{label}</button>;})}{!opts.length&&<input className="mx-input" value={String(selected??"")} onChange={e=>changeAnswer(q.id,e.target.value)} placeholder="Javobingiz..."/>}</div>
   :q.question_type==="multi_select"?<div>{opts.map((option:any,i:number)=>{const value=typeof option==="string"?String.fromCharCode(65+i):String(option.value??option.id??String.fromCharCode(65+i));const label=typeof option==="string"?option:String(option.label??option.text??option.value??"");const current=Array.isArray(selected)?selected:[];return <button key={i} className={"mx-opt"+(current.includes(value)?" sel":"")} onClick={()=>changeAnswer(q.id,current.includes(value)?current.filter((v:string)=>v!==value):[...current,value])}>{current.includes(value)?"☑":"☐"} {value}. {label}</button>;})}</div>
   :<div>{opts.map((option:any,i:number)=>{const value=typeof option==="string"?String.fromCharCode(65+i):String(option.value??option.id??String.fromCharCode(65+i));const label=typeof option==="string"?option:String(option.label??option.text??option.value??"");return <button key={i} className={"mx-opt"+(String(selected??"")===value?" sel":"")} onClick={()=>changeAnswer(q.id,value)}>{value+". "+label}</button>;})}{opts.length===0&&<input className="mx-input" value={String(selected??"")} onChange={e=>changeAnswer(q.id,e.target.value)} placeholder="Javobingiz..."/>}</div>}
  </div>;
 })}
 <div className="mx-actions">{stage==="writing"?<><button className="lime" disabled={busy} onClick={()=>void advanceStage(false)}>{busy?"Saqlanmoqda…":"Speaking'ni hozir boshlash"}</button><button disabled={busy} onClick={()=>void advanceStage(true)}>Speaking'ni keyinroq topshirish</button></>:<button className="lime" disabled={busy} onClick={()=>void advanceStage(false)}>{busy?"Saqlanmoqda…":stage==="speaking"?"Imtihonni yakunlash":"Keyingi bo‘lim"}</button>}{seconds===0&&<button disabled={busy} onClick={()=>void cancelExam()}>Vaqti tugagan urinishni bekor qilish</button>}</div>
 {notice&&<div className="notice">{notice}</div>}
 </div></div>;
}