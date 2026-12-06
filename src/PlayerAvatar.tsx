import {useEffect,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import "./shop-extra.css";

export function prettyItem(id?:string|null){
 if(!id)return "";
 return String(id)
  .replace(/^(title|badge|frame|rect-frame|avatar|theme|banner|effect|name-style|rank)[-_]/,"")
  .split(/[-_]/).filter(Boolean)
  .map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(" ");
}

export default function PlayerAvatar({profile,level,size=44,fallback="U"}:{profile?:{avatar_url?:string|null;equipped_avatar_id?:string|null;equipped_frame_id?:string|null}|null;level?:number|null;size?:number;fallback?:string}){
 const src=profile?.equipped_avatar_id?`/shop/items/${profile.equipped_avatar_id}.svg`:profile?.avatar_url||"";
 return <span className="pa-wrap" style={{width:size,height:size}}>
  <span className="pa-inner">{src?<img src={src} alt="" onError={e=>{e.currentTarget.style.display="none";}}/>:<span className="pa-letter" style={{fontSize:Math.max(11,Math.round(size*0.42))}}>{fallback}</span>}</span>
  {profile?.equipped_frame_id&&<img className="pa-frame" src={`/shop/items/${profile.equipped_frame_id}.svg`} alt="" aria-hidden="true"/>}
  {level?<span className="pa-level" style={{fontSize:Math.max(8,Math.round(size*0.22))}}>{level}</span>:null}
 </span>;
}

export function usePlayerLevels(ids:string[]){
 const [levels,setLevels]=useState<Record<string,number>>({});
 const key=ids.filter(Boolean).sort().join(",");
 useEffect(()=>{
  if(!supabaseClient||!key)return;
  let live=true;
  const list=key.split(",");
  (async()=>{
   const {data}=await supabaseClient.from("learner_stats").select("user_id,level").in("user_id",list);
   if(live&&data)setLevels(prev=>({...prev,...Object.fromEntries((data as any[]).map(r=>[r.user_id,r.level]))}));
  })();
  return()=>{live=false};
 },[key]);
 return levels;
}
