import {useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import "./growth.css";
import {Award,Bell,BellOff,CalendarDays,Check,Copy,Flame,Gift,GraduationCap,Loader2,MapPin,Share2,Shield,Trophy,Users} from "lucide-react";

type Mission={key:string;title:string;icon:string;target:number;progress:number;xp:number;claimed:boolean};
type WeeklyRow={user_id:string;name:string;avatar:string|null;week_xp:number;position:number};
type PlaceRow={place:string;learners:number;xp:number;position:number};
type Friend={name:string};
type Referral={code:string;invited:number;qc:number;friends:Friend[]};
type Streak={streak:number;best:number;freezes:number;today_done:boolean};
type Advent={year:number;today:number;claimed:number[]};
type Prefs={reminder_enabled:boolean;reminder_time:string;telegram_username:string|null;telegram_chat_id:number|null;reminder_tz_offset:number};
type Section="daily"|"referral"|"rating"|"gifts"|"certificate";

const DEFAULT_PREFS:Prefs={reminder_enabled:false,reminder_time:"19:00",telegram_username:"",telegram_chat_id:null,reminder_tz_offset:new Date().getTimezoneOffset()};

async function rpc<T>(name:string,args?:Record<string,unknown>):Promise<T>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data,error}=await supabaseClient.rpc(name,args??{});
  if(error)throw error;
  return data as T;
}

function reminderLoop(prefs:Prefs){
  if(!prefs.reminder_enabled||typeof window==="undefined"||typeof Notification==="undefined")return;
  if(Notification.permission!=="granted")return;
  const storageKey="ptg-reminder-last";
  const check=()=>{
    const now=new Date();
    const [hours,minutes]=prefs.reminder_time.split(":").map(value=>Number(value)||0);
    const today=now.toISOString().slice(0,10);
    if(localStorage.getItem(storageKey)===today)return;
    if(now.getHours()>hours||(now.getHours()===hours&&now.getMinutes()>=minutes)){
      new Notification("LVLUP — mashq vaqti keldi",{body:"Bugungi missiyalarni bajaring va streakni saqlang 🔥"});
      localStorage.setItem(storageKey,today);
    }
  };
  check();
  return window.setInterval(check,60000);
}

