import {useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {Award,CheckCircle2,Lock,Star,Trophy} from "lucide-react";
type Achievement={id:string;name:string;description_uz:string;category:string;requirement_type:string;requirement_count:number;reward_item_id:string|null;icon:string};
type UserAchievement={achievement_id:string;progress:number;completed_at:string|null};
const rewardNames:Record<string,string>={
 "badge-word-flame":"Word Flame badge","title-word-master":"Word Master unvoni","badge-grammar-shield":"Grammar Shield badge",
 "title-grammar-guardian":"Grammar Guardian unvoni","badge-reading-eye":"Reading Eye badge","title-reading-legend":"Reading Legend unvoni",
 "badge-ielts-diamond":"IELTS Diamond badge","title-ielts-ace":"IELTS Ace unvoni","badge-speaking-crown":"Speaking Crown badge",
 "title-speaking-king":"Speaking King unvoni","badge-battle-star":"Battle Star badge","title-battle-champion":"Battle Champion unvoni"
};
export default function Achievements(){
 const [catalog,setCatalog]=useState<Achievement[]>([]);
 const [earned,setEarned]=useState<UserAchievement[]>([]);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  try{
   const {data:{user}}=await supabaseClient.auth.getUser();
   if(!user){if(live){setNotice("Yutuqlarni ko‘rish uchun tizimga kiring.");setLoading(false);}return;}
   const [a,u]=await Promise.all([
    supabaseClient.from("achievements").select("id,name,description_uz,category,requirement_type,requirement_count,reward_item_id,icon").eq("is_active",true).order("sort_order"),
    supabaseClient.from("user_achievements").select("achievement_id,progress,completed_at").eq("user_id",user.id)
   ]);
   if(a.error)throw a.error;if(u.error)throw u.error;
   if(live){setCatalog(a.data??[]);setEarned(u.data??[]);}
  }catch(e:any){if(live)setNotice(e?.message||"Yutuqlar yuklanmadi.");}
  finally{if(live)setLoading(false);}
 })();return()=>{live=false};},[]);
 const earnedMap=useMemo(()=>new Map(earned.map(x=>[x.achievement_id,x])),[earned]);
 const completed=earned.filter(x=>!!x.completed_at).length;
 return <div className="content narrow achievements-page">
  <div className="achievements-heading"><div><small className="limeText">QUESTHUBE · TROPHY ROOM</small><h1>Yutuqlar</h1><p className="sub">Har bir yutuq haqiqiy o‘quv faoliyatingiz bilan ochiladi. Mukofotlar inventaringizga avtomatik qo‘shiladi.</p></div><Trophy size={31}/></div>
  {notice&&<div className="notice">{notice}</div>}
  {loading?<div className="profile-loading">Yutuqlar yuklanmoqda…</div>:<>
   <div className="achievement-summary"><div><b>{completed}/{catalog.length}</b><small>OCHILGAN YUTUQ</small></div><div><b>{catalog.length-completed}</b><small>OLDINDAGI MAQSAD</small></div></div>
   <div className="achievement-grid">{catalog.map(item=>{const state=earnedMap.get(item.id);const isDone=!!state?.completed_at;const value=Math.min(item.requirement_count,state?.progress??0);const pct=Math.round(value/item.requirement_count*100);return <article className={"achievement-card "+(isDone?"earned":"")} key={item.id}><div className="achievement-card-top"><span>{item.category.toUpperCase()}</span>{isDone?<CheckCircle2 size={17}/>:<Lock size={15}/>}</div><div className="achievement-icon">{item.icon}</div><h3>{item.name}</h3><p>{item.description_uz}</p><div className="achievement-progress"><i style={{width:pct+"%"}}/></div><div className="achievement-progress-label"><span>{value}/{item.requirement_count}</span><b>{isDone?"OCHILDI":pct+"%"}</b></div><div className="achievement-reward"><Star size={13}/><span>{rewardNames[item.reward_item_id||""]||item.reward_item_id||"Maxsus mukofot"}</span></div></article>;})}</div>
   <div className="achievement-note"><Award size={16}/> Unvonlar faqat tegishli yutuqni ochganda beriladi. Ularni QC bilan sotib olish mumkin emas.</div>
  </>}
 </div>;
}
