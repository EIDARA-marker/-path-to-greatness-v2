import {useEffect,useRef,useState} from "react";
import {Music2,Play,Pause,Volume2,Snowflake,ExternalLink,ChevronLeft,ChevronRight} from "lucide-react";

type Props={showPage?:boolean};
type Track={id:string;title:string;artist:string;src:string;credit:string;license:string;licenseUrl:string;sourceUrl:string};
const tracks:Track[]=[
 {id:"jingle-bells",title:"Jingle Bells",artist:"Kevin MacLeod",src:"https://incompetech.com/music/royalty-free/mp3-royaltyfree/Jingle%20Bells%203.mp3",credit:"Jingle Bells — Kevin MacLeod (incompetech.com)",license:"CC BY 3.0",licenseUrl:"https://creativecommons.org/licenses/by/3.0/",sourceUrl:"https://commons.wikimedia.org/wiki/File:Jingle_Bells_(ISRC_USUAN1100187).mp3"},
 {id:"we-wish",title:"We Wish You a Merry Christmas",artist:"Kevin MacLeod",src:"https://incompetech.com/music/royalty-free/mp3-royaltyfree/We%20Wish%20You.mp3",credit:"We Wish You a Merry Christmas — Kevin MacLeod (incompetech.com)",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",sourceUrl:"https://commons.wikimedia.org/wiki/File:We_Wish_you_a_Merry_Christmas_(ISRC_USUAN1100369).mp3"},
 {id:"deck-halls",title:"Deck the Halls",artist:"Kevin MacLeod",src:"https://incompetech.com/music/royalty-free/mp3-royaltyfree/Deck%20the%20Halls%20A.mp3",credit:"Deck the Halls A — Kevin MacLeod (incompetech.com)",license:"CC BY 3.0",licenseUrl:"https://creativecommons.org/licenses/by/3.0/",sourceUrl:"https://commons.wikimedia.org/wiki/File:Deck_the_Halls_A_(ISRC_USUAN1100263).mp3"}
];

export default function NewYearSong({showPage=false}:Props){
 const [playing,setPlaying]=useState(false);
 const [volume,setVolume]=useState(0.35);
 const [songId,setSongId]=useState("jingle-bells");
 const [error,setError]=useState("");
 const [collapsed,setCollapsed]=useState(true);
 const touchStartX=useRef<number|null>(null);
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const selectedSong=tracks.find(track=>track.id===songId)??tracks[0];

 useEffect(()=>{if(audioRef.current)audioRef.current.volume=volume;},[volume]);
 useEffect(()=>{
  const audio=audioRef.current;
  if(!audio)return;
  audio.pause();audio.currentTime=0;setPlaying(false);setError("");
  audio.src=selectedSong.src;audio.load();
 },[songId,selectedSong.src]);
 useEffect(()=>{
  const audio=audioRef.current;
  if(!audio)return;
  const onEnded=()=>setPlaying(false);
  const onError=()=>{setPlaying(false);setError("Audio hozir yuklanmadi. Internet aloqasini tekshirib qayta urinib ko‘ring.");};
  audio.addEventListener("ended",onEnded);audio.addEventListener("error",onError);
  return()=>{audio.removeEventListener("ended",onEnded);audio.removeEventListener("error",onError);};
 },[]);
 useEffect(()=>()=>{audioRef.current?.pause();},[]);

 const toggle=async()=>{
  const audio=audioRef.current;if(!audio)return;
  if(!audio.paused){audio.pause();setPlaying(false);return;}
  setError("");
  try{await audio.play();setPlaying(true);}
  catch{setPlaying(false);setError("Musiqa yuklanmadi. Internet aloqasini tekshirib qayta urinib ko‘ring.");}
 };
 const picker=<select aria-label="Yangi yil musiqasini tanlash" value={songId} onChange={e=>setSongId(e.target.value)} style={{width:"100%",marginTop:8,padding:"8px 10px",borderRadius:9,background:"#111c2e",color:"#edf5ff",border:"1px solid rgba(143,255,213,.25)"}}>{tracks.map(track=><option key={track.id} value={track.id}>{track.title}</option>)}</select>;
 const player=<div className="newyear-player">
  <div className="newyear-disc"><Music2 size={25}/></div>
  <div className="newyear-track"><b>{selectedSong.title}</b><small>Original audio recording · {selectedSong.artist}</small></div>
  <button className="newyear-play" onClick={()=>void toggle()} aria-label={playing?"Pauza":"Musiqani yoqish"}>{playing?<Pause/>:<Play/>}</button>
 </div>;
 const audio=<audio ref={audioRef} src={selectedSong.src} preload="none" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} />;
 const volumeControl=<label style={{display:"flex",alignItems:"center",gap:8,fontSize:11,color:"#c8d6e8",marginTop:8}}><Volume2 size={14}/> Ovoz <input aria-label="Musiqa ovozi" type="range" min="0" max="1" step="0.01" value={volume} onChange={e=>setVolume(Number(e.target.value))} style={{flex:1,minWidth:0}}/></label>;
 if(!showPage)return <div
  onTouchStart={e=>{touchStartX.current=e.touches[0]?.clientX??null;}}
  onTouchEnd={e=>{const start=touchStartX.current;const end=e.changedTouches[0]?.clientX??start;if(start!==null&&end!==null){const delta=end-start;if(collapsed&&delta < -35)setCollapsed(false);else if(!collapsed&&delta > 35)setCollapsed(true);}touchStartX.current=null;}}
  style={{position:"fixed",zIndex:80,right:8,bottom:"calc(105px + env(safe-area-inset-bottom))",width:collapsed?42:"min(245px,calc(100vw - 32px))",padding:collapsed?0:"8px 9px",border:collapsed?"none":"1px solid rgba(143,255,213,.28)",borderRadius:collapsed?22:15,background:collapsed?"transparent":"rgba(8,15,34,.96)",backdropFilter:"blur(16px)",boxShadow:collapsed?"none":"0 8px 24px rgba(0,0,0,.3)",transition:"width .2s ease,padding .2s ease"}}>
  {audio}
  {collapsed
   ? <button type="button" onClick={()=>setCollapsed(false)} aria-label="Musiqa panelini ochish" title="Musiqa" style={{width:42,height:48,borderRadius:16,border:"1px solid rgba(143,255,213,.45)",background:"rgba(8,15,34,.96)",color:"#a7f3d0",display:"grid",placeItems:"center",boxShadow:"0 5px 18px rgba(0,0,0,.3)"}}><Music2 size={20}/><ChevronLeft size={13}/></button>
   : <><div style={{display:"flex",alignItems:"center",gap:5}}><div style={{flex:1,minWidth:0}}>{player}</div><button type="button" onClick={()=>setCollapsed(true)} aria-label="Musiqa panelini yashirish" title="Yashirish" style={{flexShrink:0,width:27,height:32,borderRadius:9,border:"1px solid rgba(143,255,213,.25)",background:"#111c2e",color:"#d1fae5",display:"grid",placeItems:"center"}}><ChevronRight size={16}/></button></div>{picker}{volumeControl}{error&&<small role="status" style={{display:"block",color:"#ffb4a9",marginTop:5}}>{error}</small>}</>}
 </div>;
 return <div className="content narrow newyear-page">
  {audio}
  <section className="newyear-hero">
   <div className="newyear-snow"><Snowflake/><Snowflake/><Snowflake/></div>
   <small>LVLUP · BAYRAM MUSIQASI</small>
   <h1>Yangi yil — <em>yangi marralar!</em></h1>
   <p>Haqiqiy audio yozuvlarni LvlUp ichida tinglang. Musiqani yoqib, boshqa bo‘limlarga o‘tsangiz ham ijro davom etadi.</p>
   {player}
   {picker}
   {volumeControl}
   {error&&<p role="status" style={{color:"#ffb4a9"}}>{error}</p>}
  </section>
  <section className="newyear-lyrics">
   <div><small>ORIGINAL AUDIO RECORDING</small><h2>{selectedSong.title}</h2><p>{selectedSong.artist}</p></div>
   <p className="newyear-footer">Musiqa LvlUp ichida ijro etiladi. Yangi yil kayfiyati bilan o‘qishda davom eting! ✨</p>
   <small style={{display:"block",lineHeight:1.7}}>Musiqa manbasi va litsenziyasi: {selectedSong.credit} · {selectedSong.license}. <a href={selectedSong.sourceUrl} target="_blank" rel="noreferrer">Audio manbasi <ExternalLink size={12}/></a> · <a href={selectedSong.licenseUrl} target="_blank" rel="noreferrer">Litsenziya</a>. LvlUp’da ijro uchun audio fayl Wikimedia Commons’dan yuklanadi; audio o‘zgartirilmagan.</small>
  </section>
 </div>;
}
