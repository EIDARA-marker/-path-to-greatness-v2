import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import coreGrammar from "./data/coreGrammarTopics.json";
import BattleRankRewards from "./BattleRankRewards";
import PlayerAvatar,{prettyItem,usePlayerLevels} from "./PlayerAvatar";
import {Swords,Users,Clock,Lock,Globe,MessageCircle,CheckCircle2,Play,RefreshCw,Send, Trophy,ChevronRight} from "lucide-react";

type Mode="vocabulary"|"grammar";
type BattleFormat="rush"|"endurance";
const asRows=(value:any)=>Array.isArray(value)?value:value?[value]:[];

export default function Battle(){
  const client=supabaseClient;
  const [user,setUser]=useState<any>(null);
  const [units,setUnits]=useState<any[]>([]);
  const [topics,setTopics]=useState<any[]>([]);
  const [lobby,setLobby]=useState<any[]>([]);
  const [roomId,setRoomId]=useState<string|null>(null);
  const [room,setRoom]=useState<any>(null);
  const [players,setPlayers]=useState<any[]>([]);
  const [profiles,setProfiles]=useState<Record<string,any>>({});
  const levels=usePlayerLevels(Object.keys(profiles));
  const [messages,setMessages]=useState<any[]>([]);
  const [ratings,setRatings]=useState<any[]>([]);
  const [mode,setMode]=useState<Mode>("vocabulary");
  const [battleFormat,setBattleFormat]=useState<BattleFormat>("rush");
  const [season,setSeason]=useState<any>(null);
  const [leaderboard,setLeaderboard]=useState<any[]>([]);
  const [leaderboardScope,setLeaderboardScope]=useState("vocabulary_rush");
  const [visibility,setVisibility]=useState("public");
  const [selectedUnitIds,setSelectedUnitIds]=useState<string[]>([]);
  const [selectedTopicIds,setSelectedTopicIds]=useState<string[]>([]);
  const [topicLevel,setTopicLevel]=useState("A1");
  const [questionCount,setQuestionCount]=useState(5);
  const [timeLimit,setTimeLimit]=useState(300);
  const [maxPlayers,setMaxPlayers]=useState(2);
  const [roomCode,setRoomCode]=useState("");
  const [chatText,setChatText]=useState("");
  const [questionOrder,setQuestionOrder]=useState(1);
  const [question,setQuestion]=useState<any>(null);
  const [prefetched,setPrefetched]=useState<{order:number;question:any}|null>(null);
  const viewRef=useRef<PromiseLike<unknown>|null>(null);
  const [answer,setAnswer]=useState("");
  const [answerResult,setAnswerResult]=useState<any>(null);
  const [done,setDone]=useState(false);
  const [remaining,setRemaining]=useState(0);
  const [restoredRoomId,setRestoredRoomId]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [aiQuestions,setAiQuestions]=useState(true);
  const [aiStatus,setAiStatus]=useState("");

  const isHost=!!user&&room?.host_id===user.id;
  const myPlayer=players.find(p=>p.user_id===user?.id);
  const allReady=players.length>=2&&players.every(p=>p.ready);
  const allFinished=players.length>=2&&players.every(p=>!!p.finished_at);
  const visibleTopics=useMemo(()=>topics.filter(t=>t.cefr_level===topicLevel),[topics,topicLevel]);
  const availableGrammarQuestions=useMemo(()=>selectedTopicIds.reduce((total,id)=>{
    const topic=topics.find(t=>String(t.id)===id);
    const local=(coreGrammar as any).topics.find((t:any)=>t.title===topic?.title);
    return total+(local?.quiz?.length??0);
  },0),[selectedTopicIds,topics]);
  const requiredGrammarQuestions=questionCount;
  const enoughGrammarQuestions=mode==="vocabulary"||availableGrammarQuestions>=requiredGrammarQuestions;
  const canCreateRoom=enoughGrammarQuestions&&(mode==="grammar"?selectedTopicIds.length>0:selectedUnitIds.length>0);

  const loadLobby=useCallback(async()=>{
    if(!client||!user)return;
    const {data,error}=await client.from("battle_rooms")
      .select("id,room_code,mode,battle_format,question_count,time_limit_seconds,max_players,created_at,host_id")
      .eq("status","waiting").eq("visibility","public").order("created_at",{ascending:false}).limit(20);
    if(!error)setLobby(data??[]);
  },[client,user]);

  const loadRoom=useCallback(async()=>{
    if(!client||!roomId||!user)return;
    const {data:roomData,error:roomError}=await client.from("battle_rooms").select("*").eq("id",roomId).single();
    if(roomError){setNotice("Xona ma’lumotlarini yuklab bo‘lmadi.");return;}
    const [{data:playerData},{data:chatData}] = await Promise.all([
      client.from("battle_room_players").select("*").eq("room_id",roomId).order("joined_at"),
      client.from("battle_chat_messages").select("*").eq("room_id",roomId).order("created_at",{ascending:false}).limit(60)
    ]);
    const ids=(playerData??[]).map((p:any)=>p.user_id);
    const {data:profileData}=ids.length?await client.from("profiles").select("id,username,display_name,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id").in("id",ids):{data:[]};
    const profileMap=Object.fromEntries((profileData??[]).map((p:any)=>[p.id,p]));
    setRoom(roomData);setPlayers(playerData??[]);setMessages([...(chatData??[])].reverse());setProfiles(profileMap);
    const {data:ratingData}=await client.from("battle_season_ratings").select("rating_scope,rating,wins,losses,draws").eq("season_id",roomData.season_id).eq("user_id",user.id);
    setRatings(ratingData??[]);
    if(roomData.season_id){
      const {data:rankRows}=await client.from("battle_season_ratings").select("user_id,rating_scope,rating,wins,losses,draws").eq("season_id",roomData.season_id).order("rating",{ascending:false}).limit(500);
      const rankIds=[...new Set((rankRows??[]).map((row:any)=>row.user_id))];
      const {data:rankProfiles}=rankIds.length?await client.from("profiles").select("id,username,display_name,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id").in("id",rankIds):{data:[]};
      const rankMap=Object.fromEntries((rankProfiles??[]).map((p:any)=>[p.id,p]));
      setLeaderboard((rankRows??[]).map((row:any)=>({...row,profile:rankMap[row.user_id]})));
    }
  },[client,roomId,user]);

  useEffect(()=>{
    if(!client)return;
    let active=true;
    (async()=>{
      const {data:{user:current}}=await client.auth.getUser();
      if(!active)return;
      setUser(current??null);
      if(!current){setNotice("Jangda qatnashish uchun avval tizimga kiring.");return;}
      const [{data:unitData},{data:topicData},{data:initialRatings}]=await Promise.all([
        client.from("vocab_units").select("id,title,cefr_level,unit_number,book_source").eq("is_published",true).order("unit_number"),
        client.from("grammar_topics").select("id,title,cefr_level").eq("is_published",true).order("sort_order"),
        client.from("battle_season_ratings").select("rating_scope,rating,wins,losses,draws").eq("user_id",current.id)
      ]);
      if(!active)return;
      setUnits(unitData??[]);setTopics(topicData??[]);setRatings(initialRatings??[]);
      if(unitData?.length)setSelectedUnitIds([String(unitData[0].id)]);
      if(topicData?.length)setSelectedTopicIds(topicData.filter((t:any)=>t.cefr_level==="A1").slice(0,2).map((t:any)=>String(t.id)));
      const {data:members,error:membersError}=await client.from("battle_room_players").select("room_id").eq("user_id",current.id).order("joined_at",{ascending:false}).limit(20);
      if(membersError)console.warn("Battle active room lookup failed:",membersError);
      const roomIds=[...new Set((members??[]).map((row:any)=>String(row.room_id)).filter(Boolean))];
      if(roomIds.length){
        const {data:activeRooms,error:roomsError}=await client.from("battle_rooms").select("id,room_code").in("id",roomIds).in("status",["waiting","in_progress"]).order("created_at",{ascending:false}).limit(1);
        if(roomsError)console.warn("Battle reconnect lookup failed:",roomsError);
        else if(activeRooms?.[0]&&active){
          setRoomId(String(activeRooms[0].id));
          setRoomCode(String(activeRooms[0].room_code??""));
          setRestoredRoomId(null);
          setRoom(null);
          setQuestion(null);
          setAnswerResult(null);
          setPrefetched(null);
          setDone(false);
          setQuestionOrder(1);
        }
      }
    })();
    return()=>{active=false};
  },[client]);

  useEffect(()=>{
    if(!client||!user)return;
    let active=true;
    (async()=>{
      const now=new Date().toISOString();
      const {data:seasonRow}=await client.from("battle_seasons").select("id,season_code,starts_at,ends_at").lte("starts_at",now).gt("ends_at",now).maybeSingle();
      if(!active||!seasonRow)return;
      setSeason(seasonRow);
      const [{data:ratingRows},{data:myRows}]=await Promise.all([
        client.from("battle_season_ratings").select("user_id,rating_scope,rating,wins,losses,draws").eq("season_id",seasonRow.id).order("rating",{ascending:false}).limit(500),
        client.from("battle_season_ratings").select("rating_scope,rating,wins,losses,draws").eq("season_id",seasonRow.id).eq("user_id",user.id)
      ]);
      if(!active)return;
      setRatings(myRows??[]);
      const ids=[...new Set((ratingRows??[]).map((row:any)=>row.user_id))];
      const {data:profileRows}=ids.length?await client.from("profiles").select("id,username,display_name,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id").in("id",ids):{data:[]};
      const map=Object.fromEntries((profileRows??[]).map((p:any)=>[p.id,p]));
      setLeaderboard((ratingRows??[]).map((row:any)=>({...row,profile:map[row.user_id]})));
    })();
    return()=>{active=false};
  },[client,user]);
  useEffect(()=>{setLeaderboardScope(mode+"_"+battleFormat);},[mode,battleFormat]);
  useEffect(()=>{void loadLobby();const timer=setInterval(()=>void loadLobby(),7000);return()=>clearInterval(timer);},[loadLobby]);

  useEffect(()=>{
    if(!roomId||!client)return;
    void loadRoom();
    const channel=client.channel("battle-room-"+roomId)
      .on("postgres_changes",{event:"*",schema:"public",table:"battle_rooms",filter:"id=eq."+roomId},()=>void loadRoom())
      .on("postgres_changes",{event:"*",schema:"public",table:"battle_room_players",filter:"room_id=eq."+roomId},()=>void loadRoom())
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"battle_chat_messages",filter:"room_id=eq."+roomId},()=>void loadRoom())
      .subscribe();
    return()=>{void client.removeChannel(channel)};
  },[roomId,client,loadRoom]);

  useEffect(()=>{
    if(room?.status!=="in_progress"||!room.started_at)return;
    const update=()=>setRemaining(Math.max(0,Math.ceil((new Date(room.started_at).getTime()+room.time_limit_seconds*1000-Date.now())/1000)));
    update();const timer=setInterval(update,1000);return()=>clearInterval(timer);
  },[room?.status,room?.started_at,room?.time_limit_seconds]);

  const peekQuestion=useCallback(async(order:number)=>{
    if(!client||!roomId||order<1)return;
    const count=Number(room?.question_count??0);
    if(count&&order>count)return;
    const {data,error}=await client.rpc("battle_peek_question",{p_room_id:roomId,p_question_order:order});
    if(error)return;
    const row=asRows(data)[0]??null;
    if(row)setPrefetched({order,question:row});
  },[client,roomId,room?.question_count]);

  const showQuestion=useCallback((row:any,order:number)=>{
    setQuestion(row);setAnswer("");setAnswerResult(null);
    viewRef.current=client&&roomId?client.rpc("battle_get_question",{p_room_id:roomId,p_question_order:order}):null;
    void peekQuestion(order+1);
  },[client,roomId,peekQuestion]);

  const loadQuestion=useCallback(async(order:number)=>{
    if(!client||!roomId||!room)return;
    if(order>room.question_count){setDone(true);return;}
    if(prefetched&&prefetched.order===order){showQuestion(prefetched.question,order);setPrefetched(null);return;}
    setBusy(true);
    const {data,error}=await client.rpc("battle_get_question",{p_room_id:roomId,p_question_order:order});
    setBusy(false);
    if(error){setNotice(error.message||"Savolni yuklab bo‘lmadi.");return;}
    showQuestion(asRows(data)[0]??null,order);
  },[client,roomId,room,prefetched,showQuestion]);

  useEffect(()=>{
    if(!client||!roomId||!user||room?.status!=="in_progress"||restoredRoomId===roomId)return;
    let active=true;
    (async()=>{
      const {count}=await client.from("battle_answers").select("id",{count:"exact",head:true}).eq("room_id",roomId).eq("user_id",user.id);
      if(!active)return;
      const next=(count??0)+1;
      setQuestionOrder(next);setDone(next>room.question_count);setRestoredRoomId(roomId);
    })();
    return()=>{active=false};
  },[client,roomId,user,room?.status,room?.question_count,restoredRoomId]);

  useEffect(()=>{
    if(roomId&&!room&&user&&client)void loadRoom();
  },[roomId,room,user,client,loadRoom]);

  useEffect(()=>{
    if(room?.status==="in_progress"&&restoredRoomId===roomId&&!question&&!answerResult&&!done&&!busy)void loadQuestion(questionOrder);
  },[room?.status,roomId,restoredRoomId,questionOrder,question,answerResult,done,busy,loadQuestion]);

  useEffect(()=>{
    if(room?.status!=="in_progress"||done)return;
    const next=questionOrder+1;
    if(next>Number(room.question_count))return;
    if(!prefetched||prefetched.order!==next)void peekQuestion(next);
  },[room?.status,room?.question_count,questionOrder,done,prefetched,peekQuestion]);

  useEffect(()=>{
    if(room?.status==="in_progress"&&room.started_at&&Date.now()>=new Date(room.started_at).getTime()+room.time_limit_seconds*1000){
      setDone(true);setQuestion(null);setAnswerResult(null);
    }
  },[room?.status,room?.started_at,room?.time_limit_seconds,remaining]);

  const generateAiQuestions=async(targetRoomId:string,count:number)=>{
    if(!client)return;
    setAiStatus("AI savollarni tuzmoqda…");
    try{
      const {data:recentData}=await client.rpc("battle_ai_recent_prompts",{p_mode:mode,p_limit:40});
      const previous=asRows(recentData).slice(0,12);
      const context=mode==="grammar"
        ? selectedTopicIds.map(id=>topics.find(t=>String(t.id)===id)?.title).filter(Boolean).slice(0,4).join("; ")||topicLevel+" grammar"
        : units.filter(u=>selectedUnitIds.includes(String(u.id))).map(u=>"Unit "+u.unit_number+" ("+u.cefr_level+")").slice(0,4).join("; ")||"general English vocabulary";
      const request=[
        "You are an English teacher writing questions for a live battle game.",
        "Create "+count+" multiple-choice questions for "+(mode==="grammar"?"grammar topic(s)":"vocabulary unit(s)")+": "+context+".",
        mode==="grammar"
          ? "Each question tests one grammar point. Prompt is a short English sentence with a gap (___) or a clear instruction."
          : "Each question asks for the Uzbek meaning of one English word. Prompt: What is the Uzbek meaning of \"word\"?",
        "Every question needs exactly 4 short options, only one correct, no duplicate options.",
        "Reply ONLY with a JSON array, no markdown, no explanation outside JSON:",
        '[{"prompt":"...","choices":["a","b","c","d"],"answer":"exact correct option text","explanation_uz":"short Uzbek explanation"}]',
        previous.length?"Do not repeat or paraphrase these already used questions: "+previous.map((item:any)=>String(item).slice(0,90)).join(" | "):""
      ].filter(Boolean).join("\n");
      const {data,error}=await client.functions.invoke("path-to-greatness-ai",{body:{task:"Battle questions",prompt:request}});
      if(error)throw error;
      const text=String(data?.answer??"");
      const start=text.indexOf("[");
      const end=text.lastIndexOf("]");
      if(start<0||end<=start)throw new Error("AI javobi savol formatida emas");
      const parsed=JSON.parse(text.slice(start,end+1));
      if(!Array.isArray(parsed)||!parsed.length)throw new Error("AI savol tuzmadi");
      const {data:attached,error:attachError}=await client.rpc("battle_attach_ai_questions",{p_room_id:targetRoomId,p_questions:parsed});
      if(attachError)throw attachError;
      const inserted=Number(attached?.inserted??0);
      setAiStatus(inserted>=count?"AI "+inserted+" ta yangi savol tuzdi. Boshlashda kutish bo‘lmaydi.":"AI "+inserted+" ta yangi savol qo‘shdi, qolganini baza to‘ldiradi.");
    }catch(error:any){
      setAiStatus("AI savol tuzmadi — bazadagi savollar ishlatiladi.");
    }
  };

  const createRoom=async()=>{
    if(!client||!user)return;
    setBusy(true);setNotice("");setAiStatus("");
    const {data,error}=await client.rpc("battle_create_room",{
      p_visibility:visibility,p_mode:mode,p_battle_format:battleFormat,
      p_unit_ids:mode==="grammar"?[]:selectedUnitIds.map(Number),
      p_topic_ids:mode==="vocabulary"?[]:selectedTopicIds.map(Number),
      p_question_count:questionCount,p_time_limit_seconds:timeLimit,p_max_players:maxPlayers
    });
    setBusy(false);
    if(error){setNotice(error.message||"Xona yaratilmadi.");return;}
    const created=asRows(data)[0];
    if(created?.room_id){setRoomId(created.room_id);setRoomCode(created.room_code);setNotice("Xona yaratildi. Raqamni raqibingizga yuboring.");if(aiQuestions)void generateAiQuestions(created.room_id,questionCount);}
  };

  const joinRoom=async(code:string)=>{
    if(!client||!user)return;
    setBusy(true);setNotice("");
    const {data,error}=await client.rpc("battle_join_room",{p_room_code:code.trim()});
    setBusy(false);
    if(error){setNotice(error.message||"Xonaga qo‘shilib bo‘lmadi.");return;}
    setRoomId(data);setRoomCode(code.trim());setQuestion(null);setAnswerResult(null);setPrefetched(null);setDone(false);setQuestionOrder(1);
  };

  const setReady=async()=>{
    if(!client||!roomId||!myPlayer)return;
    setBusy(true);const {error}=await client.rpc("battle_set_ready",{p_room_id:roomId,p_ready:!myPlayer.ready});setBusy(false);
    if(error)setNotice(error.message);
    else await loadRoom();
  };

  const startMatch=async()=>{
    if(!client||!roomId)return;
    setBusy(true);setNotice("");
    const {error}=await client.rpc("battle_start_room",{p_room_id:roomId});setBusy(false);
    if(error){setNotice(error.message||"Jangni boshlash imkoni bo‘lmadi.");return;}
    setQuestionOrder(1);setQuestion(null);setAnswerResult(null);setDone(false);setRestoredRoomId(null);setPrefetched(null);await loadRoom();
  };

  const submitAnswer=async(value:string)=>{
    if(!client||!roomId||!question||answerResult)return;
    setAnswer(value);setBusy(true);
    if(viewRef.current)await viewRef.current;
    const {data,error}=await client.rpc("battle_submit_answer",{p_room_id:roomId,p_question_id:question.question_id,p_answer:value});
    setBusy(false);
    if(error){setNotice(error.message||"Javob yuborilmadi.");return;}
    setAnswerResult(asRows(data)[0]??null);await loadRoom();
  };

  const nextQuestion=()=>{
    const next=questionOrder+1;
    setAnswerResult(null);setAnswer("");setQuestionOrder(next);
    if(next>Number(room?.question_count)){setQuestion(null);setDone(true);return;}
    if(prefetched&&prefetched.order===next){showQuestion(prefetched.question,next);setPrefetched(null);return;}
    setQuestion(null);
  };

  const finishMatch=async()=>{
    if(!client||!roomId)return;
    setBusy(true);const {error}=await client.rpc("battle_finish_room",{p_room_id:roomId});setBusy(false);
    if(error){setNotice(error.message||"Jangni yakunlab bo‘lmadi.");return;}
    await loadRoom();
  };

  const sendMessage=async()=>{
    if(!client||!roomId||!user||!chatText.trim())return;
    const body=chatText.trim().slice(0,500);setChatText("");
    const {error}=await client.from("battle_chat_messages").insert({room_id:roomId,user_id:user.id,body});
    if(error)setNotice(error.message);
    else await loadRoom();
  };

  const leaveRoom=async()=>{
    if(client&&roomId){const {error}=await client.rpc("battle_leave_room",{p_room_id:roomId});if(error){setNotice(error.message||"Xonadan chiqib bo‘lmadi.");return;}}
    setRoomId(null);setRestoredRoomId(null);setRoom(null);setPlayers([]);setMessages([]);setQuestion(null);setAnswerResult(null);setPrefetched(null);setDone(false);setQuestionOrder(1);setRoomCode("");setNotice("");void loadLobby();
  };

  if(!client)return <section className="battle-page"><h1>Battle / Jang</h1><p>Supabase ulanmagan.</p></section>;
  if(!user)return <section className="battle-page"><h1>Battle / Jang</h1><p>Jangda qatnashish uchun tizimga kiring.</p></section>;

  return <section className="battle-page">
    <div className="battle-heading"><div><small>REAL-TIME MULTIPLAYER</small><h1><Swords/> Battle / Jang</h1><p>Tanlangan lug‘at yoki grammatika bo‘yicha bir xil savollar bilan bellashing.</p></div><div className="battle-heading-actions"><div className="battle-rating-strip">{ratings.length?ratings.map(r=><span key={r.rating_scope}>{r.rating_scope.toUpperCase()} · {r.rating}</span>):<span>FREE · 1000</span>}</div><button className="battle-refresh" onClick={()=>{void loadLobby();if(roomId)void loadRoom();}}><RefreshCw size={16}/> Yangilash</button></div></div>
    {notice&&<div className="battle-notice">{notice}</div>}
    <section className="battle-panel" style={{marginBottom:18}}>
      <div className="battle-room-top"><div><small>2 OYLIK MAVSUM</small><h2>{season?("Season "+season.season_code):"Reyting"}</h2><p className="battle-muted">{season?new Date(season.ends_at).toLocaleDateString()+" gacha":"Mavsum ma’lumoti yuklanmoqda..."}</p></div>
      <div className="battle-rating-strip">{ratings.map((r:any)=><span key={r.rating_scope}>{r.rating_scope.replace("_"," ").toUpperCase()} · {r.rating}</span>)}</div></div>
      <div className="battle-chip-grid" style={{margin:"12px 0"}}>
        {["vocabulary_rush","vocabulary_endurance","grammar_rush","grammar_endurance"].map(scope=><button key={scope} className={leaderboardScope===scope?"selected":""} onClick={()=>setLeaderboardScope(scope)}>{scope.replace("vocabulary","Lug‘at").replace("grammar","Grammatika").replace("rush","Tezkor").replace("endurance","Chidamlilik")}</button>)}
      </div>
      <div className="battle-final-list">{leaderboard.filter(row=>row.rating_scope===leaderboardScope).slice(0,10).map((row:any,index:number)=><div key={row.user_id}><b>#{index+1} {row.profile?.username||row.profile?.display_name||"O‘quvchi"}</b><span>{row.rating} RP</span><small>{row.wins} g‘alaba · {row.losses} mag‘lubiyat</small></div>)}</div>
      {!leaderboard.some(row=>row.rating_scope===leaderboardScope)&&<p className="battle-muted">Bu mavsumda reyting natijalari hali yo‘q. Birinchi bo‘lib jangni boshlang!</p>}
      <BattleRankRewards seasonId={season?.id??null} scope={leaderboardScope} rating={ratings.find((r:any)=>r.rating_scope===leaderboardScope)?.rating??1000}/>
    </section>
    {!roomId&&<div className="battle-home-grid">
      <div className="battle-panel">
        <h2><Swords size={19}/> Yangi xona yaratish</h2>
        <label className="battle-label">Jang turi<select value={mode} onChange={e=>setMode(e.target.value as Mode)}><option value="vocabulary">Vocabulary / Lug‘at</option><option value="grammar">Grammar / Grammatika</option></select></label>
        <label className="battle-label">Jang formati<select value={battleFormat} onChange={e=>{const next=e.target.value as BattleFormat;setBattleFormat(next);setQuestionCount(next==="rush"?5:15);setTimeLimit(next==="rush"?120:600);}}><option value="rush">RUSH · Tezkor jang</option><option value="endurance">ENDURANCE · Chidamlilik jangi</option></select><small className="battle-muted">{battleFormat==="rush"?"5–10 savol · 1–5 daqiqa":"15–30 savol · 10–30 daqiqa"}</small></label>
        {(mode==="vocabulary")&&<div className="battle-select-group"><b>Lug‘at unitlari</b><div className="battle-chip-grid">{units.map(u=><button key={u.id} className={selectedUnitIds.includes(String(u.id))?"selected":""} onClick={()=>setSelectedUnitIds(old=>old.includes(String(u.id))?old.filter(x=>x!==String(u.id)):[...old,String(u.id)])}>Unit {u.unit_number} · {u.cefr_level}</button>)}</div></div>}
        {(mode==="grammar")&&<div className="battle-select-group"><b>Grammatika mavzulari</b><select value={topicLevel} onChange={e=>{const level=e.target.value;setTopicLevel(level);setSelectedTopicIds(topics.filter(t=>t.cefr_level===level).slice(0,2).map(t=>String(t.id)));}}>{["A1","A2","B1","B2","C1","C2"].map(l=><option key={l}>{l}</option>)}</select><div className="battle-topic-list">{visibleTopics.map(t=><label key={t.id}><input type="checkbox" checked={selectedTopicIds.includes(String(t.id))} onChange={e=>setSelectedTopicIds(old=>e.target.checked?[...old,String(t.id)]:old.filter(x=>x!==String(t.id)))}/><span>{t.title.replace(/^A[1-2]: |^B[1-2]: |^C[1-2]: /,"")}</span></label>)}</div><small className="battle-muted">Tanlangan mavzularda {availableGrammarQuestions} ta savol mavjud.</small></div>}
        <div className="battle-settings-grid">
          <label className="battle-label">Savollar<select value={questionCount} onChange={e=>setQuestionCount(Number(e.target.value))}>{(battleFormat==="rush"?[5,10]:[15,20,25,30]).map(n=><option key={n} value={n}>{n} ta</option>)}</select></label>
          <label className="battle-label">Vaqt<select value={timeLimit} onChange={e=>setTimeLimit(Number(e.target.value))}>{(battleFormat==="rush"?[{v:120,t:"2 daqiqa"},{v:300,t:"5 daqiqa"}]:[{v:600,t:"10 daqiqa"},{v:900,t:"15 daqiqa"},{v:1800,t:"30 daqiqa"}]).map(x=><option key={x.v} value={x.v}>{x.t}</option>)}</select></label>
          <label className="battle-label">Ishtirokchilar<select value={maxPlayers} onChange={e=>setMaxPlayers(Number(e.target.value))}>{[2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n} kishi</option>)}</select></label>
          <label className="battle-label">Xona turi<select value={visibility} onChange={e=>setVisibility(e.target.value)}><option value="public">Ochiq</option><option value="private">Yopiq</option></select></label>
        </div>
        <label className="battle-label battle-ai-toggle"><input type="checkbox" checked={aiQuestions} onChange={e=>setAiQuestions(e.target.checked)}/><span>AI savollar tuzsin (takrorlanmaydi)</span></label>
        <button className="battle-primary" disabled={busy||!canCreateRoom||(mode==="grammar"&&!selectedTopicIds.length)} onClick={()=>void createRoom()}>{busy?"Yaratilmoqda...":"Xona yaratish"}</button>
        {aiStatus&&<p className="battle-muted">{aiStatus}</p>}
      </div>
      <div className="battle-panel">
        <h2><Users size={19}/> Xonaga qo‘shilish</h2>
        <p className="battle-muted">Do‘stingiz yuborgan 6 xonali xona raqamini kiriting.</p>
        <div className="battle-join-row"><input value={roomCode} maxLength={6} inputMode="numeric" placeholder="000000" onChange={e=>setRoomCode(e.target.value.replace(/\D/g,"").slice(0,6))}/><button className="battle-primary" disabled={busy||roomCode.length!==6} onClick={()=>void joinRoom(roomCode)}>Kirish</button></div>
        <h3>Ochiq xonalar</h3>
        {lobby.length===0?<p className="battle-muted">Hozircha ochiq xona yo‘q.</p>:<div className="battle-lobby-list">{lobby.map(r=><div className="battle-lobby-item" key={r.id}><div><b>#{r.room_code}</b><small>{r.mode} · {r.question_count} savol · {Math.round(r.time_limit_seconds/60)} daqiqa</small></div><button onClick={()=>void joinRoom(r.room_code)}>Qo‘shilish <ChevronRight size={14}/></button></div>)}</div>}
      </div>
    </div>}
    {roomId&&room&&<div className="battle-room-layout">
      <div className="battle-panel battle-main-panel">
        <div className="battle-room-top"><div><small>ROOM CODE</small><h2>{room.room_code}</h2></div><div className="battle-room-meta"><span>{room.mode} · {room.battle_format}</span><span><Clock size={14}/>{room.time_limit_seconds/60} min</span><span><Users size={14}/>{players.length}/{room.max_players}</span></div><button className="battle-ghost" onClick={leaveRoom}>Xonadan chiqish</button></div>
        {room.status==="waiting"&&<>{aiStatus&&<p className="battle-muted">{aiStatus}</p>}<h3>Ishtirokchilar</h3><div className="battle-player-list">{players.map(p=><div key={p.user_id}><PlayerAvatar profile={profiles[p.user_id]} level={levels[p.user_id]} size={46} fallback={(profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"U").slice(0,1).toUpperCase()}/><b>{profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"O‘quvchi"}{p.user_id===room.host_id?" · Host":""}{profiles[p.user_id]?.equipped_title_id?<small className="pa-title">{prettyItem(profiles[p.user_id]?.equipped_title_id)}</small>:null}</b><span className={p.ready?"ready":"not-ready"}>{p.ready?"Tayyor":"Kutmoqda"}</span></div>)}</div><div className="battle-lobby-actions">{!isHost&&<button className="battle-primary" disabled={busy} onClick={()=>void setReady()}>{myPlayer?.ready?"Tayyor emasman":"Men tayyorman"}</button>}{isHost&&<button className="battle-primary" disabled={busy||!allReady} onClick={()=>void startMatch()}><Play size={16}/> Jangni boshlash</button>}{isHost&&!allReady&&<small>Barcha ishtirokchilar tayyor bo‘lishi kerak.</small>}</div></>}
        {room.status==="in_progress"&&<div className="battle-match-area"><div className="battle-player-strip">{players.map(p=><div key={p.user_id} className={"bps-item "+(p.user_id===user?.id?"me":"")}><PlayerAvatar profile={profiles[p.user_id]} level={levels[p.user_id]} size={34} fallback={(profiles[p.user_id]?.username||"U").slice(0,1).toUpperCase()}/><div><b>{profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"O‘quvchi"}{p.user_id===user?.id?" · siz":""}</b><small>{prettyItem(profiles[p.user_id]?.equipped_title_id)||prettyItem(profiles[p.user_id]?.equipped_badge_id)||"O‘quvchi"}</small></div><em>{p.score??0}</em></div>)}</div>
          <div className="battle-progress-line"><span>Savol {Math.min(questionOrder,room.question_count)} / {room.question_count}</span><b className={remaining<30?"urgent":""}><Clock size={15}/>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,"0")}</b></div>
          {!done&&question&&!answerResult&&<><h2 className="battle-question">{question.prompt}</h2><div className="battle-answer-options">{(question.choices??[]).map((choice:string,i:number)=><button key={i} disabled={busy} onClick={()=>void submitAnswer(choice)}>{choice}</button>)}</div></>}
          {answerResult&&<div className="battle-answer-result"><CheckCircle2 size={24}/><h3>{answerResult.is_correct?"To‘g‘ri javob!":"Bu safar xato."}</h3><p>{answerResult.explanation_uz}</p><b>+{answerResult.points_awarded} ball</b><button className="battle-primary" onClick={nextQuestion}>Keyingi savol <ChevronRight size={16}/></button></div>}
          {done&&<div className="battle-answer-result"><Trophy size={30}/><h3>Savollar tugadi!</h3><p>Raqiblar yakunlashini kuting.</p>{isHost&&<button className="battle-primary" disabled={busy||(!allFinished&&remaining>0)} onClick={()=>void finishMatch()}>Natijani hisoblash</button>}</div>}
        </div>}
        {room.status==="completed"&&<div className="battle-finished"><Trophy size={30}/><h2>Jang yakunlandi</h2><div className="battle-final-list">{[...players].sort((a,b)=>b.score-a.score).map((p,i)=><div key={p.user_id}><b>#{i+1} {profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"O‘quvchi"}</b><span>{p.score} ball</span><small>LVL {levels[p.user_id]??1} · {p.rating_before??1000} → {p.rating_after??1000} rating</small></div>)}</div></div>}
      </div>
      <aside className="battle-panel battle-side-panel"><h3><MessageCircle size={17}/> Xona suhbati</h3><div className="battle-chat-list">{messages.map(m=><div key={m.id}><b>{profiles[m.user_id]?.username||profiles[m.user_id]?.display_name||"O‘quvchi"}</b><p>{m.body}</p><small>{new Date(m.created_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small></div>)}</div><div className="battle-chat-send"><input value={chatText} maxLength={500} placeholder="Xabar yozing..." onChange={e=>setChatText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void sendMessage();}}/><button disabled={!chatText.trim()} onClick={()=>void sendMessage()}><Send size={16}/></button></div></aside>
    </div>}
    {roomId&&!room&&<div className="battle-panel">Xona yuklanmoqda...</div>}
  </section>;
}
