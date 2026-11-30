import {useEffect,useState} from "react";
import {vocabularyPhrases} from "./data/vocabularyPhrases";
import battleLabVocabulary from "./data/battleLabVocabulary.json";
type Entry={id?:number|string;word:string;translationUz?:string;definitionEn?:string;exampleEn?:string;exampleUz?:string;pronunciation?:string;level?:string;unit?:number};
export default function VocabularyAcademy({entries}:{entries:Entry[]}){
 const [ready,setReady]=useState(false);
 const [frameVersion,setFrameVersion]=useState(0);
 const [storageIssue,setStorageIssue]=useState(false);
 useEffect(()=>{
  try{
   localStorage.setItem("ptg-vocabulary-seed",JSON.stringify(entries.map(e=>({id:e.id,word:e.word,translationUz:e.translationUz,definitionEn:e.definitionEn,exampleEn:e.exampleEn,exampleUz:e.exampleUz,pronunciation:e.pronunciation,level:e.level,unit:e.unit}))));
   localStorage.setItem("ptg-vocabulary-phrases",JSON.stringify(vocabularyPhrases));
   localStorage.setItem("ptg-battlelab-vocabulary",JSON.stringify(battleLabVocabulary.entries));
  }catch(error){console.warn("Vocabulary seed could not be saved locally",error);setStorageIssue(true);}
  setFrameVersion(v=>v+1);
  setReady(true);
 },[entries]);
 return <div className="content narrow vocab-academy" style={{paddingBottom:0}}>
  {storageIssue&&<div className="notice">Brauzer xotirasiga ulanish cheklangan. Lug‘at moduli ochiladi, lekin V2 so‘zlarini avtomatik yuklash ishlamasligi mumkin.</div>}
  {ready?<iframe key={frameVersion} src="/apps/vocabulary.html" title="Path to Greatness Vocabulary Academy" loading="eager" style={{display:"block",width:"100%",height:"calc(100dvh - 142px)",minHeight:640,border:0,borderRadius:16,background:"#080716"}}/>:<div className="word"><h2>Vocabulary Academy yuklanmoqda…</h2><p>V2 lug‘at bazasi tayyorlanmoqda.</p></div>}
 </div>;
}
