import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const concatBytes=(chunks:Uint8Array[])=>{
 const total=chunks.reduce((sum,chunk)=>sum+chunk.length,0);
 const output=new Uint8Array(total);
 let offset=0;
 for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.length;}
 return output;
};
const base64ToBytes=(base64:string)=>{
 const binary=atob(base64);
 const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
};
const extractWavPcm=(wav:Uint8Array)=>{
 const tag=(offset:number)=>String.fromCharCode(...wav.subarray(offset,offset+4));
 if(tag(0)!=="RIFF"||tag(8)!=="WAVE")throw new Error("TTS_WAV_HEADER_INVALID");
 let format=0,channels=0,sampleRate=0,bitsPerSample=0;
 let pcm:Uint8Array|null=null;
 for(let offset=12;offset+8<=wav.length;){
  const chunkId=tag(offset);
  const chunkSize=new DataView(wav.buffer,wav.byteOffset+offset+4,4).getUint32(0,true);
  const dataStart=offset+8;
  if(dataStart+chunkSize>wav.length)throw new Error("TTS_WAV_CHUNK_INVALID");
  if(chunkId==="fmt "){
   const view=new DataView(wav.buffer,wav.byteOffset+dataStart,chunkSize);
   format=view.getUint16(0,true);
   channels=view.getUint16(2,true);
   sampleRate=view.getUint32(4,true);
   bitsPerSample=view.getUint16(14,true);
  }else if(chunkId==="data"){
   pcm=wav.subarray(dataStart,dataStart+chunkSize);
  }
  offset=dataStart+chunkSize+(chunkSize%2);
 }
 if(format!==1||channels!==1||sampleRate!==24000||bitsPerSample!==16||!pcm)throw new Error("TTS_WAV_FORMAT_UNSUPPORTED");
 return pcm;
};
const buildWav=(pcm:Uint8Array)=>{
 const header=new Uint8Array(44);
 const view=new DataView(header.buffer);
 const encoder=new TextEncoder();
 header.set(encoder.encode("RIFF"),0);
 view.setUint32(4,36+pcm.length,true);
 header.set(encoder.encode("WAVE"),8);
 header.set(encoder.encode("fmt "),12);
 view.setUint32(16,16,true);
 view.setUint16(20,1,true);
 view.setUint16(22,1,true);
 view.setUint32(24,24000,true);
 view.setUint32(28,48000,true);
 view.setUint16(32,2,true);
 view.setUint16(34,16,true);
 header.set(encoder.encode("data"),36);
 view.setUint32(40,pcm.length,true);
 return concatBytes([header,pcm]);
};
const requestTts=async(apiKey:string,parts:any[],speechConfig:any)=>{
 const content=parts.map((part:any)=>({
  type:"text",
  text:String(part.text??""),
  ...(part.speechMetadata?{
   annotations:[{
    type:"speech_metadata",
    ...(part.speechMetadata.speaker?{speaker:part.speechMetadata.speaker}:{}),
    ...(part.speechMetadata.style?{style:part.speechMetadata.style}:{})
   }]
  }:{})
 }));
 const response=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{
  method:"POST",
  headers:{"x-goog-api-key":apiKey,"Content-Type":"application/json"},
  body:JSON.stringify({
   model:"gemini-3.8-flash-tts",
   input:[{type:"user_input",content}],
   response_format:{type:"audio"},
   generation_config:{speech_config:speechConfig}
  })
 });
 if(!response.ok){
  const detail=(await response.text()).slice(0,500);
  throw new Error("TTS_PROVIDER_"+response.status+":"+detail);
 }
 const result=await response.json();
 const audioParts=(result.steps??[]).flatMap((step:any)=>step.content??[]).filter((part:any)=>part.type==="audio"&&typeof part.data==="string");
 const base64=audioParts.at(-1)?.data??result.output_audio?.data;
 if(typeof base64!=="string"||!base64)throw new Error("TTS_AUDIO_EMPTY");
 return base64ToBytes(base64);
};

