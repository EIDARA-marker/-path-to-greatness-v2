import {useEffect,useState} from "react";
import {type Session} from "@supabase/supabase-js";
import {supabaseClient} from "./lib/supabase";
import {Sparkles,Mail,Lock,ArrowRight,LoaderCircle,Eye,KeyRound,Check} from "lucide-react";
import App from "./App";
const client=supabaseClient;
const REF_KEY="ptg-invite-code";
async function ensureProfile(userId:string){
 if(!client)return;
 const {data,error}=await client.from("profiles").select("id,username").eq("id",userId).maybeSingle();
 if(error)throw error;
 const fallbackUsername="learner_"+userId.replace(/-/g,"").slice(0,12);
 if(!data){
  const {error:insertError}=await client.from("profiles").insert({id:userId,username:fallbackUsername,display_name:"Learner"});
  if(insertError)throw insertError;
  return;
 }
 if(!data.username?.trim()){
  const {error:updateError}=await client.from("profiles").update({username:fallbackUsername}).eq("id",userId).or("username.is.null,username.eq.");
  if(updateError)throw updateError;
 }
}
async function applyStoredReferral(){
 if(!client)return "";
 try{
  const code=localStorage.getItem(REF_KEY);
  if(!code)return "";
  const {data,error}=await client.rpc("ptg_apply_referral",{p_code:code});
  if(error)throw error;
  localStorage.removeItem(REF_KEY);
  return typeof data?.message==="string"?data.message:"";
 }catch{return "";}
}
type Mode="signin"|"signup"|"reset"|"verifycode"|"newpassword";
export default function AuthGate(){
 const [session,setSession]=useState<Session|null>(null);
 const [loading,setLoading]=useState(!!client);
 const [guest,setGuest]=useState(()=>!window.location.hash.includes("type=recovery"));
 const [mode,setMode]=useState<Mode>("signin");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [confirmPassword,setConfirmPassword]=useState("");
 const [recoveryCode,setRecoveryCode]=useState("");
 const [notice,setNotice]=useState("");
 const [referralMsg,setReferralMsg]=useState("");
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  if(!client){setLoading(false);return}
  try{
   const params=new URLSearchParams(window.location.search);
   const invite=params.get("ref");
   if(invite)localStorage.setItem(REF_KEY,invite.trim().toUpperCase());
  }catch{}
  if(window.location.hash.includes("type=recovery"))setMode("newpassword");
  client.auth.getSession().then(({data})=>setSession(data.session)).finally(()=>setLoading(false));
  const {data:{subscription}}=client.auth.onAuthStateChange((event,s)=>{
   setSession(s);
   if(event==="PASSWORD_RECOVERY")setMode("newpassword");
  });
  return()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{
  if(session?.user){
   void ensureProfile(session.user.id).catch(error=>console.warn("Profile initialization failed",error));
   if(session.user.email?.toLowerCase()==="akromnormamatov77@gmail.com"){
    void client?.rpc("bootstrap_super_admin").then(({error})=>{if(error)console.warn("Super Admin bootstrap pending:",error.message);});
   }
   void applyStoredReferral().then(message=>{if(message)setReferralMsg(message);});
  }
 },[session?.user?.id]);
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(!client){setNotice("Supabase sozlamalari .env orqali hali kiritilmagan.");return;}
  if(mode==="reset"){
   setBusy(true);setNotice("");
   try{
    const {error}=await client.auth.resetPasswordForEmail(email.trim());
    if(error)throw error;
    setRecoveryCode("");
    setMode("verifycode");
    setNotice("6 xonali tasdiqlash kodi emailingizga yuborildi. Kodni amal qilish muddati tugashidan oldin kiriting.");
   }catch(err:any){setNotice(err.message||"Tasdiqlash kodini yuborishda xatolik.");}
   finally{setBusy(false);}
   return;
  }
  if(mode==="verifycode"){
   const token=recoveryCode.replace(/\D/g,"").slice(0,6);
   if(token.length!==6){setNotice("6 xonali kodni to‘liq kiriting.");return;}
   setBusy(true);setNotice("");
   try{
    const {data,error}=await client.auth.verifyOtp({email:email.trim(),token,type:"recovery"});
    if(error)throw error;
    if(!data.session)throw new Error("Tasdiqlash yakunlanmadi. Yangi kod so‘rang.");
    setSession(data.session);
    setMode("newpassword");
    setNotice("Kod tasdiqlandi. Endi yangi parolni belgilang.");
   }catch(err:any){setNotice(err.message||"Kod noto‘g‘ri yoki muddati tugagan.");}
   finally{setBusy(false);}
   return;
  }
  if(mode==="newpassword"){
   if(password.length<8){setNotice("Yangi parol kamida 8 ta belgidan iborat bo‘lsin.");return;}
   if(password!==confirmPassword){setNotice("Parollar mos kelmadi.");return;}
   setBusy(true);setNotice("");
   try{
    const {error}=await client.auth.updateUser({password});
    if(error)throw error;
    setNotice("Parol muvaffaqiyatli yangilandi. Endi yangi parol bilan kiring.");
    await client.auth.signOut();
    setSession(null);setMode("signin");setPassword("");setConfirmPassword("");setRecoveryCode("");
   }catch(err:any){setNotice(err.message||"Parolni yangilashda xatolik.");}
   finally{setBusy(false);}
   return;
  }
  if(mode==="signup"&&password!==confirmPassword){setNotice("Parollar mos kelmadi. Ikkala parolni bir xil kiriting.");return;}
  setBusy(true);setNotice("");
  try{
   const result=mode==="signup"?await client.auth.signUp({email:email.trim(),password}):await client.auth.signInWithPassword({email:email.trim(),password});
   if(result.error)throw result.error;
   if(mode==="signup"&&!result.data.session)setNotice("Akkaunt yaratish so'rovi qabul qilindi, lekin email tasdiqlash yoqilgan. Supabase Auth sozlamasida Confirm email o'chirilishi kerak.");
   else if(result.data.session)setSession(result.data.session);
  }catch(err:any){setNotice(err.message||"Kirishda xatolik yuz berdi.");}
  finally{setBusy(false);}
 }
 async function signout(){await client?.auth.signOut();setSession(null);setGuest(false)}
 function switchMode(next:Mode){setMode(next);setNotice("");setPassword("");setConfirmPassword("");setRecoveryCode("")}
 if(new URLSearchParams(window.location.search).has("verify"))return <App isGuest/>;
 if(loading)return <div className="auth-loading"><LoaderCircle className="spin"/>Loading LVLUP…</div>;
 if(session&&mode!=="newpassword")return <>{referralMsg&&<div className="referral-toast"><span>{referralMsg}</span><button onClick={()=>setReferralMsg("")}>×</button></div>}<App onSignOut={signout}/></>;
 if(guest)return <><div className="guest-banner guest-banner-fixed"><span>Mehmon rejimi — darslar va natijalar hisobingizga saqlanmaydi.</span><button onClick={()=>setGuest(false)}>Ro‘yxatdan o‘tish</button></div><App isGuest onSignOut={()=>setGuest(false)} onRequireAuth={()=>setGuest(false)}/></>;
 const heading=mode==="signup"?"Create your account":mode==="reset"?"Parolni tiklash":mode==="verifycode"?"Kodni tasdiqlash":mode==="newpassword"?"Yangi parol":"Welcome back";
 const isRecovery=mode==="reset"||mode==="verifycode"||mode==="newpassword";
 return <div className="auth-wrap"><div className="auth-panel">
  <div className="auth-logo"><span>✦</span><div><b>LVLUP</b><small>Learn. Play. Level Up.</small></div></div>
  <small className="limeText">YOUR ENGLISH JOURNEY</small>
  <h1>{heading}<br/><em>Level Up!</em></h1>
  <p>{mode==="reset"?"Emailingizni kiriting. Sizga 6 xonali tasdiqlash kodi yuboramiz.":mode==="verifycode"?"Emailingizga yuborilgan 6 xonali kodni kiriting.":mode==="newpassword"?"Tasdiqlash muvaffaqiyatli. Kamida 8 belgili yangi parol yarating.":"Learn English through a journey of progress."}</p>
  {!client&&<div className="notice">Supabase client sozlamalari yo'q. URL tayyor, publishable key esa xavfsiz environment variable sifatida kiritilishi kerak.</div>}
  <form onSubmit={submit}>
   {mode!=="newpassword"&&<><label>Email address</label><div className="auth-input"><Mail/><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required readOnly={mode==="verifycode"}/></div></>}
   {mode==="verifycode"&&<><label>6 xonali tasdiqlash kodi</label><div className="auth-input"><KeyRound/><input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={recoveryCode} onChange={e=>setRecoveryCode(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="000000" required/></div></>}
   {(mode==="signin"||mode==="signup"||mode==="newpassword")&&<><label>{mode==="newpassword"?"New password":"Password"}</label><div className="auth-input"><Lock/><input type="password" autoComplete={mode==="signin"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter password" minLength={mode==="newpassword"?8:6} required/></div></>}
   {(mode==="signup"||mode==="newpassword")&&<><label>Confirm password</label><div className="auth-input"><Lock/><input type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter password" minLength={mode==="newpassword"?8:6} required/></div></>}
   <button className="lime full" disabled={busy}>{busy?"Please wait…":mode==="signup"?"Create account":mode==="reset"?"6 xonali kod yuborish":mode==="verifycode"?"Kodni tasdiqlash":mode==="newpassword"?"Yangi parolni saqlash":"Sign in"} <ArrowRight/></button>
  </form>
  {notice&&<div className="notice">{notice}</div>}
  {mode==="signin"&&<>
   <button className="auth-switch" onClick={()=>switchMode("signup")}>New here? Create an account</button>
   <button className="auth-switch" onClick={()=>switchMode("reset")}><KeyRound size={13}/> Parolni unutdingizmi?</button>
  </>}
  {mode==="signup"&&<button className="auth-switch" onClick={()=>switchMode("signin")}>Already have an account? Sign in</button>}
  {mode==="verifycode"&&<button className="auth-switch" disabled={busy} onClick={()=>switchMode("reset")}>Boshqa kod yuborish</button>}
  {isRecovery&&<button className="auth-switch" onClick={()=>switchMode("signin")}>‹ Kirish sahifasiga qaytish</button>}
  {mode==="signin"&&<button className="auth-switch auth-guest" onClick={()=>setGuest(true)}><Eye size={13}/> Avval ko‘rib chiqish — mehmon sifatida</button>}
  <small className="auth-note">{mode==="signin"?"Mehmon sifatida saytni ko‘rishingiz mumkin, lekin darslar va reyting hisobingizga yozilmaydi.":isRecovery?"Tasdiqlash kodi faqat shu emailga yuboriladi. Uni hech kimga bermang.":"Email and password are used only for Supabase Auth."}</small>
 </div></div>;
}
