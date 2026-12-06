import pathlib

root = pathlib.Path(".")


def patch(path, pairs):
    p = root / path
    s = p.read_text(encoding="utf-8")
    for old, new in pairs:
        n = s.count(old)
        if n != 1:
            raise SystemExit(f"anchor count {n} in {path}: {old[:80]}")
        s = s.replace(old, new, 1)
    p.write_text(s, encoding="utf-8")


b = "src/Battle.tsx"
patch(b, [
    (
        'import BattleRankRewards from "./BattleRankRewards";',
        'import BattleRankRewards from "./BattleRankRewards";\nimport PlayerAvatar,{prettyItem} from "./PlayerAvatar";',
    ),
    (
        '  const [profiles,setProfiles]=useState<Record<string,any>>({});',
        '  const [profiles,setProfiles]=useState<Record<string,any>>({});\n  const levels=usePlayerLevels(Object.keys(profiles));',
    ),
    (
        '<span className="battle-avatar">{(profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"U").slice(0,1).toUpperCase()}</span><b>{profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"O‘quvchi"}{p.user_id===room.host_id?" · Host":""}</b>',
        '<PlayerAvatar profile={profiles[p.user_id]} level={levels[p.user_id]} size={46} fallback={(profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"U").slice(0,1).toUpperCase()}/><b>{profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"O‘quvchi"}{p.user_id===room.host_id?" · Host":""}{profiles[p.user_id]?.equipped_title_id?<small className="pa-title">{prettyItem(profiles[p.user_id]?.equipped_title_id)}</small>:null}</b>',
    ),
    (
        '{room.status==="in_progress"&&<div className="battle-match-area">',
        '{room.status==="in_progress"&&<div className="battle-match-area"><div className="battle-player-strip">{players.map(p=><div key={p.user_id} className={"bps-item "+(p.user_id===user?.id?"me":"")}><PlayerAvatar profile={profiles[p.user_id]} level={levels[p.user_id]} size={34} fallback={(profiles[p.user_id]?.username||"U").slice(0,1).toUpperCase()}/><div><b>{profiles[p.user_id]?.username||profiles[p.user_id]?.display_name||"O‘quvchi"}{p.user_id===user?.id?" · siz":""}</b><small>{prettyItem(profiles[p.user_id]?.equipped_title_id)||prettyItem(profiles[p.user_id]?.equipped_badge_id)||"O‘quvchi"}</small></div><em>{p.score??0}</em></div>)}</div>',
    ),
    (
        '<span>{p.score} ball</span><small>{p.rating_before??1000} → {p.rating_after??1000} rating</small>',
        '<span>{p.score} ball</span><small>LVL {levels[p.user_id]??1} · {p.rating_before??1000} → {p.rating_after??1000} rating</small>',
    ),
])
s = (root / b).read_text(encoding="utf-8")
s = s.replace('select("id,username,display_name")', 'select("id,username,display_name,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id")')
s = s.replace('import PlayerAvatar,{prettyItem} from "./PlayerAvatar";', 'import PlayerAvatar,{prettyItem,usePlayerLevels} from "./PlayerAvatar";')
(root / b).write_text(s, encoding="utf-8")

