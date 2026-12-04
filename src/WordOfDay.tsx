import {useEffect,useState} from "react";
import {Volume2,Repeat2,Sparkles,BookOpen,X} from "lucide-react";
import {supabaseClient} from "./lib/supabase";
import "./word-of-day.css";

type Word={
  word:string;
  level:string;
  translationUz:string;
  definitionEn:string;
  exampleEn:string;
  exampleUz?:string;
};

/* So'zlar bazasi 420 KB — birinchi ekranni kutdirmaslik uchun keyinroq yuklanadi. */
let cachedPool:Word[]|null=null;

function buildPool(entries:Word[]):Word[]{
  return entries.filter(
    (entry)=>Boolean(entry.word)&&entry.word.length>2&&Boolean(entry.translationUz)&&!entry.translationUz.startsWith("(")
  );
}

function daySeed(){
  const now=new Date();
  const start=new Date(now.getFullYear(),0,0);
  return Math.floor((now.getTime()-start.getTime())/86400000);
}

export default function WordOfDay(){
  const [signedIn,setSignedIn]=useState(false);
  const [open,setOpen]=useState(false);
  const [offset,setOffset]=useState(0);
  const [pool,setPool]=useState<Word[]>(cachedPool??[]);
  const entry=pool.length?pool[(daySeed()+offset)%pool.length]:null;
  useEffect(()=>{
    if(cachedPool)return;
    let alive=true;
    import("./data/coreVocabulary.json")
      .then((module)=>{
        const built=buildPool((module.default.entries??[]) as Word[]);
        cachedPool=built;
        if(alive)setPool(built);
      })
      .catch(()=>{/* So'zlar yuklanmasa karta ko'rinmaydi, ilova ishlashda davom etadi. */});
    return ()=>{alive=false;};
  },[]);
  useEffect(()=>{
    if(!supabaseClient)return;
    let alive=true;
    supabaseClient.auth.getSession().then(({data})=>{if(alive)setSignedIn(Boolean(data.session));});
    const {data:{subscription}}=supabaseClient.auth.onAuthStateChange((_event,session)=>{if(alive)setSignedIn(Boolean(session));});
    return ()=>{alive=false;subscription.unsubscribe();};
  },[]);
  const speak=()=>{
    if(!entry)return;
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
  if(!signedIn||!entry)return null;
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
