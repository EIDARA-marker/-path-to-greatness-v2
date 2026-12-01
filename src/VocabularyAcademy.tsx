import {useEffect,useRef,useState} from "react";
import {vocabularyPhrases} from "./data/vocabularyPhrases";
type Entry={id?:number|string;word:string;translationUz?:string;definitionEn?:string;exampleEn?:string;exampleUz?:string;pronunciation?:string;level?:string;unit?:number};
export default function VocabularyAcademy({entries}:{entries:Entry[]}){
 const frameRef=useRef<HTMLIFrameElement>(null);
 const frameReady=useRef(false);
 const [seed,setSeed]=useState<{words:Entry[];phrases:typeof vocabularyPhrases;battleWords:any[]}|null>(null);
 const [loadIssue,setLoadIssue]=useState(false);
 const sendSeed=()=>{const target=frameRef.current?.contentWindow;if(frameReady.current&&target&&seed)target.postMessage({type:"QUESTHUBE_VOCAB_SEED",payload:seed},window.location.origin);};
 useEffect(()=>{
  let active=true;
  import("./data/battleLabVocabulary.json").then(({default:dataset})=>{if(active)setSeed({words:entries.map(e=>({id:e.id,word:e.word,translationUz:e.translationUz,definitionEn:e.definitionEn,exampleEn:e.exampleEn,exampleUz:e.exampleUz,pronunciation:e.pronunciation,level:e.level,unit:e.unit})),phrases:vocabularyPhrases,battleWords:dataset.entries});}).catch(error=>{console.warn("Vocabulary dataset could not be loaded",error);if(active)setLoadIssue(true);});
  return()=>{active=false;};
 },[entries]);
 useEffect(()=>{sendSeed();},[seed]);
 return <div className="content narrow vocab-academy" style={{paddingBottom:0}}>
  {loadIssue&&<div className="notice">Lug‘at bazasini yuklashda xatolik yuz berdi. Sahifani qayta ochib ko‘ring.</div>}
  {seed?<iframe ref={frameRef} src="/apps/vocabulary.html" title="QUESTHUBE Vocabulary Academy" loading="eager" onLoad={()=>{frameReady.current=true;sendSeed();}} style={{display:"block",width:"100%",height:"calc(100dvh - 142px)",minHeight:640,border:0,borderRadius:16,background:"#080716"}}/>:<div className="word"><h2>Vocabulary Academy yuklanmoqda…</h2><p>Lug‘at bazasi faqat shu bo‘lim ochilganda yuklanadi.</p></div>}
 </div>;
}
