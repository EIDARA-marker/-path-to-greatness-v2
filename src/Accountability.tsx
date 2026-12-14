import {useCallback,useEffect,useMemo,useState,type CSSProperties} from "react";
import {CalendarCheck,Clock3,Flame,Target,BookOpen,PenLine,Headphones,RotateCcw,CheckCircle2,AlertCircle,Save} from "lucide-react";
import {supabaseClient} from "./lib/supabase";

type Goal={daily_minutes:number;study_days:number;target_band:string};
type Checkin={local_date:string;completed_tasks:string[];reflection:string};
const TASKS=[
  {id:"vocabulary",title:"Vocabulary",description:"Yangi so‘zlarni o‘rganing va faol eslab ko‘ring.",icon:BookOpen,weight:25},
  {id:"grammar",title:"Grammar",description:"Bitta mavzu yoki maqsadli grammatika mashqi.",icon:PenLine,weight:25},
  {id:"skill",title:"IELTS ko‘nikmasi",description:"Reading, Listening, Writing yoki Speaking mashqi.",icon:Headphones,weight:35},
  {id:"review",title:"Review",description:"Oldingi so‘zlar va xatolarni takrorlang.",icon:RotateCcw,weight:15},
] as const;
const DEFAULT_GOAL:Goal={daily_minutes:60,study_days:6,target_band:"6.0"};
function localDate(d=new Date()){const y=d.getFullYear();const m=String(d.getMonth()+1).padStart(2,"0");const day=String(d.getDate()).padStart(2,"0");return `${y}-${m}-${day}`;}
function shiftDate(date:string,delta:number){const [y,m,d]=date.split("-").map(Number);const x=new Date(y,m-1,d);x.setDate(x.getDate()+delta);return localDate(x);}
function taskMinutes(goal:number){const first=TASKS.slice(0,3).map(t=>Math.round(goal*t.weight/100));return [...first,goal-first.reduce((a,b)=>a+b,0)];}
function completedDay(row:Checkin|undefined){return TASKS.every(t=>row?.completed_tasks?.includes(t.id));}
function dateLabel(date:string){return new Date(date+"T12:00:00").toLocaleDateString("uz-UZ",{day:"numeric",month:"short"});}

