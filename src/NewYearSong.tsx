import {useEffect,useRef,useState} from "react";
import {Music2,Play,Pause,Volume2,Snowflake,ExternalLink} from "lucide-react";

type Props={showPage?:boolean};
type Track={id:string;title:string;artist:string;src:string;credit:string;license:string;licenseUrl:string;sourceUrl:string};
const tracks:Track[]=[
 {id:"jingle-bells",title:"Jingle Bells",artist:"Kevin MacLeod",src:"https://upload.wikimedia.org/wikipedia/commons/4/4d/Jingle_Bells_%28ISRC_USUAN1100187%29.mp3",credit:"Jingle Bells — Kevin MacLeod (incompetech.com)",license:"CC BY 3.0",licenseUrl:"https://creativecommons.org/licenses/by/3.0/",sourceUrl:"https://commons.wikimedia.org/wiki/File:Jingle_Bells_(ISRC_USUAN1100187).mp3"},
 {id:"we-wish",title:"We Wish You a Merry Christmas",artist:"Kevin MacLeod",src:"https://upload.wikimedia.org/wikipedia/commons/a/a6/We_Wish_you_a_Merry_Christmas_%28ISRC_USUAN1100369%29.mp3",credit:"We Wish You a Merry Christmas — Kevin MacLeod (incompetech.com)",license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",sourceUrl:"https://commons.wikimedia.org/wiki/File:We_Wish_you_a_Merry_Christmas_(ISRC_USUAN1100369).mp3"},
 {id:"deck-halls",title:"Deck the Halls",artist:"Kevin MacLeod",src:"https://upload.wikimedia.org/wikipedia/commons/a/a6/Deck_the_Halls_A_%28ISRC_USUAN1100263%29.mp3",credit:"Deck the Halls A — Kevin MacLeod (incompetech.com)",license:"CC BY 3.0",licenseUrl:"https://creativecommons.org/licenses/by/3.0/",sourceUrl:"https://commons.wikimedia.org/wiki/File:Deck_the_Halls_A_(ISRC_USUAN1100263).mp3"}
];

export default function NewYearSong({showPage=false}:Props){
 const [playing,setPlaying]=useState(false);
 const [volume,setVolume]=useState(0.35);
 const [songId,setSongId]=useState("jingle-bells");
 const [error,setError]=useState("");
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
 if(!showPage)return <div style={{position:"fixed",zIndex:80,left:12,bottom:"calc(82px + env(safe-area-inset-bottom))",width:"min(330px,calc(100vw - 24px))",padding:"9px 12px",border:"1px solid rgba(143,255,213,.28)",borderRadius:18,background:"rgba(8,15,34,.96)",backdropFilter:"blur(16px)",boxShadow:"0 8px 30px rgba(0,0,0,.35)"}}>
  {audio}{player}{picker}{volumeControl}{error&&<small role="status" style={{display:"block",color:"#ffb4a9",marginTop:6}}>{error}</small>}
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
