import {useCallback,useEffect,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {CalendarDays,CheckCircle2,Clock,LogOut,RefreshCw,Trophy,Users} from "lucide-react";
type Tournament={id:string;title:string;description:string;mode:"vocabulary"|"grammar"|"mixed";starts_at:string;registration_opens_at:string;registration_closes_at:string;max_participants:number;status:string};
const modeName={vocabulary:"Vocabulary",grammar:"Grammar",mixed:"Aralash"};
const statusName:Record<string,string>={published:"Ro‘yxatdan o‘tish",registration_closed:"Ro‘yxat yopilgan",in_progress:"Davom etmoqda",completed:"Yakunlangan",cancelled:"Bekor qilingan"};
export default function Tournaments(){
 const [items,setItems]=useState<Tournament[]>([]);
 const [joined,setJoined]=useState<string[]>([]);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const load=useCallback(async()=>{
  if(!supabaseClient){setNotice("Supabase ulanishi sozlanmagan.");return;}
  setBusy(true);setNotice("");
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError||!user){setNotice("Musobaqalarda qatnashish uchun tizimga kiring.");setBusy(false);return;}
  const [tournaments,entries]=await Promise.all([
   supabaseClient.from("battle_tournaments").select("id,title,description,mode,starts_at,registration_opens_at,registration_closes_at,max_participants,status").neq("status","draft").order("starts_at"),
   supabaseClient.from("battle_tournament_participants").select("tournament_id").eq("user_id",user.id)
  ]);
  if(tournaments.error)setNotice("Musobaqalarni yuklab bo‘lmadi: "+tournaments.error.message);
  else setItems((tournaments.data??[]) as Tournament[]);
  if(entries.error)console.warn("Tournament registrations could not be loaded",entries.error);
  else setJoined((entries.data??[]).map(x=>x.tournament_id));
  setBusy(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 async function join(item:Tournament){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("battle_tournament_join",{p_tournament_id:item.id});
  if(error)setNotice(error.message);
  else setNotice(data?.joined?"Musobaqaga muvaffaqiyatli qo‘shildingiz.":"Siz allaqachon ro‘yxatdan o‘tgansiz.");
  await load();
 }
 async function leave(item:Tournament){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("battle_tournament_leave",{p_tournament_id:item.id});
  if(error)setNotice(error.message);else setNotice("Ro‘yxatdan chiqdingiz.");
  await load();
 }
 const now=Date.now();
 return <div className="content narrow"><small className="limeText">BATTLE · OFFICIAL EVENTS</small><h1>Musobaqalar</h1><p className="sub">Rasmiy musobaqalarni faqat admin tashkil qiladi. Foydalanuvchilar e’lon qilingan musobaqalarga ro‘yxatdan o‘tadi.</p><div className="section-row"><b><Trophy size={17} style={{verticalAlign:"middle"}}/> E’lon qilingan musobaqalar</b><button onClick={()=>void load()} disabled={busy}><RefreshCw size={15}/> Yangilash</button></div>{notice&&<div className="notice">{notice}</div>}{items.length===0&&!busy&&<div className="word"><h3>Hozircha musobaqa yo‘q</h3><p>Admin yangi musobaqa e’lon qilganda shu yerda ko‘rinadi.</p></div>}<div className="tournament-list">{items.map(item=>{
  const isJoined=joined.includes(item.id),opens=new Date(item.registration_opens_at).getTime(),closes=new Date(item.registration_closes_at).getTime(),canJoin=item.status==="published"&&now>=opens&&now<=closes&&!isJoined;
  return <article className="word tournament-card" key={item.id}><div className="section-row"><small className="purpletag">{modeName[item.mode]}</small><small>{statusName[item.status]??item.status}</small></div><h2>{item.title}</h2><p>{item.description}</p><div className="tournament-meta"><span><CalendarDays size={15}/> {new Date(item.starts_at).toLocaleString("uz-UZ")}</span><span><Users size={15}/> {item.max_participants} ishtirokchigacha</span><span><Clock size={15}/> {new Date(item.registration_opens_at).toLocaleDateString("uz-UZ")} — {new Date(item.registration_closes_at).toLocaleDateString("uz-UZ")}</span></div>{isJoined?<button disabled={busy||item.status!=="published"||now>closes} onClick={()=>void leave(item)}><LogOut size={16}/> Ro‘yxatdan chiqish</button>:<button className="lime full" disabled={busy||!canJoin} onClick={()=>void join(item)}>{canJoin?"Musobaqaga qo‘shilish":now<opens?"Ro‘yxat hali ochilmagan":now>closes?"Ro‘yxat yopilgan":"Hozir ro‘yxatdan o‘tib bo‘lmaydi"}</button>}{isJoined&&<small className="limeText"><CheckCircle2 size={14}/> Siz ro‘yxatdan o‘tgansiz</small>}</article>;
 })}</div></div>;
}
