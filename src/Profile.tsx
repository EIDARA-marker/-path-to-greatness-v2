import {useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {getLeaderboardRows,summarizeScores} from "./lib/learningMetrics.js";
import "./shop-extra.css";
import Champions from "./Champions";
import {Crown,Flame,Shield,Star,Trophy,Zap,Medal} from "lucide-react";
type Stat={user_id:string;xp:number;level:number;streak_days:number};
type Player={id:string;player_id?:string|null;player_number?:string|null;created_at?:string|null;username:string|null;display_name:string|null;avatar_url?:string|null;equipped_avatar_id?:string|null;equipped_frame_id?:string|null;equipped_badge_id?:string|null;equipped_title_id?:string|null;equipped_effect_id?:string|null;equipped_rect_frame_id?:string|null;equipped_name_style_id?:string|null;equipped_theme_id?:string|null;equipped_banner_id?:string|null};
type ShopAsset={id:string;category:string;name?:string;image_url:string|null;rarity?:string|null}; type OwnedAsset={item_id:string;quantity:number};
const tier=(level:number)=>level>=50?{name:"LEGEND",label:"Afsonaviy",icon:"👑",className:"legend",next:0}:level>=30?{name:"MYTHIC",label:"Mif afsonasi",icon:"🔥",className:"mythic",next:50}:level>=20?{name:"GOLD",label:"Oltin jangchi",icon:"🏆",className:"gold",next:30}:level>=10?{name:"SILVER",label:"Kumush",icon:"🛡️",className:"silver",next:20}:{name:"ROOKIE",label:"Yangi boshlovchi",icon:"✦",className:"rookie",next:10};
const xpFloor=(level:number)=>Math.max(0,(level-1)*100);
const displayName=(p?:Player)=>p?.username||p?.display_name||"Player";
const titleNames:Record<string,string>={"title-speaking-king":"Speaking King","title-word-master":"Word Master","title-grammar-guardian":"Grammar Guardian","title-reading-legend":"Reading Legend","title-battle-champion":"Battle Champion","title-ielts-ace":"IELTS Ace"};
const rarityClass=(id?:string|null)=>/-(common|rare|epic|legendary|mythic)$/.test(id??"")?"r-"+String(id).split("-").pop():"";
const badgeNames:Record<string,string>={"badge-speaking-crown":"Speaking Crown","badge-word-flame":"Word Flame","badge-grammar-shield":"Grammar Shield","badge-reading-eye":"Reading Eye","badge-battle-star":"Battle Star","badge-ielts-diamond":"IELTS Diamond"};
function PlayerMark({level}:{level:number}){const t=tier(level);return <span className={"player-mark "+t.className} title={t.label}><span>{t.icon}</span><b>LVL {level}</b></span>}
export default function Profile({onSignOut}:{onSignOut?:()=>void}){
 const [userId,setUserId]=useState("");const [stats,setStats]=useState<Stat>({user_id:"",xp:0,level:1,streak_days:0});const [skillProgress,setSkillProgress]=useState<Record<string,{attemptCount:number;completedCount:number;averageScore:number|null;bestScore:number|null;latestScore:number|null}>>({});const [profile,setProfile]=useState<Player|null>(null);const [achievements,setAchievements]=useState<any[]>([]);const [examHistory,setExamHistory]=useState<any[]>([]);const [attemptHistory,setAttemptHistory]=useState<any[]>([]);const [grammarTopicAccuracy,setGrammarTopicAccuracy]=useState<any[]>([]);const [weeklyActivity,setWeeklyActivity]=useState<any[]>([]);const [copyNotice,setCopyNotice]=useState("");const [shopAssets,setShopAssets]=useState<Record<string,ShopAsset>>({});const [ownedAssets,setOwnedAssets]=useState<OwnedAsset[]>([]);const [editorOpen,setEditorOpen]=useState(false);const [editorTab,setEditorTab]=useState("avatars");const [avatarBusy,setAvatarBusy]=useState(false);const [equipBusy,setEquipBusy]=useState(false);const [leaders,setLeaders]=useState<any[]>([]);const [battleLeaders,setBattleLeaders]=useState<any[]>([]);const [championRecords,setChampionRecords]=useState<any[]>([]);const [battleSeason,setBattleSeason]=useState("");const [busy,setBusy]=useState(true);const [notice,setNotice]=useState("");
 useEffect(()=>{let live=true;async function load(){
  if(!supabaseClient){if(live){setNotice("Supabase ulanishi sozlanmagan.");setBusy(false);}return;}
  try{
   const {data:{user},error:userError}=await supabaseClient.auth.getUser();
   if(userError)throw userError;
   if(!user){if(live){setNotice("Profilni ko‘rish uchun tizimga kiring.");setBusy(false);}return;}
   const fallback:Player={id:user.id,created_at:user.created_at,username:user.email?.split("@")[0]??null,display_name:String(user.user_metadata?.display_name||user.user_metadata?.full_name||user.email?.split("@")[0]||"Learner")};
   if(live){setUserId(user.id);setProfile(fallback);}
   const [statRes,profileRes,leaderRes,assetRes,inventoryRes,learningRes,lessonProgressRes,achievementCatalogRes,userAchievementRes,examAttemptsRes,grammarTopicsRes]=await Promise.all([
    supabaseClient.from("learner_stats").select("user_id,xp,level,streak_days").eq("user_id",user.id).maybeSingle(),
    supabaseClient.from("profiles").select("id,player_id,player_number,created_at,username,display_name,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id,equipped_effect_id,equipped_rect_frame_id,equipped_name_style_id,equipped_theme_id,equipped_banner_id").eq("id",user.id).maybeSingle(),
    supabaseClient.rpc("ptg_global_leaderboard",{p_limit:50}),
    supabaseClient.from("shop_items").select("id,category,name,image_url,rarity"),
    supabaseClient.from("user_inventory").select("item_id,quantity").eq("user_id",user.id),
    supabaseClient.from("learning_attempts").select("id,skill,source_id,score,correct_count,question_count,response,mistakes,metadata,submitted_at").eq("user_id",user.id).order("submitted_at",{ascending:false}).limit(500),
    supabaseClient.from("lesson_progress").select("lesson_kind,status").eq("user_id",user.id).eq("status","completed"),
    supabaseClient.from("achievements").select("id,name,description_uz,category,requirement_count,icon,reward_item_id").eq("is_active",true).order("sort_order"),
    supabaseClient.from("user_achievements").select("achievement_id,progress,completed_at").eq("user_id",user.id),
    supabaseClient.from("exam_attempts").select("id,exam_type,exam_title,duration_seconds,objective_correct,objective_total,objective_percent,section_results,responses,submitted_at").eq("user_id",user.id).order("submitted_at",{ascending:false}).limit(12),
    supabaseClient.from("grammar_topics").select("id,title").order("sort_order",{ascending:true})
   ]);
   if(!live)return;
   if(statRes.data)setStats(statRes.data);else setStats({user_id:user.id,xp:0,level:1,streak_days:0});
   setExamHistory(examAttemptsRes.error?[]:(examAttemptsRes.data??[]));
   const skillRows=learningRes.error?[]:(learningRes.data??[]);
   setAttemptHistory(skillRows.slice(0,15));
   const today=new Date();
   const dayKey=(date:Date)=>date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
   const activityDays=Array.from({length:7},(_,index)=>{const date=new Date(today);date.setDate(today.getDate()-(6-index));const key=dayKey(date);const count=skillRows.filter((row:any)=>dayKey(new Date(row.submitted_at))===key).length;return {key,label:date.toLocaleDateString("uz-UZ",{weekday:"short"}),count};});
   setWeeklyActivity(activityDays);
   if(!grammarTopicsRes.error){
    const topicsById=new Map<string,string>((grammarTopicsRes.data??[]).map((row:any)=>[String(row.id),String(row.title)] as [string,string]));
    const grouped=new Map<string,number[]>();
    skillRows.filter((row:any)=>row.skill==="grammar"&&row.source_id!=="placement-test"&&typeof row.score==="number").forEach((row:any)=>{
      const key=String(row.source_id);const values=grouped.get(key)??[];values.push(Number(row.score));grouped.set(key,values);
    });
    setGrammarTopicAccuracy([...grouped.entries()].map(([id,values])=>({id,title:topicsById.get(id)||("Mavzu #"+id),score:Math.round(values.reduce((a,b)=>a+b,0)/values.length),attempts:values.length})).sort((a,b)=>a.score-b.score));
   }
   const completedLessons=lessonProgressRes.error?[]:(lessonProgressRes.data??[]);
   const completedBySkill:Record<string,number>={vocabulary:completedLessons.filter((row:any)=>row.lesson_kind==="vocabulary").length,grammar:completedLessons.filter((row:any)=>row.lesson_kind==="grammar").length};
   const skills=["vocabulary","grammar","reading","listening","speaking","writing"];
   setSkillProgress(Object.fromEntries(skills.map(skill=>{
    const rows=skillRows.filter((row:any)=>row.skill===skill);
    const scores=summarizeScores(rows);
    return [skill,{attemptCount:rows.length,completedCount:skill==="vocabulary"||skill==="grammar"?completedBySkill[skill]:0,averageScore:scores.averageScore,bestScore:scores.bestScore,latestScore:scores.latestScore}];
   })));
   if(!achievementCatalogRes.error&&!userAchievementRes.error){
    const earnedMap=new Map<string,any>((userAchievementRes.data??[]).map((row:any)=>[row.achievement_id,row] as [string,any]));
    setAchievements((achievementCatalogRes.data??[]).map((item:any)=>({...item,progress:earnedMap.get(item.id)?.progress??0,completed_at:earnedMap.get(item.id)?.completed_at??null})));
   }
   if(learningRes.error)setNotice("Asosiy profil yuklandi, lekin ko‘nikmalar statistikasi hozircha olinmadi.");
   if(!assetRes.error)setShopAssets(Object.fromEntries((assetRes.data??[]).map((asset:any)=>[asset.id,asset])));
   if(!inventoryRes.error)setOwnedAssets((inventoryRes.data??[]) as OwnedAsset[]);
   if(profileRes.data)setProfile({...fallback,...profileRes.data});
   if(leaderRes.error){setLeaders([]);setNotice("Profil ochildi. Global reyting hozircha yuklanmadi.");}
   else{
    const leaderRows=getLeaderboardRows(leaderRes.data);
    const ids=[...new Set([...leaderRows.map((x:any)=>x.user_id),user.id])];
    const {data:profiles}=await supabaseClient.from("profiles").select("id,player_id,created_at,username,display_name,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id,equipped_effect_id,equipped_rect_frame_id,equipped_name_style_id,equipped_theme_id,equipped_banner_id").in("id",ids);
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
 const assetSrc=(id?:string|null)=>id?(shopAssets[id]?.image_url||"/shop/items/"+id+".svg"):"";
 const avatarSrc=profile?.equipped_avatar_id?assetSrc(profile.equipped_avatar_id):profile?.avatar_url;
 const themeSrc=assetSrc(profile?.equipped_theme_id);
 const bannerSrc=assetSrc(profile?.equipped_banner_id);
 const frameSrc=assetSrc(profile?.equipped_frame_id);
 const rectFrameSrc=assetSrc(profile?.equipped_rect_frame_id);
 const badgeSrc=assetSrc(profile?.equipped_badge_id);
 const effectSrc=assetSrc(profile?.equipped_effect_id);
 const playerId=profile?.player_number??"";
 const joinedLabel=profile?.created_at?new Date(profile.created_at).toLocaleDateString("uz-UZ",{year:"numeric",month:"long",day:"numeric"}):"—";
 const copyPlayerId=async()=>{if(!playerId)return;try{await navigator.clipboard.writeText(playerId);setCopyNotice("Player ID nusxalandi.");}catch{setCopyNotice("Nusxalash uchun brauzer ruxsatini tekshiring.");}};

 const equippedFields:Record<string,string>={avatars:"equipped_avatar_id",frames:"equipped_frame_id",rect_frames:"equipped_rect_frame_id",banners:"equipped_banner_id",profile_themes:"equipped_theme_id",badges:"equipped_badge_id",effects:"equipped_effect_id",titles:"equipped_title_id"};
 const ownedForTab=ownedAssets.map(x=>shopAssets[x.item_id]).filter((x):x is ShopAsset=>!!x&&x.category===editorTab);
 const saveEquipped=async(itemId:string|null)=>{
  if(!supabaseClient||!profile||equipBusy)return;
  const field=equippedFields[editorTab];if(!field)return;
  setEquipBusy(true);setNotice("");
  const result=itemId
   ?await supabaseClient.rpc("shop_equip_item",{p_item_id:itemId})
   :await supabaseClient.rpc("shop_unequip_item",{p_category:editorTab});
  setEquipBusy(false);
  if(result.error){setNotice("Bezakni jihozlab bo‘lmadi: "+result.error.message);return;}
  const update:any={[field]:itemId};
  if(editorTab==="avatars"){
   update.avatar_url=null;
   if(!itemId){
    const {error:avatarResetError}=await supabaseClient.from("profiles").update({avatar_url:null}).eq("id",userId);
    if(avatarResetError){setNotice("Standart avatarni tiklab bo‘lmadi: "+avatarResetError.message);return;}
   }
  }
  setProfile({...profile,...update});setNotice(itemId?"Tanlangan bezak profilingizga qo‘yildi.":"Bezak olib tashlandi.");
 };
 const uploadAvatar=async(event:any)=>{
  const file=event.target.files?.[0];event.target.value="";
  if(!file||!supabaseClient||!userId||avatarBusy)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setNotice("Faqat JPG, PNG yoki WEBP rasm tanlang.");return;}
  if(file.size>2*1024*1024){setNotice("Rasm hajmi 2 MB dan oshmasin.");return;}
  setAvatarBusy(true);setNotice("");
  const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
  const path=userId+"/avatar-"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+ext;
  const {error:uploadError}=await supabaseClient.storage.from("avatars").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
  if(uploadError){setAvatarBusy(false);setNotice("Rasm yuklanmadi: "+uploadError.message);return;}
  const {data}=supabaseClient.storage.from("avatars").getPublicUrl(path);
  const {error:unequipError}=await supabaseClient.rpc("shop_unequip_item",{p_category:"avatars"});
  if(unequipError){setAvatarBusy(false);await supabaseClient.storage.from("avatars").remove([path]);setNotice("Avvalgi avatarni yechib bo‘lmadi: "+unequipError.message);return;}
  const {error:updateError}=await supabaseClient.from("profiles").update({avatar_url:data.publicUrl}).eq("id",userId);
  setAvatarBusy(false);
  if(updateError){await supabaseClient.storage.from("avatars").remove([path]);setNotice("Profil rasmi saqlanmadi: "+updateError.message);return;}
  setProfile(prev=>prev?({...prev,avatar_url:data.publicUrl,equipped_avatar_id:null}):prev);
  setNotice("Profil rasmi yangilandi.");
 };

 const earnedAchievements=achievements.filter((item:any)=>!!item.completed_at).length;
 return <div className="content narrow player-profile-page">
  <div className="profile-title"><div><small className="limeText">QUESTHUBE · PLAYER IDENTITY</small><h1>Mening profilim</h1><p className="sub">Har bir dars, g‘alaba va XP sizning darajangizni oshiradi.</p></div><div className="profile-actions"><Trophy size={30}/>{onSignOut&&<button className="profile-signout" onClick={onSignOut}>Log out</button>}</div></div>
  {notice&&<div className="notice">{notice}</div>}
  {busy?<div className="profile-loading">Profil yuklanmoqda…</div>:<><section className={"profile-hero "+t.className}><div className="profile-hero-bg" aria-hidden="true">{profile?.equipped_banner_id&&<img className="profile-banner" src={bannerSrc} alt=""/>}{profile?.equipped_theme_id&&<span className="profile-theme-layer" style={{backgroundImage:"linear-gradient(135deg,rgba(7,11,18,.5),rgba(7,11,18,.78)),url("+themeSrc+")",backgroundSize:"cover",backgroundPosition:"center"}}/>}</div><div className="profile-medallion">{profile?.equipped_rect_frame_id&&<img className="profile-medallion-rect" src={rectFrameSrc} alt="" aria-hidden="true"/>}<div className={"profile-medallion-circle "+rarityClass(profile?.equipped_frame_id)}><div className="profile-avatar-wrap">{avatarSrc?<img src={avatarSrc} alt="Avatar"/>:<span>✦</span>}</div>{profile?.equipped_frame_id&&<img className="profile-medallion-ring" src={frameSrc} alt="" aria-hidden="true"/>}{profile?.equipped_effect_id&&<img className="profile-medallion-effect" src={effectSrc} alt="" aria-hidden="true"/>}</div></div><div className="profile-main-info"><small>{t.name} RANK</small><div className="profile-rank"><img src={"/shop/items/rank-"+rankTier.current.key+".svg"} alt=""/><span><b>{rankTier.current.label}</b><small>{rankTier.next?`${rankTier.next.label} darajasigacha ${Math.max(0,rankTier.next.min-currentLevel)} level`:"Eng yuqori daraja"}</small></span></div><div className="profile-name-row"><h2 className={profile?.equipped_name_style_id??undefined}>{displayName(profile??undefined)}</h2><PlayerMark level={currentLevel}/></div><div className="profile-player-id" style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",margin:"8px 0 12px",padding:"9px 12px",border:"1px solid rgba(255,255,255,.12)",borderRadius:12,background:"rgba(255,255,255,.035)"}}><span style={{fontSize:11,opacity:.7,letterSpacing:1}}>PLAYER ID</span><strong style={{fontVariantNumeric:"tabular-nums",letterSpacing:1}}>{playerId||"ID tayyorlanmoqda"}</strong><button type="button" disabled={!playerId} onClick={()=>void copyPlayerId()} style={{marginLeft:"auto"}}>Nusxalash</button></div>{copyNotice&&<small className="sub">{copyNotice}</small>}<p>{titleNames[profile?.equipped_title_id||""]||profile?.equipped_title_id||t.label}</p>{profile?.equipped_badge_id&&<div className="profile-equipped-badge">{badgeSrc&&<img src={badgeSrc} alt=""/>}{badgeNames[profile.equipped_badge_id]||profile.equipped_badge_id}</div>}<div className="profile-level-line"><b>LEVEL {currentLevel}</b><strong>{stats.xp.toLocaleString()} XP</strong></div><div className="profile-xp-track"><i style={{width:progress+"%"}}/></div><small>{Math.max(0,ceiling-stats.xp)} XP keyingi levelgacha</small></div><div className="profile-stats"><div><Flame/><b>{stats.streak_days}</b><small>Kunlik streak</small></div><div><Medal/><b>#{myRank||"—"}</b><small>XP reytingi</small></div></div></section>
  <div className="profile-customize-actions"><button type="button" className="profile-customize-button" onClick={()=>setEditorOpen(v=>!v)}>{editorOpen?"Sozlashni yopish":"Profilni sozlash"}</button></div>
  {editorOpen&&<section className="profile-board profile-editor">
   <div className="profile-section-heading"><div><small>PLAYER CUSTOMIZATION</small><h3>Profil ko‘rinishini sozlash</h3></div><Shield/></div>
   <div className="profile-editor-tabs">{[{id:"avatars",label:"Avatar"},{id:"frames",label:"Ramka"},{id:"rect_frames",label:"Panel"},{id:"banners",label:"Fon"},{id:"profile_themes",label:"Mavzu"},{id:"badges",label:"Nishon"},{id:"effects",label:"Effekt"},{id:"titles",label:"Unvon"}].map(x=><button type="button" key={x.id} className={editorTab===x.id?"active":""} onClick={()=>setEditorTab(x.id)}>{x.label}</button>)}</div>
   {editorTab==="avatars"&&<div className="profile-upload-row"><label className="profile-upload-button" htmlFor="profile-avatar-upload">{avatarBusy?"Rasm yuklanmoqda…":"Telefoningizdan rasm yuklash"}</label><input id="profile-avatar-upload" type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadAvatar} disabled={avatarBusy}/><small>JPG, PNG yoki WEBP · 2 MB gacha</small></div>}
   <div className="profile-owned-assets">{ownedForTab.length?ownedForTab.map(item=><article className="profile-owned-asset" key={item.id}><div className="profile-owned-preview">{item.image_url?<img src={item.image_url} alt={item.name||item.id}/>:<span>✦</span>}</div><b>{item.name||item.id}</b><button type="button" disabled={equipBusy} onClick={()=>void saveEquipped(item.id)}>{(profile as any)?.[equippedFields[editorTab]]===item.id?"Jihozlangan":"Jihozlash"}</button></article>):<p className="sub">Bu turdagi sotib olingan bezak inventaringizda yo‘q. Shop → Inventar bo‘limidan ko‘rishingiz mumkin.</p>}</div>
   <div className="profile-editor-footer"><button type="button" disabled={equipBusy||(!(profile as any)?.[equippedFields[editorTab]]&&!(editorTab==="avatars"&&profile?.avatar_url))} onClick={()=>void saveEquipped(null)}>Standart holatga qaytarish</button><small>Faqat inventaringizdagi buyumlarni jihozlay olasiz.</small></div>
  </section>}
  <section className="profile-board profile-player-id"><div className="profile-section-heading"><div><small>PLAYER ID · ACCOUNT IDENTITY</small><h3>O‘yinchi identifikatori</h3></div><Shield/></div><div className="profile-id-value">{playerId||"Player ID yuklanmadi"}</div><p>Bu sizning doimiy ID raqamingiz. Nickname o‘zgarsa ham ID o‘zgarmaydi.</p><div className="profile-id-footer"><span>Ro‘yxatdan o‘tgan: <b>{joinedLabel}</b></span><button type="button" onClick={copyPlayerId} disabled={!playerId}>ID ni nusxalash</button></div>{copyNotice&&<small className="profile-copy-notice">{copyNotice}</small>}</section>
  <section className="profile-board profile-skill-progress"><div className="profile-section-heading"><div><small>LEARNING ANALYTICS</small><h3>Ko‘nikmalar bo‘yicha rivojlanish</h3></div><Star/></div><div className="profile-skill-grid">{[{key:"vocabulary",label:"Vocabulary"},{key:"grammar",label:"Grammar"},{key:"reading",label:"Reading"},{key:"listening",label:"Listening"},{key:"speaking",label:"Speaking"},{key:"writing",label:"Writing"}].map(skill=>{const item=skillProgress[skill.key]??{attemptCount:0,completedCount:0,averageScore:null,bestScore:null,latestScore:null};return <article className="profile-skill-card" key={skill.key}><small>{skill.label}</small><b>{item.attemptCount}</b><span>saqlangan urinish</span>{(skill.key==="vocabulary"||skill.key==="grammar")&&<><strong>{item.completedCount}</strong><small>tugatilgan dars</small></>}<strong>{item.averageScore===null?"—":item.averageScore+"%"}</strong><small>O‘rtacha baholangan natija</small></article>;})}</div><p className="sub">Faqat bazada saqlangan urinishlar hisoblanadi. Bahosiz transkriptlar urinishlar soniga kiradi, lekin foizni sun’iy pasaytirmaydi.</p></section>
  <section className="profile-board profile-exam-history"><div className="profile-section-heading"><div><small>SAVED EXAM ATTEMPTS</small><h3>Mock imtihonlar tarixi</h3></div><Trophy/></div>{examHistory.length?examHistory.map((attempt:any)=><article className="profile-skill-card" key={attempt.id} style={{marginBottom:10}}><b>{attempt.exam_title||attempt.exam_type}</b><small>{new Date(attempt.submitted_at).toLocaleString("uz-UZ")} · {Math.round(Number(attempt.duration_seconds||0)/60)} daqiqa</small><strong>{attempt.objective_percent===null?"Baholanmagan":Number(attempt.objective_percent).toFixed(1)+"%"}</strong><small>{attempt.objective_correct}/{attempt.objective_total} to‘g‘ri</small><details><summary>Javoblar va bo‘lim natijalarini ko‘rish</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",fontSize:11}}>{JSON.stringify({sections:attempt.section_results,responses:attempt.responses},null,2)}</pre></details></article>):<p className="sub">Hali saqlangan mock imtihon natijasi yo‘q.</p>}</section>
  <section className="profile-board"><div className="profile-section-heading"><div><small>WEEKLY ACTIVITY · SERVER SYNC</small><h3>Haftalik faollik</h3></div><Trophy/></div><div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:8,alignItems:"end",minHeight:100}}>{weeklyActivity.map((day:any)=><div key={day.key} style={{display:"grid",gap:5,textAlign:"center"}}><b>{day.count}</b><div style={{height:Math.max(6,Math.min(64,day.count*8))+"px",background:"#a5ff32",borderRadius:6,opacity:day.count?1:.25}}/><small>{day.label}</small></div>)}</div><p className="sub">Bu grafik boshqa qurilmada ham serverdagi saqlangan urinishlardan tiklanadi.</p></section>
  <section className="profile-board"><div className="profile-section-heading"><div><small>TOPIC ACCURACY</small><h3>Grammar mavzulari bo‘yicha aniqlik</h3></div><Trophy/></div>{grammarTopicAccuracy.length?grammarTopicAccuracy.slice(0,12).map((item:any)=><article key={item.id} style={{display:"grid",gridTemplateColumns:"1fr auto",gap:8,padding:"9px 0",borderBottom:"1px solid rgba(255,255,255,.08)"}}><span>{item.title}<small style={{display:"block",opacity:.65}}>{item.attempts} urinish</small></span><b>{item.score}%</b></article>):<p className="sub">Mavzu bo‘yicha saqlangan test natijalari hozircha yo‘q.</p>}</section>
  <section className="profile-board"><div className="profile-section-heading"><div><small>LEARNING HISTORY</small><h3>Oxirgi o‘quv urinishlari</h3></div><Trophy/></div>{attemptHistory.length?attemptHistory.map((attempt:any)=><article key={attempt.id} style={{padding:"10px 0",borderBottom:"1px solid rgba(255,255,255,.08)"}}><b>{({vocabulary:"Vocabulary",grammar:"Grammar",reading:"Reading",listening:"Listening",speaking:"Speaking",writing:"Writing"} as any)[attempt.skill]||attempt.skill}</b><small style={{display:"block",opacity:.65}}>{new Date(attempt.submitted_at).toLocaleString("uz-UZ")} · {attempt.source_id}</small><strong>{attempt.score===null?"Bahosiz":Number(attempt.score).toFixed(1)+"%"}</strong><details><summary>Javoblar, xatolar va izohlar</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",fontSize:11}}>{JSON.stringify({response:attempt.response,mistakes:attempt.mistakes,metadata:attempt.metadata},null,2)}</pre></details></article>):<p className="sub">Hali saqlangan urinishlar yo‘q.</p>}</section>
  <section className="profile-board profile-achievements"><div className="profile-section-heading"><div><small>PROGRESS REWARDS</small><h3>Natija bilan ochiladigan yutuqlar</h3></div><Trophy/></div><div className="profile-achievement-summary"><b>{earnedAchievements}/{achievements.length}</b><span>ochilgan yutuq</span></div>{achievements.length?<div className="profile-achievement-grid">{achievements.map((item:any)=>{const done=!!item.completed_at;const value=Math.min(item.requirement_count,Number(item.progress||0));const pct=item.requirement_count?Math.round(value/item.requirement_count*100):0;return <article className={"profile-achievement-card "+(done?"earned":"")} key={item.id}><div className="profile-achievement-top"><span>{item.icon||"🏅"}</span><small>{done?"OCHILDI":pct+"%"}</small></div><b>{item.name}</b><p>{item.description_uz}</p><div className="profile-achievement-track"><i style={{width:pct+"%"}}/></div><small>{value}/{item.requirement_count} · {done?"Mukofot ochildi":"Keyingi maqsad"}</small></article>;})}</div>:<p className="sub">Yutuqlar ro‘yxati hozircha yuklanmadi.</p>}<p className="sub">Unvon va nishonlar faqat tegishli o‘quv natijasiga erishilganda ochiladi. Bezaklarni sotib olish rivojlanish sharti emas.</p></section>
  <div className="profile-tier-guide"><h3>Daraja rivojlanishi</h3><div className="profile-tier-grid">{[{level:"1–9",name:"Rookie",cls:"rookie",icon:"✦"},{level:"10–19",name:"Silver",cls:"silver",icon:"🛡️"},{level:"20–29",name:"Gold",cls:"gold",icon:"🏆"},{level:"30–49",name:"Mythic",cls:"mythic",icon:"🔥"},{level:"50+",name:"Legend",cls:"legend",icon:"👑"}].map((x:any)=><div key={x.name} className={"profile-tier "+x.cls+(currentLevel>=Number(x.level.split(/[–+]/)[0])?" unlocked":"")}><span>{x.icon}</span><b>{x.name}</b><small>LVL {x.level}</small></div>)}</div></div>
  <Champions/>
  <section className="profile-board"><div className="profile-section-heading"><div><small>GLOBAL XP</small><h3>O‘yinchilar reytingi</h3></div><Trophy/></div>{leaders.length?leaders.map((x:any,i:number)=><div className={"profile-rank-row "+(x.user_id===userId?"is-me":"")} key={x.user_id}><b className="profile-position">#{i+1}</b><div className="profile-mini-avatar">{x.profile?.avatar_url?<img src={x.profile.avatar_url} alt=""/>:"✦"}</div><div className="profile-rank-name"><b>{displayName(x.profile)}</b><PlayerMark level={Math.max(1,x.level||1)}/></div><strong>{Number(x.xp||0).toLocaleString()} XP</strong></div>):<p className="sub">Hozircha reyting ma’lumotlari yo‘q.</p>}</section>
  <section className="profile-board"><div className="profile-section-heading"><div><small>BATTLE RATING · {battleSeason||"CURRENT SEASON"}</small><h3>Battle reytinglari</h3></div><Shield/></div>{["vocabulary_rush","vocabulary_endurance","grammar_rush","grammar_endurance"].map(scope=>{const rows=battleLeaders.filter(x=>x.rating_scope===scope).slice(0,5);return <div key={scope} className="profile-battle-scope"><h4>{scope.replace("vocabulary","Lug‘at").replace("grammar","Grammatika").replace("rush","Tezkor").replace("endurance","Chidamlilik")}</h4>{rows.length?rows.map((x:any,i:number)=><div className={"profile-rank-row "+(x.user_id===userId?"is-me":"")} key={x.user_id+"-"+scope}><b className="profile-position">#{i+1}</b><div className="profile-mini-avatar">{x.profile?.avatar_url?<img src={x.profile.avatar_url} alt=""/>:"⚔️"}</div><div className="profile-rank-name"><b>{displayName(x.profile)}</b><PlayerMark level={leaders.find((p:any)=>p.user_id===x.user_id)?.level||1}/><small>{x.wins}W / {x.losses}L</small></div><strong>{x.rating} RP</strong></div>):<p className="sub">Hali natija yo‘q.</p>}</div>;})}</section>
  <section className="profile-board profile-champion-board"><div className="profile-section-heading"><div><small>PERMANENT LEGACY</small><h3>Chempionlik tarixi</h3></div><Trophy/></div>{championRecords.length?championRecords.map((record:any)=><article className="profile-champion-record" key={record.id}><div className="profile-champion-icon">👑</div><div className="profile-champion-info"><b>{record.champion_title}</b><small>{record.season_code} · {record.rating_scope}</small><span>{record.wins} g‘alaba · {record.losses} mag‘lubiyat · {record.final_rating} RP</span>{record.frame_item_id&&<em>Maxsus ramka inventaringizga qo‘shilgan — Shop → Inventar bo‘limidan jihozlang.</em>}</div></article>):<p className="sub">Mavsum chempioni bo‘lganingizda, tasdiqlangan unvonlaringiz va natijalaringiz shu yerda doimiy saqlanadi.</p>}</section></>}
 </div>;
}