export default function Accountability({onBack}:{onBack?:()=>void}){
 const [userId,setUserId]=useState<string|null>(null);
 const [goal,setGoal]=useState<Goal>(DEFAULT_GOAL);
 const [checkins,setCheckins]=useState<Checkin[]>([]);
 const [loading,setLoading]=useState(true);
 const [savingGoal,setSavingGoal]=useState(false);
 const [notice,setNotice]=useState("");
 const [reflection,setReflection]=useState("");
 const today=localDate();
 const checkinMap=useMemo(()=>new Map(checkins.map(x=>[x.local_date,x])),[checkins]);
 const todayRow=checkinMap.get(today);
 const done=todayRow?.completed_tasks??[];
 const allDone=TASKS.every(t=>done.includes(t.id));
 const weekly=useMemo(()=>Array.from({length:7},(_,i)=>{const date=shiftDate(today,i-6);const row=checkinMap.get(date);return {date,count:row?.completed_tasks?.length??0,complete:completedDay(row)};}),[checkinMap,today]);
 const streak=useMemo(()=>{let cursor=allDone?today:shiftDate(today,-1);let n=0;for(let i=0;i<366;i++){const row=checkinMap.get(cursor);if(!completedDay(row))break;n++;cursor=shiftDate(cursor,-1);}return n;},[allDone,checkinMap,today]);
 const load=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);setNotice("Serverga ulanish sozlanmagan.");return;}
  setLoading(true);
  const {data:{user},error:authError}=await supabaseClient.auth.getUser();
  if(authError||!user){setUserId(null);setLoading(false);setNotice("Shaxsiy reja va kunlik nazorat uchun akkauntga kiring.");return;}
  setUserId(user.id);
  const from=shiftDate(today,-34);
  const [g,c]=await Promise.all([
   supabaseClient.from("user_study_goals").select("daily_minutes,study_days,target_band").eq("user_id",user.id).maybeSingle(),
   supabaseClient.from("user_daily_checkins").select("local_date,completed_tasks,reflection").eq("user_id",user.id).gte("local_date",from).lte("local_date",today).order("local_date",{ascending:false})
  ]);
  if(g.error||c.error){setNotice("Ma’lumotlarni yuklab bo‘lmadi. Qayta urinib ko‘ring.");}
  else {if(g.data)setGoal(g.data as Goal);if(c.data){setCheckins(c.data as Checkin[]);setReflection((c.data as Checkin[]).find(row=>row.local_date===today)?.reflection??"");}setNotice("");}
  setLoading(false);
 },[today]);
 useEffect(()=>{void load();},[load]);
 const saveGoal=async()=>{
  if(!supabaseClient||!userId)return;
  setSavingGoal(true);setNotice("");
  const {error}=await supabaseClient.from("user_study_goals").upsert({user_id:userId,...goal,updated_at:new Date().toISOString()},{onConflict:"user_id"});
  setSavingGoal(false);setNotice(error?"Rejani saqlab bo‘lmadi: "+error.message:"Maqsadingiz saqlandi. Ertangi reja ham shu asosda tuziladi.");
 };
 const toggleTask=async(taskId:string,checked:boolean)=>{
  if(!supabaseClient||!userId)return;
  const current=checkinMap.get(today);
  const next=checked?[...new Set([...(current?.completed_tasks??[]),taskId])]: (current?.completed_tasks??[]).filter(x=>x!==taskId);
  const {data,error}=await supabaseClient.from("user_daily_checkins").upsert({user_id:userId,local_date:today,completed_tasks:next,reflection:reflection||current?.reflection||"",updated_at:new Date().toISOString()},{onConflict:"user_id,local_date"}).select("local_date,completed_tasks,reflection").single();
  if(error){setNotice("Bajarilgan vazifani saqlab bo‘lmadi: "+error.message);return;}
  setCheckins(old=>[...old.filter(x=>x.local_date!==today),data as Checkin]);
  setNotice(next.length===4?"Ajoyib! Bugungi rejangiz to‘liq bajarildi.":"Bugungi natija saqlandi.");
 };
 const saveReflection=async()=>{
  if(!supabaseClient||!userId)return;
  const {data,error}=await supabaseClient.from("user_daily_checkins").upsert({user_id:userId,local_date:today,completed_tasks:done,reflection,updated_at:new Date().toISOString()},{onConflict:"user_id,local_date"}).select("local_date,completed_tasks,reflection").single();
  if(error){setNotice("Izohni saqlab bo‘lmadi.");return;}
  setCheckins(old=>[...old.filter(x=>x.local_date!==today),data as Checkin]);setNotice("Kunlik qayd saqlandi.");
 };
 const card:CSSProperties={background:"rgba(255,255,255,.035)",border:"1px solid rgba(255,255,255,.09)",borderRadius:16,padding:16};
 const muted:CSSProperties={color:"var(--muted,#9aa3ad)"};
 if(loading)return <div className="content narrow"><p>Shaxsiy reja yuklanmoqda…</p></div>;
 if(!userId)return <div className="content narrow"><div style={card}><Target size={26}/><h2>Shaxsiy nazorat</h2><p style={muted}>{notice}</p></div></div>;
 return <div className="content narrow" style={{display:"grid",gap:16,paddingBottom:36}}>
  <div><button className="back" onClick={()=>onBack?.()}>‹ Orqaga</button><small className="limeText">LVLUP · ACCOUNTABILITY</small><h1>Kunlik intizom</h1><p className="sub">Rejani belgilang, bajarganingizni qayd eting va davomiyligingizni kuzating.</p></div>
  <section style={{...card,display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:10}}>
   <div><Flame color="#f59e0b"/><h2 style={{margin:"8px 0 2px"}}>{streak}</h2><small style={muted}>Kunlik seriya</small></div>
   <div><CalendarCheck color="#9ad64b"/><h2 style={{margin:"8px 0 2px"}}>{weekly.filter(x=>x.complete).length}/{goal.study_days}</h2><small style={muted}>Haftalik maqsad</small></div>
   <div><Target color="#8bb8ff"/><h2 style={{margin:"8px 0 2px"}}>{done.length}/4</h2><small style={muted}>Bugungi vazifa</small></div>
  </section>
  <section style={card}>
   <div style={{display:"flex",alignItems:"center",gap:8}}><Target size={20}/><h2 style={{margin:0,fontSize:19}}>Mening maqsadim</h2></div>
   <p style={muted}>Bu maqsadni o‘zingiz tanlaysiz. Reja bajarilishi avtomatik kafolatlanmaydi — bajarilgan ishni o‘zingiz belgilaysiz.</p>
   <label style={{display:"block",marginTop:14}}>Kunlik o‘qish vaqti</label>
   <select value={goal.daily_minutes} onChange={e=>setGoal(g=>({...g,daily_minutes:Number(e.target.value)}))} style={{width:"100%",padding:12,marginTop:6,borderRadius:10,background:"#20252b",color:"inherit",border:"1px solid #424a53"}}>
    {[30,45,60,90,120].map(n=><option key={n} value={n}>{n} daqiqa</option>)}
   </select>
   <label style={{display:"block",marginTop:14}}>Haftada necha kun?</label>
   <select value={goal.study_days} onChange={e=>setGoal(g=>({...g,study_days:Number(e.target.value)}))} style={{width:"100%",padding:12,marginTop:6,borderRadius:10,background:"#20252b",color:"inherit",border:"1px solid #424a53"}}>
    {[3,4,5,6,7].map(n=><option key={n} value={n}>{n} kun</option>)}
   </select>
   <label style={{display:"block",marginTop:14}}>Maqsadli IELTS band (shaxsiy maqsad)</label>
   <select value={goal.target_band} onChange={e=>setGoal(g=>({...g,target_band:e.target.value}))} style={{width:"100%",padding:12,marginTop:6,borderRadius:10,background:"#20252b",color:"inherit",border:"1px solid #424a53"}}>
    {["5.5","6.0","6.5","7.0","7.5","8.0"].map(n=><option key={n}>{n}</option>)}
   </select>
   <button className="lime full" style={{marginTop:16}} disabled={savingGoal} onClick={()=>void saveGoal()}><Save size={16}/> {savingGoal?"Saqlanmoqda…":"Maqsadni saqlash"}</button>
  </section>
  <section style={card}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><div><small className="limeText">BUGUN · {dateLabel(today)}</small><h2 style={{margin:"4px 0"}}>Bugungi reja</h2></div><b>{Math.round(done.length/4*100)}%</b></div>
   <div style={{height:8,borderRadius:10,background:"#333b42",overflow:"hidden",margin:"12px 0 16px"}}><div style={{height:"100%",width:(done.length/4*100)+"%",background:"#a5df50",transition:"width .2s"}}/></div>
   <div style={{display:"grid",gap:10}}>
    {TASKS.map((task,index)=>{const Icon=task.icon;const checked=done.includes(task.id);return <label key={task.id} style={{display:"flex",alignItems:"flex-start",gap:12,padding:12,borderRadius:12,border:"1px solid "+(checked?"rgba(165,223,80,.45)":"rgba(255,255,255,.08)"),background:checked?"rgba(165,223,80,.07)":"rgba(255,255,255,.02)",cursor:"pointer"}}>
     <input type="checkbox" checked={checked} onChange={e=>void toggleTask(task.id,e.target.checked)} style={{width:19,height:19,marginTop:3,accentColor:"#a5df50"}}/>
     <Icon size={20} style={{marginTop:2,opacity:.8}}/>
     <span style={{flex:1}}><b style={{textDecoration:checked?"line-through":"none"}}>{task.title}</b><small style={{display:"block",...muted,marginTop:3}}>{task.description}</small></span>
     <small style={muted}>{taskMinutes(goal.daily_minutes)[index]} min</small>
     {checked&&<CheckCircle2 size={18} color="#a5df50"/>}
    </label>})}
   </div>
   <p style={{...muted,fontSize:12,marginTop:12}}>Belgilashdan oldin vazifani bajaring. LVLUP bu qaydni saqlaydi, lekin haqiqiy o‘qish vaqtini mustaqil tekshirmaydi.</p>
   <textarea value={reflection} onChange={e=>setReflection(e.target.value)} placeholder="Bugun nimani o‘rgandingiz? Qanday qiyinchilik bo‘ldi? (ixtiyoriy)" rows={3} style={{width:"100%",marginTop:8,padding:12,borderRadius:10,background:"#20252b",color:"inherit",border:"1px solid #424a53",resize:"vertical"}}/>
   <button className="secondary full" style={{marginTop:8}} onClick={()=>void saveReflection()}>Kunlik qaydni saqlash</button>
   {allDone&&<p style={{color:"#a5df50",fontWeight:700}}>Bugungi reja bajarildi. Ertaga davom eting!</p>}
  </section>
  <section style={card}>
   <h2 style={{marginTop:0,fontSize:19}}>Oxirgi 7 kun</h2>
   <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:6}}>
    {weekly.map(day=><div key={day.date} style={{textAlign:"center"}}><div style={{height:64,display:"flex",alignItems:"end",justifyContent:"center",paddingBottom:4}}><div title={day.count+" / 4 vazifa"} style={{width:"70%",height:Math.max(8,day.count/4*56),borderRadius:"7px 7px 3px 3px",background:day.complete?"#a5df50":day.count?"#7b9c57":"#394149"}}/></div><small style={{display:"block",fontSize:10,...muted}}>{dateLabel(day.date)}</small></div>)}
   </div>
   <p style={muted}>Yashil ustun — kunlik rejaning to‘liq bajarilgani. Qisman bajarilgan kunlar ham ko‘rsatiladi.</p>
  </section>
  {notice&&<div className="notice" role="status">{notice}</div>}
 </div>;
}
