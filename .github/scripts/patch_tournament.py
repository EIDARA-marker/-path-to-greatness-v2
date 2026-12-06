import pathlib

root = pathlib.Path(".")


def patch(path, pairs):
    p = root / path
    s = p.read_text(encoding="utf-8")
    for old, new in pairs:
        if s.count(old) != 1:
            raise SystemExit(f"anchor not unique in {path} ({s.count(old)}): {old[:70]}")
        s = s.replace(old, new, 1)
    p.write_text(s, encoding="utf-8")


patch("src/App.tsx", [
    (
        'const Achievements=lazy(()=>import("./Achievements"));',
        'const Achievements=lazy(()=>import("./Achievements"));\nconst Champions=lazy(()=>import("./Champions"));',
    ),
    ('|"Achievements"|"NewYear"', '|"Achievements"|"Champions"|"NewYear"'),
    (
        'homeGroup==="challenge"?[{name:"Battle"',
        'homeGroup==="challenge"?[{name:"Champions",uz:"Chempionlar ligasi",desc:"Reyting, 1v1 turnirlar va kunlik topshiriqlar — bitta joyda.",tab:"Champions",icon:"🏆"},{name:"Battle"',
    ),
    (
        '{tab==="Achievements"&&<Achievements/>}',
        '{tab==="Champions"&&<div className="content narrow"><Champions/></div>}{tab==="Achievements"&&<Achievements/>}',
    ),
    (
        '<button><Bell/></button>',
        '<button title="Chempionlar ligasi" aria-label="Chempionlar ligasi" onClick={()=>go("Champions")}><Crown size={17}/></button><button><Bell/></button>',
    ),
])

anchor = 'function shortResult(r?:string|null){return r?(resultLabel[r]??r):"";}'
rules = anchor + '''

const rulesText=[
 "Format: 4 kishilik guruhlar → eng yaxshi 2 kishi pley-offga → yarim final → final.",
 "Savollar: har o‘yinda 5 ta, ikkala o‘yinchiga bir xil. 4 variant, to‘g‘ri javob 100 ball.",
 "Vaqt: har o‘yin 3 kun ochiq. 3 kun ichida kirmagan avtomatik yutqazadi.",
 "Ro‘yxat: turnir boshlanishidan roppa-rosa 1 kun oldin yopiladi.",
 "Ball: guruhda g‘alaba 3, durang 1. Teng bo‘lsa yuqori o‘rin (seed) o‘tadi.",
 "Mukofot: chempion 1500 QC + 300 DC + 500 XP va sotilmaydigan «Grand Aura» ramkasi.",
 "Kirish: bepul yoki QC bilan — har bir turnir kartochkasida ko‘rsatilgan."
];
function Rules(){
 return <details className="turn-rules">
  <summary>Turnir qanday ishlaydi? Qoidalar va imkoniyatlar</summary>
  <ul>{rulesText.map(r=><li key={r}>{r}</li>)}</ul>
 </details>;
}'''

patch("src/Tournaments.tsx", [
    (anchor, rules),
    (
        '  {notice&&<div className="notice">{notice}</div>}\n  {loading?<div className="shop-loading">',
        '  {notice&&<div className="notice">{notice}</div>}\n  <Rules/>\n  {loading?<div className="shop-loading">',
    ),
    (
        '{tournament.status==="registration"&&<div className="turn-entry">\n    {detail?.my_entry?',
        '{tournament.status==="registration"&&<div className="turn-entry">\n    <Rules/>\n    {detail?.my_entry?',
    ),
])

css = root / "src/shop-extra.css"
body = css.read_text(encoding="utf-8")
block = """

/* Tournament rules ------------------------------------------------------- */
.turn-rules{border-radius:12px;background:#0f1620;border:1px solid #1f2835;padding:10px 12px}
.turn-rules summary{cursor:pointer;font-size:12px;font-weight:600;color:#c7f36a;list-style:none}
.turn-rules summary::-webkit-details-marker{display:none}
.turn-rules summary::before{content:"▸ ";color:#8b95a5}
.turn-rules[open] summary::before{content:"▾ "}
.turn-rules ul{margin:8px 0 0;padding-left:16px;display:grid;gap:4px}
.turn-rules li{font-size:11.5px;line-height:1.5;color:#a9b4c2}
"""
if ".turn-rules{" not in body:
    css.write_text(body + block, encoding="utf-8")

print("patch applied")
