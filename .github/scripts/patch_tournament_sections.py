import pathlib

root = pathlib.Path(".")


def patch(path, pairs):
    p = root / path
    s = p.read_text(encoding="utf-8")
    for old, new in pairs:
        n = s.count(old)
        if n != 1:
            raise SystemExit(f"anchor {n} in {path}: {old[:70]}")
        s = s.replace(old, new, 1)
    p.write_text(s, encoding="utf-8")


p = "src/Tournaments.tsx"
patch(p, [
    (
        'import PlayerAvatar,{prettyItem,usePlayerLevels} from "./PlayerAvatar";',
        'import PlayerAvatar,{prettyItem,usePlayerLevels} from "./PlayerAvatar";\nimport TournamentMatch from "./TournamentMatch";',
    ),
    (
        ' const closeMatch=async()=>{\n  setMatchId(null);setMatch(null);\n  if(openId)await openTournament(openId);\n };\n',
        ' const closeMatch=async()=>{\n  setMatchId(null);setMatch(null);\n  if(openId)await openTournament(openId);\n };\n\n const submitSection=async()=>{\n  if(!supabaseClient||!matchId)return;\n  const {error}=await supabaseClient.rpc("tournament_section_advance",{p_match_id:matchId,p_action:"submit"});\n  if(error){setNotice(error.message);return;}\n  await openMatch(matchId);\n };\n',
    ),
    (
        '"Savollar: har o‘yinda 5 ta, ikkala o‘yinchiga bir xil. 4 variant, to‘g‘ri javob 100 ball.",\n "Vaqt: har o‘yin 3 kun ochiq. 3 kun ichida kirmagan avtomatik yutqazadi.",',
        '"Savollar: 25 ta — 15 grammatika, 5 lug‘at, 5 reading. Ikkala o‘yinchiga bir xil savollar.",\n "Vaqt: har bo‘limning alohida vaqti bor — grammatika 10 daqiqa, lug‘at 3 daqiqa, reading 12 daqiqa. Vaqt tugasa bo‘lim avtomatik yopiladi.",\n "Har bir to‘g‘ri javob 4 ball, jami 100 ball. O‘yin ochilgandan keyin 3 kun ichida tugatilishi kerak.",',
    ),
])

s = (root / p).read_text(encoding="utf-8")
i = s.index("\n if(match){\n")
j = s.index("\n if(tournament){\n", i)
new_block = (
    '\n if(match)return <TournamentMatch match={match} notice={notice} answerBusy={!!answerBusy}'
    ' oppProfile={oppProfile} oppLevel={oppLevels[match.opponent?.user_id??""]}'
    ' onAnswer={answer} onClose={()=>void closeMatch()} onSubmitSection={()=>void submitSection()}/>;\n'
)
(root / p).write_text(s[:i] + new_block + s[j + 1:], encoding="utf-8")

css = root / "src/shop-extra.css"
body = css.read_text(encoding="utf-8")
block = """

/* Tournament sections ---------------------------------------------------- */
.turn-sections{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 4px}
.turn-sec{display:grid;gap:1px;padding:7px 10px;border-radius:11px;background:#0f1620;border:1px solid #1f2835;min-width:104px}
.turn-sec b{font-size:11.5px;color:#dbe4ef}
.turn-sec small{font-size:9.5px;color:#8b95a5}
.turn-sec.live{border-color:#c7f36a66;background:#c7f36a0d}
.turn-sec.done{opacity:.72}
.turn-sec-run{display:flex;align-items:center;gap:3px;font-style:normal;font-size:10px;color:#8b95a5;font-weight:700}
.turn-sec-run.urgent{color:#ff6b6b}
.turn-sec-run.done{color:#7ddc8a}
.turn-passage{margin:10px 0;border-radius:12px;background:#0f1620;border:1px solid #1f2835;padding:10px 12px}
.turn-passage summary{cursor:pointer;font-size:11.5px;font-weight:700;color:#c7f36a;display:flex;align-items:center;gap:5px}
.turn-passage p{margin:8px 0 0;font-size:12px;line-height:1.65;color:#c3ccd8;max-height:180px;overflow:auto}
.turn-sec-foot{display:grid;gap:4px;margin-top:10px}
.turn-sec-foot small{font-size:10px;color:#8b95a5;text-align:center}
"""
if ".turn-sections{" not in body:
    css.write_text(body + block, encoding="utf-8")

print("patch applied")
