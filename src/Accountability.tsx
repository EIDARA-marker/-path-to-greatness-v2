import {useCallback,useEffect,useMemo,useState,type CSSProperties} from "react";
import {CalendarCheck,Clock3,Target,BookOpen,PenLine,Headphones,RotateCcw,CheckCircle2,AlertCircle,Save} from "lucide-react";
import {supabaseClient} from "./lib/supabase";

type Goal={weekly_minutes:number;study_days:number;target_band:string};
type Checkin={local_date:string;completed_tasks:string[];reflection:string};
type Activity={started_at:string;active_seconds:number;activity:string;status:string};
const WEEKLY_MINIMUM=600;
const TASKS=[
  {id:"vocabulary",title:"Vocabulary",description:"Yangi so‘zlarni o‘rganing va faol eslab ko‘ring.",icon:BookOpen,weight:25},
  {id:"grammar",title:"Grammar",description:"Bitta mavzu yoki maqsadli grammatika mashqi.",icon:PenLine,weight:25},
  {id:"skill",title:"IELTS ko‘nikmasi",description:"Reading, Listening, Writing yoki Speaking mashqi.",icon:Headphones,weight:35},
  {id:"review",title:"Review",description:"Oldingi so‘zlar va xatolarni takrorlang.",icon:RotateCcw,weight:15},
] as const;
const DEFAULT_GOAL:Goal={weekly_minutes:600,study_days:6,target_band:"6.0"};
function localDate(d=new Date()){const y=d.getFullYear();const m=String(d.getMonth()+1).padStart(2,"0");const day=String(d.getDate()).padStart(2,"0");return `${y}-${m}-${day}`;}
function shiftDate(date:string,delta:number){const [y,m,d]=date.split("-").map(Number);const x=new Date(y,m-1,d);x.setDate(x.getDate()+delta);return localDate(x);}
function taskMinutes(goal:number){const first=TASKS.slice(0,3).map(t=>Math.round(goal*t.weight/100));return [...first,goal-first.reduce((a,b)=>a+b,0)];}
function dateLabel(date:string){return new Date(date+"T12:00:00").toLocaleDateString("uz-UZ",{day:"numeric",month:"short"});}

