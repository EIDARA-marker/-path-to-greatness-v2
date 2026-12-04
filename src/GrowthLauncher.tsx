import {lazy,Suspense,useEffect,useState} from "react";
import {Gift,X} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
const Growth=lazy(()=>import("./Growth"));
export default function GrowthLauncher(){
 const [open,setOpen]=useState(false);
 const [signedIn,setSignedIn]=useState(false);
 useEffect(()=>{
  if(!supabaseClient)return;
  void supabaseClient.auth.getSession().then(({data})=>setSignedIn(!!data.session));
  const {data:{subscription}}=supabaseClient.auth.onAuthStateChange((_event,session)=>setSignedIn(!!session));
  return()=>subscription.unsubscribe();
 },[]);
 if(!signedIn)return null;
 return <>
  <button className="growth-fab" onClick={()=>setOpen(true)} title="Sovg‘alar, kunlik missiyalar va reyting"><Gift size={15}/><span>Sovg‘alar</span></button>
  {open&&<div className="growth-overlay" role="dialog" aria-modal="true" aria-label="Sovg‘alar va reyting">
   <div className="growth-drawer">
    <button className="growth-close" onClick={()=>setOpen(false)} aria-label="Yopish"><X size={18}/></button>
    <Suspense fallback={<div className="route-loading"><span className="lugat-spinner"/><span>Yuklanmoqda…</span></div>}><Growth/></Suspense>
   </div>
  </div>}
 </>;
}
