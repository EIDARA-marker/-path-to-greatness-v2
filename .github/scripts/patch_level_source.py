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


patch("src/PlayerAvatar.tsx", [
    (
        '   const {data}=await supabaseClient.from("learner_stats").select("user_id,level").in("user_id",list);',
        '   const {data}=await supabaseClient.rpc("player_levels",{p_ids:list});',
    ),
])

patch("src/Tournaments.tsx", [
    (
        '   const {data:st}=await supabaseClient.from("learner_stats").select("level").eq("user_id",oid).maybeSingle();\n   if(live)setOppProfile({...((data??{}) as any),level:(st as any)?.level??null});',
        '   if(live)setOppProfile((data??{}) as any);',
    ),
    (
        ' const entryLevels=usePlayerLevels(entries.map(e=>e.user_id));',
        ' const entryLevels=usePlayerLevels(entries.map(e=>e.user_id));\n const oppLevels=usePlayerLevels(match?.opponent?.user_id?[match.opponent.user_id]:[]);',
    ),
    ('level={oppProfile?.level}', 'level={oppLevels[match.opponent?.user_id??""]}'),
])

print("patch applied")