export default function Growth({guest,onSignIn}:{guest?:boolean;onSignIn?:()=>void}){
  const [section,setSection]=useState<Section>("daily");
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState("");
  const [missions,setMissions]=useState<Mission[]>([]);
  const [streak,setStreak]=useState<Streak>({streak:0,best:0,freezes:0,today_done:false});
  const [referral,setReferral]=useState<Referral|null>(null);
  const [weekly,setWeekly]=useState<WeeklyRow[]>([]);
  const [placeRows,setPlaceRows]=useState<PlaceRow[]>([]);
  const [placeKind,setPlaceKind]=useState<"city"|"school">("city");
  const [advent,setAdvent]=useState<Advent>({year:new Date().getFullYear(),today:0,claimed:[]});
  const [prefs,setPrefs]=useState<Prefs>(DEFAULT_PREFS);
  const [userId,setUserId]=useState("");
  const [city,setCity]=useState("");
  const [school,setSchool]=useState("");
  const [displayName,setDisplayName]=useState("O‘quvchi");
  const [stats,setStats]=useState({xp:0,level:1});
  const [lessons,setLessons]=useState(0);
  const [busy,setBusy]=useState("");
  const [savingPlace,setSavingPlace]=useState(false);

  const locked=!!guest||!supabaseClient;

  useEffect(()=>{if(locked){setLoading(false);return;}void refresh();},[locked]);
  useEffect(()=>{if(locked)return;const id=reminderLoop(prefs);return()=>{if(id)window.clearInterval(id);};},[prefs,locked]);

  async function refresh(){
    if(!supabaseClient)return;
    setLoading(true);
    try{
      const {data:{user}}=await supabaseClient.auth.getUser();
      if(!user){setLoading(false);return;}
      setUserId(user.id);
      await rpc<any>("ptg_touch_streak").catch(()=>null);
      const [daily,streakRes,referralRes,weeklyRes,adventRes]=await Promise.all([
        rpc<any>("ptg_daily_status"),
        rpc<any>("ptg_streak_status"),
        rpc<any>("ptg_referral_summary"),
        rpc<any>("ptg_weekly_leaderboard"),
        rpc<any>("ptg_advent_status"),
      ]);
      setMissions(daily?.missions??[]);
      setStreak({streak:streakRes?.streak??0,best:streakRes?.best??0,freezes:streakRes?.freezes??0,today_done:!!streakRes?.today_done});
      setReferral(referralRes?.ok?{code:referralRes.code,invited:referralRes.invited??0,qc:referralRes.qc??0,friends:referralRes.friends??[]}:null);
      setWeekly(weeklyRes?.rows??[]);
      setAdvent({year:adventRes?.year??new Date().getFullYear(),today:adventRes?.today??0,claimed:adventRes?.claimed??[]});
      const [profileRes,statsRes,lessonRes,prefRes]=await Promise.all([
        supabaseClient.from("profiles").select("display_name,city,school").eq("id",user.id).maybeSingle(),
        supabaseClient.from("learner_stats").select("xp,level").eq("user_id",user.id).maybeSingle(),
        supabaseClient.from("lesson_progress").select("id").eq("user_id",user.id).eq("status","completed").limit(500),
        supabaseClient.from("user_preferences").select("reminder_enabled,reminder_time,telegram_username,telegram_chat_id,reminder_tz_offset").eq("user_id",user.id).maybeSingle(),
      ]);
      if(profileRes.data){
        setDisplayName(profileRes.data.display_name||"O‘quvchi");
        setCity(profileRes.data.city??"");
        setSchool(profileRes.data.school??"");
      }
      setStats({xp:Number(statsRes.data?.xp??0),level:Number(statsRes.data?.level??1)});
      setLessons((lessonRes.data??[]).length);
      if(prefRes.data)setPrefs({reminder_enabled:!!prefRes.data.reminder_enabled,reminder_time:prefRes.data.reminder_time||"19:00",telegram_username:prefRes.data.telegram_username??"",telegram_chat_id:prefRes.data.telegram_chat_id??null,reminder_tz_offset:prefRes.data.reminder_tz_offset??new Date().getTimezoneOffset()});
      await loadPlaces(placeKind);
    }catch(error:any){
      setNotice(error?.message||"Ma’lumotlarni yuklab bo‘lmadi.");
    }finally{setLoading(false);}
  }

  async function loadPlaces(kind:"city"|"school"){
    try{
      const data=await rpc<any>("ptg_place_leaderboard",{p_kind:kind});
      setPlaceRows(data?.rows??[]);
    }catch{setPlaceRows([]);}
  }

  async function claimMission(key:string){
    setBusy("mission-"+key);
    try{
      const result=await rpc<any>("ptg_claim_daily",{p_key:key});
      setNotice(result?.message??"");
      if(result?.status?.missions)setMissions(result.status.missions);
      await refreshStats();
      const streakRes=await rpc<any>("ptg_streak_status");
      setStreak({streak:streakRes?.streak??0,best:streakRes?.best??0,freezes:streakRes?.freezes??0,today_done:!!streakRes?.today_done});
    }catch(error:any){setNotice(error?.message||"Missiyani olishda xatolik.");}
    finally{setBusy("");}
  }

  async function refreshStats(){
    if(!supabaseClient)return;
    const {data:{user}}=await supabaseClient.auth.getUser();
    if(!user)return;
    const {data}=await supabaseClient.from("learner_stats").select("xp,level").eq("user_id",user.id).maybeSingle();
    setStats({xp:Number(data?.xp??0),level:Number(data?.level??1)});
  }

  async function buyFreeze(){
    setBusy("freeze");
    try{
      const result=await rpc<any>("ptg_buy_streak_freeze");
      setNotice(result?.message??"");
      if(result?.ok)setStreak(current=>({...current,freezes:result.freezes??current.freezes+1}));
    }catch(error:any){setNotice(error?.message||"Sotib olishda xatolik.");}
    finally{setBusy("");}
  }

  async function claimAdvent(day:number){
    setBusy("advent-"+day);
    try{
      const result=await rpc<any>("ptg_claim_advent",{p_day:day});
      setNotice(result?.message??"");
      if(result?.ok){setAdvent(current=>({...current,claimed:[...current.claimed,day]}));await refreshStats();}
    }catch(error:any){setNotice(error?.message||"Sovg‘ani olishda xatolik.");}
    finally{setBusy("");}
  }

  async function copyCode(){
    if(!referral)return;
    const link=shareLink(referral.code);
    try{await navigator.clipboard.writeText(link);setNotice("Havola nusxalandi: "+link);}
    catch{setNotice("Havola: "+link);}
  }

  async function shareReferral(){
    if(!referral)return;
    const link=shareLink(referral.code);
    const text="LVLUP’da ingliz tilini birga o‘rganamiz! Taklif kodim: "+referral.code;
    if(typeof navigator.share==="function"){
      try{await navigator.share({title:"LVLUP",text,url:link});return;}catch{/* foydalanuvchi bekor qildi */}
    }
    await copyCode();
  }

  async function savePlace(){
    if(!supabaseClient)return;
    setSavingPlace(true);
    try{
      const {data:{user}}=await supabaseClient.auth.getUser();
      if(!user)throw new Error("Avval tizimga kiring.");
      const {error}=await supabaseClient.from("profiles").update({city:city.trim()||null,school:school.trim()||null}).eq("id",user.id);
      if(error)throw error;
      setNotice("Maktab va shahar saqlandi.");
      await loadPlaces(placeKind);
    }catch(error:any){setNotice(error?.message||"Saqlashda xatolik.");}
    finally{setSavingPlace(false);}
  }

  async function savePrefs(next:Partial<Prefs>){
    if(!supabaseClient)return;
    const merged={...prefs,...next};
    setPrefs(merged);
    try{
      const {data:{user}}=await supabaseClient.auth.getUser();
      if(!user)throw new Error("Avval tizimga kiring.");
      const {error}=await supabaseClient.from("user_preferences").upsert({user_id:user.id,reminder_enabled:merged.reminder_enabled,reminder_time:merged.reminder_time,telegram_username:merged.telegram_username||null,reminder_tz_offset:merged.reminder_tz_offset??new Date().getTimezoneOffset(),updated_at:new Date().toISOString()},{onConflict:"user_id"});
      if(error)throw error;
      setNotice("Eslatma sozlamalari saqlandi.");
    }catch(error:any){setNotice(error?.message||"Saqlashda xatolik.");}
  }

  async function enableReminder(){
    if(typeof Notification==="undefined"){setNotice("Bu brauzer eslatmani qo‘llab-quvvatlamaydi.");return;}
    if(Notification.permission==="default"){
      const permission=await Notification.requestPermission();
      if(permission!=="granted"){setNotice("Eslatma uchun ruxsat berilmadi.");return;}
    }
    if(Notification.permission!=="granted"){setNotice("Eslatma uchun brauzer ruxsati kerak.");return;}
    await savePrefs({reminder_enabled:true});
    setNotice("Kunlik eslatma yoqildi: "+prefs.reminder_time);
  }

  async function switchPlace(kind:"city"|"school"){
    setPlaceKind(kind);
    await loadPlaces(kind);
  }

  const nextFreezeCost=150;
  const certificateReady=lessons>=10||stats.level>=2;
  const todayDate=useMemo(()=>{const now=new Date();const months=["yanvar","fevral","mart","aprel","may","iyun","iyul","avgust","sentabr","oktabr","noyabr","dekabr"];return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;},[]);

  function openCertificate(){
    const wins=window.open("","_blank","width=980,height=720");
    if(!wins){setNotice("Brauzer yangi oynani to‘sdi. Ruxsat bering.");return;}
    const serial="LVL-"+String(stats.level).padStart(2,"0")+"-"+new Date().toISOString().slice(0,10).replace(/-/g,"");
    wins.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>LVLUP sertifikati</title><style>
      body{margin:0;font-family:Georgia,serif;background:#f4f1ea;display:grid;place-items:center;min-height:100vh}
      .sheet{width:820px;padding:56px;background:#fffdf8;border:14px double #6b4bd0;text-align:center;color:#221a3c}
      h1{font-size:15px;letter-spacing:6px;color:#6b4bd0;margin:0 0 8px}
      h2{font-size:34px;margin:10px 0 26px}
      .name{font-size:42px;border-bottom:2px solid #d8cff0;display:inline-block;padding:0 24px 8px}
      p{font-size:14px;line-height:1.7;color:#453a63}
      .grid{display:flex;gap:14px;justify-content:center;margin:26px 0}
      .grid div{border:1px solid #d8cff0;border-radius:12px;padding:14px 22px;min-width:120px}
      .grid b{display:block;font-size:22px}
      .grid small{color:#6b6280;font-size:11px;letter-spacing:1px}
      footer{margin-top:30px;display:flex;justify-content:space-between;font-size:11px;color:#6b6280}
    </style></head><body><div class="sheet">
      <h1>LVLUP · PATH TO GREATNESS 2</h1>
      <h2>English Learning Certificate</h2>
      <p>Bu sertifikat quyidagi o‘quvchiga beriladi</p>
      <div class="name">${escapeHtml(displayName)}</div>
      <p>o‘zlashtirilgan darslar, daraja va XP natijalari asosida ingliz tilini o‘rganishdagi muvaffaqiyati uchun.</p>
      <div class="grid"><div><b>LVL ${stats.level}</b><small>TIME</small></div><div><b>${stats.xp.toLocaleString()}</b><small>XP</small></div><div><b>${lessons}</b><small>LESSONS</small></div><div><b>${streak.best}</b><small>BEST STREAK</small></div></div>
      <p>Sana: ${todayDate} · Sertifikat raqami: ${serial}</p>
      <footer><span>lvlup · english journey</span><span>lvluplearn</span></footer>
    </div></body></html>`);
    wins.document.close();
    wins.focus();
    setTimeout(()=>wins.print(),500);
  }

  if(locked)return <div className="content narrow growth-page"><div className="growth-gate"><Gift size={34}/><h1>Sovg‘alar va reyting</h1><p>Do‘stni taklif qilish, kunlik missiyalar, streak himoyasi, reytinglar va sertifikat hisobingizga bog‘langan. Ko‘rish uchun tizimga kiring.</p>{onSignIn&&<button className="growth-primary" onClick={onSignIn}>Ro‘yxatdan o‘tish / Kirish</button>}</div></div>;

  return <div className="content growth-page">
    <div className="growth-head"><div><small className="limeText">GROWTH · REWARDS · RANKING</small><h1>Sovg‘alar va reyting</h1><p className="sub">Har kuni kichik qadam — katta natija. Missiyalarni bajaring, do‘stlarni taklif qiling va reytingda ko‘tariling.</p></div><div className="growth-badges"><span><Flame/>{streak.streak} kun</span><span><Shield/>{streak.freezes} himoya</span></div></div>
    {notice&&<div className="notice">{notice}</div>}
    <div className="growth-tabs">
      {([["daily","Kunlik"],["referral","Do‘st taklif"],["rating","Reyting"],["gifts","Advent"],["certificate","Sertifikat"]] as [Section,string][]).map(([key,label])=><button key={key} className={section===key?"sel":""} onClick={()=>setSection(key)}>{label}</button>)}
    </div>
    {loading?<div className="growth-loading"><Loader2 className="spin"/> Yuklanmoqda…</div>:<>
      {section==="daily"&&<>
        <section className="growth-card">
          <div className="growth-card-head"><div><small>BUGUNGI MISSIYALAR</small><h2><Gift size={18}/> Kunlik missiyalar</h2></div><b className="growth-lime">{missions.filter(item=>item.claimed).length}/{missions.length}</b></div>
          <div className="growth-missions">
            {missions.map(item=><div className={"growth-mission"+(item.claimed?" done":"")} key={item.key}><span className="growth-mission-icon">{item.icon}</span><div><b>{item.title}</b><small>{item.progress}/{item.target} · +{item.xp} XP</small><div className="growth-track"><i style={{width:Math.min(100,(item.progress/Math.max(1,item.target))*100)+"%"}}/></div></div><button disabled={item.claimed||item.progress<item.target||busy==="mission-"+item.key} onClick={()=>void claimMission(item.key)}>{item.claimed?"Olingan ✓":busy==="mission-"+item.key?"…":"Olish"}</button></div>)}
            {!missions.length&&<p className="sub">Bugungi missiyalar yuklanmadi. Sahifani yangilang.</p>}
          </div>
        </section>
        <section className="growth-card">
          <div className="growth-card-head"><div><small>STREAK</small><h2><Flame size={18}/> Kunlik seriya</h2></div><b className="growth-lime">{streak.streak} kun</b></div>
          <p className="sub">Har kuni kamida bitta mashq bajarsangiz seriya davom etadi. Bir kun o‘tkazib yuborsangiz, himoya avtomatik ishlatiladi.</p>
          <div className="growth-streak-grid"><div><b>{streak.streak}</b><small>Joriy streak</small></div><div><b>{streak.best}</b><small>Eng uzun</small></div><div><b>{streak.freezes}</b><small>Himoya</small></div><div><b>{streak.today_done?"✓":"—"}</b><small>Bugun</small></div></div>
          <button className="growth-primary" disabled={busy==="freeze"||streak.freezes>=3} onClick={()=>void buyFreeze()}>{busy==="freeze"?"Sotib olinmoqda…":`Himoya sotib olish · ${nextFreezeCost} QC`}</button>
        </section>
        <section className="growth-card">
          <div className="growth-card-head"><div><small>ESLATMA</small><h2>{prefs.reminder_enabled?<Bell size={18}/>:<BellOff size={18}/>} Kunlik eslatma</h2></div></div>
          <p className="sub">Tanlangan vaqtda brauzer eslatmasi chiqadi — shu tarzda streak uzilmaydi. Telegram username kiritsangiz, bot ishga tushgach eslatmalar Telegram’ga ham boradi.</p>
          <div className="growth-fields">
            <label>Vaqt<input type="time" value={prefs.reminder_time} onChange={event=>setPrefs(current=>({...current,reminder_time:event.target.value}))} onBlur={()=>void savePrefs({})}/></label>
            <label>Telegram username<input value={prefs.telegram_username??""} placeholder="@username" onChange={event=>setPrefs(current=>({...current,telegram_username:event.target.value}))} onBlur={()=>void savePrefs({})}/></label>
          </div>
          {userId&&<div className="growth-actions" style={{marginTop:8}}>
            <a className="growth-primary" href={"https://t.me/N1teacher_ai_bot?start="+userId} target="_blank" rel="noreferrer" style={{textDecoration:"none",display:"inline-flex",alignItems:"center"}}>Botga o‘tish</a>
            {prefs.telegram_chat_id?<small className="growth-hint" style={{marginLeft:10}}>Telegram ulangan ✓</small>:<small className="growth-hint" style={{marginLeft:10}}>Botga Start bosganingizdan keyin ulanadi</small>}
          </div>}
          <div className="growth-actions"><button className="growth-primary" onClick={()=>void enableReminder()}>{prefs.reminder_enabled?"Eslatma yoqilgan ✓":"Eslatmani yoqish"}</button>{prefs.reminder_enabled&&<button className="growth-ghost" onClick={()=>void savePrefs({reminder_enabled:false})}>O‘chirish</button>}</div>
          <small className="growth-hint">Eslatma faqat shu brauzerda va sayt ochiq yoki o‘rnatilgan holatda ishlaydi.</small>
        </section>
      </>}

      {section==="referral"&&<>
        <section className="growth-card">
          <div className="growth-card-head"><div><small>REFERRAL</small><h2><Users size={18}/> Do‘stni taklif qilish</h2></div><b className="growth-lime">{referral?.invited??0} do‘st</b></div>
          <p className="sub">Havolangiz orqali ro‘yxatdan o‘tgan har bir do‘st uchun sizga <b>300 QC + 150 XP</b>, do‘stingizga <b>150 QC + 75 XP</b> beriladi.</p>
          <div className="growth-code"><span>{referral?.code??"—"}</span><button onClick={()=>void copyCode()}><Copy size={15}/> Nusxalash</button></div>
          <div className="growth-actions"><button className="growth-primary" onClick={()=>void shareReferral()}><Share2 size={15}/> Havolani ulashish</button></div>
          <div className="growth-link">{referral?shareLink(referral.code):"—"}</div>
        </section>
        <section className="growth-card">
          <div className="growth-card-head"><div><small>NATIJA</small><h2><Trophy size={18}/> Taklif qilinganlar</h2></div><b className="growth-lime">{referral?.qc??0} QC</b></div>
          {referral?.friends.length?<div className="growth-friends">{referral.friends.map((friend,index)=><div key={friend.name+index}><span>✦</span><b>{friend.name}</b><small>qo‘shildi</small></div>)}</div>:<p className="sub">Hozircha taklif qilingan do‘st yo‘q. Havolani ulashing — birinchi bonusni qo‘lga kiriting.</p>}
        </section>
      </>}

      {section==="rating"&&<>
        <section className="growth-card">
          <div className="growth-card-head"><div><small>HAR HAFTA</small><h2><Trophy size={18}/> Haftalik reyting</h2></div></div>
          <p className="sub">Dushanbadan boshlab darslar, o‘qish, yozish, gapirish va janglar uchun yig‘ilgan ballar.</p>
          {weekly.length?<div className="growth-rows">{weekly.map(row=><div className={"growth-row"+(row.user_id===undefined?"":"")} key={row.user_id+row.position}><b>#{row.position}</b><span className="growth-avatar">{row.avatar?<img src={row.avatar} alt=""/>:"✦"}</span><div><b>{row.name}</b><small>{row.week_xp.toLocaleString()} ball</small></div></div>)}</div>:<p className="sub">Bu hafta hali natija yo‘q — birinchi bo‘lib mashq qiling.</p>}
        </section>
        <section className="growth-card">
          <div className="growth-card-head"><div><small>MAKTAB VA SHAHAR</small><h2><MapPin size={18}/> Hudud reytingi</h2></div></div>
          <div className="growth-switch"><button className={placeKind==="city"?"sel":""} onClick={()=>void switchPlace("city")}>Shaharlar</button><button className={placeKind==="school"?"sel":""} onClick={()=>void switchPlace("school")}>Maktablar</button></div>
          {placeRows.length?<div className="growth-rows">{placeRows.map(row=><div className="growth-row" key={row.place+row.position}><b>#{row.position}</b><span className="growth-avatar">{placeKind==="school"?<GraduationCap size={16}/>:<MapPin size={16}/>}</span><div><b>{row.place}</b><small>{row.learners} o‘quvchi</small></div><strong>{row.xp.toLocaleString()} XP</strong></div>)}</div>:<p className="sub">Hali hech kim shahar yoki maktabini kiritmagan. Birinchi bo‘ling!</p>}
          <div className="growth-fields"><label>Shahar<input value={city} onChange={event=>setCity(event.target.value)} placeholder="Masalan: Toshkent"/></label><label>Maktab / o‘quv markazi<input value={school} onChange={event=>setSchool(event.target.value)} placeholder="Masalan: 12-maktab"/></label></div>
          <button className="growth-primary" disabled={savingPlace} onClick={()=>void savePlace()}>{savingPlace?"Saqlanmoqda…":"Hududni saqlash"}</button>
        </section>
      </>}

      {section==="gifts"&&<section className="growth-card">
        <div className="growth-card-head"><div><small>{advent.year} · DEKABR</small><h2><CalendarDays size={18}/> Advent kalendari</h2></div><b className="growth-lime">{advent.claimed.length}/25</b></div>
        <p className="sub">Har kuni bitta sovg‘a: 50 QC + 20 XP. 25-dekabrda katta sovg‘a — 500 QC + 200 XP. O‘tkazib yuborilgan kunlar keyin ham ochiladi.</p>
        <div className="growth-advent">
          {Array.from({length:25},(_,index)=>index+1).map(day=>{
            const claimed=advent.claimed.includes(day);
            const open=day<=advent.today;
            return <button key={day} className={"growth-day"+(claimed?" claimed":"")+(open?"":" locked")+(day===25?" final":"")} disabled={!open||claimed||busy==="advent-"+day} onClick={()=>void claimAdvent(day)}>
              <small>{day}</small>
              <b>{claimed?"✓":open?(day===25?"🎁":"🎁"):"🔒"}</b>
              <span>{claimed?"olindi":open?(day===25?"500 QC":"50 QC"):"yopiq"}</span>
            </button>;
          })}
        </div>
      </section>}

      {section==="certificate"&&<section className="growth-card">
        <div className="growth-card-head"><div><small>NATIJANGIZ</small><h2><Award size={18}/> Sertifikat</h2></div></div>
        <p className="sub">10 ta darsni tugatgan yoki 2-darajaga chiqqan o‘quvchilar sertifikat oladi. Sertifikatni chop etish yoki PDF sifatida saqlash mumkin.</p>
        <div className={"growth-certificate"+(certificateReady?"":" locked")}>
          <small>LVLUP · PATH TO GREATNESS 2</small>
          <h3>English Learning Certificate</h3>
          <div className="growth-cert-name">{displayName}</div>
          <div className="growth-cert-grid"><div><b>LVL {stats.level}</b><small>DAROJA</small></div><div><b>{stats.xp.toLocaleString()}</b><small>XP</small></div><div><b>{lessons}</b><small>DARS</small></div><div><b>{streak.best}</b><small>STREAK</small></div></div>
          <span>{todayDate}</span>
        </div>
        {certificateReady?<button className="growth-primary" onClick={openCertificate}>Sertifikatni ochish / PDF</button>:<div className="growth-progress-note">Hozircha {lessons} ta dars tugatilgan. Sertifikat uchun yana {Math.max(0,10-lessons)} ta dars kerak yoki {2-stats.level > 0 ? `${2-stats.level} daraja` : ""} ko‘tarilish kerak.</div>}
      </section>}
    </>}
  </div>;
}

function shareLink(code:string){
  const origin=typeof window!=="undefined"?window.location.origin:"https://path-to-greatness-v2.vercel.app";
  return origin+"/?ref="+encodeURIComponent(code);
}

function escapeHtml(value:string){
  const map:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
  return value.replace(/[&<>"']/g,character=>map[character]??character);
}
