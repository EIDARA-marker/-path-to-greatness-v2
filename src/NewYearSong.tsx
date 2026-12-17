import {useEffect,useRef,useState} from "react";
import {Music2,Play,Pause,Volume2,Snowflake} from "lucide-react";

type Props={showPage?:boolean};
type Note=[number,number];
const songs:{id:string;title:string;melody:Note[]}[]=[
 {id:"jingle-bells",title:"Jingle Bells",melody:[
  [659,.30],[659,.30],[659,.60],[659,.30],[659,.30],[659,.60],
  [659,.30],[784,.30],[523,.45],[587,.15],[659,.90],
  [698,.30],[698,.30],[698,.45],[698,.15],[698,.30],[659,.30],[659,.30],[659,.30],[659,.30],[587,.30],[587,.30],[659,.30],[587,.60],[784,.60],
  [659,.30],[659,.30],[659,.60],[659,.30],[659,.30],[659,.60],
  [659,.30],[784,.30],[523,.45],[587,.15],[659,.90],[698,.30],[698,.30],[698,.30],[698,.30],[698,.30],[659,.30],[659,.30],[659,.30],[659,.30],[784,.30],[784,.30],[698,.30],[587,.30],[523,.90]
 ]},
 {id:"we-wish",title:"We Wish You a Merry Christmas",melody:[
  [392,.38],[523,.38],[523,.25],[587,.25],[523,.25],[494,.25],[440,.5],[440,.5],
  [440,.38],[587,.38],[587,.25],[659,.25],[587,.25],[523,.25],[494,.5],[392,.5],
  [392,.38],[659,.38],[659,.25],[698,.25],[659,.25],[587,.25],[523,.5],[440,.5],
  [392,.25],[392,.25],[440,.5],[587,.5],[494,.5],[523,.9]
 ]},
 {id:"deck-the-halls",title:"Deck the Halls",melody:[
  [698,.25],[659,.25],[587,.25],[523,.25],[587,.25],[659,.25],[523,.25],[587,.25],
  [659,.25],[698,.25],[587,.25],[659,.25],[587,.25],[523,.25],[494,.25],[440,.25],
  [392,.25],[440,.25],[494,.25],[523,.25],[440,.25],[494,.25],[523,.25],[587,.25],
  [523,.25],[587,.25],[523,.25],[494,.25],[440,.25],[392,.25],[349,.25],[392,.25]
 ]}
];

