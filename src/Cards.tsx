import {useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {Award,BookOpen,Lock,Star,Trophy,UserRound} from "lucide-react";

type CatalogCard={id:string;name:string;subject:string;rarity:string;description_uz:string;unlock_kind:string;unlock_count:number;icon:string};
type OwnedCard={card_id:string;level:number;xp:number;acquired_at:string};
const subjectNames:Record<string,string>={vocabulary:"Vocabulary",grammar:"Grammar",reading:"Reading",writing:"Writing",speaking:"Speaking"};
const rarityNames:Record<string,string>={common:"COMMON",rare:"RARE",epic:"EPIC",legendary:"LEGENDARY"};
const fallbackCatalog:CatalogCard[]=[{id:"local-vocab",name:"Word Explorer",subject:"vocabulary",rarity:"common",description_uz:"Lug‘at darslarini bajarib so‘z kartasini oching.",unlock_kind:"vocabulary",unlock_count:5,icon:"📚"},{id:"local-grammar",name:"Grammar Guardian",subject:"grammar",rarity:"rare",description_uz:"Grammatika mavzularini o‘rganib kartani oching.",unlock_kind:"grammar",unlock_count:5,icon:"🛡️"},{id:"local-reading",name:"Reading Scout",subject:"reading",rarity:"common",description_uz:"Reading mashqlarida qatnashib bilim kartasini oching.",unlock_kind:"reading",unlock_count:3,icon:"🌲"},{id:"local-writing",name:"Writing Creator",subject:"writing",rarity:"epic",description_uz:"Writing topshiriqlarini bajaring.",unlock_kind:"writing",unlock_count:3,icon:"✍️"},{id:"local-speaking",name:"Speaking Star",subject:"speaking",rarity:"rare",description_uz:"Speaking topshiriqlarini bajaring.",unlock_kind:"speaking",unlock_count:3,icon:"🎙️"},{id:"local-battle",name:"Battle Champion",subject:"grammar",rarity:"legendary",description_uz:"Battle rating orqali kartani oching.",unlock_kind:"grammar",unlock_count:10,icon:"⚔️"}];\nconst tier=(level:number)=>level>=50?{name:"LEGEND",icon:"👑",cls:"legend"}:level>=30?{name:"MYTHIC",icon:"🔥",cls:"mythic"}:level>=20?{name:"GOLD",icon:"🏆",cls:"gold"}:level>=10?{name:"SILVER",icon:"🛡️",cls:"silver"}:{name:"ROOKIE",icon:"✦",cls:"rookie"};
export default function Cards(){
 const [tab,setTab]=useState<"player"|"knowledge">("player");
 const [profile,setProfile]=useState<any>(null);
 const [stats,setStats]=useState<any>({level:1,xp:0,streak_days:0});
 const [catalog,setCatalog]=useState<CatalogCard[]>([]);
 const [owned,setOwned]=useState<OwnedCard[]>([]);
 const [progress,setProgress]=useState<Record<string,number>>({});
 const [battleRating,setBattleRating]=useState(1000);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  try{
   const {data:{user:current}}=await supabaseClient.auth.getUser();
   if(!current){if(live){setNotice("Kartalarni ko‘rish uchun tizimga kiring.");setLoading(false);}return;}
   const now=new Date().toISOString();
   const [p,s,c,o,l,w,sp,ra,season]=await Promise.all([
    supabaseClient.from("profiles").select("id,username,display_name,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_title_id").eq("id",current.id).maybeSingle(),
    supabaseClient.from("learner_stats").select("level,xp,streak_days").eq("user_id",current.id).maybeSingle(),
    supabaseClient.from("knowledge_cards").select("id,name,subject,rarity,description_uz,unlock_kind,unlock_count,icon").eq("is_active",true).order("sort_order"),
    supabaseClient.from("user_knowledge_cards").select("card_id,level,xp,acquired_at").eq("user_id",current.id),
    supabaseClient.from("lesson_progress").select("lesson_kind,lesson_id").eq("user_id",current.id).eq("status","completed"),
    supabaseClient.from("writing_submissions").select("id",{count:"exact",head:true}).eq("user_id",current.id),
    supabaseClient.from("speaking_submissions").select("id",{count:"exact",head:true}).eq("user_id",current.id),
    supabaseClient.from("reading_attempts").select("task_id").eq("user_id",current.id),
    supabaseClient.from("battle_seasons").select("id").lte("starts_at",now).gt("ends_at",now).maybeSingle()
   ]);
   if(p.error)setNotice("Profil ma’lumotlari yuklanmadi: "+p.error.message);if(c.error)setNotice("Bilim kartalari katalogi yuklanmadi: "+c.error.message);if(o.error)setNotice("Kolleksiya ma’lumotlari yuklanmadi: "+o.error.message);
   let rating=1000;
   if(season.data?.id){const {data:ranks}=await supabaseClient.from("battle_season_ratings").select("rating").eq("season_id",season.data.id).eq("user_id",current.id).order("rating",{ascending:false}).limit(1);if(ranks?.[0])rating=ranks[0].rating;}
   const counts:Record<string,number>={vocabulary:0,grammar:0,reading:0,writing:w.count??0,speaking:sp.count??0};
   const seen:Record<string,Set<string>>={};
   for(const row of l.data??[]){if(!seen[row.lesson_kind])seen[row.lesson_kind]=new Set();seen[row.lesson_kind].add(String(row.lesson_id));}
   for(const key of ["vocabulary","grammar"])counts[key]=seen[key]?.size??0;counts.reading=(ra.data??[]).length;
   if(live){setProfile(p.data);setStats(s.data??{level:1,xp:0,streak_days:0});setCatalog(c.data?.length?c.data:fallbackCatalog);setOwned(o.data??[]);setProgress(counts);setBattleRating(rating);}
  }catch(error:any){if(live)setNotice(error?.message||"Kartalarni yuklashda xatolik.");}
  finally{if(live)setLoading(false);}
 })();return()=>{live=false};},[]);
 const ownedMap=useMemo(()=>new Map(owned.map(card=>[card.card_id,card])),[owned]);
 const level=Math.max(1,Number(stats.level||1));const rank=tier(level);
 const name=profile?.display_name||profile?.username||"QuestHubE Player";
 const avatar=profile?.equipped_avatar_id?"/shop/items/"+profile.equipped_avatar_id+".svg":profile?.avatar_url;
 const frame=profile?.equipped_frame_id?"/shop/items/"+profile.equipped_frame_id+".svg":null;
 return <div className="content narrow collection-page">
  <div className="collection-heading"><div><small className="limeText">QUESTHUBE · COLLECTION</small><h1>Kartalar kolleksiyasi</h1><p className="sub">Rivojlanishingizni ko‘rsating va bilim kartalarini darslar orqali oching.</p></div><Award size={30}/></div>
  {notice&&<div className="notice">{notice}</div>}
  <div className="collection-tabs"><button className={tab==="player"?"active":""} onClick={()=>setTab("player")}><UserRound size={16}/> O‘quvchi kartasi</button><button className={tab==="knowledge"?"active":""} onClick={()=>setTab("knowledge")}><BookOpen size={16}/> Bilim kartalari <span>{owned.length}/{catalog.length}</span></button></div>
  {loading?<div className="profile-loading">Kolleksiya yuklanmoqda…</div>:tab==="player"?<>
   <section className={"player-collectible-card "+rank.cls}>
    <div className="player-card-top"><span>QUESTHUBE · PLAYER CARD</span><b>{rank.icon} {rank.name}</b></div>
    <div className="player-card-art">{avatar?<img src={avatar} alt="Avatar"/>:<span>✦</span>}{frame&&<img className="player-card-frame" src={frame} alt=""/>}<div className="player-card-level">LVL {level}</div></div>
    <div className="player-card-info"><small>PLAYER</small><h2>{name}</h2><p>{profile?.equipped_title_id||"Rivojlanayotgan o‘quvchi"}</p></div>
    <div className="player-card-stats"><div><b>{Number(stats.xp||0).toLocaleString()}</b><small>XP</small></div><div><b>{Number(stats.streak_days||0)}</b><small>STREAK</small></div><div><b>{battleRating}</b><small>TOP RP</small></div></div>
    <div className="player-card-footer"><span>LEARN · COMPETE · GROW</span><Trophy size={18}/></div>
   </section>
   <div className="collection-tip"><Star size={17}/> O‘quvchi kartangiz daraja, XP, streak va jihozlangan avatar bilan avtomatik yangilanadi.</div>
  </>:<>
   <div className="knowledge-summary"><div><b>{owned.length}</b><small>OCHILGAN KARTA</small></div><div><b>{catalog.length-owned.length}</b><small>QULFLANGAN KARTA</small></div><div><b>{Object.values(progress).reduce((a,b)=>a+b,0)}</b><small>BAJARILGAN FAOLIYAT</small></div></div>
   <div className="knowledge-card-grid">{catalog.map(card=>{
    const unlocked=ownedMap.get(card.id);const count=progress[card.unlock_kind]??0;const pct=Math.min(100,Math.round(count/card.unlock_count*100));
    return <article className={"knowledge-card "+card.rarity+(unlocked?" unlocked":" locked")} key={card.id}>
     <div className="knowledge-card-top"><span>{rarityNames[card.rarity]||card.rarity.toUpperCase()}</span>{unlocked?<b>✓ OCHILGAN</b>:<Lock size={14}/>}</div>
     <div className="knowledge-card-icon">{card.icon}</div>
     <small>{subjectNames[card.subject]||card.subject}</small><h3>{card.name}</h3><p>{card.description_uz}</p>
     {unlocked?<div className="knowledge-card-level"><b>LEVEL {unlocked.level}</b><span>{unlocked.xp} CARD XP</span></div>:<><div className="knowledge-card-progress"><i style={{width:pct+"%"}}/></div><small>{count}/{card.unlock_count} — ochish uchun</small></>}
    </article>;
   })}</div>
  </>}
 </div>;
}
