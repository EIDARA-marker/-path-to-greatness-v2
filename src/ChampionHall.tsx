import {useEffect,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {Crown,Medal,Trophy} from "lucide-react";
type RecordRow={id:string;season_code:string;user_id:string;username_snapshot:string;rating_scope:string;final_rating:number;wins:number;losses:number;champion_title:string;frame_item_id?:string|null;created_at:string};
export default function ChampionHall(){
 const [rows,setRows]=useState<RecordRow[]>([]);const [busy,setBusy]=useState(true);const [notice,setNotice]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  if(!supabaseClient){setNotice("Chempionlar tarixi uchun Supabase ulanishi kerak.");setBusy(false);return;}
  const {data,error}=await supabaseClient.from("season_champion_records").select("id,season_code,user_id,username_snapshot,rating_scope,final_rating,wins,losses,champion_title,frame_item_id,created_at").order("created_at",{ascending:false}).limit(100);
  if(!live)return;
  if(error){setNotice(error.message.includes("season_champion_records")?"Chempionlar tarixi jadvali hali o‘rnatilmagan. Supabase migratsiyasini ishga tushiring.":"Chempionlar tarixini yuklab bo‘lmadi: "+error.message);}
  else setRows(data??[]);
  setBusy(false);
 })();return()=>{live=false};},[]);
 return <section className="champion-hall">
  <div className="champion-hall-heading"><div><small>PERMANENT LEGACY</small><h2><Crown size={21}/> Chempionlar tarixi</h2><p>Rasmiy tasdiqlangan mavsum g‘oliblari. Yutuqlar keyingi mavsumlarda ham saqlanadi.</p></div><Trophy size={29}/></div>
  {busy?<p className="champion-empty">Tarix yuklanmoqda…</p>:notice?<p className="champion-empty">{notice}</p>:rows.length===0?<p className="champion-empty">Hozircha rasmiy chempion qayd etilmagan. Mavsum yakunlangach, administrator g‘oliblarni tasdiqlaydi.</p>:
   <div className="champion-record-list">{rows.map((r,i)=><article className="champion-record" key={r.id}><div className="champion-record-medal">{i===0?<Crown/>:<Medal/>}</div><div className="champion-record-main"><small>{r.season_code} · {r.rating_scope}</small><b>{r.username_snapshot||"QuestHubE Player"}</b><span>{r.champion_title}</span></div><div className="champion-record-stats"><b>{r.wins}W · {r.losses}L</b><small>{r.final_rating} rating</small></div>{r.frame_item_id&&<span className="champion-record-frame">✦ Ramka</span>}</article>)}</div>}
 </section>;
}
