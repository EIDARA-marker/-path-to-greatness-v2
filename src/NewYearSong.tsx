import {useEffect,useRef,useState} from "react";
import {Music2,Play,Pause,Volume2,Snowflake} from "lucide-react";

const melody=[
 [659,0.30],[659,0.30],[659,0.60],[659,0.30],[659,0.30],[659,0.60],
 [659,0.30],[784,0.30],[523,0.45],[587,0.15],[659,0.90],
 [698,0.30],[698,0.30],[698,0.45],[698,0.15],[698,0.30],[659,0.30],[659,0.30],[659,0.30],[659,0.30],[587,0.30],[587,0.30],[659,0.30],[587,0.60],[784,0.60]
] as const;

export default function NewYearSong(){
 const [playing,setPlaying]=useState(false);
 const [note,setNote]=useState(0);
 const [volume,setVolume]=useState(0.16);
 const audioRef=useRef<AudioContext|null>(null);
 const timerRef=useRef<number|null>(null);
 const stopRef=useRef(false);
 const play=async()=>{
  if(playing){stop();return;}
  const AudioCtx=window.AudioContext||(window as any).webkitAudioContext;
  if(!AudioCtx)return;
  const ctx=audioRef.current??new AudioCtx();audioRef.current=ctx;
  if(ctx.state==="suspended")await ctx.resume();
  stopRef.current=false;setPlaying(true);let index=0;
  const run=()=>{
   if(stopRef.current)return;
   const [frequency,duration]=melody[index%melody.length];
   setNote(index%melody.length);
   const osc=ctx.createOscillator();const gain=ctx.createGain();
   osc.type="sine";osc.frequency.value=frequency;
   gain.gain.setValueAtTime(0.0001,ctx.currentTime);
   gain.gain.exponentialRampToValueAtTime(Math.max(0.001,volume),ctx.currentTime+0.025);
   gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+duration*0.88);
   osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);
   index++;timerRef.current=window.setTimeout(run,duration*1000);
  };
  run();
 };
 const stop=()=>{stopRef.current=true;if(timerRef.current!==null)window.clearTimeout(timerRef.current);timerRef.current=null;setPlaying(false);setNote(0);};
 useEffect(()=>()=>{stopRef.current=true;if(timerRef.current!==null)window.clearTimeout(timerRef.current);void audioRef.current?.close();},[]);
 return <div className="content narrow newyear-page">
  <section className="newyear-hero">
   <div className="newyear-snow"><Snowflake/><Snowflake/><Snowflake/></div>
   <small>QUESTHUBE · BAYRAM MAXSUS SONI</small>
   <h1>Yangi yil — <em>yangi marralar!</em></h1>
   <p>Yangi maqsadlar, yangi bilimlar va yangi g‘alabalar sari. Bu QuestHubE uchun maxsus yaratilgan original bayram kuyidir.</p>
   <div className="newyear-player">
    <div className="newyear-disc"><Music2 size={32}/></div>
    <div className="newyear-track"><b>Yangi yil — yangi marralar</b><small>Original QuestHubE bayram kuyi · instrumental</small><div className="newyear-wave">{Array.from({length:24},(_,i)=><i key={i} className={playing&&i<((note+1)/melody.length)*24?"active":""} style={{height:(12+(i*17)%28)+"px"}}/>)}</div></div>
    <button className="newyear-play" onClick={()=>void play()} aria-label={playing?"Pauza":"Kuyini ijro etish"}>{playing?<Pause/>:<Play/>}</button>
   </div>
   <label className="newyear-volume"><Volume2 size={16}/> Ovoz balandligi <input type="range" min="0.03" max="0.35" step="0.01" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></label>
   <small className="newyear-note">Ijro etish uchun Play tugmasini bosing. Kuy brauzeringizda sintez qilinadi; tashqi audio fayl talab qilmaydi.</small>
  </section>
  <section className="newyear-lyrics">
   <div><small>ORIGINAL MATN</small><h2>Yangi yil — yangi marralar</h2></div>
   <div className="newyear-verse"><b>1-band</b><p>Oppoq qorlar yog‘ar asta,<br/>Yangi umid uyg‘onar qalbda.<br/>Har bir qadam — yangi imkon,<br/>Bilim bilan yorishar har tong.</p></div>
   <div className="newyear-verse chorus"><b>Naqarot</b><p>Yangi yil, yangi marralar,<br/>Oldinda porlar yo‘llar.<br/>Birga o‘sib, birga yuksal,<br/>Orzular sari dadil qadam tashla!</p></div>
   <div className="newyear-verse"><b>2-band</b><p>Kecha saboq, bugun jasorat,<br/>Har bir mehnat — katta natija.<br/>Do‘stlar bilan, maqsad bilan,<br/>Chempionlik sari birgalikda!</p></div>
   <p className="newyear-footer">QuestHubE jamoasidan — barchaga bilim, omad va yangi yutuqlarga boy yil tilaymiz! ✨</p>
  </section>
 </div>;
}
