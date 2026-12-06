import {useCallback,useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import "./shop-extra.css";
import {Coins,Gem,CheckCircle,Lock,Trophy} from "lucide-react";

type Rarity="common"|"rare"|"epic"|"legendary"|"mythic";
type Quest={id:string;title_uz:string;description_uz:string|null;metric:"level"|"xp"|"streak_days"|"pass_xp";target:number;reward_qc:number;reward_dc:number;reward_item_id:string|null;rarity:Rarity;sort_order:number};
type RewardItem={id:string;name:string;image_url:string|null;category:string;rarity:Rarity};
type Claim={quest_id:string};

const RARITY:Record<Rarity,string>={common:"Oddiy",rare:"Noyob",epic:"Juda noyob",legendary:"Afsonaviy",mythic:"Eng noyob"};
const metricLabel:Record<string,string>={level:"Daraja",xp:"Umumiy XP",streak_days:"Ketma-ket kun",pass_xp:"Quest Pass XP"};

export default function Quests(){
 const [quests,setQuests]=useState<Quest[]>([]);
 const [rewards,setRewards]=useState<Record<string,RewardItem>>({});
 const [claims,setClaims]=useState<Set<string>>(new Set());
 const [values,setValues]=useState<Record<string,number>>({level:1,xp:0,streak_days:0,pass_xp:0});
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[notice,setNotice]=useState("");

 const load=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  setLoading(true);
  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user){setNotice("Topshiriqlarni ko‘rish uchun tizimga kiring.");setLoading(false);return;}
  const [questRes,statsRes,passRes,claimRes]=await Promise.all([
   supabaseClient.from("profile_quests").select("id,title_uz,description_uz,metric,target,reward_qc,reward_dc,reward_item_id,rarity,sort_order").eq("is_active",true).order("sort_order"),
   supabaseClient.from("learner_stats").select("level,xp,streak_days").eq("user_id",user.id).maybeSingle(),
   supabaseClient.from("quest_pass_progress").select("pass_xp").eq("user_id",user.id).maybeSingle(),
   supabaseClient.from("user_quest_claims").select("quest_id").eq("user_id",user.id)
  ]);
  const rows=(questRes.data??[]) as Quest[];
  setQuests(rows);
  setValues({level:statsRes.data?.level??1,xp:statsRes.data?.xp??0,streak_days:statsRes.data?.streak_days??0,pass_xp:passRes.data?.pass_xp??0});
  setClaims(new Set(((claimRes.data??[]) as Claim[]).map(row=>row.quest_id)));
  const ids=[...new Set(rows.map(row=>row.reward_item_id).filter(Boolean))] as string[];
  if(ids.length){
   const {data:items}=await supabaseClient.from("shop_items").select("id,name,image_url,category,rarity").in("id",ids);
   setRewards(Object.fromEntries(((items??[]) as RewardItem[]).map(item=>[item.id,item])));
  }
  setLoading(false);
 },[]);

 useEffect(()=>{void load()},[load]);

 async function claim(quest:Quest){
  if(!supabaseClient||busy)return;
  setBusy(quest.id);setNotice("");
  const {data,error}=await supabaseClient.rpc("quest_claim",{p_quest_id:quest.id});
  if(error)setNotice("Sovg‘ani olishda xatolik: "+error.message);
  else if(data?.ok)setNotice(`Sovg‘a olindi: ${data.reward_item?rewards[data.reward_item]?.name??data.reward_item:""} ${data.reward_qc?`+${data.reward_qc} QC`:""} ${data.reward_dc?`+${data.reward_dc} DC`:""}`.trim());
  else setNotice(data?.reason==="already_claimed"?"Bu sovg‘ani allaqachon olgansiz.":"Topshiriq hali tugamagan.");
  await load();setBusy("");
 }

 const sorted=useMemo(()=>[...quests].sort((a,b)=>a.sort_order-b.sort_order),[quests]);

 if(loading) return <div className="shop-loading"><div/><div/><div/><div/></div>;

 return <div className="quests-board">
  <div className="quests-head">
   <div><h3><Trophy size={18}/> Topshiriqlar</h3><p className="sub">Topshiriqni bajaring — sovg‘a qanchalik qiyin bo‘lsa, shunchalik kuchli.</p></div>
  </div>
  {notice&&<div className="notice">{notice}</div>}
  <div className="quests-grid">
   {sorted.map(quest=>{
    const value=Math.min(values[quest.metric]??0,quest.target);
    const done=(values[quest.metric]??0)>=quest.target;
    const claimed=claims.has(quest.id);
    const reward=quest.reward_item_id?rewards[quest.reward_item_id]:undefined;
    const pct=Math.round((value/quest.target)*100);
    return <article key={quest.id} className={"quest-card r-"+quest.rarity+(claimed?" is-claimed":"")}>
     <header>
      <span className={"rarity-chip r-"+quest.rarity}>{RARITY[quest.rarity]}</span>
      {claimed?<span className="quest-state done"><CheckCircle size={13}/> OLINDI</span>:done?<span className="quest-state ready">TAYYOR</span>:<span className="quest-state"><Lock size={12}/> DAVOM ETMOQDA</span>}
     </header>
     <h4>{quest.title_uz}</h4>
     <p>{quest.description_uz}</p>
     <div className="quest-progress"><span style={{width:pct+"%"}}/></div>
     <div className="quest-meta"><small>{metricLabel[quest.metric]}: {value} / {quest.target}</small><small>{pct}%</small></div>
     <div className="quest-rewards">
      <small>Sovg‘a:</small>
      {quest.reward_qc>0&&<b className="shop-price"><Coins size={14}/>{quest.reward_qc} QC</b>}
      {quest.reward_dc>0&&<b className="shop-price dc"><Gem size={14}/>{quest.reward_dc} DC</b>}
      {reward&&<span className="quest-reward-item">{reward.image_url?<img src={reward.image_url} alt={reward.name}/>:<span className="rarity-dot"/>}<b>{reward.name}</b></span>}
     </div>
     {claimed?<span className="quest-done-note"><CheckCircle size={14}/> Sovg‘a olingan</span>
      :<button className="lime full" disabled={!done||busy===quest.id} onClick={()=>void claim(quest)}>{busy===quest.id?"Olinmoqda...":done?"Sovg‘ani olish":`Yana ${quest.target-(values[quest.metric]??0)} ${quest.metric==="level"?"daraja":quest.metric==="streak_days"?"kun":"XP"}`}</button>}
    </article>;
   })}
  </div>
  <p className="quests-foot">Topshiriq sovg‘alarini sotib olib bo‘lmaydi — faqat bajarish orqali olinadi. Daraja oshgani sari yangi sovg‘alar ochiladi.</p>
 </div>;
}
