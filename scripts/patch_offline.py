# One-time: offline pack on home
p = "src/App.tsx"
s = open(p, encoding="utf-8").read()

if "OfflinePack" in s:
    print("already wired")
    raise SystemExit(0)

old_import = 'const LevelTest=lazy(()=>import("./LevelTest"));'
new_import = old_import + '\nconst OfflinePack=lazy(()=>import("./OfflinePack"));'
if old_import not in s:
    print("import missing")
    raise SystemExit(1)
s = s.replace(old_import, new_import, 1)

old_home = '<ChevronRight/></button><section className="home-group-grid">'
new_home = '<ChevronRight/></button><OfflinePack/><section className="home-group-grid">'
if old_home not in s:
    print("home anchor missing")
    raise SystemExit(1)
s = s.replace(old_home, new_home, 1)

open(p, "w", encoding="utf-8").write(s)
print("patched")