patch("src/Tournaments.tsx", [
    (
        'import {Swords,Crown,Trophy,Users,Clock,Check,LogIn,RefreshCw,X,ChevronRight,Medal,Shield} from "lucide-react";',
        'import {Swords,Crown,Trophy,Users,Clock,Check,LogIn,RefreshCw,X,ChevronRight,Medal,Shield} from "lucide-react";\nimport PlayerAvatar,{prettyItem,usePlayerLevels} from "./PlayerAvatar";',
    ),
    (
        ' const [answerBusy,setAnswerBusy]=useState(false);',
        ' const [answerBusy,setAnswerBusy]=useState(false);\n const [oppProfile,setOppProfile]=useState<any>(null);',
    ),
    (
        ' useEffect(()=>{void loadList();},[loadList]);',
        ' useEffect(()=>{void loadList();},[loadList]);\n\n useEffect(()=>{\n  const oid=match?.opponent?.user_id;\n  if(!supabaseClient||!oid){setOppProfile(null);return;}\n  let live=true;\n  (async()=>{\n   const {data}=await supabaseClient.from("profiles").select("id,display_name,username,avatar_url,equipped_avatar_id,equipped_frame_id,equipped_badge_id,equipped_title_id").eq("id",oid).maybeSingle();\n   const {data:st}=await supabaseClient.from("learner_stats").select("level").eq("user_id",oid).maybeSingle();\n   if(live)setOppProfile({...((data??{}) as any),level:(st as any)?.level??null});\n  })();\n  return()=>{live=false};\n },[match?.opponent?.user_id]);',
    ),
    (
        '    <div><small>{opponent.name?.toUpperCase?.()||"RAQIB"}</small><b>{match.match?.opponent_score??0}</b></div>',
        '    <div className="turn-score-side"><PlayerAvatar profile={oppProfile} level={oppProfile?.level} size={42} fallback="R"/><small>{opponent.name?.toUpperCase?.()||"RAQIB"}</small><b>{match.match?.opponent_score??0}</b>{oppProfile?.equipped_title_id&&<em className="pa-title">{prettyItem(oppProfile.equipped_title_id)}</em>}</div>',
    ),
    (
        ' const groups=useMemo(()=>{',
        ' const entryLevels=usePlayerLevels(entries.map(e=>e.user_id));\n const groups=useMemo(()=>{',
    ),
    (
        '<em>{row.points}</em><small>{row.wins}W/{row.losses}L</small>',
        '<em>{row.points}</em><small>{row.wins}W/{row.losses}L · L{entryLevels[row.user_id]??1}</small>',
    ),
])

patch("src/Champions.tsx", [
    ('import Missions from "./Missions";', 'import Missions from "./Missions";\nimport PlayerAvatar from "./PlayerAvatar";'),
    (
        '<div className="champ-avatar">{row.avatar_id?<img src={`/shop/items/${row.avatar_id}.svg`} alt="" onError={e=>{e.currentTarget.style.display="none";}}/>:<span>✦</span>}</div>',
        '<div className="champ-avatar"><PlayerAvatar profile={{equipped_avatar_id:row.avatar_id,equipped_frame_id:row.frame_id}} level={row.level} size={40} fallback="✦"/></div>',
    ),
])

css = root / "src/shop-extra.css"
body = css.read_text(encoding="utf-8")
block = """

/* Player avatar badge (battle, tournament, leaderboard) ------------------ */
.pa-wrap{position:relative;display:inline-grid;place-items:center;flex:0 0 auto}
.pa-inner{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#1b2430;border:1px solid #2b3442}
.pa-inner img{width:100%;height:100%;object-fit:cover}
.pa-letter{font-weight:700;color:#8b95a5}
.pa-frame{position:absolute;inset:-16%;width:132%;height:132%;object-fit:contain;pointer-events:none}
.pa-level{position:absolute;bottom:-4px;right:-6px;min-width:15px;padding:1px 4px;border-radius:99px;background:#c7f36a;color:#0b0d12;font-weight:800;line-height:1.2;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.45)}
.pa-title{display:block;font-size:9.5px;color:#ffd27a;font-style:normal;font-weight:600;letter-spacing:.02em}
.battle-player-strip{display:flex;gap:8px;flex-wrap:wrap;padding:8px 0 12px;border-bottom:1px dashed #1d2632;margin-bottom:8px}
.bps-item{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:#111926;border:1px solid #1f2835}
.bps-item.me{border-color:#c7f36a66;background:#c7f36a0d}
.bps-item>div{display:grid;gap:1px;min-width:0}
.bps-item b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px}
.bps-item small{font-size:9.5px;color:#8b95a5}
.bps-item em{font-style:normal;font-weight:800;color:#c7f36a;font-size:13px;margin-left:2px}
.turn-score-side{display:grid;justify-items:center;gap:3px}
.turn-score-side .pa-wrap{margin-bottom:2px}
"""
if ".pa-wrap{" not in body:
    css.write_text(body + block, encoding="utf-8")

print("patch applied")
