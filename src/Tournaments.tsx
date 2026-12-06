import {useCallback,useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import "./shop-extra.css";
import {Swords,Crown,Trophy,Users,Clock,Check,LogIn,RefreshCw,X,ChevronRight,Medal,Shield} from "lucide-react";
import PlayerAvatar,{prettyItem,usePlayerLevels} from "./PlayerAvatar";
import TournamentMatch from "./TournamentMatch";

type T = {id:string;code:string;title:string;description:string;status:string;starts_at:string;entry_closes_at:string;ends_at:string|null;entry_count:number;question_count:number;group_size:number;match_deadline_days:number;entry_fee_qc:number;champion_user_id:string|null;rewards:any;can_enter:boolean;my_entry:any;server_now:string};
type M = {id:string;stage:string;round_no:number;group_no:number|null;slot:number;status:string;player_a:string|null;player_b:string|null;name_a:string;name_b:string;score_a:number;score_b:number;winner_id:string|null;result:string|null;deadline_at:string;is_mine:boolean;can_play:boolean};
type E = {user_id:string;name:string;avatar_id:string|null;seed:number;group_no:number|null;status:string;wins:number;losses:number;points:number;is_me:boolean};
type Detail = {tournament:T;entries:E[];matches:M[];my_entry:E|null;champion:{user_id:string;name:string}|null;server_now:string};

const statusLabel:Record<string,string>={registration:"Ro‘yxatdan o‘tish",group:"Guruh bosqichi",knockout:"Pley-off",finished:"Yakunlangan"};
const resultLabel:Record<string,string>={walkover:"3 kunda kirmadi — texnik g‘alaba",score:"Ball bo‘yicha",draw:"Durang",void:"Ikkalasi ham kirmadi",bye:"Avtomatik o‘tdi",seed:"Teng — yuqori o‘rin o‘tdi"};

function timeLeft(iso?:string|null){
 if(!iso)return "—";
 const diff=new Date(iso).getTime()-Date.now();
 if(diff<=0)return "Tugadi";
 const days=Math.floor(diff/86400000),hours=Math.floor((diff%86400000)/3600000),mins=Math.floor((diff%3600000)/60000);
 if(days>0)return `${days} kun ${hours} soat`;
 if(hours>0)return `${hours} soat ${mins} daq`;
 return `${mins} daqiqa`;
}
function shortResult(r?:string|null){return r?(resultLabel[r]??r):"";}

const rulesText=[
 "Format: 4 kishilik guruhlar → eng yaxshi 2 kishi pley-offga → yarim final → final.",
 "Savollar: 25 ta — 15 grammatika, 5 lug‘at, 5 reading. Ikkala o‘yinchiga bir xil savollar.",
 "Vaqt: har bo‘limning alohida vaqti bor — grammatika 10 daqiqa, lug‘at 3 daqiqa, reading 12 daqiqa. Vaqt tugasa bo‘lim avtomatik yopiladi.",
 "Har bir to‘g‘ri javob 4 ball, jami 100 ball. O‘yin ochilgandan keyin 3 kun ichida tugatilishi kerak.",
 "Ro‘yxat: turnir boshlanishidan roppa-rosa 1 kun oldin yopiladi.",
 "Ball: guruhda g‘alaba 3, durang 1. Teng bo‘lsa yuqori o‘rin (seed) o‘tadi.",
 "Mukofot: chempion 1500 QC + 300 DC + 500 XP va sotilmaydigan «Grand Aura» ramkasi.",
 "Kirish: bepul yoki QC bilan — har bir turnir kartochkasida ko‘rsatilgan."
];
function Rules(){
 return <details className="turn-rules">
  <summary>Turnir qanday ishlaydi? Qoidalar va imkoniyatlar</summary>
  <ul>{rulesText.map(r=><li key={r}>{r}</li>)}</ul>
 </details>;
}

export default function Tournaments(){
 const [list,setList]=useState<T[]>([]);
 const [openId,setOpenId]=useState<string|null>(null);
 const [detail,setDetail]=useState<Detail|null>(null);
 const [matchId,setMatchId]=useState<string|null>(null);
 const [match,setMatch]=useState<any>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState("");
 const [notice,setNotice]=useState("");
 const [answerBusy,setAnswerBusy]=useState(false);
 const [oppProfile,setOppProfile]=useState<any>(null);

 const loadList=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  setLoading(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("tournaments_list");
  if(error)setNotice("Turnirlar yuklanmadi: "+error.message);
  else setList((data??[]) as T[]);
  setLoading(false);
 },[]);

 const openTournament=useCallback(async(id:string)=>{
  if(!supabaseClient)return;
  setOpenId(id);setDetail(null);setMatchId(null);setMatch(null);setBusy("open");
  const {data,error}=await supabaseClient.rpc("tournament_detail",{p_id:id});
  setBusy("");
  if(error){setNotice("Turnir ma’lumoti yuklanmadi: "+error.message);return;}
  setDetail(data as Detail);
 },[]);

 useEffect(()=>{void loadList();},[loadList]);

 useEffect(()=>{
  const oid=match?.opponent?.user_id;
  if(!supabaseClient||!oid){setOppProfile(null);return;}
  let live=true;
  (async()=>{
   const {data}=await supabaseClient.from("profiles").select("id,display_name,username,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id").eq("id",oid).maybeSingle();
   if(live)setOppProfile((data??{}) as any);
  })();
  return()=>{live=false};
 },[match?.opponent?.user_id]);

 const enter=async(id:string)=>{
  if(!supabaseClient||busy)return;
  setBusy("enter");setNotice("");
  const {data,error}=await supabaseClient.rpc("tournament_enter",{p_id:id});
  setBusy("");
  if(error){setNotice(error.message);return;}
  if(data?.ok===false&&data?.reason==="already")setNotice("Siz allaqachon ro‘yxatdasiz.");
  await loadList();
  if(openId===id)await openTournament(id);
 };

 const openMatch=async(id:string)=>{
  if(!supabaseClient)return;
  setBusy("match");setNotice("");setMatchId(id);setMatch(null);
  const {data,error}=await supabaseClient.rpc("tournament_match_state",{p_match_id:id});
  setBusy("");
  if(error){setNotice(error.message);setMatchId(null);return;}
  setMatch(data);
 };

 const answer=async(questionId:number,value:string)=>{
  if(!supabaseClient||!matchId||answerBusy)return;
  setAnswerBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("tournament_answer",{p_match_id:matchId,p_question_id:questionId,p_answer:value});
  setAnswerBusy(false);
  if(error){setNotice(error.message);return;}
  setMatch((prev:any)=>{
   if(!prev)return prev;
   const questions=(prev.questions??[]).map((q:any)=>q.id===questionId?{...q,my_result:!!data?.is_correct,my_answer:{answer:value,is_correct:!!data?.is_correct,points:data?.points??0}}:q);
   const answered=questions.filter((q:any)=>q.my_answer).length;
   return {...prev,questions,my_answered:answered,my_score:data?.score??prev.my_score};
  });
  if(matchId&&match&&(match.my_answered??0)+1>=(match.total_questions??0)){void openMatch(matchId);return;}
  if(openId)void openTournament(openId);
 };

 const closeMatch=async()=>{
  setMatchId(null);setMatch(null);
  if(openId)await openTournament(openId);
 };

 const submitSection=async()=>{
  if(!supabaseClient||!matchId)return;
  const {error}=await supabaseClient.rpc("tournament_section_advance",{p_match_id:matchId,p_action:"submit"});
  if(error){setNotice(error.message);return;}
  await openMatch(matchId);
 };

 const tournament=detail?.tournament;
 const entries=detail?.entries??[];
 const matches=detail?.matches??[];
 const entryLevels=usePlayerLevels(entries.map(e=>e.user_id));
 const oppLevels=usePlayerLevels(match?.opponent?.user_id?[match.opponent.user_id]:[]);
 const groups=useMemo(()=>{
  const map=new Map<number,E[]>();
  entries.filter(e=>e.group_no!=null).forEach(e=>{const g=Number(e.group_no);if(!map.has(g))map.set(g,[]);map.get(g)!.push(e);});
  return [...map.entries()].sort((a,b)=>a[0]-b[0]).map(([no,rows])=>({no,rows:[...rows].sort((a,b)=>b.points-a.points||b.wins-a.wins||a.seed-b.seed)}));
 },[entries]);
 const rounds=useMemo(()=>{
  const map=new Map<number,M[]>();
  matches.filter(m=>m.stage==="knockout").forEach(m=>{if(!map.has(m.round_no))map.set(m.round_no,[]);map.get(m.round_no)!.push(m);});
  return [...map.entries()].sort((a,b)=>a[0]-b[0]).map(([no,rows])=>({no,rows:[...rows].sort((a,b)=>a.slot-b.slot)}));
 },[matches]);

 if(!supabaseClient)return <section className="turn-board"><p className="sub">Turnir uchun Supabase ulanishi kerak.</p></section>;

 if(match)return <TournamentMatch match={match} notice={notice} answerBusy={!!answerBusy} oppProfile={oppProfile} oppLevel={oppLevels[match.opponent?.user_id??""]} onAnswer={answer} onClose={()=>void closeMatch()} onSubmitSection={()=>void submitSection()}/>;
 if(tournament){
  const canPlay=matches.some(m=>m.is_mine&&m.can_play);
  return <section className="turn-board">
   <button className="turn-back" onClick={()=>{setDetail(null);setOpenId(null);}}>‹ Turnirlar ro‘yxati</button>
   {notice&&<div className="notice">{notice}</div>}
   <div className="turn-head">
    <div><small className="limeText">{tournament.code}</small><h3><Trophy size={18}/> {tournament.title}</h3><p className="sub">{tournament.description}</p></div>
    <span className={"turn-status st-"+tournament.status}>{statusLabel[tournament.status]??tournament.status}</span>
   </div>
   <div className="turn-meta">
    <div><Users size={13}/><b>{entries.length}</b><small>qatnashchi</small></div>
    <div><Swords size={13}/><b>{tournament.question_count}</b><small>savol har o‘yinda</small></div>
    <div><Clock size={13}/><b>{tournament.match_deadline_days} kun</b><small>har o‘yin uchun</small></div>
    <div><Crown size={13}/><b>{tournament.entry_fee_qc?tournament.entry_fee_qc+" QC":"Bepul"}</b><small>kirish</small></div>
   </div>
   {tournament.champion_user_id&&detail?.champion&&<div className="turn-champion"><Crown size={22}/><div><small>TURNIR CHEMPIONI</small><b>{detail.champion.name}</b></div><span>{detail.tournament.rewards?.[0]?.qc?`${detail.tournament.rewards[0].qc} QC`:""}</span></div>}
   {canPlay&&<button className="lime full" onClick={()=>{const m=matches.find(x=>x.is_mine&&x.can_play);if(m)void openMatch(m.id);}}><Swords size={15}/> Navbatdagi o‘yinimni o‘ynash <ChevronRight size={15}/></button>}
   {tournament.status==="registration"&&<div className="turn-entry">
    <Rules/>
    {detail?.my_entry?<p className="turn-inline-ok"><Check size={14}/> Siz ro‘yxatdasiz · o‘rningiz #{detail.my_entry.seed}. Turnir boshlanishidan 1 kun oldin ro‘yxat yopiladi.</p>
     :<><p className="sub">Ro‘yxat <b>{timeLeft(tournament.entry_closes_at)}</b> ichida yopiladi (boshlanishdan 1 kun oldin). Turnir {new Date(tournament.starts_at).toLocaleString()} da boshlanadi.</p>
      <button className="lime full" disabled={busy==="enter"} onClick={()=>void enter(tournament.id)}><LogIn size={15}/> {busy==="enter"?"Qo‘shilmoqda…":"Turnirga qo‘shilish"}</button></>}
   </div>}
   {rounds.length>0&&<div className="turn-section"><small className="turn-section-title">PLEY-OFF</small>
    {rounds.map(r=><div key={r.no} className="turn-round"><span className="turn-round-label">{r.rows.length===1?"FINAL":r.rows.length===2?"YARIM FINAL":r.no+"-RAUND"}</span>
     {r.rows.map(m=><button key={m.id} disabled={!m.is_mine||m.status!=="active"} className={"turn-pair "+(m.is_mine&&m.can_play?"playable":"")} onClick={()=>{if(m.is_mine&&m.status==="active")void openMatch(m.id);}}>
      <span className={m.winner_id===m.player_a?"win":""}>{m.name_a}</span><b>{m.status==="finished"?`${m.score_a} : ${m.score_b}`:"—"}</b><span className={m.winner_id===m.player_b?"win":""}>{m.name_b||"bye"}</span>
      <small>{m.status==="finished"?shortResult(m.result):timeLeft(m.deadline_at)+" qoldi"}</small>
     </button>)}
    </div>)}
   </div>}
   {groups.length>0&&<div className="turn-section"><small className="turn-section-title">GURUH BOSQICHI</small>
    <div className="turn-groups">{groups.map(g=><div key={g.no} className="turn-group"><b className="turn-group-title">Guruh {g.no}</b>
     {g.rows.map((row,idx)=><div key={row.user_id} className={"turn-standing "+(row.is_me?"me":"")+(idx<2?" qualified":"")}><b>{idx+1}</b><span>{row.name}</span><em>{row.points}</em><small>{row.wins}W/{row.losses}L · L{entryLevels[row.user_id]??1}</small></div>)}
    </div>)}</div>
   </div>}
   {matches.length>0&&<div className="turn-section"><small className="turn-section-title">BARCHA O‘YINLAR</small>
    <div className="turn-matches">{matches.map(m=><div key={m.id} className={"turn-match-row "+(m.is_mine?"mine":"")+(m.status==="active"?" live":"")}>
     <small>{m.stage==="group"?`G${m.group_no??""} · `:""}{m.stage==="knockout"?`R${m.round_no} · `:""}{m.status==="finished"?"yakunlangan":timeLeft(m.deadline_at)}</small>
     <b>{m.name_a}</b><em>{m.status==="finished"?`${m.score_a} : ${m.score_b}`:"vs"}</em><b>{m.name_b||"—"}</b>
     {m.is_mine&&m.status==="active"&&m.can_play&&<button className="turn-mini" onClick={()=>void openMatch(m.id)}>O‘ynash</button>}
    </div>)}</div>
   </div>}
  </section>;
 }

 return <section className="turn-board">
  <div className="turn-head">
   <div><small className="limeText">CHAMPIONSHIP · 1V1</small><h3><Swords size={18}/> Turnirlar</h3>
    <p className="sub">Bir xil savollar, teng vaqt — guruh bosqichi, keyin finalgacha pley-off. Har o‘yin 3 kun ochiq: kirmagan avtomatik yutqazadi. Ro‘yxat boshlanishdan 1 kun oldin yopiladi.</p></div>
   <button className="turn-refresh" onClick={()=>void loadList()}><RefreshCw size={14}/> Yangilash</button>
  </div>
  {notice&&<div className="notice">{notice}</div>}
  <Rules/>
  {loading?<div className="shop-loading"><div/><div/><div/><div/></div>
  :list.length===0?<p className="shop-empty">Hozircha turnir yo‘q. Yangi turnir e’lon qilinishi bilan shu yerda chiqadi.</p>
  :<div className="turn-list">{list.map(t=><article key={t.id} className={"turn-card st-"+t.status}>
    <header><span className={"turn-status st-"+t.status}>{statusLabel[t.status]??t.status}</span><small>{t.code}</small></header>
    <h4>{t.title}</h4>
    <p>{t.description}</p>
    <div className="turn-card-meta"><span><Users size={12}/> {t.entry_count} qatnashchi</span><span><Swords size={12}/> {t.question_count} savol</span><span><Clock size={12}/> {t.match_deadline_days} kun</span></div>
    <div className="turn-card-info">{t.status==="registration"?<><b>Ro‘yxat yopilishiga {timeLeft(t.entry_closes_at)}</b><small>Boshlanish: {new Date(t.starts_at).toLocaleString()}</small></>:t.status==="finished"?<><b>Yakunlangan</b><small>Natijalar ichida</small></>:<><b>{statusLabel[t.status]}</b><small>{t.my_entry?"Siz ishtirokchisiz":"Siz ishtirokchi emassiz"}</small></>}</div>
    <div className="turn-card-actions">
     <button className="turn-open" onClick={()=>void openTournament(t.id)}>Batafsil <ChevronRight size={13}/></button>
     {t.can_enter&&<button className="lime" disabled={busy==="enter"} onClick={()=>void enter(t.id)}><LogIn size={13}/> Qo‘shilish</button>}
     {!t.can_enter&&t.my_entry&&<span className="turn-inline-ok"><Check size={12}/> Ro‘yxatdasiz</span>}
    </div>
   </article>)}</div>}
  <p className="turn-foot"><Medal size={13}/> Chempion mukofoti: 1500 QC, 300 DC, 500 XP va sotilmaydigan «Grand Aura» ramkasi. Ball teng bo‘lsa, yuqori o‘rin (seed) o‘tadi.</p>
 </section>;
}
