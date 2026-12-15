import {useCallback,useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import "./shop-extra.css";
import {Crown,Trophy,Flame,Star,Users,Gem,Swords,Target} from "lucide-react";
import Tournaments from "./Tournaments";
import Missions from "./Missions";
import PlayerAvatar from "./PlayerAvatar";

type Board="knowledge"|"activity"|"collection";
type Win="all"|"week"|"month";
type Row={rank_position:number;user_id:string;display_name:string;avatar_id:string|null;frame_id:string|null;level:number;score:number;tier_code?:string|null;tier_label?:string|null};
type Axe={rank:number|null;score?:number;tier_code?:string|null;tier_label?:string|null;has_board?:boolean};
type Season={id:string;code:string;starts_at:string;ends_at:string}|null;
type Award={season_id:string;user_id:string;tier_code:string;rank_position:number;score:number;title:string|null;display_name?:string};

const boards:{key:Board;label:string;icon:any;hint:string}[]=[
 {key:"knowledge",label:"Bilim",icon:Trophy,hint:"Dars, test va o‘qish natijalari asosida"},
 {key:"activity",label:"Faollik",icon:Flame,hint:"XP yig‘ish va kunlik seriya asosida"},
 {key:"collection",label:"Kolleksiya",icon:Star,hint:"Buyumlar va yutuqlar soni asosida"}
];
const windows:{key:Win;label:string}[]=[{key:"all",label:"Global"},{key:"week",label:"Haftalik"},{key:"month",label:"Oylik"}];
const tierLabel:Record<string,string>={grand:"Grand Champion",elite:"Elite Champion",master:"Master",expert:"Expert",rising:"Rising Star"};
const tierRarity:Record<string,string>={grand:"mythic",elite:"legendary",master:"legendary",expert:"epic",rising:"rare"};
const tierArt:Record<string,string>={grand:"champion-aura-grand",elite:"champion-frame-elite",master:"champion-badge-master",expert:"champion-badge-expert",rising:"champion-badge-rising"};

function timeLeft(iso?:string){
 if(!iso)return "—";
 const diff=new Date(iso).getTime()-Date.now();
 if(diff<=0)return "Tugadi";
 const days=Math.floor(diff/86400000),hours=Math.floor((diff%86400000)/3600000);
 return `${days} kun ${hours} soat`;
}

export default function Champions(){
 const [board,setBoard]=useState<Board>("activity"),[range,setRange]=useState<Win>("all");
 const [rows,setRows]=useState<Row[]>([]),[seasonRows,setSeasonRows]=useState<Row[]>([]);
 const [season,setSeason]=useState<Season>(null),[me,setMe]=useState<Axe|null>(null),[awards,setAwards]=useState<Award[]>([]);
 const [loading,setLoading]=useState(true),[notice,setNotice]=useState("");
 const [panel,setPanel]=useState<"board"|"tour"|"missions">("board");

 const load=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  setLoading(true);setNotice("");
  const [boardRes,seasonRes,statusRes,awardsRes,infoRes]=await Promise.all([
   supabaseClient.rpc("leaderboard",{p_board:board,p_window:range}),
   supabaseClient.rpc("season_board"),
   supabaseClient.rpc("my_champion_status"),
   supabaseClient.from("champion_awards").select("season_id,user_id,tier_code,rank_position,score,title").order("granted_at",{ascending:false}).limit(12),
   supabaseClient.rpc("current_season")
  ]);
  const profileIds=[...new Set([
   ...((boardRes.data??[]) as Row[]).map(row=>row.user_id),
   ...((seasonRes.data??[]) as Row[]).map(row=>row.user_id),
   ...((awardsRes.data??[]) as Award[]).map(row=>row.user_id)
  ])];
  const {data:profileRows}=profileIds.length?await supabaseClient.from("profiles").select("id,username,display_name").in("id",profileIds):{data:[] as any[]};
  const nicknameById=Object.fromEntries((profileRows??[]).map((p:any)=>[p.id,p.username||p.display_name||"Player"]));
  if(boardRes.error)setNotice("Reytingni yuklashda xatolik: "+boardRes.error.message);else setRows(((boardRes.data??[]) as Row[]).map(row=>({...row,display_name:nicknameById[row.user_id]||row.display_name})));
  if(!seasonRes.error)setSeasonRows(((seasonRes.data??[]) as Row[]).map(row=>({...row,display_name:nicknameById[row.user_id]||row.display_name})));
  if(!statusRes.error)setMe((statusRes.data??null) as Axe|null);
  if(!infoRes.error)setSeason((infoRes.data??null) as Season);
  if(!awardsRes.error)setAwards(((awardsRes.data??[]) as Award[]).map(row=>({...row,display_name:nicknameById[row.user_id]||row.display_name||"Player"})));
  setLoading(false);
 },[board,range]);

 useEffect(()=>{void load()},[load]);

 const tiers=useMemo(()=>[
  {code:"grand",range:"Top 1",rewards:"5000 QC · 1000 DC · Aura + unvon"},
  {code:"elite",range:"Top 2–3",rewards:"3000 QC · 600 DC · Ramka + unvon"},
  {code:"master",range:"Top 4–10",rewards:"2000 QC · 400 DC · Nishon"},
  {code:"expert",range:"Top 11–50",rewards:"1000 QC · 200 DC · Nishon"},
  {code:"rising",range:"Top 51–100",rewards:"500 QC · 100 DC · Nishon"}
 ],[]);

 return <section className="champ-board">
  <div className="champ-head">
   <div><small className="limeText">CHAMPIONSHIP</small><h3><Crown size={18}/> Chempionlar ligasi</h3>
    <p className="sub">Uch xil reyting — bilim, faollik va kolleksiya. Chempionlik faqat haqiqiy natija bilan olinadi, sotib olinmaydi.</p></div>
   <div className="champ-season"><small>MAVSUM {season?.code??"—"}</small><b>{timeLeft(season?.ends_at)}</b><span className="sub">tugashiga</span></div>
  </div>

  {notice&&<div className="notice">{notice}</div>}

  <div className="champ-panels">
   <button className={panel==="board"?"active":""} onClick={()=>setPanel("board")}><Trophy size={13}/> Reyting</button>
   <button className={panel==="tour"?"active":""} onClick={()=>setPanel("tour")}><Swords size={13}/> 1v1 Turnir</button>
   <button className={panel==="missions"?"active":""} onClick={()=>setPanel("missions")}><Target size={13}/> Topshiriqlar</button>
  </div>

  {panel==="tour"&&<Tournaments/>}
  {panel==="missions"&&<Missions/>}
  {panel==="board"&&<>

  <div className="champ-toolbar">
   <div className="shop-tabs">{boards.map(b=><button key={b.key} className={board===b.key?"active":""} onClick={()=>setBoard(b.key)}><b.icon size={13}/> {b.label}</button>)}</div>
   <div className="champ-windows">{windows.map(w=><button key={w.key} className={range===w.key?"active":""} onClick={()=>setRange(w.key)}>{w.label}</button>)}</div>
  </div>
  <p className="champ-hint">{boards.find(b=>b.key===board)?.hint}</p>

  <div className="champ-body">
   <div className="champ-list">
    {loading?<div className="shop-loading"><div/><div/><div/><div/></div>:rows.length?rows.map(row=>(
     <div key={row.user_id+row.rank_position} className={"champ-row"+(row.rank_position<=3?" top":"")}>
      <b className="champ-rank">{row.rank_position}</b>
      <div className="champ-avatar"><PlayerAvatar profile={{equipped_avatar_id:row.avatar_id,equipped_frame_id:row.frame_id}} level={row.level} size={40} fallback="✦"/></div>
      <div className="champ-name"><b>{row.display_name}</b><small>LVL {row.level}</small></div>
      <strong>{Number(row.score||0).toLocaleString()}</strong>
     </div>
    )):<p className="shop-empty">Hozircha natija yo‘q. Birinchi dars yoki jangdan keyin reyting shakllanadi.</p>}
   </div>

   <aside className="champ-side">
    <div className="champ-card my">
     <small>SIZNING MAVSUMDAGI O‘RNINGIZ</small>
     {me?.rank?<>
      <b className="champ-my-rank">#{me.rank}</b>
      <span className={"rarity-chip r-"+(tierRarity[me.tier_code??""]??"rare")}>{me.tier_label??tierLabel[me.tier_code??""]??"—"}</span>
      <p className="sub">Mavsum XP: {Number(me.score||0).toLocaleString()}</p>
     </>:<p className="sub">Hali reytingda yo‘q. XP yig‘ishni boshlang — mavsum oxirida eng yaxshilar mukofot oladi.</p>}
    </div>

    <div className="champ-card">
     <small>MAVSUM MUKOFOTLARI</small>
     <div className="champ-tiers">{tiers.map(t=><div key={t.code} className="champ-tier"><span className="champ-tier-emblem"><img src={`/shop/items/${tierArt[t.code]}.svg`} alt="" onError={e=>{e.currentTarget.style.display="none";}}/></span><div><b>{tierLabel[t.code]}</b><small>{t.range}</small><em>{t.rewards}</em></div></div>)}</div>
    </div>

    <div className="champ-card">
     <small><Users size={12}/> HALL OF FAME</small>
     {awards.length?awards.map(a=><div key={a.season_id+a.user_id} className="champ-award"><Gem size={13}/><b>{a.display_name??"Player"}</b><small>{tierLabel[a.tier_code]??a.tier_code} · #{a.rank_position}</small></div>)
      :<p className="sub">Hali mavsum yakunlanmagan. Birinchi chempionlar shu yerda qayd etiladi.</p>}
    </div>

    <div className="champ-card">
     <small>MAVSUM TOP 10</small>
     {seasonRows.length?seasonRows.slice(0,10).map(row=><div key={row.user_id} className="champ-award"><b>#{row.rank_position}</b><b>{row.display_name}</b><small>{row.tier_label??"—"}</small></div>)
      :<p className="sub">Mavsum jadvali hozircha bo‘sh.</p>}
    </div>
   </aside>
  </div>
  </>}
 </section>;
}
