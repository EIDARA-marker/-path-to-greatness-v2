import {type CSSProperties,useCallback,useEffect,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {Search,RefreshCw,Gift,ShieldCheck} from "lucide-react";

type Row={user_id:string;username:string|null;display_name:string|null;email:string;xp:number;level:number;plan:string|null;plan_expires_at:string|null;role:string|null};
type ReservedId={player_number:string;assigned_to:string|null};

const roleLabels:Record<string,string>={admin:"Admin",moderator:"Moderator",super_admin:"Super admin"};
const ghost:CSSProperties={background:"transparent",border:"1px solid #3a2f5e",borderRadius:10,padding:"8px 12px",color:"#d7cff0",cursor:"pointer",font:"inherit",fontSize:13,display:"inline-flex",alignItems:"center",gap:6};

export default function AdminUsers(){
 const [query,setQuery]=useState("");
 const [rows,setRows]=useState<Row[]>([]);
 const [selected,setSelected]=useState<Row|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [plan,setPlan]=useState("keep");
 const [days,setDays]=useState("30");
 const [qc,setQc]=useState("");
 const [xp,setXp]=useState("");
 const [role,setRole]=useState("keep");
 const [reason,setReason]=useState("");
 const [currentPlayerNumber,setCurrentPlayerNumber]=useState("");
 const [reservedIds,setReservedIds]=useState<ReservedId[]>([]);
 const [reservedAccess,setReservedAccess]=useState(false);
 const [reservedChoice,setReservedChoice]=useState("");
 const [idBusy,setIdBusy]=useState(false);

 const search=useCallback(async(value:string)=>{
  if(!supabaseClient){setNotice("Supabase sozlamalari topilmadi.");return;}
  setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("admin_find_users",{p_query:value.trim(),p_limit:25});
  setBusy(false);
  if(error){setNotice("Qidiruv xatosi: "+error.message);return;}
  setRows((data??[]) as Row[]);
 },[]);

 useEffect(()=>{void search("");},[search]);

 const loadPlayerIdInfo=async(userId:string)=>{
  if(!supabaseClient)return;
  setIdBusy(true);setReservedAccess(false);setReservedIds([]);setReservedChoice("");
  const [profileRes,reservedRes]=await Promise.all([
   supabaseClient.from("profiles").select("player_number").eq("id",userId).maybeSingle(),
   supabaseClient.rpc("list_admin_reserved_player_ids")
  ]);
  if(!profileRes.error)setCurrentPlayerNumber(profileRes.data?.player_number??"");
  if(!reservedRes.error){
   const items=(reservedRes.data??[]) as ReservedId[];
   setReservedAccess(true);setReservedIds(items);
   const usable=items.filter(item=>!item.assigned_to||item.assigned_to===userId);
   setReservedChoice(usable[0]?.player_number??"");
  }
  setIdBusy(false);
 };
 const choose=(row:Row)=>{
  setSelected(row);setPlan("keep");setRole("keep");
  setDays("30");setQc("");setXp("");setReason("");
  setNotice("");
  setCurrentPlayerNumber("");void loadPlayerIdInfo(row.user_id);
 };
 const assignReservedPlayerId=async()=>{
  if(!supabaseClient||!selected||!reservedChoice)return;
  setIdBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("admin_assign_player_id",{
   p_user_id:selected.user_id,p_player_number:reservedChoice
  });
  if(error){setNotice("Player ID berilmadi: "+error.message);setIdBusy(false);return;}
  setCurrentPlayerNumber(data?.player_number??reservedChoice);
  setNotice("Player ID "+(data?.player_number??reservedChoice)+" foydalanuvchiga biriktirildi.");
  await loadPlayerIdInfo(selected.user_id);
 };

 const grant=async()=>{
  if(!supabaseClient||!selected)return;
  const payload:Record<string,unknown>={p_user_id:selected.user_id,p_reason:reason.trim()||null};
  if(plan!=="keep"){payload.p_plan=plan;payload.p_plan_days=Number(days)||0;}
  if(Number(qc))payload.p_qc=Number(qc);
  if(Number(xp))payload.p_xp=Number(xp);
  if(role!=="keep")payload.p_role=role;
  if(plan==="keep"&&role==="keep"&&!Number(qc)&&!Number(xp)){
   setNotice("Kamida bitta sovg‘a tanlang: Pro, QC, XP yoki rol.");
   return;
  }
  setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("admin_grant_user",payload);
  setBusy(false);
  if(error){setNotice("Berilmadi: "+error.message);return;}
  setNotice("Sovg‘a berildi: "+(selected.username||selected.email)+".");
  setQc("");setXp("");setReason("");
  await search(query);
 };

 const active=selected?rows.find(r=>r.user_id===selected.user_id)??selected:null;
 const assignableReservedIds=reservedIds.filter(item=>!item.assigned_to||item.assigned_to===active?.user_id);

 return <div style={{display:"grid",gap:14}}>
  <div className="example" style={{display:"grid",gap:10}}>
   <b style={{display:"flex",alignItems:"center",gap:8}}><Search size={16}/> Foydalanuvchini topish</b>
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void search(query);}} placeholder="Email, username yoki Player ID" style={{flex:1,minWidth:200,padding:"10px 12px",borderRadius:10}}/>
    <button className="lime" disabled={busy} onClick={()=>void search(query)}>Qidirish</button>
    <button style={ghost} disabled={busy} onClick={()=>{setQuery("");void search("");}}><RefreshCw size={16}/> Hammasi</button>
   </div>
   <small>{rows.length} ta foydalanuvchi ko‘rsatildi</small>
  </div>

  {notice&&<div className="notice">{notice}</div>}

  <div style={{display:"grid",gap:8}}>
   {rows.map(row=><button key={row.user_id} onClick={()=>choose(row)} className="example" style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,textAlign:"left",borderColor:active?.user_id===row.user_id?"#a5ff32":undefined}}>
    <div>
     <b>{row.username||row.display_name||row.email}</b>
     <small style={{display:"block"}}>{row.email}</small>
     <small style={{display:"block"}}>LVL {row.level} · {row.xp} XP {row.role?(" · "+(roleLabels[row.role]||row.role)):""}</small>
    </div>
    <span className={row.plan==="pro"?"purpletag":"small"} style={{whiteSpace:"nowrap"}}>{row.plan==="pro"?"PRO":"Free"}</span>
   </button>)}
   {!rows.length&&<div className="notice">Hech kim topilmadi.</div>}
  </div>

  {active&&<div className="example" style={{display:"grid",gap:10}}>
   {reservedAccess&&<section style={{display:"grid",gap:8,padding:12,border:"1px solid rgba(165,255,50,.25)",borderRadius:12,background:"rgba(165,255,50,.04)"}}>
    <b style={{display:"flex",alignItems:"center",gap:8}}><ShieldCheck size={16}/> Super Admin · Reserved Player ID</b>
    <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><small>Hozirgi Player ID:</small><strong style={{fontFamily:"monospace"}}>{currentPlayerNumber||"—"}</strong></div>
    {assignableReservedIds.length>0?<><label style={{display:"grid",gap:5}}><span>Biriktiriladigan maxsus ID</span><select value={reservedChoice} onChange={e=>setReservedChoice(e.target.value)}>{assignableReservedIds.map(item=><option key={item.player_number} value={item.player_number}>{item.player_number}{item.assigned_to===active.user_id?" · shu foydalanuvchiga biriktirilgan":" · bo‘sh"}</option>)}</select></label><button className="lime" disabled={idBusy||!reservedChoice||reservedChoice===currentPlayerNumber} onClick={()=>void assignReservedPlayerId()}>{idBusy?"Biriktirilmoqda…":"Player ID biriktirish"}</button></>:<small>Hozircha bo‘sh Admin ID yo‘q.</small>}
    <small>Bu amal faqat Super Admin huquqi bilan bajariladi. Biriktirilgan Player ID doimiy.</small>
   </section>}
   <b style={{display:"flex",alignItems:"center",gap:8}}><Gift size={16}/> {active.username||active.email} ga sovg‘a berish</b>
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <button style={ghost} onClick={()=>{setPlan("pro");setDays("30");}}>Pro · 30 kun</button>
    <button style={ghost} onClick={()=>{setPlan("pro");setDays("90");}}>Pro · 90 kun</button>
    <button style={ghost} onClick={()=>{setPlan("pro");setDays("365");}}>Pro · 1 yil</button>
    <button style={ghost} onClick={()=>{setPlan("free");}}>Pro ni olish</button>
   </div>
   <label style={{display:"grid",gap:5}}><span>Tarif</span>
    <select value={plan} onChange={e=>setPlan(e.target.value)}>
     <option value="keep">O‘zgartirmaslik</option>
     <option value="pro">Pro berish</option>
     <option value="free">Pro ni bekor qilish</option>
    </select>
   </label>
   {plan==="pro"&&<label style={{display:"grid",gap:5}}><span>Necha kun</span><input type="number" min={1} max={3650} value={days} onChange={e=>setDays(e.target.value)}/></label>}
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <label style={{display:"grid",gap:5,flex:1,minWidth:130}}><span>QC tanga</span><input type="number" value={qc} onChange={e=>setQc(e.target.value)} placeholder="masalan 500"/></label>
    <label style={{display:"grid",gap:5,flex:1,minWidth:130}}><span>XP ball</span><input type="number" value={xp} onChange={e=>setXp(e.target.value)} placeholder="masalan 1000"/></label>
   </div>
   <label style={{display:"grid",gap:5}}><span>Rol</span>
    <select value={role} onChange={e=>setRole(e.target.value)}>
     <option value="keep">O‘zgartirmaslik</option>
     <option value="admin">Admin qilish</option>
     <option value="moderator">Moderator qilish</option>
     <option value="user">Admin huquqini olish</option>
    </select>
   </label>
   <label style={{display:"grid",gap:5}}><span>Izoh (ixtiyoriy)</span><input value={reason} onChange={e=>setReason(e.target.value)} placeholder="Masalan: konkurs g‘olibi"/></label>
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <button className="lime" disabled={busy} onClick={()=>void grant()}><ShieldCheck size={16}/> {busy?"Berilmoqda…":"Sovg‘ani berish"}</button>
    <button style={ghost} onClick={()=>setSelected(null)}>Bekor qilish</button>
   </div>
  </div>}
 </div>;
}
