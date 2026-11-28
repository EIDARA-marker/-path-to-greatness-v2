import {useEffect,useState} from "react";
import {type Session} from "@supabase/supabase-js";
import {supabaseClient} from "./lib/supabase";
import {Sparkles,Mail,Lock,ArrowRight,LoaderCircle} from "lucide-react";
import App from "./App";
const client=supabaseClient;
async function ensureProfile(userId:string){
 if(!client)return;
 const {data,error}=await client.from("profiles").select("id").eq("id",userId).maybeSingle();
 if(error)throw error;
 if(!data){
  const {error:insertError}=await client.from("profiles").insert({id:userId,username:"learner_"+userId.replace(/-/g,"").slice(0,12),display_name:"Learner"});
  if(insertError)throw insertError;
 }
}
export default function AuthGate(){
 const [session,setSession]=useState<Session|null>(null);
 const [loading,setLoading]=useState(!!client);
 const [signup,setSignup]=useState(false);
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [confirmPassword,setConfirmPassword]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 useEffect(()=>{if(!client){setLoading(false);return}client.auth.getSession().then(({data})=>setSession(data.session)).finally(()=>setLoading(false));const {data:{subscription}}=client.auth.onAuthStateChange((_event,s)=>setSession(s));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{if(session?.user){void ensureProfile(session.user.id).catch(error=>console.warn("Profile initialization failed",error));if(session.user.email?.toLowerCase()==="akromnormamatov77@gmail.com"){void client?.rpc("bootstrap_super_admin").then(({error})=>{if(error)console.warn("Super Admin bootstrap pending:",error.message);});}}},[session?.user?.id]);
 async function submit(e:React.FormEvent){e.preventDefault();if(!client){setNotice("Supabase sozlamalari .env orqali hali kiritilmagan.");return}if(signup&&password!==confirmPassword){setNotice("Parollar mos kelmadi. Ikkala parolni bir xil kiriting.");return}setBusy(true);setNotice("");try{const result=signup?await client.auth.signUp({email:email.trim(),password}):await client.auth.signInWithPassword({email:email.trim(),password});if(result.error)throw result.error;if(signup&&!result.data.session)setNotice("Akkaunt yaratish so'rovi qabul qilindi, lekin email tasdiqlash yoqilgan. Supabase Auth sozlamasida Confirm email o'chirilishi kerak.");else if(result.data.session)setSession(result.data.session)}catch(err:any){setNotice(err.message||"Kirishda xatolik yuz berdi.")}finally{setBusy(false)}}
 async function signout(){await client?.auth.signOut();setSession(null)}
 if(loading)return <div className="auth-loading"><LoaderCircle className="spin"/>Loading LVLUP…</div>;
 if(session)return <><App/><button className="logout-floating" onClick={signout}>Log out</button></>;
 return <div className="auth-wrap"><div className="auth-panel"><div className="auth-logo"><span>✦</span><div><b>LVLUP</b><small>Learn. Play. Level Up.</small></div></div><small className="limeText">YOUR ENGLISH JOURNEY</small><h1>{signup?"Create your account":"Welcome back"}<br/><em>Level Up!</em></h1><p>Learn English through a journey of progress.</p>{!client&&<div className="notice">Supabase client sozlamalari yo'q. URL tayyor, publishable key esa xavfsiz environment variable sifatida kiritilishi kerak.</div>}<form onSubmit={submit}><label>Email address</label><div className="auth-input"><Mail/><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></div><label>Password</label><div className="auth-input"><Lock/><input type="password" autoComplete={signup?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter password" minLength={6} required/></div>{signup&&<><label>Confirm password</label><div className="auth-input"><Lock/><input type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter password" minLength={6} required/></div></>}<button className="lime full" disabled={busy}>{busy?"Please wait…":signup?"Create account":"Sign in"} <ArrowRight/></button></form>{notice&&<div className="notice">{notice}</div>}<button className="auth-switch" onClick={()=>{setSignup(s=>!s);setNotice("");setPassword("");setConfirmPassword("")}}>{signup?"Already have an account? Sign in":"New here? Create an account"}</button><small className="auth-note">Email and password are used only for Supabase Auth.</small></div></div>
}