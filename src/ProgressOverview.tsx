import {useCallback,useEffect,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {Award,RefreshCw,Sparkles} from "lucide-react";

function rankFor(xp:number){
 if(xp>=4000)return {name:"Legend",next:null,lower:4000};
 if(xp>=1500)return {name:"Expert",next:4000,lower:1500};
 if(xp>=500)return {name:"Achiever",next:1500,lower:500};
 if(xp>=100)return {name:"Explorer",next:500,lower:100};
 return {name:"Beginner",next:100,lower:0};
}
export default function ProgressOverview(){
 const [xp,setXp]=useState(0),[loading,setLoading]=useState(true),[notice,setNotice]=useState("");
 const load=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);setNotice("Progress ma’lumotlari uchun Supabase kerak.");return;}
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError||!user){setNotice("Progress ma’lumotini olish uchun tizimga kiring.");setLoading(false);return;}
  const {data,error}=await supabaseClient.from("user_progression").select("xp_total").eq("user_id",user.id).maybeSingle();
  if(error)setNotice("XP ma’lumotini yuklab bo‘lmadi: "+error.message);
  else{setXp(Number(data?.xp_total??0));setNotice("");}
  setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 const rank=rankFor(xp);
 const progress=rank.next===null?100:Math.max(0,Math.min(100,(xp-rank.lower)/(rank.next-rank.lower)*100));
 return <section className="word progression-card">
  <div className="section-row"><div><small className="limeText">YOUR PROGRESSION</small><h2><Award size={19} style={{verticalAlign:"middle"}}/> {rank.name}</h2></div><button onClick={()=>{setLoading(true);void load();}} disabled={loading} aria-label="Refresh XP"><RefreshCw size={16}/></button></div>
  <div className="progression-xp"><b>{xp.toLocaleString()} XP</b><span>{rank.next===null?"Eng yuqori bosqich":(rank.next-xp)+" XP keyingi rankgacha"}</span></div>
  <div className="progress-track"><div className="progress-fill" style={{width:progress+"%"}}/></div>
  <div className="progression-ranks"><span>Beginner</span><span>Explorer</span><span>Achiever</span><span>Expert</span><span>Legend</span></div>
  {notice&&<small className="progression-note">{notice}</small>}
  <small className="progression-note"><Sparkles size={13}/> Grammar, Review, Writing, Speaking, Battle va DTM natijalari XP beradi.</small>
 </section>;
}
