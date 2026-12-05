# Fix: level limit must be computed from current state, not before it
p = "src/App.tsx"
s = open(p, encoding="utf-8").read()

old1 = 'const LEVEL_ORDER=["A1","A2","B1","B2","C1","C2"];const maxLevelIndex=Math.max(0,LEVEL_ORDER.indexOf(grammarLevel));'
new1 = ''
old2 = 'const locked=li>maxLevelIndex;'
new2 = 'const locked=li>Math.max(0,["A1","A2","B1","B2","C1","C2"].indexOf(grammarLevel));'

if old1 in s:
    s = s.replace(old1, new1, 1)
if old2 in s:
    s = s.replace(old2, new2, 1)
if old1 not in s and old2 not in s:
    print("already fixed")

open(p, "w", encoding="utf-8").write(s)
print("ok")
