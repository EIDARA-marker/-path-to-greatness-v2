import {useEffect,useState} from "react";
import type {ReviewCard} from "./lib/review";
type Props={cards:ReviewCard[];onGrade:(card:ReviewCard,rating:"again"|"hard"|"good"|"easy")=>Promise<ReviewCard[]>};
type Mode="cards"|"typing"|"listen"|"reverse";
export default function ReviewPractice({cards,onGrade}:Props){
 const [mode,setMode]=useState<Mode>("cards"),[list,setList]=useState(cards),[index,setIndex]=useState(0),[answer,setAnswer]=useState(""),[feedback,setFeedback]=useState(""),[revealed,setRevealed]=useState(false),[busy,setBusy]=useState(false),[missed,setMissed]=useState<ReviewCard[]>([]);
 useEffect(()=>{setList(cards);setIndex(0);setAnswer("");setFeedback("");setRevealed(false);},[cards]);
 const vocab=list.filter(c=>c.item_type==="vocabulary"),source=(mode==="reverse"||mode==="listen")?vocab:list,current=source[Math.min(index,Math.max(source.length-1,0))];
 const norm=(v:string)=>v.toLocaleLowerCase().trim().normalize("NFKC").replace(/[’‘ʻ'.,!?;:()[\]{}]/g,"").replace(/\s+/g," ");
 const expected=mode==="reverse"&&current?current.prompt:current?.answer,prompt=mode==="reverse"&&current?current.answer:current?.prompt;
 const speak=(value:string)=>{if(typeof window!=="undefined"&&"speechSynthesis" in window){window.speechSynthesis.cancel();window.speechSynthesis.speak(new SpeechSynthesisUtterance(value));}};
 const next=()=>{setIndex(i=>(i+1)%Math.max(source.length,1));setAnswer("");setFeedback("");setRevealed(false);};
 const check=()=>{const ok=norm(answer)===norm(expected||"");setFeedback(ok?"To‘g‘ri!":"Xato. To‘g‘ri javobni ko‘rib, qayta mashq qiling.");if(!ok&&current&&!missed.some(c=>c.id===current.id))setMissed(prev=>[...prev,current]);setRevealed(ok);};
 const grade=async(r:"again"|"hard"|"good"|"easy")=>{if(!current)return;setBusy(true);try{const updated=await onGrade(current,r);setList(updated);setIndex(0);setAnswer("");setFeedback("");setRevealed(false);}catch(e:any){setFeedback(e?.message||"Saqlashda xatolik yuz berdi.");}finally{setBusy(false);}};
 if(!list.length)return <div className="notice">Bugun takrorlash kartalari yo‘q. Lug‘at yoki Grammar darslaridan review kartalarini yarating.</div>;
 return <div className="word"><small className="purpletag">SMART REVIEW · {list.length} KARTA</small><h2>Takrorlash mashqlari</h2>
 <div className="cards">{(["cards","typing","listen","reverse"] as Mode[]).map(m=><button key={m} className={mode===m?"lime":""} onClick={()=>{setMode(m);setIndex(0);setAnswer("");setFeedback("");setRevealed(false);}}>{m==="cards"?"Flashcard":m==="typing"?"Yozib topish":m==="listen"?"Tinglab topish":"Uzbek → English"}</button>)}</div>
 <p><small>{source.length?Math.min(index+1,source.length):0}/{source.length} · {mode==="reverse"?"Vocabulary":current?.item_type==="grammar"?"Grammar":"Vocabulary"}</small></p>
 {current&&<><div className="example"><h2>{prompt}</h2>{(mode==="cards"||mode==="reverse")&&revealed&&<><b>JAVOB / IZOH</b><p>{expected}</p>{current.detail&&<small>{current.detail}</small>}</>}</div>
 {(mode==="cards"||mode==="reverse")?<button className="lime full" onClick={()=>setRevealed(v=>!v)}>{revealed?"Javobni yashirish":"Javobni ko‘rsatish"}</button>:<><input value={answer} onChange={e=>setAnswer(e.target.value)} placeholder={mode==="listen"?"Eshitgan so‘zingizni yozing":"Javobni kiriting"}/>{mode==="listen"&&<button onClick={()=>speak(current.prompt)}>🔊 Tinglash</button>}<button className="lime full" onClick={check} disabled={!answer.trim()}>Tekshirish</button>{feedback&&<p>{feedback}</p>}{revealed&&<p><b>{expected}</b></p>}</>}
 {revealed&&<div className="cards">{(["again","hard","good","easy"] as const).map(r=><button disabled={busy} key={r} onClick={()=>void grade(r)}>{r==="again"?"Again · 10 min":r==="hard"?"Hard · 1 kun":r==="good"?"Good · 3 kun":"Easy · 7 kun"}</button>)}</div>}
 <button onClick={next}>Keyingi karta →</button></>}
 {missed.length>0&&<div className="notice">Xato kartalar: {missed.length} — sessiyada qayta tekshirish uchun belgilandi.</div>}</div>;
}