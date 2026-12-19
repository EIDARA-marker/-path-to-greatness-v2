import {useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import "./shop-extra.css";
import Champions from "./Champions";
import {Crown,Flame,Shield,Star,Trophy,Zap,Medal} from "lucide-react";
type Stat={user_id:string;xp:number;level:number;streak_days:number};
type Player={id:string;username:string|null;display_name:string|null;player_number?:string|null;avatar_url?:string|null;equipped_avatar_id?:string|null;equipped_frame_id?:string|null;equipped_badge_id?:string|null;equipped_title_id?:string|null;equipped_effect_id?:string|null;equipped_rect_frame_id?:string|null;equipped_name_style_id?:string|null;equipped_theme_id?:string|null;equipped_banner_id?:string|null};
type ShopAsset={id:string;category:string;image_url:string|null;rarity?:string|null};
const tier=(level:number)=>level>=50?{name:"LEGEND",label:"Afsonaviy",icon:"👑",className:"legend",next:0}:level>=30?{name:"MYTHIC",label:"Mif afsonasi",icon:"🔥",className:"mythic",next:50}:level>=20?{name:"GOLD",label:"Oltin jangchi",icon:"🏆",className:"gold",next:30}:level>=10?{name:"SILVER",label:"Kumush",icon:"🛡️",className:"silver",next:20}:{name:"ROOKIE",label:"Yangi boshlovchi",icon:"✦",className:"rookie",next:10};
const xpFloor=(level:number)=>Math.max(0,(level-1)*100);
const displayName=(p?:Player)=>p?.username||p?.display_name||"Player";
const titleNames:Record<string,string>={"title-speaking-king":"Speaking King","title-word-master":"Word Master","title-grammar-guardian":"Grammar Guardian","title-reading-legend":"Reading Legend","title-battle-champion":"Battle Champion","title-ielts-ace":"IELTS Ace"};
const rarityClass=(id?:string|null)=>/-(common|rare|epic|legendary|mythic)$/.test(id??"")?"r-"+String(id).split("-").pop():"";
const badgeNames:Record<string,string>={"badge-speaking-crown":"Speaking Crown","badge-word-flame":"Word Flame","badge-grammar-shield":"Grammar Shield","badge-reading-eye":"Reading Eye","badge-battle-star":"Battle Star","badge-ielts-diamond":"IELTS Diamond"};
function PlayerMark({level}:{level:number}){const t=tier(level);return <span className={"player-mark "+t.className} title={t.label}><span>{t.icon}</span><b>LVL {level}</b></span>}
export default function Profile({onSignOut}:{onSignOut?:()=>void}){
 const [userId,setUserId]=useState("");const [stats,setStats]=useState<Stat>({user_id:"",xp:0,level:1,streak_days:0});const [profile,setProfile]=useState<Player|null>(null);const [shopAssets,setShopAssets]=useState<Record<string,ShopAsset>>({});const [leaders,setLeaders]=useState<any[]>([]);const [battleLeaders,setBattleLeaders]=useState<any[]>([]);const [championRecords,setChampionRecords]=useState<any[]>([]);const [battleSeason,setBattleSeason]=useState("");const [busy,setBusy]=useState(true);const [notice,setNotice]=useState("");
 const [nicknameDraft,setNicknameDraft]=useState("");const [editingNickname,setEditingNickname]=useState(false);const [nicknameBusy,setNicknameBusy]=useState(false);const [nicknameNotice,setNicknameNotice]=useState("");
 useEffect(()=>{let live=true;async function load(){
  if(!supabaseClient){if(live){setNotice("Supabase ulanishi sozlanmagan.");setBusy(false);}return;}
  try{
   const {data:{user},error:userError}=await supabaseClient.auth.getUser();
   if(userError)throw userError;
   if(!user){if(live){setNotice("Profilni ko‘rish uchun tizimga kiring.");setBusy(false);}return;}
   const fallback:Player={id:user.id,username:user.email?.split("@")[0]??null,display_name:String(user.user_metadata?.display_name||user.user_metadata?.full_name||user.email?.split("@")[0]||"Learner")};
   if(live){setUserId(user.id);setProfile(fallback);}
   const [statRes,profileRes,leaderRes,assetRes]=await Promise.all([
    supabaseClient.from("learner_stats").select("user_id,xp,level,streak_days").eq("user_id",user.id).maybeSingle(),
    supabaseClient.from("profiles").select("id,username,display_name,player_number,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id,equipped_effect_id,equipped_rect_frame_id,equipped_name_style_id,equipped_theme_id,equipped_banner_id").eq("id",user.id).maybeSingle(),
    supabaseClient.from("learner_stats").select("user_id,xp,level,streak_days").order("xp",{ascending:false}).limit(50),
    supabaseClient.from("shop_items").select("id,category,image_url,rarity")
   ]);
   if(!live)return;
   if(statRes.data)setStats(statRes.data);else setStats({user_id:user.id,xp:0,level:1,streak_days:0});
   if(!assetRes.error)setShopAssets(Object.fromEntries((assetRes.data??[]).map((asset:any)=>[asset.id,asset])));
   if(profileRes.data)setProfile({...fallback,...profileRes.data});
   setNicknameDraft(profileRes.data?.username??"");
   if(leaderRes.error){setLeaders([]);setNotice("Profil ochildi. Global reyting hozircha yuklanmadi.");}
   else{
    const leaderRows=leaderRes.data??[];
    const ids=[...new Set([...leaderRows.map((x:any)=>x.user_id),user.id])];
    const {data:profiles}=await supabaseClient.from("profiles").select("id,username,display_name,player_number,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id,equipped_effect_id,equipped_rect_frame_id,equipped_name_style_id,equipped_theme_id,equipped_banner_id").in("id",ids);
    if(!live)return;
    const byId=Object.fromEntries((profiles??[]).map((p:any)=>[p.id,p]));
    setProfile({...fallback,...(byId[user.id]??profileRes.data??{})});
    setLeaders(leaderRows.map((x:any)=>({...x,profile:byId[x.user_id]})));
   }
   const {data:champions,error:championError}=await supabaseClient.from("season_champion_records").select("id,season_code,rating_scope,final_rating,wins,losses,champion_title,frame_item_id,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
   if(live&&!championError)setChampionRecords(champions??[]);
   const now=new Date().toISOString();
   const {data:seasonRow}=await supabaseClient.from("battle_seasons").select("id,season_code").lte("starts_at",now).gt("ends_at",now).maybeSingle();
   if(seasonRow){
    const {data:battleRows,error:battleError}=await supabaseClient.from("battle_season_ratings").select("user_id,rating_scope,rating,wins,losses,draws").eq("season_id",seasonRow.id).order("rating",{ascending:false}).limit(200);
    if(live){setBattleSeason(seasonRow.season_code??"");if(!battleError){const ids=[...new Set((battleRows??[]).map((x:any)=>x.user_id))];if(ids.length){const {data:bp}=await supabaseClient.from("profiles").select("id,username,display_name,avatar_url").in("id",ids);const bm=Object.fromEntries((bp??[]).map((p:any)=>[p.id,p]));setBattleLeaders((battleRows??[]).map((x:any)=>({...x,profile:bm[x.user_id]})));}else setBattleLeaders([]);}}
   }else if(live){setBattleSeason("");setBattleLeaders([]);}
  }catch(e:any){if(live){setNotice(e?.message||"Profil ma’lumotlarini yuklashda xatolik.");}}
  finally{if(live)setBusy(false);}
 }void load();return()=>{live=false};},[]);
 const currentLevel=Math.max(1,stats.level||1);const t=tier(currentLevel);const floor=xpFloor(currentLevel);const ceiling=currentLevel>=50?floor+100:(t.next?currentLevel*100:floor+100);const progress=Math.max(0,Math.min(100,((stats.xp-floor)/Math.max(1,ceiling-floor))*100));
 const myRank=useMemo(()=>leaders.findIndex(x=>x.user_id===userId)+1,[leaders,userId]);
 const RANK_TIERS=[{key:"novice",label:"Boshlovchi",min:1},{key:"explorer",label:"Izlanuvchi",min:5},{key:"challenger",label:"Jangchi",min:10},{key:"master",label:"Ustoz",min:20},{key:"legend",label:"Afsona",min:35}] as const;
const rankTier=(()=>{let i=0;RANK_TIERS.forEach((r,k)=>{if(currentLevel>=r.min)i=k;});return {current:RANK_TIERS[i],next:RANK_TIERS[i+1]??null};})();
 const saveNickname=async()=>{
  if(!supabaseClient||!userId)return;
  const nickname=nicknameDraft.trim().toLowerCase();
  if(!/^[a-z0-9_]{3,24}$/.test(nickname)){setNicknameNotice("Nickname 3–24 belgidan iborat bo‘lsin: a–z, 0–9 yoki _");return;}
  if(nickname===profile?.username){setEditingNickname(false);setNicknameNotice("");return;}
  setNicknameBusy(true);setNicknameNotice("");
  try{
   const {data,error}=await supabaseClient.from("profiles").upsert({
    id:userId,username:nickname,display_name:profile?.display_name||nickname
   },{onConflict:"id"}).select("id,username,display_name,player_number,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id,equipped_effect_id,equipped_rect_frame_id,equipped_name_style_id,equipped_theme_id,equipped_banner_id").single();
   if(error)throw error;
   setProfile(prev=>({...((prev??{}) as Player),...data}));
   setNicknameDraft(data.username??nickname);setEditingNickname(false);
   setNicknameNotice("Nickname saqlandi.");
  }catch(e:any){
   const message=String(e?.message??"");
   if(message.toLowerCase().includes("nickname change costs 100 dc"))setNicknameNotice("Nicknameni o‘zgartirish uchun 100 DC kerak.");
   else if(message.toLowerCase().includes("nickname")&&message.toLowerCase().includes("band"))setNicknameNotice("Bu nickname band. Boshqasini tanlang.");
   else if(message.toLowerCase().includes("duplicate key"))setNicknameNotice("Bu nickname band. Boshqasini tanlang.");
   else setNicknameNotice(message||"Nickname saqlanmadi.");
  }finally{setNicknameBusy(false);}
 };
 const copyPlayerId=async()=>{
  if(!profile?.player_number)return;
  try{await navigator.clipboard.writeText(profile.player_number);setNicknameNotice("Player ID nusxalandi.");}
  catch{setNicknameNotice("Player ID: "+profile.player_number);}
 };
 const assetSrc=(id?:string|null)=>id?(shopAssets[id]?.image_url||"/shop/items/"+id+".svg"):"";
 const avatarSrc=profile?.equipped_avatar_id?assetSrc(profile.equipped_avatar_id):profile?.avatar_url;
 const themeSrc=assetSrc(profile?.equipped_theme_id);
 const bannerSrc=assetSrc(profile?.equipped_banner_id);
 const frameSrc=assetSrc(profile?.equipped_frame_id);
 const rectFrameSrc=assetSrc(profile?.equipped_rect_frame_id);
 const badgeSrc=assetSrc(profile?.equipped_badge_id);
 const effectSrc=assetSrc(profile?.equipped_effect_id);
 return <div className="content narrow player-profile-page">
  <div className="profile-title"><div><small className="limeText">QUESTHUBE · PLAYER IDENTITY</small><h1>Mening profilim</h1><p className="sub">Har bir dars, g‘alaba va XP sizning darajangizni oshiradi.</p></div><div className="profile-actions"><Trophy size={30}/>{onSignOut&&<button className="profile-signout" onClick={onSignOut}>Log out</button>}</div></div>
  {notice&&<div className="notice">{notice}</div>}
  {busy?<div className="profile-loading">Profil yuklanmoqda…</div>:<><section className={"profile-hero "+t.className}><div className="profile-hero-bg" aria-hidden="true">{profile?.equipped_banner_id&&<img className="profile-banner" src={bannerSrc} alt=""/>}{profile?.equipped_theme_id&&<span className="profile-theme-layer" style={{backgroundImage:"linear-gradient(135deg,rgba(7,11,18,.5),rgba(7,11,18,.78)),url("+themeSrc+")",backgroundSize:"cover",backgroundPosition:"center"}}/>}</div><div className="profile-medallion">{profile?.equipped_rect_frame_id&&<img className="profile-medallion-rect" src={rectFrameSrc} alt="" aria-hidden="true"/>}<div className={"profile-medallion-circle "+rarityClass(profile?.equipped_frame_id)}><div className="profile-avatar-wrap">{avatarSrc?<img src={avatarSrc} alt="Avatar"/>:<span>✦</span>}</div>{profile?.equipped_frame_id&&<img className="profile-medallion-ring" src={frameSrc} alt="" aria-hidden="true"/>}{profile?.equipped_effect_id&&<img className="profile-medallion-effect" src={effectSrc} alt="" aria-hidden="true"/>}</div></div><div className="profile-main-info"><small>{t.name} RANK</small><div className="profile-rank"><img src={"/shop/items/rank-"+rankTier.current.key+".svg"} alt=""/><span><b>{rankTier.current.label}</b><small>{rankTier.next?`${rankTier.next.label} darajasigacha ${Math.max(0,rankTier.next.min-currentLevel)} level`:"Eng yuqori daraja"}</small></span></div><div className="profile-name-row"><h2 className={profile?.equipped_name_style_id??undefined}>{profile?.username||displayName(profile??undefined)}</h2><PlayerMark level={currentLevel}/><button type="button" className="profile-nickname-toggle" onClick={()=>{setEditingNickname(v=>!v);setNicknameNotice("");setNicknameDraft(profile?.username??"");}}>{editingNickname?"Yopish":"Nickname"}</button></div>
  <div className="profile-player-id"><span>PLAYER ID</span><b>{profile?.player_number||"Yuklanmoqda…"}</b><button type="button" disabled={!profile?.player_number} onClick={copyPlayerId}>Nusxalash</button></div>
  {editingNickname&&<div className="profile-nickname-editor"><label htmlFor="profile-nickname">Yangi nickname</label><input id="profile-nickname" value={nicknameDraft} maxLength={24} autoComplete="off" onChange={e=>setNicknameDraft(e.target.value)}/><small>3–24 belgi: faqat a–z, 0–9 va _. Birinchi nickname bepul, keyingi o‘zgartirishlar 100 DC.</small><div className="profile-nickname-actions"><button type="button" disabled={nicknameBusy} onClick={saveNickname}>{nicknameBusy?"Saqlanmoqda…":"Saqlash"}</button><button type="button" disabled={nicknameBusy} onClick={()=>{setEditingNickname(false);setNicknameDraft(profile?.username??"");}}>Bekor qilish</button></div></div>}
  {nicknameNotice&&<p className="profile-nickname-notice">{nicknameNotice}</p>}
  <p>{titleNames[profile?.equipped_title_id||""]||profile?.equipped_title_id||t.label}</p>{profile?.equipped_badge_id&&<div className="profile-equipped-badge">{badgeSrc&&<img src={badgeSrc} alt=""/>}{badgeNames[profile.equipped_badge_id]||profile.equipped_badge_id}</div>}<div className="profile-level-line"><b>LEVEL {currentLevel}</b><strong>{stats.xp.toLocaleString()} XP</strong></div><div className="profile-xp-track"><i style={{width:progress+"%"}}/></div><small>{Math.max(0,ceiling-stats.xp)} XP keyingi levelgacha</small></div><div className="profile-stats"><div><Flame/><b>{stats.streak_days}</b><small>Kunlik streak</small></div><div><Medal/><b>#{myRank||"—"}</b><small>XP reytingi</small></div></div></section>
  <div className="profile-tier-guide"><h3>Daraja rivojlanishi</h3><div className="profile-tier-grid">{[{level:"1–9",name:"Rookie",cls:"rookie",icon:"✦"},{level:"10–19",name:"Silver",cls:"silver",icon:"🛡️"},{level:"20–29",name:"Gold",cls:"gold",icon:"🏆"},{level:"30–49",name:"Mythic",cls:"mythic",icon:"🔥"},{level:"50+",name:"Legend",cls:"legend",icon:"👑"}].map((x:any)=><div key={x.name} className={"profile-tier "+x.cls+(currentLevel>=Number(x.level.split(/[–+]/)[0])?" unlocked":"")}><span>{x.icon}</span><b>{x.name}</b><small>LVL {x.level}</small></div>)}</div></div>
  <Champions/>
  <section className="profile-board"><div className="profile-section-heading"><div><small>GLOBAL XP</small><h3>O‘yinchilar reytingi</h3></div><Trophy/></div>{leaders.length?leaders.map((x:any,i:number)=><div className={"profile-rank-row "+(x.user_id===userId?"is-me":"")} key={x.user_id}><b className="profile-position">#{i+1}</b><div className="profile-mini-avatar">{x.profile?.avatar_url?<img src={x.profile.avatar_url} alt=""/>:"✦"}</div><div className="profile-rank-name"><b>{displayName(x.profile)}</b><PlayerMark level={Math.max(1,x.level||1)}/></div><strong>{Number(x.xp||0).toLocaleString()} XP</strong></div>):<p className="sub">Hozircha reyting ma’lumotlari yo‘q.</p>}</section>
  <section className="profile-board"><div className="profile-section-heading"><div><small>BATTLE RATING · {battleSeason||"CURRENT SEASON"}</small><h3>Battle reytinglari</h3></div><Shield/></div>{["vocabulary_rush","vocabulary_endurance","grammar_rush","grammar_endurance"].map(scope=>{const rows=battleLeaders.filter(x=>x.rating_scope===scope).slice(0,5);return <div key={scope} className="profile-battle-scope"><h4>{scope.replace("vocabulary","Lug‘at").replace("grammar","Grammatika").replace("rush","Tezkor").replace("endurance","Chidamlilik")}</h4>{rows.length?rows.map((x:any,i:number)=><div className={"profile-rank-row "+(x.user_id===userId?"is-me":"")} key={x.user_id+"-"+scope}><b className="profile-position">#{i+1}</b><div className="profile-mini-avatar">{x.profile?.avatar_url?<img src={x.profile.avatar_url} alt=""/>:"⚔️"}</div><div className="profile-rank-name"><b>{displayName(x.profile)}</b><PlayerMark level={leaders.find((p:any)=>p.user_id===x.user_id)?.level||1}/><small>{x.wins}W / {x.losses}L</small></div><strong>{x.rating} RP</strong></div>):<p className="sub">Hali natija yo‘q.</p>}</div>;})}</section>
  <section className="profile-board profile-champion-board"><div className="profile-section-heading"><div><small>PERMANENT LEGACY</small><h3>Chempionlik tarixi</h3></div><Trophy/></div>{championRecords.length?championRecords.map((record:any)=><article className="profile-champion-record" key={record.id}><div className="profile-champion-icon">👑</div><div className="profile-champion-info"><b>{record.champion_title}</b><small>{record.season_code} · {record.rating_scope}</small><span>{record.wins} g‘alaba · {record.losses} mag‘lubiyat · {record.final_rating} RP</span>{record.frame_item_id&&<em>Maxsus ramka inventaringizga qo‘shilgan — Shop → Inventar bo‘limidan jihozlang.</em>}</div></article>):<p className="sub">Mavsum chempioni bo‘lganingizda, tasdiqlangan unvonlaringiz va natijalaringiz shu yerda doimiy saqlanadi.</p>}</section></>}
 </div>;
}