const stages=["listening","reading","writing","speaking"] as const;
const durationSeconds=(track:string,module:string|null,stage:string)=>{
 const minutes:Record<string,number>=track==="CEFR_MULTILEVEL"
  ?{listening:45,reading:60,writing:60,speaking:15}
  :{listening:30,reading:60,writing:60,speaking:14};
 return (minutes[stage]??0)*60;
};
const elapsedSeconds=(startedAt:string|null)=>startedAt?Math.max(0,Math.floor((Date.now()-new Date(startedAt).getTime())/1000)):0;
const remainingFor=(session:any,stage:string)=>session.current_stage===stage&&session.stage_deadline?Math.max(0,Math.floor((new Date(session.stage_deadline).getTime()-Date.now())/1000)):Math.max(0,durationSeconds(session.track,session.ielts_module,stage)-elapsedSeconds(session.stage_progress?.[stage]?.startedAt??null));
const safeMetadata=(value:any):any=>{
 if(Array.isArray(value))return value.map(safeMetadata);
 if(value&&typeof value==="object"){
  const out:any={};
  for(const [key,item] of Object.entries(value)){
   if(/transcript|script|audio.?turns|dialogue|answer.?key|correct.?answer|solution|scoring.?rubric/i.test(key))continue;
   out[key]=safeMetadata(item);
  }
  return out;
 }
 return value;
};
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");
 if(!token)return json({error:"Authentication required"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!key)return json({error:"Server configuration incomplete"},500);
 const auth=createClient(url,anon,{auth:{persistSession:false}});
 const {data:{user},error:authError}=await auth.auth.getUser(token);
 if(authError||!user)return json({error:"Invalid session"},401);
 let input:any;try{input=await req.json()}catch{return json({error:"Invalid JSON"},400)}
 const db=createClient(url,key,{auth:{persistSession:false}});
 if(input.action==="create_session"){
  const track=input.track,module=track==="IELTS"?input.module:null;
  if(!["IELTS","CEFR_MULTILEVEL"].includes(track)||(track==="IELTS"&&!["ACADEMIC","GENERAL_TRAINING"].includes(module))||(track==="CEFR_MULTILEVEL"&&input.module))return json({error:"Invalid exam format"},400);
  let setQuery=db.from("exam_question_sets").select("id,track,ielts_module,level,version,title").eq("track",track).eq("status","published").order("version",{ascending:false}).limit(50); if(track==="IELTS")setQuery=setQuery.eq("ielts_module",module);else setQuery=setQuery.is("ielts_module",null); const {data:sets,error}=await setQuery;
  if(error)return json({error:"Exam bank lookup failed"},500);
  let chosen:any=null;
  for(const set of sets??[]){
   const {data:counts}=await db.from("exam_questions").select("stage").eq("set_id",set.id);
   const present=new Set((counts??[]).map((q:any)=>q.stage));
   if(stages.every(s=>present.has(s))){chosen=set;break}
  }
  if(!chosen)return json({error:"Bu imtihon formati uchun hali to‘liq nashr qilingan savollar to‘plami yo‘q."},409);
  const scheduled=input.speakingScheduledAt?new Date(input.speakingScheduledAt):null;
  if(input.speakingScheduledAt&&(!scheduled||Number.isNaN(scheduled.getTime())||scheduled.getTime()<=Date.now()))return json({error:"Speaking uchun kelajakdagi sana va vaqtni kiriting."},400);
  const now=new Date().toISOString();
  const progress=Object.fromEntries(stages.map((s,i)=>[s,{status:i===0?"active":"locked",remainingSeconds:durationSeconds(track,module,s),startedAt:i===0?now:null,completedAt:null}]));
  const {data:session,error:insertError}=await db.from("exam_mode_sessions").insert({user_id:user.id,track,ielts_module:module,status:"in_progress",current_stage:"listening",speaking_scheduled_at:scheduled?.toISOString()??null,stage_progress:progress,stage_started_at:now,stage_deadline:new Date(Date.now()+durationSeconds(track,module,"listening")*1000).toISOString(),started_at:now,updated_at:now}).select("id,track,ielts_module,status,current_stage,speaking_scheduled_at,stage_progress,stage_deadline,created_at").single();
  if(insertError)return json({error:"Could not create exam session"},500);
  const {error:assignError}=await db.from("exam_session_forms").insert({session_id:session.id,set_id:chosen.id});
  if(assignError){await db.from("exam_mode_sessions").delete().eq("id",session.id);return json({error:"Could not assign exam paper"},500)}
  return json({session,paperTitle:chosen.title,level:chosen.level});
 }
 if(!input.sessionId)return json({error:"sessionId is required"},400);
 const {data:session,error:sessionError}=await db.from("exam_mode_sessions").select("id,user_id,status,current_stage,track,ielts_module,stage_progress,speaking_scheduled_at,stage_deadline").eq("id",input.sessionId).eq("user_id",user.id).maybeSingle();
 if(sessionError)return json({error:"Could not load session"},500);
 if(!session||!["in_progress","awaiting_speaking"].includes(session.status))return json({error:"Session is not active"},403);
 const {data:form,error:formError}=await db.from("exam_session_forms").select("set_id,exam_question_sets!inner(status,track,ielts_module)").eq("session_id",session.id).maybeSingle();
 if(formError||!form||form.exam_question_sets.status!=="published"||form.exam_question_sets.track!==session.track||form.exam_question_sets.ielts_module!==session.ielts_module)return json({error:"Published exam form not assigned"},409);
 if(input.action==="play_listening_part"){
  const part=Number(input.partNumber);
  if(session.status!=="in_progress"||session.current_stage!=="listening")return json({error:"Listening section is not active"},403);
  if(!Number.isInteger(part)||part<1||part>6)return json({error:"Invalid listening part"},400);
  const currentPart=Number(session.stage_progress?.listening?.current_part??1);
  if(part!==currentPart)return json({error:"Only the current Listening part can be opened"},403);
  if(!session.stage_deadline||Date.now()>=new Date(session.stage_deadline).getTime())return json({error:"Listening section time expired"},409);
  const playLimit=session.track==="CEFR_MULTILEVEL"?2:1;
  const played=Number(session.stage_progress?.listening?.audio_plays?.[String(part)]??0);
  if(played>=playLimit)return json({error:"Listening play limit reached"},409);
  const {data:partQuestion,error:partQuestionError}=await db.from("exam_questions").select("id").eq("set_id",form.set_id).eq("stage","listening").eq("part_number",part).limit(1).maybeSingle();
  if(partQuestionError)return json({error:"Listening part lookup failed"},500);
  if(!partQuestion)return json({error:"Listening part not found"},404);

  const bucket=db.storage.from("exam-listening-audio");
  const objectPath=`${form.set_id}/part-${part}.wav`;
  const {data:cachedSigned}=await bucket.createSignedUrl(objectPath,3600);
  if(cachedSigned?.signedUrl)return json({audioUrl:cachedSigned.signedUrl,mimeType:"audio/wav",cached:true});

  const {data:script,error:scriptError}=await db.from("exam_listening_scripts").select("audio_turns").eq("set_id",form.set_id).eq("part_number",part).maybeSingle();
  if(scriptError)return json({error:"Listening audio source unavailable"},500);
  const turns=Array.isArray(script?.audio_turns)?script.audio_turns:[];
  if(!turns.length)return json({error:"Listening audio source is empty"},404);
  const cleanTurns=turns.map((turn:any)=>({speaker:String(turn?.speaker??"Narrator"),text:String(turn?.text??"").trim()})).filter((turn:any)=>turn.text.length>0);
  const totalChars=cleanTurns.reduce((sum:number,turn:any)=>sum+turn.text.length,0);
  if(!cleanTurns.length||totalChars>16000)return json({error:"Listening script length is invalid"},413);

  const uniqueSpeakers=[...new Set(cleanTurns.map((turn:any)=>turn.speaker))] as string[];
  const apiKey=Deno.env.get("GEMINI_API_KEY_3")||Deno.env.get("GEMINI_API_KEY_4");
  if(!apiKey)return json({error:"Listening audio generation is not configured"},503);
  let audioBytes:Uint8Array;

  try{
   if(uniqueSpeakers.length>2){
    const voices=["Kore","Puck","Charon","Aoede","Despina","Laomedeia"];
    const voiceBySpeaker=new Map<string,string>();
    uniqueSpeakers.forEach((speaker,index)=>voiceBySpeaker.set(speaker,voices[index%voices.length]));
    const pcmChunks:Uint8Array[]=[];
    for(let index=0;index<cleanTurns.length;index++){
     const clip=await requestTts(apiKey,[{
      text:cleanTurns[index].text,
      speechMetadata:{style:"Natural British English accent, distinct clear exam dialogue, measured pace, realistic delivery, maintain a consistent speaker identity and do not announce the speaker name."}
     }],[{voice:voiceBySpeaker.get(cleanTurns[index].speaker)??voices[index%voices.length]}]);
     pcmChunks.push(extractWavPcm(clip));
     if(index<cleanTurns.length-1)pcmChunks.push(new Uint8Array(24000*2*0.35));
    }
    audioBytes=buildWav(concatBytes(pcmChunks));
   }else{
    const legacyIeltsPart3=session.track==="IELTS"&&part===3;
    const legacyCefrPart5=session.track==="CEFR_MULTILEVEL"&&part===5;
    if(uniqueSpeakers.length>2&&!legacyIeltsPart3&&!legacyCefrPart5)return json({error:"Listening script has an unsupported speaker layout"},500);
    const multiSpeaker=uniqueSpeakers.length>1;
    const speakerMap=new Map<string,string>();
    uniqueSpeakers.forEach((speaker,index)=>speakerMap.set(speaker,index===0?"Voice1":"Voice2"));
    const content=cleanTurns.map((turn:any,index:number)=>{
     const mappedSpeaker=legacyIeltsPart3
      ?(turn.speaker==="Tutor"?"Voice1":"Voice2")
      :legacyCefrPart5
       ?(index%2===0?"Voice1":"Voice2")
       :speakerMap.get(turn.speaker);
     return {
      text:turn.text,
      speechMetadata:{
       ...(multiSpeaker?{speaker:mappedSpeaker}:{}),
       style:"Natural British English accent, clear neutral exam conversation, measured pace, realistic pauses, do not announce speaker names."
      }
     };
    });
    const speechConfig=multiSpeaker
     ?{speakers:[
       {speaker:"Voice1",voice:"Kore"},
       {speaker:"Voice2",voice:"Puck"}
      ]}
     :[{voice:"Kore"}];
    audioBytes=await requestTts(apiKey,content,speechConfig);
   }
  }catch(error){
   return json({error:"Listening audio generation failed",detail:String((error as Error)?.message??"TTS_ERROR")},502);
  }
  const {error:uploadError}=await bucket.upload(objectPath,audioBytes,{contentType:"audio/wav",upsert:true,cacheControl:"31536000"});
  if(uploadError)return json({error:"Could not cache generated listening audio"},500);
  const {data:signed,error:signedError}=await bucket.createSignedUrl(objectPath,3600);
  if(signedError||!signed?.signedUrl)return json({error:"Could not create secure audio link"},500);
  return json({audioUrl:signed.signedUrl,mimeType:"audio/wav",cached:false});
 }
 if(input.action==="save_response"){
  if(!input.questionId||input.response===undefined)return json({error:"questionId and response required"},400);
  const responseBytes=new TextEncoder().encode(JSON.stringify(input.response)).length;
  if(responseBytes>12000)return json({error:"Javob hajmi 12 KB dan oshmasligi kerak"},413);
  if(!["string","number","boolean","object"].includes(typeof input.response)||input.response===null)return json({error:"Invalid response format"},400);
  if(remainingFor(session,session.current_stage)<=0)return json({error:"Bo‘lim vaqti tugagan. Javoblar saqlash oynasi yopildi."},409);
  const {data:q}=await db.from("exam_questions").select("id,stage").eq("id",input.questionId).eq("set_id",form.set_id).maybeSingle();
  if(!q||q.stage!==session.current_stage)return json({error:"Question does not belong to active section"},403);
  const {error}=await db.from("exam_responses").upsert({session_id:session.id,question_id:q.id,user_id:user.id,response:input.response,saved_at:new Date().toISOString()},{onConflict:"session_id,question_id"});
  if(error)return json({error:"Response save failed"},500);
  return json({saved:true});
 }
 if(input.action==="complete_stage"){
  const stage=session.current_stage,idx=stages.indexOf(stage);
  if(stage==="speaking")return json({error:"Speaking must be assessed before final completion"},409);
  if(remainingFor(session,stage)<=0)return json({error:"Bo‘lim vaqti tugagan."},409);
  const {data:questions}=await db.from("exam_questions").select("id,question_type").eq("set_id",form.set_id).eq("stage",stage);
  const {data:answers}=await db.from("exam_responses").select("question_id").eq("session_id",session.id).eq("user_id",user.id);
  const answered=new Set((answers??[]).map((a:any)=>a.question_id));
  const missing=(questions??[]).filter((q:any)=>!answered.has(q.id));
  if(missing.length)return json({error:"Barcha savollarga javob berilmagan",missing:missing.length},409);
  const now=new Date().toISOString(),next=stages[idx+1];
  const progress={...(session.stage_progress??{}),[stage]:{...(session.stage_progress?.[stage]??{}),status:"completed",completedAt:now},[next]:{...(session.stage_progress?.[next]??{}),status:"active",startedAt:now}};
  const status=next==="speaking"?"awaiting_speaking":"in_progress";
  const {error}=await db.from("exam_mode_sessions").update({current_stage:next,status,stage_progress:progress,updated_at:now}).eq("id",session.id).eq("user_id",user.id);
  if(error)return json({error:"Could not advance exam"},500);
  return json({completedStage:stage,nextStage:next,status});
 }
 if(input.action==="open_stage"){
  const stage=input.stage??session.current_stage;
  if(stage!==session.current_stage||!stages.includes(stage))return json({error:"Only the active section can be opened"},403);
  if(stage==="speaking"&&session.speaking_scheduled_at&&new Date(session.speaking_scheduled_at).getTime()>Date.now())return json({error:"Speaking belgilangan vaqtdan oldin ochilmaydi",availableAt:session.speaking_scheduled_at},403);
  const {data:rows,error}=await db.from("exam_questions").select("id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata").eq("set_id",form.set_id).eq("stage",stage).order("sequence_number");
  if(error)return json({error:"Question load failed"},500);
  const stageRows=stage==="listening"?(rows??[]).filter((q:any)=>q.part_number===Number(session.stage_progress?.listening?.current_part??1)):(rows??[]);
  const {data:responses}=await db.from("exam_responses").select("question_id,response,saved_at").eq("session_id",session.id).eq("user_id",user.id);
  const questionIds=new Set(stageRows.map((q:any)=>q.id));
  const visibleQuestions=stageRows.map((q:any)=>({...q,
   stimulus:stage==="listening"?null:q.stimulus,
   metadata:safeMetadata(q.metadata)
  }));
  const visibleResponses=(responses??[]).filter((r:any)=>questionIds.has(r.question_id));
  return json({sessionId:session.id,stage,remainingSeconds:remainingFor(session,stage),questions:visibleQuestions,savedResponses:visibleResponses});
 }
 return json({error:"Unknown action"},400);
});