export default function NewYearSong({showPage=false}:Props){
 const [playing,setPlaying]=useState(false);
 const [note,setNote]=useState(0);
 const [volume,setVolume]=useState(0.16);
 const [songId,setSongId]=useState("jingle-bells");
 const audioRef=useRef<AudioContext|null>(null);
 const timerRef=useRef<number|null>(null);
 const stopRef=useRef(false);
 const volumeRef=useRef(volume);
 useEffect(()=>{volumeRef.current=volume;},[volume]);
 const selectedSong=songs.find(song=>song.id===songId)??songs[0];
 const stop=()=>{
  stopRef.current=true;
  if(timerRef.current!==null)window.clearTimeout(timerRef.current);
  timerRef.current=null;setPlaying(false);setNote(0);
 };
 const chooseSong=(next:string)=>{if(next!==songId){stop();setSongId(next);}};
 const play=async()=>{
  if(playing){stop();return;}
  const AudioCtx=window.AudioContext||(window as any).webkitAudioContext;
  if(!AudioCtx)return;
  const ctx=audioRef.current??new AudioCtx();audioRef.current=ctx;
  if(ctx.state==="suspended")await ctx.resume();
  stopRef.current=false;setPlaying(true);let index=0;
  const run=()=>{
   if(stopRef.current)return;
   const [frequency,duration]=selectedSong.melody[index%selectedSong.melody.length];
   setNote(index%selectedSong.melody.length);
   const osc=ctx.createOscillator();const gain=ctx.createGain();
   osc.type="triangle";osc.frequency.value=frequency;
   gain.gain.setValueAtTime(0.0001,ctx.currentTime);
   gain.gain.exponentialRampToValueAtTime(Math.max(0.001,volumeRef.current),ctx.currentTime+0.025);
   gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+duration*0.88);
   osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);
   index++;timerRef.current=window.setTimeout(run,duration*1000);
  };
  run();
 };
 useEffect(()=>()=>{stopRef.current=true;if(timerRef.current!==null)window.clearTimeout(timerRef.current);void audioRef.current?.close();},[]);
 const picker=<select aria-label="Yangi yil musiqasini tanlash" value={songId} onChange={e=>chooseSong(e.target.value)} style={{width:"100%",marginTop:8,padding:"8px 10px",borderRadius:9,background:"#111c2e",color:"#edf5ff",border:"1px solid rgba(143,255,213,.25)"}}>{songs.map(song=><option key={song.id} value={song.id}>{song.title}</option>)}</select>;
 const player=<div className="newyear-player">
  <div className="newyear-disc"><Music2 size={25}/></div>
  <div className="newyear-track"><b>{selectedSong.title}</b><small>Instrumental · LvlUp Holiday Music</small><div className="newyear-wave">{Array.from({length:24},(_,i)=><i key={i} className={playing&&i<=((note+1)/selectedSong.melody.length)*24?"active":""} style={{height:(8+(i*17)%23)+"px"}}/>)}</div></div>
  <button className="newyear-play" onClick={()=>void play()} aria-label={playing?"Pauza":"Musiqani yoqish"}>{playing?<Pause/>:<Play/>}</button>
 </div>;
 if(!showPage)return <div style={{position:"fixed",zIndex:80,left:12,bottom:"calc(82px + env(safe-area-inset-bottom))",width:"min(330px,calc(100vw - 24px))",padding:"9px 12px",border:"1px solid rgba(143,255,213,.28)",borderRadius:18,background:"rgba(8,15,34,.96)",backdropFilter:"blur(16px)",boxShadow:"0 8px 30px rgba(0,0,0,.35)"}}>
  <div style={{display:"flex",alignItems:"center",gap:10}}><div style={{flex:1,minWidth:0}}>{player}</div></div>
  {picker}
  <label style={{display:"flex",alignItems:"center",gap:8,fontSize:11,color:"#c8d6e8",marginTop:5}}><Volume2 size={14}/> Ovoz <input aria-label="Musiqa ovozi" type="range" min="0.03" max="0.35" step="0.01" value={volume} onChange={e=>setVolume(Number(e.target.value))} style={{flex:1,minWidth:0}}/></label>
 </div>;
 return <div className="content narrow newyear-page">
  <section className="newyear-hero">
   <div className="newyear-snow"><Snowflake/><Snowflake/><Snowflake/></div>
   <small>LVLUP · BAYRAM MUSIQASI</small>
   <h1>Yangi yil — <em>yangi marralar!</em></h1>
   <p>Yangi yil kuylarini LvlUp ichida tanlang va tinglang. Musiqani yoqib, boshqa bo‘limlarga o‘tsangiz ham ijro davom etadi.</p>
   {player}
   {picker}
   <label className="newyear-volume"><Volume2 size={16}/> Ovoz balandligi <input type="range" min="0.03" max="0.35" step="0.01" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></label>
   <small className="newyear-note">YouTube yoki boshqa ilovaga o‘tish shart emas. Bu LvlUp ichida sintez qilinadigan instrumental kuylar; ijroni istalgan vaqtda to‘xtatishingiz mumkin.</small>
  </section>
  <section className="newyear-lyrics">
   <div><small>HOLIDAY MUSIC</small><h2>{selectedSong.title}</h2></div>
   <p className="newyear-footer">Musiqa LvlUp ichida ijro etiladi. Yangi yil kayfiyati bilan o‘qishda davom eting! ✨</p>
  </section>
 </div>;
}
