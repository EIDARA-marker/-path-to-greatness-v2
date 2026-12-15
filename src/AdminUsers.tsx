import {type CSSProperties,useCallback,useEffect,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {Search,RefreshCw,Gift,ShieldCheck} from "lucide-react";

type Row={user_id:string;username:string|null;display_name:string|null;email:string;xp:number;level:number;plan:string|null;plan_expires_at:string|null;role:string|null};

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
 const [dc,setDc]=useState("");
 const [isSuperAdmin,setIsSuperAdmin]=useState(false);
 const [xp,setXp]=useState("");
 const [role,setRole]=useState("keep");
 const [reason,setReason]=useState("");
 const [reservedIds,setReservedIds]=useState<{player_number:string;assigned_to:string|null}[]>([]);
 const [reservedId,setReservedId]=useState("");
 const [accessStatus,setAccessStatus]=useState("loading");
 const [accessBusy,setAccessBusy]=useState(false);

 const search=useCallback(async(value:string)=>{
  if(!supabaseClient){setNotice("Supabase sozlamalari topilmadi.");return;}
  setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("admin_find_users",{p_query:value.trim(),p_limit:25});
  setBusy(false);
  if(error){setNotice("Qidiruv xatosi: "+error.message);return;}
  setRows((data??[]) as Row[]);
 },[]);

 const loadReserved=useCallback(async()=>{if(!supabaseClient)return;const {data,error}=await supabaseClient.rpc("list_admin_reserved_player_ids");if(error){setNotice("Maxsus ID zaxirasini yuklashda xatolik: "+error.message);return;}setReservedIds((data??[]) as {player_number:string;assigned_to:string|null}[]);},[]);

 useEffect(()=>{void search("");if(supabaseClient)void supabaseClient.rpc("current_user_is_super_admin").then(({data,error})=>setIsSuperAdmin(!error&&data===true));},[search]);
 useEffect(()=>{if(isSuperAdmin)void loadReserved();},[isSuperAdmin,loadReserved]);

 const choose=(row:Row)=>{
  setSelected(row);setReservedId("");setPlan("keep");setRole("keep");
  setDays("30");setQc("");setDc("");setXp("");setReason("");
  setNotice("");setAccessStatus("loading");
  if(supabaseClient){
   void supabaseClient.functions.invoke("admin-user-access",{body:{action:"status",user_id:row.user_id}}).then(({data,error})=>{
    if(error){setAccessStatus(error.message?.includes("protected")?"protected":"error");return;}
    setAccessStatus(data?.blocked?"blocked":"active");
   });
  }else setAccessStatus("error");
 };

 const grant=async()=>{
  if(!supabaseClient||!selected)return;
  const payload:Record<string,unknown>={p_user_id:selected.user_id,p_reason:reason.trim()||null};
  if(plan!=="keep"){payload.p_plan=plan;payload.p_plan_days=Number(days)||0;}
  if(Number(qc))payload.p_qc=Number(qc);
  if(isSuperAdmin&&Number(dc))payload.p_dc=Number(dc);
  if(Number(xp))payload.p_xp=Number(xp);
  if(isSuperAdmin&&role!=="keep")payload.p_role=role;
  if(plan==="keep"&&role==="keep"&&!Number(qc)&&!(isSuperAdmin&&Number(dc))&&!Number(xp)){
   setNotice("Kamida bitta sovg‘a tanlang: Pro, QC, XP yoki rol.");
   return;
  }
  setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("admin_grant_user_v2",payload);
  setBusy(false);
  if(error){setNotice("Berilmadi: "+error.message);return;}
  setNotice("Sovg‘a berildi: "+(selected.username||selected.email)+".");
  setQc("");setDc("");setXp("");setReason("");
  await search(query);
 };

 const assignPlayerId=async()=>{
  if(!supabaseClient||!selected||!reservedId)return;
  setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("admin_assign_player_id",{p_user_id:selected.user_id,p_player_number:reservedId});
  setBusy(false);
  if(error){setNotice("Player ID berilmadi: "+error.message);return;}
  setNotice("Maxsus Player ID "+reservedId+" foydalanuvchiga berildi.");
  setReservedId("");
  await loadReserved();
 };

 const toggleAccountAccess=async()=>{
  if(!supabaseClient||!active||accessBusy||accessStatus==="protected"||accessStatus==="loading")return;
  const action=accessStatus==="blocked"?"unban":"ban";
  const message=action==="ban"?"Bu foydalanuvchining tizimga kirishini bloklaysizmi?":"Bu foydalanuvchining blokini olib tashlaysizmi?";
  if(!window.confirm(message))return;
  setAccessBusy(true);setNotice("");
  const {data,error}=await supabaseClient.functions.invoke("admin-user-access",{body:{action,user_id:active.user_id}});
  setAccessBusy(false);
  if(error){setNotice("Hisob holati o‘zgartirilmadi: "+error.message);return;}
  setAccessStatus(data?.blocked?"blocked":"active");
  setNotice(data?.blocked?"Foydalanuvchi hisobi bloklandi.":"Foydalanuvchi blokdan chiqarildi.");
 };
 const active=selected?rows.find(r=>r.user_id===selected.user_id)??selected:null;

 return <div style={{display:"grid",gap:14}}>
  <div className="example" style={{display:"grid",gap:10}}>
   <b style={{display:"flex",alignItems:"center",gap:8}}><Search size={16}/> Foydalanuvchini topish</b>
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void search(query);}} placeholder="Email, username yoki ID" style={{flex:1,minWidth:200,padding:"10px 12px",borderRadius:10}}/>
    <button className="lime" disabled={busy} onClick={()=>void search(query)}>Qidirish</button>
    <button style={ghost} disabled={busy} onClick={()=>{setQuery("");void search("");}}><RefreshCw size={16}/> Hammasi</button>
   </div>
   <small>{rows.length} ta foydalanuvchi ko‘rsatildi · {isSuperAdmin?"Super Admin huquqlari":"Admin huquqlari"}</small>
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
    {isSuperAdmin&&<label style={{display:"grid",gap:5,flex:1,minWidth:130}}><span>DC tanga · Super Admin</span><input type="number" value={dc} onChange={e=>setDc(e.target.value)} placeholder="masalan 100"/></label>}
    <label style={{display:"grid",gap:5,flex:1,minWidth:130}}><span>XP ball</span><input type="number" value={xp} onChange={e=>setXp(e.target.value)} placeholder="masalan 1000"/></label>
   </div>
   {isSuperAdmin&&<label style={{display:"grid",gap:5}}><span>Rol</span>
    <select value={role} onChange={e=>setRole(e.target.value)}>
     <option value="keep">O‘zgartirmaslik</option>
     <option value="admin">Admin qilish</option>
     <option value="moderator">Moderator qilish</option>
     <option value="user">Admin huquqini olish</option>
    </select>
   </label>}
   <label style={{display:"grid",gap:5}}><span>Izoh (ixtiyoriy)</span><input value={reason} onChange={e=>setReason(e.target.value)} placeholder="Masalan: konkurs g‘olibi"/></label>
   {isSuperAdmin&&(
   <div style={{display:"grid",gap:8,padding:12,border:"1px solid #6655a055",borderRadius:12}}>
    <b>Super Admin maxsus Player ID zaxirasi</b>
    <small>Bu ID'lar Shop'da sotilmaydi. Faqat Super Admin tanlagan foydalanuvchiga beriladi.</small>
    <select value={reservedId} onChange={e=>setReservedId(e.target.value)}>
     <option value="">Maxsus ID tanlang…</option>
     {reservedIds.map(item=><option key={item.player_number} value={item.player_number} disabled={!!item.assigned_to&&item.assigned_to!==active.user_id}>{item.player_number}{item.assigned_to?(item.assigned_to===active.user_id?" · shu foydalanuvchida":" · band"):" · bo‘sh"}</option>)}
    </select>
    <button style={ghost} disabled={busy||!reservedId} onClick={()=>void assignPlayerId()}><ShieldCheck size={15}/> Maxsus ID berish</button>
   </div>   )}

   <div style={{display:"grid",gap:8,padding:12,border:"1px solid #6655a055",borderRadius:12}}>
    <b>Hisobga kirish huquqi</b>
    <small>{accessStatus==="loading"?"Holat tekshirilmoqda…":accessStatus==="blocked"?"Hisob bloklangan.":accessStatus==="active"?"Hisob faol.":accessStatus==="protected"?"Admin hisobi — bu oynadan bloklab bo‘lmaydi.":"Hisob holatini tekshirib bo‘lmadi."}</small>
    {accessStatus!=="protected"&&accessStatus!=="error"&&<button style={ghost} disabled={accessBusy||accessStatus==="loading"} onClick={()=>void toggleAccountAccess()}>{accessBusy?"Bajarilmoqda…":accessStatus==="blocked"?"Blokdan chiqarish":"Hisobni bloklash"}</button>}
   </div>
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <button className="lime" disabled={busy} onClick={()=>void grant()}><ShieldCheck size={16}/> {busy?"Berilmoqda…":"Sovg‘ani berish"}</button>
    <button style={ghost} onClick={()=>setSelected(null)}>Bekor qilish</button>
   </div>
  </div>}
 </div>;
}
