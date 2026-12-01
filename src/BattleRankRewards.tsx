import {useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {CheckCircle2,Gift,Lock,Sparkles,Trophy} from "lucide-react";
type Tier={rating_scope:string;tier_code:string;tier_name:string;min_rating:number;reward_qc:number;reward_item_id:string|null;reward_label:string;icon:string;sort_order:number};
type Claim={tier_code:string;reward_qc:number;reward_item_id:string|null;granted_at:string};
type Props={seasonId?:string|null;scope:string;rating:number};
const scopeName=(scope:string)=>scope.replace("vocabulary","Lug‘at").replace("grammar","Grammatika").replace("rush","Tezkor").replace("endurance","Chidamlilik");
export default function BattleRankRewards({seasonId,scope,rating}:Props){
 const [tiers,setTiers]=useState<Tier[]>([]);
 const [claims,setClaims]=useState<Claim[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  if(!supabaseClient||!seasonId){setLoading(false);return;}
  setLoading(true);setError("");
  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user){setLoading(false);return;}
  const [tierRows,claimRows]=await Promise.all([
   supabaseClient.from("battle_rank_reward_tiers").select("rating_scope,tier_code,tier_name,min_rating,reward_qc,reward_item_id,reward_label,icon,sort_order").eq("rating_scope",scope).order("min_rating"),
   supabaseClient.from("user_battle_rank_rewards").select("tier_code,reward_qc,reward_item_id,granted_at").eq("season_id",seasonId).eq("user_id",user.id).eq("rating_scope",scope)
  ]);
  if(tierRows.error)throw tierRows.error;if(claimRows.error)throw claimRows.error;
  if(live){setTiers(tierRows.data??[]);setClaims(claimRows.data??[]);}
 })().catch((e:any)=>{if(live)setError(e?.message||"Reyting sovg‘alari yuklanmadi.");}).finally(()=>{if(live)setLoading(false);});
 return()=>{live=false};},[seasonId,scope]);
 const claimMap=useMemo(()=>new Map(claims.map(c=>[c.tier_code,c])),[claims]);
 const next=tiers.find(t=>rating<t.min_rating);
 const previous=[...tiers].reverse().find(t=>rating>=t.min_rating);
 const start=previous?.min_rating??1000;
 const pct=next?Math.max(0,Math.min(100,Math.round((rating-start)/(next.min_rating-start)*100))):100;
 return <section className="battle-rank-rewards">
  <div className="battle-reward-heading"><div><small>RANK UP · SEASON REWARDS</small><h3><Gift size={18}/> {scopeName(scope)} sovg‘alari</h3><p>Reyting ko‘tarilganda QC va maxsus buyumlar avtomatik beriladi.</p></div><Trophy size={27}/></div>
  {loading?<p className="battle-muted">Sovg‘alar yuklanmoqda…</p>:error?<p className="battle-muted">{error}</p>:<>
   {next?<div className="battle-next-reward"><div className="battle-next-label"><span>NAVBATDAGI SOVG‘A</span><b>{next.icon} {next.tier_name}</b></div><div className="battle-next-main"><div className="battle-next-gift"><Gift size={25}/></div><div><b>{next.reward_label}</b><small>+{next.reward_qc.toLocaleString()} QC · {next.min_rating} RP ga yetganda</small></div></div><div className="battle-next-progress"><i style={{width:pct+"%"}}/></div><div className="battle-next-foot"><span>{rating} / {next.min_rating} RP</span><b>{Math.max(0,next.min_rating-rating)} RP qoldi</b></div></div>:<div className="battle-next-reward maxed"><Sparkles size={19}/> Legend darajasiga yetdingiz! Ushbu reytingning barcha sovg‘alari ochildi.</div>}
   <div className="battle-tier-rewards">{tiers.map(t=>{const earned=claimMap.has(t.tier_code);const reached=rating>=t.min_rating;return <article key={t.tier_code} className={"battle-tier-reward "+(earned?"earned":reached?"reached":"locked")}><div className="battle-tier-medal">{t.icon}</div><div className="battle-tier-copy"><b>{t.tier_name}</b><small>{t.min_rating} RP · {t.reward_label}</small><em>+{t.reward_qc.toLocaleString()} QC</em></div><div className="battle-tier-state">{earned?<><CheckCircle2 size={16}/><span>Berildi</span></>:reached?<><CheckCircle2 size={16}/><span>Yutuq ochildi</span></>:<><Lock size={14}/><span>{t.min_rating} RP</span></>}</div></article>;})}</div>
   <p className="battle-reward-note">Sovg‘alar aynan shu mavsum va shu reyting uchun bir marta beriladi. Har bir reyting o‘zining alohida sovg‘alar yo‘liga ega.</p>
  </>}
 </section>;
}
