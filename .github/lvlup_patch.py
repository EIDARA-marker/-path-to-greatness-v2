import pathlib
import sys


def edit(path, pairs):
    p = pathlib.Path(path)
    text = p.read_text(encoding="utf-8")
    for old, new in pairs:
        count = text.count(old)
        if count != 1:
            sys.exit("%s: anchor count %d for %r" % (path, count, old[:60]))
        text = text.replace(old, new, 1)
    p.write_text(text, encoding="utf-8")
    print("patched", path)


HOME_CARD = (
    '<section className="cefr-picker"><div className="cefr-picker-head"><small>MOCK IMTIHON</small>'
    "<h2>To\u2018liq imtihon simulyatori</h2><p>Listening, Reading, Writing va Speaking \u2014 bir imtihonda, "
    "vaqt bilan. Oxirida taxminiy band va xatolar tahlili.</p></div><div className=\"cefr-picker-row\">"
    '<button className="on" onClick={()=>go("MockExam")}><b>Boshlash</b><small>~75 daqiqa</small></button>'
    "</div></section>\n"
    '<button className="outcome-entry" onClick={()=>go("Mistakes")}><span className="outcome-entry-icon">\U0001F4D5</span>'
    "<div><small>XATOLAR DAFTARI</small><h3>Xatolaringiz bir joyda \u2014 qayta ishlab yopib qo\u2018ying</h3>"
    "<p>Noto\u2018g\u2018ri javoblar avtomatik yig\u2018iladi va qayta mashqqa chiqadi.</p></div><ChevronRight/></button>"
    "<OfflinePack/>"
)

RENDER = (
    '{tab==="MockExam"&&<MockExam onBack={()=>go("Home")} onGoMistakes={()=>go("Mistakes")}/>}'
    '{tab==="Mistakes"&&<MistakeBook onBack={()=>go("Home")} onStartMock={()=>go("MockExam")}/>}'
    '{tab==="Speaking"&&<SkillsPractice'
)

LEVELTEST_EFFECT = """  useEffect(() => {
    if (!done) return;
    quiz.forEach((item, i) => {
      const picked = answers[i];
      if (picked === undefined || picked === item.answer) return;
      logMistake({
        source: "Daraja testi",
        level: item.level,
        question: item.q,
        options: item.options,
        answer: item.options[item.answer],
        picked: item.options[picked],
        explanationUz: "To\u2018g\u2018ri javob: " + item.options[item.answer]
      });
    });
  }, [done, quiz, answers]);

  if (done) {
    return ("""

LISTENING_CHECK = """  const check = () => {
    setDone(true);
    task.questions.forEach((question, i) => {
      if (answers[i] === question.answer) return;
      logMistake({
        source: "Listening",
        level: task.level,
        question: question.q,
        options: question.choices,
        answer: question.choices[question.answer],
        picked: typeof answers[i] === "number" ? question.choices[answers[i]] : undefined,
        explanationUz: question.explanationUz
      });
    });
  };

  const passed = score === task.questions.length;"""

READING_EFFECT = """ },[active,answers]);

 useEffect(()=>{
  if(!submitted||!active)return;
  active.parts.forEach(part=>part.items.forEach(item=>{
   const given=answers[item.n];
   if(isCorrect(item,given))return;
   const correctAnswer=String(item.answer).split("|")[0];
   logMistake({source:"Reading imtihoni",level:"Multilevel",question:item.text,options:item.choices,answer:correctAnswer,picked:given,explanationUz:part.title+" \u00b7 To\u2018g\u2018ri javob: "+correctAnswer});
  }));
 },[submitted,active,answers]);

 if(!active)return <div className="rex-hub">"""

edit(
    "src/App.tsx",
    [
        (
            'const OfflinePack=lazy(()=>import("./OfflinePack"));',
            'const OfflinePack=lazy(()=>import("./OfflinePack"));\n'
            'const MockExam=lazy(()=>import("./MockExam"));\n'
            'const MistakeBook=lazy(()=>import("./MistakeBook"));',
        ),
        ('|"LevelTest"|"Admin";', '|"LevelTest"|"MockExam"|"Mistakes"|"Admin";'),
        ("<OfflinePack/>", HOME_CARD),
        ('{tab==="Speaking"&&<SkillsPractice', RENDER),
    ],
)

edit(
    "src/LevelTest.tsx",
    [
        (
            'import { useMemo, useState } from "react";',
            'import { useEffect, useMemo, useState } from "react";\nimport { logMistake } from "./lib/mistakes";',
        ),
        ("  if (done) {\n    return (", LEVELTEST_EFFECT),
    ],
)

edit(
    "src/ListeningPractice.tsx",
    [
        (
            'import { ArrowLeft, Headphones, Pause, Play, RotateCcw, Square, Volume2, CheckCircle2 } from "lucide-react";',
            'import { ArrowLeft, Headphones, Pause, Play, RotateCcw, Square, Volume2, CheckCircle2 } from "lucide-react";\n'
            'import { logMistake } from "./lib/mistakes";',
        ),
        ("  const passed = score === task.questions.length;", LISTENING_CHECK),
        ("onClick={() => setDone(true)}", "onClick={check}"),
    ],
)

edit(
    "src/ReadingExam.tsx",
    [
        (
            'import "./reading-exam.css";',
            'import "./reading-exam.css";\nimport {logMistake} from "./lib/mistakes";',
        ),
        (' },[active,answers]);\n\n if(!active)return <div className="rex-hub">', READING_EFFECT),
    ],
)

edit(
    "src/OfflinePack.tsx",
    [
        (
            '  () => import("./LevelTest"),',
            '  () => import("./LevelTest"),\n  () => import("./MockExam"),\n  () => import("./MistakeBook"),',
        ),
    ],
)

print("all patches applied")
