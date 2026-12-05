# One-time LVLUP wiring
import io

def patch(path, reps):
    s = open(path, encoding="utf-8").read()
    for old, new in reps:
        if old not in s:
            if new in s:
                continue
            print("MISSING in %s:" % path, old[:70])
            raise SystemExit(1)
        s = s.replace(old, new, 1)
    open(path, "w", encoding="utf-8").write(s)
    print("patched", path)

# --- App.tsx ---
app_reps = [
    (
        'type Tab="Home"|"Vocabulary"|"Grammar"|"Battle"|"Messenger"|"Reading"|"Speaking"|"Writing"|"Review"|"Shop"|"Profile"|"Cards"|"Pass"|"World"|"Achievements"|"Admin";',
        'type Tab="Home"|"Vocabulary"|"Grammar"|"Battle"|"Messenger"|"Reading"|"Listening"|"Speaking"|"Writing"|"Review"|"Shop"|"Profile"|"Passport"|"Cards"|"Pass"|"World"|"Achievements"|"Admin";',
    ),
    (
        'const WritingPractice=lazy(()=>import("./WritingPractice"));',
        'const WritingPractice=lazy(()=>import("./WritingPractice"));\nconst ListeningPractice=lazy(()=>import("./ListeningPractice"));\nconst OutcomeHub=lazy(()=>import("./OutcomeHub"));',
    ),
    ("Welcome back, <b>Akrom</b> ✨", "Xush kelibsiz, <b>{userName}</b> ✨"),
    (
        'const [tab,setTab]=useState<Tab>("Home");',
        'const [tab,setTab]=useState<Tab>("Home");\nconst [userName,setUserName]=useState("do‘stim");useEffect(()=>{let live=true;(async()=>{if(!supabaseClient)return;try{const {data:{user}}=await supabaseClient.auth.getUser();if(!user||!live)return;const {data:prof}=await supabaseClient.from("profiles").select("display_name,username").eq("id",user.id).maybeSingle();const nm=prof?.display_name||prof?.username||String(user.user_metadata?.display_name||user.email?.split("@")[0]||"do‘stim");if(live)setUserName(nm);}catch{}})();return()=>{live=false};},[]);const chooseLevel=(code:string)=>{setGrammarLevel(code);try{localStorage.setItem("ptg-cefr-level",code);}catch{}const firstIndex=grammarTopics.findIndex((t:any)=>t.level===code);if(firstIndex>=0)setGrammarIndex(firstIndex);};',
    ),
    (
        'const [grammarLevel,setGrammarLevel]=useState("All");',
        'const [grammarLevel,setGrammarLevel]=useState<string>(()=>{try{return localStorage.getItem("ptg-cefr-level")||"All";}catch{return "All";}});',
    ),
    (
        'const grammarUnlockedIndex=grammarTopics.findIndex((topic:any)=>!grammarDone.includes(String(topic.id)));',
        'const grammarUnlockedIndex=grammarLevel==="All"?grammarTopics.findIndex((topic:any)=>!grammarDone.includes(String(topic.id))):(()=>{const scope=grammarTopics.map((t:any,gi:number)=>({...t,__gi:gi})).filter((t:any)=>t.level===grammarLevel);const firstUndone=scope.find((t:any)=>!grammarDone.includes(String(t.id)));return firstUndone?firstUndone.__gi:(scope[scope.length-1]?.__gi??0);})();',
    ),
    (
        '["All","A1","A2","B1","B2","C1","C2"].map(level=><button className={grammarLevel===level?"sel":""} onClick={()=>setGrammarLevel(level)} key={level}>{level}</button>)',
        '["All","A1","A2","B1","B2","C1","C2"].map(level=><button className={grammarLevel===level?"sel":""} onClick={()=>chooseLevel(level)} key={level}>{level}</button>)',
    ),
    (
        '</section>\n<section className="home-group-grid">',
        '</section>\n<section className="cefr-picker"><div className="cefr-picker-head"><small>MENING DARAJAM</small><h2>Qaysi darajadan boshlaymiz?</h2><p>Darajangizni tanlang — darslar shu darajadan boshlanadi, 0 dan emas.</p></div><div className="cefr-picker-row">{[{code:"A1",label:"Beginner"},{code:"A2",label:"Pre-Intermediate"},{code:"B1",label:"Intermediate"},{code:"B2",label:"Upper-Intermediate"},{code:"C1",label:"Advanced / IELTS"}].map(l=><button key={l.code} className={grammarLevel===l.code?"on":""} onClick={()=>chooseLevel(l.code)}><b>{l.code}</b><small>{l.label}</small></button>)}</div></section>\n<button className="outcome-entry" onClick={()=>go("Passport")}><span className="outcome-entry-icon">🛂</span><div><small>ENGLISH PASSPORT · NATIJA YO‘LI</small><h3>Darajangizni isbotlang — ish, grant va universitetga yo‘l</h3><p>Passport, natija yo‘li va sertifikat bir joyda.</p></div><ChevronRight/></button>\n<section className="home-group-grid">',
    ),
    (
        '{name:"Reading",uz:"O‘qish",desc:"Matnlar, tushunish savollari va javoblar.",tab:"Reading",icon:"📖"},{name:"Writing"',
        '{name:"Reading",uz:"O‘qish",desc:"Matnlar, tushunish savollari va javoblar.",tab:"Reading",icon:"📖"},{name:"Listening",uz:"Tinglash",desc:"Audio tinglang, tushunish savollariga javob bering.",tab:"Listening",icon:"🎧"},{name:"Writing"',
    ),
    (
        '{tab==="Reading"&&<div className="content"><ReadingExam onBack={()=>go("Home")}/></div>}',
        '{tab==="Reading"&&<div className="content"><ReadingExam onBack={()=>go("Home")}/></div>}{tab==="Listening"&&<div className="content"><ListeningPractice onBack={()=>go("Home")}/></div>}{tab==="Passport"&&<OutcomeHub onBack={()=>go("Home")}/>}',
    ),
]

s = open("src/App.tsx", encoding="utf-8").read()
if "ListeningPractice" not in s:
    patch("src/App.tsx", app_reps)
else:
    print("App.tsx already wired")

# --- ReadingExam.tsx ---
patch(
    "src/ReadingExam.tsx",
    [
        (
            'import mock7 from "./data/readingMocks7.json";',
            'import mock7 from "./data/readingMocks7.json";\nimport mock8 from "./data/readingMocks8.json";',
        ),
        (
            "const mocks=[mock5,mock6,mock7] as unknown as ExamMock[];",
            "const mocks=[mock5,mock6,mock7,mock8] as unknown as ExamMock[];",
        ),
        (
            "formatidagi 3 ta to‘liq mock test",
            "formatidagi {mocks.length} ta to‘liq mock test",
        ),
    ],
)
