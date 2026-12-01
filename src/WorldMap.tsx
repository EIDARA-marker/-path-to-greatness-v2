import {useEffect,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {BookOpen,Castle,Compass,Flame,Globe,Lock,Mic,TreePine} from "lucide-react";
type Props={onNavigate:(tab:"Vocabulary"|"Grammar"|"Reading"|"Speaking"|"Writing"|"Battle")=>void};
type Zone={id:string;name:string;subtitle:string;icon:any;target:string;progress:number;unlocked:boolean;tab:"Vocabulary"|"Grammar"|"Reading"|"Speaking"|"Writing"|"Battle";color:string};
export default function WorldMap({onNavigate}:Props){
 const [zones,setZones]=useState<Zone[]>([]);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 useEffect(()=>{let live=true;(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  try{
   const {data:{user}}=await supabaseClient.auth.getUser();
   if(!user){if(live){setNotice("English World xaritasini ko‘rish uchun tizimga kiring.");setLoading(false);}return;}
   const [stats,lessons,reading,writing,speaking]=await Promise.all([
    supabaseClient.from("learner_stats").select("level").eq("user_id",user.id).maybeSingle(),
    supabaseClient.from("lesson_progress").select("lesson_kind,lesson_id").eq("user_id",user.id).eq("status","completed"),
    supabaseClient.from("reading_attempts").select("task_id").eq("user_id",user.id),
    supabaseClient.from("writing_submissions").select("id",{count:"exact",head:true}).eq("user_id",user.id),
    supabaseClient.from("speaking_submissions").select("id",{count:"exact",head:true}).eq("user_id",user.id)
   ]);
   if(lessons.error)setNotice("Progress ma’lumotlari vaqtincha yuklanmadi; xarita hududlari baribir ko‘rsatiladi.");
   const counts:Record<string,Set<string>>={vocabulary:new Set(),grammar:new Set()};
   for(const row of lessons.data??[])if(counts[row.lesson_kind])counts[row.lesson_kind].add(String(row.lesson_id));
   const vocab=counts.vocabulary.size,grammar=counts.grammar.size,read=reading.data?.length??0,write=writing.count??0,speak=speaking.count??0,level=stats.data?.level??1;
   const next:Zone[]=[
    {id:"vocab",name:"Vocabulary City",subtitle:"So‘zlar shahri",icon:BookOpen,target:"Boshlash uchun",progress:100,unlocked:true,tab:"Vocabulary",color:"lime"},
    {id:"grammar",name:"Grammar Castle",subtitle:"Grammatika qal’asi",icon:Castle,target:"5 ta lug‘at darsini yakunlang",progress:Math.min(100,Math.round(vocab/5*100)),unlocked:vocab>=5,tab:"Grammar",color:"purple"},
    {id:"reading",name:"Reading Forest",subtitle:"Mutolaa o‘rmoni",icon:TreePine,target:"5 ta grammatika mavzusini yakunlang",progress:Math.min(100,Math.round(grammar/5*100)),unlocked:grammar>=5,tab:"Reading",color:"green"},
    {id:"speaking",name:"Speaking Arena",subtitle:"Nutq maydoni",icon:Mic,target:"3 ta Reading mashqini tugating",progress:Math.min(100,Math.round(read/3*100)),unlocked:read>=3,tab:"Speaking",color:"orange"},
    {id:"ielts",name:"IELTS Island",subtitle:"IELTS oroli",icon:Globe,target:"Level 5 va 3 ta Writing hamda Speaking topshirig‘i",progress:Math.min(100,Math.round(Math.min(level/5,write/3,speak/3)*100)),unlocked:level>=5&&write>=3&&speak>=3,tab:"Writing",color:"blue"}
   ];
   if(live)setZones(next);
  }catch(e:any){if(live)setNotice(e?.message||"World xaritasi yuklanmadi.");}
  finally{if(live)setLoading(false);}
 })();return()=>{live=false};},[]);
 return <div className="content narrow world-page">
  <div className="world-heading"><div><small className="limeText">QUESTHUBE · ADVENTURE MAP</small><h1>English World</h1><p className="sub">Bilim olamidagi yo‘lingizni bosib o‘ting. Har bir hudud yangi ko‘nikmaga olib boradi.</p></div><Compass size={31}/></div>
  {notice&&<div className="notice">{notice}</div>}
  {loading?<div className="profile-loading">Xarita yuklanmoqda…</div>:<div className="world-map-board"><div className="world-map-path" aria-hidden="true"/>{zones.map((zone,index)=>{const Icon=zone.icon;return <article className={"world-zone "+zone.color+(zone.unlocked?" unlocked":" locked")} key={zone.id}><div className="world-zone-number">{String(index+1).padStart(2,"0")}</div><div className="world-zone-icon"><Icon size={24}/>{!zone.unlocked&&<span><Lock size={12}/></span>}</div><div className="world-zone-copy"><small>{zone.subtitle}</small><h2>{zone.name}</h2><p>{zone.unlocked?"Hudud ochildi — mashqni boshlashingiz mumkin.":zone.target}</p><div className="world-zone-progress"><i style={{width:zone.progress+"%"}}/></div><b>{zone.unlocked?"OCHILGAN":zone.progress+"% · OCHILISH JARAYONI"}</b></div><button disabled={!zone.unlocked} onClick={()=>onNavigate(zone.tab)}>{zone.unlocked?"Kirish":"Yopiq"}</button></article>})}<div className="world-map-footer"><Flame size={17}/> Xarita progressi sizning haqiqiy dars va topshiriqlaringiz asosida yangilanadi.</div></div>}
 </div>;
}
