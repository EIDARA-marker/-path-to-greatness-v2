import {useEffect,useRef,useState} from "react";
import {Clock,Check,X,Crown,Shield,BookOpen,Swords} from "lucide-react";
import PlayerAvatar,{prettyItem} from "./PlayerAvatar";

const resultLabel:Record<string,string>={score:"Ball bo‘yicha",draw:"Durang",walkover:"Raqib kelmadi",void:"O‘yin bo‘sh",seed:"Seed bo‘yicha"};
function shortResult(r?:string|null){return r?(resultLabel[r]??r):"";}
function clock(ms:number){const s=Math.max(0,Math.floor(ms/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;}

export default function TournamentMatch({match,notice,answerBusy,oppProfile,oppLevel,onAnswer,onClose,onSubmitSection}:{
 match:any;notice:string;answerBusy:boolean;oppProfile:any;oppLevel?:number|null;
 onAnswer:(id:number,value:string)=>void;onClose:()=>void;onSubmitSection:()=>void;
}){
 const questions:any[]=match.questions??[];
 const sections:any[]=match.sections??[];
 const finished=!!match.match?.finished;
 const activeKey:string|null=match.active_section??null;
 const activeSec=sections.find((s:any)=>s.key===activeKey)??null;
 const opponent=match.opponent??{name:"Raqib"};
 const [tick,setTick]=useState(()=>Date.now());
 const autoSent=useRef(false);

 useEffect(()=>{const t=setInterval(()=>setTick(Date.now()),1000);return()=>clearInterval(t);},[]);
 useEffect(()=>{autoSent.current=false;},[activeKey]);

 const endsAt=activeSec?.ends_at?new Date(activeSec.ends_at).getTime():0;
 const left=endsAt?endsAt-tick:0;

 useEffect(()=>{
  if(finished||!activeSec||left>0||autoSent.current)return;
  autoSent.current=true;
  onSubmitSection();
 },[finished,activeKey,left>0]);

 const secQs=questions.filter((q:any)=>q.section===activeKey);
 const current=secQs.find((q:any)=>!q.my_answer);
 const passage=secQs.find((q:any)=>q.passage)?.passage;

 return <section className="turn-board">
  <div className="turn-match-head">
   <button className="turn-back" onClick={onClose}><X size={14}/> Orqaga</button>
   <div className="turn-vs"><b>{match.match?.i_won?"G‘alaba":finished?"Yakunlandi":"1v1 o‘yin"}</b><span>{opponent.name} ga qarshi</span></div>
   <div className="turn-timer"><Clock size={13}/> {finished?"Yakunlangan":`${clock(Math.max(0,new Date(match.match?.deadline_at).getTime()-tick))} muddat`}</div>
  </div>
  {notice&&<div className="notice">{notice}</div>}
  <div className="turn-score">
   <div><small>SIZ</small><b>{match.match?.my_score??0}</b></div>
   <span className="turn-score-mid">VS</span>
   <div className="turn-score-side"><PlayerAvatar profile={oppProfile} level={oppLevel} size={42} fallback="R"/><small>{opponent.name?.toUpperCase?.()||"RAQIB"}</small><b>{match.match?.opponent_score??0}</b>{oppProfile?.equipped_title_id&&<em className="pa-title">{prettyItem(oppProfile.equipped_title_id)}</em>}</div>
  </div>
  <div className="turn-progress"><i style={{width:Math.round(((match.my_answered??0)/Math.max(1,match.total_questions??1))*100)+"%"}}/></div>
  <p className="turn-hint">Siz {match.my_answered??0}/{match.total_questions??0} savolga javob berdingiz · raqib {match.opponent_answered??0}/{match.total_questions??0}</p>

  {!finished&&sections.length>0&&<div className="turn-sections">
   {sections.map((s:any)=>{
    const qs=questions.filter((q:any)=>q.section===s.key);
    const done=qs.filter((q:any)=>q.my_answer).length;
    const isActive=s.key===activeKey;
    return <div key={s.key} className={"turn-sec"+(isActive?" live":"")+(s.submitted?" done":"")}>
     <b>{s.label}</b>
     <small>{done}/{qs.length||s.count} savol</small>
     {isActive?<em className={"turn-sec-run"+(left<=60?" urgent":"")}><Clock size={11}/> {clock(left)}</em>
      :s.submitted?<em className="turn-sec-run done"><Check size={11}/> yakunlangan</em>
      :<em className="turn-sec-run"><Swords size={11}/> kutmoqda</em>}
    </div>;
   })}
  </div>}

  {finished?<div className="turn-finish">
   <div className={"turn-verdict "+(match.match?.i_won?"win":"lose")}>{match.match?.i_won?<Crown size={26}/>:<Shield size={26}/>}<b>{match.match?.i_won?"Siz yutdingiz!":match.match?.winner_id?"Raqib yutdi":"G‘olib aniqlanmadi"}</b><small>{shortResult(match.match?.result)}</small></div>
   <div className="turn-review">{questions.map((q:any,idx:number)=>{
     const key=(match.revealed_answers??[]).find((r:any)=>r.question_id===q.id)?.answer;
     return <div key={q.id} className={"turn-review-row "+((q.my_answer?.is_correct)?"ok":"bad")}><b>{idx+1}</b><div><span>{q.prompt}</span><small>To‘g‘ri javob: <b>{key??"—"}</b>{q.my_answer?` · siz: ${q.my_answer.answer}`:" · javob bermadingiz"}</small></div></div>;
   })}</div>
   <button className="lime full" onClick={onClose}>Turnirga qaytish</button>
  </div>:activeSec?<>
   {passage&&<details className="turn-passage" open><summary><BookOpen size={13}/> Matnni o‘qish</summary><p>{passage}</p></details>}
   {current?<div className="turn-question">
    <small>{activeSec.label?.toUpperCase?.()||activeSec.key.toUpperCase()} · SAVOL {secQs.filter((q:any)=>q.my_answer).length+1} / {secQs.length}</small>
    <h4>{current.prompt}</h4>
    <div className="turn-choices">{((current.choices??[]) as string[]).map((choice,idx)=><button key={choice+idx} disabled={answerBusy} className={current.my_answer?(choice===current.my_answer.answer?(current.my_result?"ok":"bad"):""):""} onClick={()=>onAnswer(current.id,choice)}><b>{String.fromCharCode(65+idx)}</b><span>{choice}</span></button>)}</div>
    {current.my_answer&&<div className={"turn-answer-note "+(current.my_result?"ok":"bad")}>{current.my_result?<><Check size={14}/> To‘g‘ri! +{current.my_answer.points} ball</>:<><X size={14}/> Noto‘g‘ri.</>}</div>}
   </div>:<div className="turn-wait">
    <Check size={22}/>
    <b>Bu bo‘lim savollari tugadi</b>
    <p className="sub">Keyingi bo‘limga o‘tish uchun “Bo‘limni yakunlash” tugmasini bosing.</p>
   </div>}
   <div className="turn-sec-foot">
    <button className="lime full" disabled={answerBusy} onClick={onSubmitSection}>
     {activeKey==="reading"?"Reading bo‘limini yakunlash":"Bo‘limni yakunlash"}
    </button>
    <small>{secQs.filter((q:any)=>!q.my_answer).length} ta savol javobsiz qoldi · vaqt tugasa avtomatik yakunlanadi</small>
   </div>
  </>:<div className="turn-wait">
   <Clock size={22}/>
   <b>Barcha bo‘limlar yakunlandi</b>
   <p className="sub">Raqib ham bo‘limlarini tugatishi bilan natija chiqadi. Raqib {match.opponent_answered??0}/{match.total_questions??0} savolga javob bergan.</p>
  </div>}
 </section>;
}
