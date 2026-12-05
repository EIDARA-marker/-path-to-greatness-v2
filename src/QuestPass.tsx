import {useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {CheckCircle2,Gift,Lock,Sparkles,Trophy} from "lucide-react";
import ChampionHall from "./ChampionHall";
type Reward={level:number;reward_type:"qc"|"item";reward_value:number|null;item_id:string|null;reward_name:string;reward_description:string;icon:string};
export default function QuestPass(){
 const [season,setSeason]=useState<any>(null);
 const [xp,setXp]=useState(0);
 const [rewards,setRewards]=useState<Reward[]>([]);
 const [claimed,setClaimed]=useState<number[]>([]);
 const [busyLevel,setBusyLevel]=useState<number|null>(null);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const load=async()=>{
  if(!supabaseClient){setLoading(false);return;}
  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user){setNotice("Quest Pass uchun tizimga kiring.");setLoading(false);return;}
  const now=new Date().toISOString();
  const {data:activeSeason,error:seasonError}=await supabaseClient.from("battle_seasons").select("id,season_code,starts_at,ends_at").lte("starts_at",now).gt("ends_at",now).maybeSingle();
  if(seasonError)throw seasonError;
  if(!activeSeason){setLoading(false);return;}
  const [progress,rewardRows,claimRows]=await Promise.all([
   supabaseClient.from("quest_pass_progress").select("pass_xp").eq("season_id",activeSeason.id).eq("user_id",user.id).maybeSingle(),
   supabaseClient.from("quest_pass_rewards").select("level,reward_type,reward_value,item_id,reward_name,reward_description,icon").order("level"),
   supabaseClient.from("user_quest_pass_claims").select("reward_level").eq("season_id",activeSeason.id).eq("user_id",user.id)
  ]);
  if(progress.error)throw progress.error;if(rewardRows.error)throw rewardRows.error;if(claimRows.error)throw claimRows.error;
  setSeason(activeSeason);setXp(progress.data?.pass_xp??0);setRewards(rewardRows.data??[]);setClaimed((claimRows.data??[]).map((x:any)=>x.reward_level));
 };
 useEffect(()=>{let live=true;setLoading(true);load().catch((e:any)=>{if(live)setNotice(e?.message||"Quest Pass yuklanmadi.");}).finally(()=>{if(live)setLoading(false);});return()=>{live=false};},[]);
 const level=Math.min(20,Math.floor(xp/100));
 const next=Math.min(20,level+1);
 const progress=level>=20?100:xp%100;
 const claimedSet=useMemo(()=>new Set(claimed),[claimed]);
 const claim=async(levelNo:number)=>{
  if(!supabaseClient)return;setBusyLevel(levelNo);setNotice("");
  const {data,error}=await supabaseClient.rpc("quest_pass_claim_reward",{p_level:levelNo});
  if(error)setNotice(error.message.includes("not enough")?"Bu mukofot uchun Quest XP hali yetarli emas.":error.message);
  else {setNotice((data?.reward_name||"Mukofot")+" olindi!");await load();}
  setBusyLevel(null);
 };
 return <div className="content narrow quest-pass-page">
  <div className="quest-pass-heading"><div><small className="limeText">QUESTHUBE · SEASON REWARDS</small><h1>Quest Pass</h1><p className="sub">Darslar, mashqlar va janglar orqali XP yig‘ing. Har bir bosqichda bepul mukofot oling.</p></div><Gift size={30}/></div>
  <ChampionHall/>
  {notice&&<div className="notice">{notice}</div>}
  {loading?<div className="profile-loading">Quest Pass yuklanmoqda…</div>:<>
   <section className="quest-pass-hero"><div className="quest-pass-hero-top"><div><small>FREE SEASON PASS</small><h2>{season?"SEASON "+season.season_code:"Mavsum"}</h2></div><div className="quest-pass-level"><b>{level}</b><small>/ 20</small></div></div><div className="quest-pass-progress"><i style={{width:progress+"%"}}/></div><div className="quest-pass-progress-label"><span>{xp} PASS XP</span><span>{level>=20?"Barcha bosqichlar ochildi":(next*100-xp)+" XP keyingi mukofotgacha"}</span></div><p>Har bir yakunlangan dars +25 XP · Reading +20 XP · Writing/Speaking +30 XP · Battle natijasi +20–40 XP.</p></section>
   <div className="quest-pass-track">{rewards.map(reward=>{const isClaimed=claimedSet.has(reward.level);const ready=xp>=reward.level*100;return <article className={"quest-reward "+(isClaimed?"claimed":ready?"ready":"locked")} key={reward.level}><div className="quest-reward-level"><small>LEVEL</small><b>{reward.level}</b></div><div className="quest-reward-icon">{reward.icon}</div><div className="quest-reward-info"><b>{reward.reward_name}</b><small>{reward.reward_description}</small></div><div className="quest-reward-action">{isClaimed?<span><CheckCircle2 size={16}/> Olingan</span>:ready?<button disabled={busyLevel!==null} onClick={()=>void claim(reward.level)}>{busyLevel===reward.level?"...":"Olish"}</button>:<span><Lock size={14}/>{reward.level*100} XP</span>}</div></article>;})}</div>
   <div className="quest-pass-foot"><Sparkles size={16}/> Bu bepul mavsumiy yo‘l. Mukofotlar o‘yin ichidagi QC yoki kosmetik buyumlardan iborat; unvonlar bu yerda sotilmaydi.</div>
  </>}
 </div>;
}
