# One-time: offline pack on home
p = "src/App.tsx"
s = open(p, encoding="utf-8").read()

if "OfflinePack" in s:
    print("already wired")
    raise SystemExit(0)

old_import = 'const LevelTest=lazy(()=>import("./LevelTest"));'
if old_import not in s:
    print("import missing")
    raise SystemExit(1)
s = s.replace(old_import, old_import + '\nconst OfflinePack=lazy(()=>import("./OfflinePack"));', 1)

anchor = '</button>\n<section className="home-group-grid">'
if anchor not in s:
    print("home anchor missing")
    raise SystemExit(1)
s = s.replace(anchor, '</button><OfflinePack/>\n<section className="home-group-grid">', 1)

open(p, "w", encoding="utf-8").write(s)
print("patched")
