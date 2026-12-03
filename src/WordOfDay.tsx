import {useEffect,useMemo,useState} from "react";
import {Volume2,Repeat2,Sparkles,BookOpen,X} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import coreVocab from "./data/coreVocabulary.json";
import "./word-of-day.css";

type Word={
  word:string;
  level:string;
  translationUz:string;
  definitionEn:string;
  exampleEn:string;
  exampleUz?:string;
};

/* Ba’zi yozuvlar artikl yoki qisqa bo‘lak bo‘lgani uchun ularni chiqarib tashlaymiz. */
const pool=(coreVocab.entries as Word[]).filter(
  (entry)=>Boolean(entry.word)&&entry.word.length>2&&Boolean(entry.translationUz)&&!entry.translationUz.startsWith("(")
);

function daySeed(){
  const now=new Date();
  const start=new Date(now.getFullYear(),0,0);
  return Math.floor((now.getTime()-start.getTime())/86400000);
}

export default function WordOfDay(){
  const [signedIn,setSignedIn]=useState(false);
  const [open,setOpen]=useState(false);
  const [offset,setOffset]=useState(0);
  const entry=useMemo(()=>pool[(daySeed()+offset)%pool.length],[offset]);
  useEffect(()=>{
    if(!supabaseClient)return;
    let alive=true;
    supabaseClient.auth.getSession().then(({data})=>{if(alive)setSignedIn(Boolean(data.session));});
    const {data:{subscription}}=supabaseClient.auth.onAuthStateChange((_event,session)=>{if(alive)setSignedIn(Boolean(session));});
    return ()=>{alive=false;subscription.unsubscribe();};
  },[]);
  const speak=()=>{
    try{
      const utter=new SpeechSynthesisUtterance(entry.word);
      utter.lang="en-US";
      utter.rate=0.9;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    }catch{
      /* Brauzer ovozni qo‘llamasa ham karta ishlashda davom etadi. */
    }
  };
  if(!signedIn)return null;
  return <div className="wod-dock">
    {open?<section className="wod-card" aria-label="Kun so‘zi kartasi">
      <header className="wod-head">
        <span className="wod-badge"><Sparkles size={13}/> KUN SO‘ZI</span>
        <div className="wod-head-right">
          <small className="wod-level">{entry.level}</small>
          <button className="wod-close" onClick={()=>setOpen(false)} aria-label="Kun so‘zi kartasini yopish" type="button"><X size={15}/></button>
        </div>
      </header>
      <div className="wod-title">
        <h2>{entry.word}</h2>
        <button className="wod-sound" onClick={speak} aria-label={entry.word+" so‘zini tinglash"} type="button"><Volume2 size={16}/></button>
      </div>
      <p className="wod-uz">{entry.translationUz}</p>
      <p className="wod-def">{entry.definitionEn}</p>
      <div className="wod-example">
        <BookOpen size={14}/>
        <div>
          <p>{entry.exampleEn}</p>
          {entry.exampleUz?<small>{entry.exampleUz}</small>:null}
        </div>
      </div>
      <button className="wod-next" onClick={()=>setOffset(value=>value+1)} type="button">
        <Repeat2 size={14}/> Boshqa so‘z
      </button>
    </section>:<button className="wod-pill" onClick={()=>setOpen(true)} aria-label="Kun so‘zini ko‘rish" type="button">
      <Sparkles size={15}/> Kun so‘zi
    </button>}
  </div>;
}
