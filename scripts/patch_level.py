# One-time: daraja testi + daraja ichida darslar
p = "src/App.tsx"
s = open(p, encoding="utf-8").read()

reps = [
    ('"Achievements"|"Admin";', '"Achievements"|"LevelTest"|"Admin";'),
    (
        'const OutcomeHub=lazy(()=>import("./OutcomeHub"));',
        'const OutcomeHub=lazy(()=>import("./OutcomeHub"));\nconst LevelTest=lazy(()=>import("./LevelTest"));',
    ),
    (
        'const chooseLevel=(code:string)=>{setGrammarLevel(code);try{localStorage.setItem("ptg-cefr-level",code);}catch{}const firstIndex=grammarTopics.findIndex((t:any)=>t.level===code);if(firstIndex>=0)setGrammarIndex(firstIndex);};',
        'const applyLevel=(code:string)=>{setGrammarLevel(code);setGrammarLevelView(null);try{localStorage.setItem("ptg-cefr-level",code);}catch{}const firstIndex=grammarTopics.findIndex((t:any)=>t.level===code);if(firstIndex>=0)setGrammarIndex(firstIndex);};const LEVEL_ORDER=["A1","A2","B1","B2","C1","C2"];const maxLevelIndex=Math.max(0,LEVEL_ORDER.indexOf(grammarLevel));',
    ),
    (
        'const [grammarLevel,setGrammarLevel]=useState<string>(()=>{try{return localStorage.getItem("ptg-cefr-level")||"All";}catch{return "All";}});',
        'const [grammarLevel,setGrammarLevel]=useState<string>(()=>{try{return localStorage.getItem("ptg-cefr-level")||"All";}catch{return "All";}});\nconst [grammarLevelView,setGrammarLevelView]=useState<string|null>(null);',
    ),
    (
        '.filter((topic:any)=>grammarLevel==="All"||topic.level===grammarLevel)',
        '.filter((topic:any)=>topic.level===(grammarLevelView||grammarLevel))',
    ),
    (
        'const grammarUnlockedIndex=grammarLevel==="All"?grammarTopics.findIndex((topic:any)=>!grammarDone.includes(String(topic.id))):(()=>{const scope=grammarTopics.map((t:any,gi:number)=>({...t,__gi:gi})).filter((t:any)=>t.level===grammarLevel);',
        'const grammarUnlockedIndex=grammarLevel==="All"?grammarTopics.findIndex((topic:any)=>!grammarDone.includes(String(topic.id))):(()=>{const scope=grammarTopics.map((t:any,gi:number)=>({...t,__gi:gi})).filter((t:any)=>t.level===(grammarLevelView||grammarLevel));',
    ),
    (
        '<section className="cefr-picker"><div className="cefr-picker-head"><small>MENING DARAJAM</small><h2>Qaysi darajadan boshlaymiz?</h2><p>Darajangizni tanlang — darslar shu darajadan boshlanadi, 0 dan emas.</p></div><div className="cefr-picker-row">{[{code:"A1",label:"Beginner"},{code:"A2",label:"Pre-Intermediate"},{code:"B1",label:"Intermediate"},{code:"B2",label:"Upper-Intermediate"},{code:"C1",label:"Advanced / IELTS"}].map(l=><button key={l.code} className={grammarLevel===l.code?"on":""} onClick={()=>chooseLevel(l.code)}><b>{l.code}</b><small>{l.label}</small></button>)}</div></section>',
        '<section className="cefr-picker"><div className="cefr-picker-head"><small>MENING DARAJAM</small><h2>{grammarLevel==="All"?"Darajangizni aniqlang":"Sizning darajangiz: "+grammarLevel}</h2><p>Qisqa test o‘tib darajangizni aniqlang. Darslar shu darajagacha ochiladi, har safar boshqa savollar.</p></div><div className="cefr-picker-row"><button className="on" onClick={()=>go("LevelTest")}><b>Test</b><small>Daraja testi</small></button></div></section>',
    ),
]

for old, new in reps:
    if old not in s:
        print("MISSING:", old[:80])
        raise SystemExit(1)
    s = s.replace(old, new, 1)

# Grammar: darajalar -> darslar
start = s.find('{!grammarSelected?<>')
end_marker = '</div></>:<>'
end = s.find(end_marker, start)
if start < 0 or end < 0:
    print("grammar block not found")
    raise SystemExit(1)
end += len(end_marker)

new_block = (
    '{!grammarSelected?<>{!grammarLevelView?<><p className="sub">Avval darajani tanlang — darslar daraja ichida joylashgan.</p>'
    '<div className="cards">{["A1","A2","B1","B2","C1","C2"].map((code,li)=>{const tc=grammarTopics.filter((t:any)=>t.level===code);const dc=tc.filter((t:any)=>grammarDone.includes(String(t.id))).length;const locked=li>maxLevelIndex;const nm=([{code:"A1",label:"Beginner"},{code:"A2",label:"Pre-Intermediate"},{code:"B1",label:"Intermediate"},{code:"B2",label:"Upper-Intermediate"},{code:"C1",label:"Advanced"},{code:"C2",label:"Proficiency"}].find((m:any)=>m.code===code)||{}).label;return <button key={code} disabled={locked} onClick={()=>{if(!locked)setGrammarLevelView(code);}}><small>{locked?"🔒 TESTNI TOPSHIRING":dc+"/"+tc.length+" TUGATILGAN"}</small><h3>{code} · {nm}</h3><p>{tc.length} ta mavzu</p></button>;})}</div></>'
    ':<><button className="back" onClick={()=>setGrammarLevelView(null)}>‹ Darajalarga qaytish</button>'
    '<h2>{grammarLevelView} darslari</h2>'
    '<div className="cards">{!grammarTopics.length?<div className="notice">Mavzular yuklanmoqda…</div>:(visibleGrammarTopics.length?visibleGrammarTopics.map((topic:any)=><button key={topic.id} onClick={()=>{setGrammarIndex(topic.__index);setGrammarSelected(true);setMode("Learn");setStarted(false);if(topic.id)void saveLessonProgress("grammar",String(topic.id),"started").catch(error=>console.warn("Grammar progress save failed",error));}}><small>{topic.level} · {grammarDone.includes(String(topic.id))?"TUGATILGAN":topic.__index===grammarUnlockedIndex?"HOZIRGI MAVZU":"OCHIQ"}</small><h3>{topic.title.replace(/^\\d+\\.?\\s*/,"")}</h3></button>):<div className="notice">Bu darajada mavzu topilmadi.</div>)}</div>'
    '</>}</>:<>'
)
s = s[:start] + new_block + s[end:]

# LevelTest render
old_render = '{tab==="Passport"&&<OutcomeHub onBack={()=>go("Home")}/>}'
new_render = old_render + '{tab==="LevelTest"&&<LevelTest onBack={()=>go("Home")} onDone={(lvl:string)=>{applyLevel(lvl);go("Home");}}/>}'
if old_render not in s:
    print("render missing")
    raise SystemExit(1)
s = s.replace(old_render, new_render, 1)

open(p, "w", encoding="utf-8").write(s)
print("patched App.tsx")
