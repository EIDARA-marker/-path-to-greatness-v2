import {useCallback,useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import "./shop-extra.css";
import {CheckCircle,Coins,Gem,Flame,Target,Trophy,RefreshCw,Gift} from "lucide-react";

type Mission={id:number;title:string;description:string;type:string;metric:string;target:number;progress:number;raw_progress:number;done:boolean;claimed:boolean;reward_xp:number;reward_qc:number;reward_dc:number;reward_item_id:string|null;period_key:string};
const typeLabel:Record<string,string>={daily:"KUNLIK",weekly:"HAFTALIK",special:"MAXSUS",long_term:"MAVSUMIY"};
const metricLabel:Record<string,string>={lessons_today:"dars",lessons_week:"dars",xp_today:"XP",xp_week:"XP",battles_today:"jang",battles_week:"jang",streak:"kun",tournament_win:"g‘alaba",tournament_match:"o‘yin"};

export default function Missions(){
 const [missions,setMissions]=useState<Mission[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState<number|null>(null);
 const [notice,setNotice]=useState("");

 const load=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  setLoading(true);
  const {data,error}=await supabaseClient.rpc("missions_board");
  if(error)setNotice("Topshiriqlar yuklanmadi: "+error.message);
  else setMissions((data??[]) as Mission[]);
  setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);

 const claim=async(id:number)=>{
  if(!supabaseClient||busy)return;
  setBusy(id);setNotice("");
  const {data,error}=await supabaseClient.rpc("mission_claim",{p_mission_id:id});
  setBusy(null);
  if(error){setNotice(error.message);return;}
  if(data?.ok===false)setNotice(data.reason==="already_claimed"?"Bu sovg‘ani allaqachon olgansiz.":"Topshiriq hali tugamagan.");
  else setNotice(["Sovg‘a olindi!",data?.reward_xp?`+${data.reward_xp} XP`:"",data?.reward_qc?`+${data.reward_qc} QC`:"",data?.reward_dc?`+${data.reward_dc} DC`:""].filter(Boolean).join(" "));
  await load();
 };

 const groups=useMemo(()=>{
  const order=["daily","weekly","special","long_term"];
  return order.map(type=>({type,rows:missions.filter(m=>m.type===type)})).filter(g=>g.rows.length);
 },[missions]);

 const doneCount=missions.filter(m=>m.done&&!m.claimed).length;

 if(loading)return <div className="shop-loading"><div/><div/><div/><div/></div>;

 return <section className="mission-board">
  <div className="turn-head">
   <div><small className="limeText">DAILY · WEEKLY</small><h3><Target size={18}/> Topshiriqlar</h3>
    <p className="sub">Har bir topshiriq haqiqiy faoliyatingizdan hisoblanadi — darslar, XP, janglar va turnir g‘alabalari. Kunlik topshiriqlar har kuni yangilanadi.</p></div>
   <button className="turn-refresh" onClick={()=>void load()}><RefreshCw size={14}/> Yangilash</button>
  </div>
  {notice&&<div className="notice">{notice}</div>}
  {doneCount>0&&<p className="turn-inline-ok"><CheckCircle size={14}/> {doneCount} topshiriq sovg‘asini olishga tayyor.</p>}
  {groups.map(g=><div key={g.type} className="mission-group">
   <small className="turn-section-title">{typeLabel[g.type]??g.type.toUpperCase()}</small>
   <div className="mission-grid">{g.rows.map(m=>{
    const pct=Math.min(100,Math.round(m.progress/Math.max(1,m.target)*100));
    return <article key={m.id} className={"mission-card "+(m.done?"is-done":"")+(m.claimed?" is-claimed":"")}>
     <header><span className={"mission-type type-"+m.type}>{typeLabel[m.type]??m.type}</span>{m.claimed?<span className="mission-state"><CheckCircle size={12}/> OLINDI</span>:m.done?<span className="mission-state ready"><Flame size={12}/> TAYYOR</span>:<span className="mission-state">{m.progress}/{m.target}</span>}</header>
     <h4>{m.title}</h4>
     <p>{m.description}</p>
     <div className="mission-track"><i style={{width:pct+"%"}}/></div>
     <small className="mission-progress">{m.progress} / {m.target} {metricLabel[m.metric]??""}</small>
     <div className="mission-rewards">
      {m.reward_xp>0&&<b className="mission-reward xp"><Trophy size={12}/>{m.reward_xp} XP</b>}
      {m.reward_qc>0&&<b className="mission-reward"><Coins size={12}/>{m.reward_qc} QC</b>}
      {m.reward_dc>0&&<b className="mission-reward dc"><Gem size={12}/>{m.reward_dc} DC</b>}
      {m.reward_item_id&&<b className="mission-reward item"><Gift size={12}/>buyum</b>}
     </div>
     {m.claimed?<span className="mission-done"><CheckCircle size={13}/> Sovg‘a olingan</span>
      :<button className="lime full" disabled={!m.done||busy===m.id} onClick={()=>void claim(m.id)}>{busy===m.id?"Olinmoqda…":m.done?"Sovg‘ani olish":"Davom etmoqda"}</button>}
    </article>;
   })}</div>
  </div>)}
  {missions.length===0&&<p className="shop-empty">Hozircha topshiriq yo‘q.</p>}
 </section>;
}