export default function Accountability({onBack}:{onBack?:()=>void}){
 const [userId,setUserId]=useState<string|null>(null);
 const [goal,setGoal]=useState<Goal>(DEFAULT_GOAL);
 const [checkins,setCheckins]=useState<Checkin[]>([]);
 const [activity,setActivity]=useState<Activity[]>([]);
 const [loading,setLoading]=useState(true);
 const [savingGoal,setSavingGoal]=useState(false);
 const [notice,setNotice]=useState("");
 const [reflection,setReflection]=useState("");
 const today=localDate();
 const checkinMap=useMemo(()=>new Map(checkins.map(x=>[x.local_date,x])),[checkins]);
 const todayRow=checkinMap.get(today);
 const done=todayRow?.completed_tasks??[];
 const allDone=TASKS.every(t=>done.includes(t.id));
 const activityByDate=useMemo(()=>{const map=new Map<string,number>();for(const row of activity){const date=localDate(new Date(row.started_at));map.set(date,(map.get(date)??0)+Math.max(0,row.active_seconds??0));}return map;},[activity]);
 const weekly=useMemo(()=>Array.from({length:7},(_,i)=>{const date=shiftDate(today,i-6);const row=checkinMap.get(date);const minutes=Math.floor((activityByDate.get(date)??0)/60);return {date,count:row?.completed_tasks?.length??0,complete:minutes>=Math.ceil(goal.weekly_minutes/goal.study_days),minutes};}),[checkinMap,activityByDate,today,goal]);
 const weeklySeconds=activity.reduce((sum,row)=>sum+Math.max(0,row.active_seconds??0),0);
 const todaySeconds=activity.filter(row=>localDate(new Date(row.started_at))===today).reduce((sum,row)=>sum+Math.max(0,row.active_seconds??0),0);
 const weeklyMet=weeklySeconds>=goal.weekly_minutes*60;
 const minimumMet=weeklySeconds>=WEEKLY_MINIMUM*60;
 const dailyTarget=Math.ceil(goal.weekly_minutes/goal.study_days);
 const load=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);setNotice("Serverga ulanish sozlanmagan.");return;}
  setLoading(true);
  const {data:{user},error:authError}=await supabaseClient.auth.getUser();
  if(authError||!user){setUserId(null);setLoading(false);setNotice("Shaxsiy reja va kunlik nazorat uchun akkauntga kiring.");return;}
  setUserId(user.id);
  const from=shiftDate(today,-34);
  const weekStart=new Date(today+"T00:00:00");weekStart.setDate(weekStart.getDate()-6);const since=weekStart.toISOString();
  const [g,c,a]=await Promise.all([
   supabaseClient.from("user_study_goals").select("weekly_minutes,study_days,target_band").eq("user_id",user.id).maybeSingle(),
   supabaseClient.from("user_daily_checkins").select("local_date,completed_tasks,reflection").eq("user_id",user.id).gte("local_date",from).lte("local_date",today).order("local_date",{ascending:false}),
   supabaseClient.from("learning_sessions").select("activity,started_at,active_seconds,status").eq("user_id",user.id).gte("started_at",since).order("started_at",{ascending:false})
  ]);
  if(g.error||c.error||a.error){setNotice("Ma’lumotlarni yuklab bo‘lmadi. Qayta urinib ko‘ring.");}
  else {if(g.data)setGoal(g.data as Goal);if(c.data){setCheckins(c.data as Checkin[]);setReflection((c.data as Checkin[]).find(row=>row.local_date===today)?.reflection??"");}setActivity((a.data??[]) as Activity[]);setNotice("");}
  setLoading(false);
 },[today]);
 useEffect(()=>{void load();},[load]);
 const saveGoal=async()=>{
  if(!supabaseClient||!userId)return;
  if(goal.weekly_minutes<WEEKLY_MINIMUM){setGoal(g=>({...g,weekly_minutes:WEEKLY_MINIMUM}));setNotice("Haftalik minimum 10 soat. Bu qiymatni kamaytirib bo‘lmaydi.");return;}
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
   <div><Clock3 color="#9ad64b"/><h2 style={{margin:"8px 0 2px"}}>{Math.floor(weeklySeconds/3600)} soat {Math.floor((weeklySeconds%3600)/60)} min</h2><small style={muted}>O‘lchangan haftalik vaqt</small></div>
   <div><CalendarCheck color="#9ad64b"/><h2 style={{margin:"8px 0 2px"}}>{weekly.filter(x=>x.complete).length}/{goal.study_days}</h2><small style={muted}>Faol vaqt bilan tasdiqlangan kunlar</small></div>
   <div><Target color="#8bb8ff"/><h2 style={{margin:"8px 0 2px"}}>{Math.floor(todaySeconds/60)} min</h2><small style={muted}>Bugungi faol vaqt</small></div>
  </section>
  <section style={card}>
   <div style={{display:"flex",alignItems:"center",gap:8}}><Target size={20}/><h2 style={{margin:0,fontSize:19}}>Mening maqsadim</h2></div>
   <p style={muted}>Haftalik majburiy minimum — 10 soat. Vaqt mashq oynasi ochiq va sahifa ko‘rinib turgan, foydalanuvchi esa oxirgi 3 daqiqada faol bo‘lgan davr uchun serverda hisoblanadi.</p>
   <label style={{display:"block",marginTop:14}}>Haftalik o‘qish maqsadi</label>
   <select value={goal.weekly_minutes} onChange={e=>setGoal(g=>({...g,weekly_minutes:Math.max(WEEKLY_MINIMUM,Number(e.target.value))}))} style={{width:"100%",padding:12,marginTop:6,borderRadius:10,background:"#20252b",color:"inherit",border:"1px solid #424a53"}}>
    {[600,660,720,840,900,1020,1200].map(n=><option key={n} value={n}>{Math.floor(n/60)} soat {n%60 ? n%60+" daqiqa" : ""}</option>)}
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
     <small style={muted}>{taskMinutes(dailyTarget)[index]} min reja</small>
     {checked&&<CheckCircle2 size={18} color="#a5df50"/>}
    </label>})}
   </div>
   <p style={{...muted,fontSize:12,marginTop:12}}>Bu belgilar shaxsiy qayd hisoblanadi va haftalik faol vaqtga qo‘shilmaydi. Vaqt o‘quv urinishlari bilan bog‘langan faol sessiyalardan olinadi; brauzer inson diqqatini mutlaq isbotlay olmaydi.</p>
   <textarea value={reflection} onChange={e=>setReflection(e.target.value)} placeholder="Bugun nimani o‘rgandingiz? Qanday qiyinchilik bo‘ldi? (ixtiyoriy)" rows={3} style={{width:"100%",marginTop:8,padding:12,borderRadius:10,background:"#20252b",color:"inherit",border:"1px solid #424a53",resize:"vertical"}}/>
   <button className="secondary full" style={{marginTop:8}} onClick={()=>void saveReflection()}>Kunlik qaydni saqlash</button>
   {allDone&&<p style={{color:"#a5df50",fontWeight:700}}>Bugungi reja bajarildi. Ertaga davom eting!</p>}
  </section>
  <section style={card}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><h2 style={{marginTop:0,fontSize:19}}>Oxirgi 7 kun</h2><b>{Math.round(weeklySeconds/60)} / {goal.weekly_minutes} min</b></div>
   <div style={{height:9,borderRadius:10,background:"#333b42",overflow:"hidden",marginBottom:12}}><div style={{height:"100%",width:Math.min(100,weeklySeconds/Math.max(WEEKLY_MINIMUM,goal.weekly_minutes)*100)+"%",background:"#a5df50"}}/></div>
   <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:6}}>
    {weekly.map(day=><div key={day.date} style={{textAlign:"center"}}><div style={{height:64,display:"flex",alignItems:"end",justifyContent:"center",paddingBottom:4}}><div title={day.minutes+" faol daqiqa"} style={{width:"70%",height:Math.max(8,Math.min(56,day.minutes/Math.max(1,dailyTarget)*56)),borderRadius:"7px 7px 3px 3px",background:day.minutes>=dailyTarget?"#a5df50":day.minutes?"#7b9c57":"#394149"}}/></div><small style={{display:"block",fontSize:10,...muted}}>{dateLabel(day.date)}</small><small style={{display:"block",fontSize:9,...muted}}>{day.minutes}m</small></div>)}
   </div>
   <p style={{color:minimumMet?"#a5df50":"#ffcc80",fontWeight:700}}>{minimumMet?"10 soatlik majburiy minimum bajarildi":`10 soatlik minimumga ${Math.max(0,Math.ceil((WEEKLY_MINIMUM*60-weeklySeconds)/60))} daqiqa qoldi`}</p>
   <p style={muted}>Shaxsiy haftalik maqsad: {weeklyMet?"bajarildi":"hali bajarilmadi"} ({Math.round(weeklySeconds/60)} / {goal.weekly_minutes} daqiqa).</p>
   <p style={muted}>Bu grafik server vaqt tamg‘alari bilan yozilgan sessiyalarni ko‘rsatadi. Minimum bajarilmasa, platformaga kirish bloklanmaydi; yetishmagan vaqt haftalik hisobotda ko‘rsatiladi. Sessiya inson diqqatini mutlaq isbotlamaydi.</p>
  </section>
  {notice&&<div className="notice" role="status">{notice}</div>}
 </div>;
}
