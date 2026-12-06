import math
import sys
from pathlib import Path

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("public/shop/items")
OUT.mkdir(parents=True, exist_ok=True)

W = "http://www.w3.org/2000/svg"


def head(extra_defs=""):
    return f'<svg xmlns="{W}" viewBox="0 0 512 512" width="512" height="512">' + extra_defs


def grad(gid, stops, x1=0, y1=0, x2=1, y2=1):
    body = "".join(
        f'<stop offset="{o}" stop-color="{c}"{f" stop-opacity={chr(34)}{a}{chr(34)}" if a is not None else ""}/>'
        for o, c, a in stops
    )
    return f'<linearGradient id="{gid}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{body}</linearGradient>'


def rgrad(gid, stops, cx=".5", cy=".5", r=".5"):
    body = "".join(
        f'<stop offset="{o}" stop-color="{c}"{f" stop-opacity={chr(34)}{a}{chr(34)}" if a is not None else ""}/>'
        for o, c, a in stops
    )
    return f'<radialGradient id="{gid}" cx="{cx}" cy="{cy}" r="{r}">{body}</radialGradient>'


def blur(fid, sd):
    return f'<filter id="{fid}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="{sd}"/></filter>'


def polar(cx, cy, r, deg):
    a = math.radians(deg)
    return cx + r * math.cos(a), cy + r * math.sin(a)


def diamond(cx, cy, r_out, r_in, deg, w=14, fill="#fff", extra=""):
    x1, y1 = polar(cx, cy, r_out, deg)
    x2, y2 = polar(cx, cy, r_in, deg - (w / 2))
    x3, y3 = polar(cx, cy, r_in, deg)
    x4, y4 = polar(cx, cy, r_in, deg + (w / 2))
    pts = " ".join(f"{round(a,1)},{round(b,1)}" for a, b in ((x1, y1), (x2, y2), (x3, y3), (x4, y4)))
    return f'<polygon points="{pts}" fill="{fill}"{extra}/>'


# ---------------------------------------------------------------- circles
def circle_common():
    d = f"<defs>{grad('band',[('0','#b08a5e',None),('1','#8a6b45',None)])}</defs>"
    parts = [
        '<circle cx="256" cy="256" r="204" fill="none" stroke="url(#band)" stroke-width="9"/>',
        '<circle cx="256" cy="256" r="186" fill="none" stroke="#8a6b45" stroke-width="2" opacity=".55"/>',
    ]
    for a in (0, 90, 180, 270):
        x, y = polar(256, 256, 204, a)
        parts.append(f'<circle cx="{round(x,1)}" cy="{round(y,1)}" r="5.5" fill="#d9b48a"/>')
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


def circle_rare():
    d = (
        "<defs>"
        + grad("seg", [("0", "#dff4ff", None), ("1", "#3b82f6", None)])
        + grad("shard", [("0", "#ffffff", None), ("1", "#63b3ff", None)], x1=0, y1=0, x2=0, y2=1)
        + blur("soft", 6)
        + "</defs>"
    )
    parts = ['<circle cx="256" cy="256" r="222" fill="none" stroke="#63b3ff" stroke-width="7" opacity=".32" filter="url(#soft)"/>']
    for i in range(12):
        a0, a1 = i * 30, (i + 1) * 30
        p0 = polar(256, 256, 186, a0)
        p1 = polar(256, 256, 214, a0)
        p2 = polar(256, 256, 214, a1)
        p3 = polar(256, 256, 186, a1)
        pts = " ".join(f"{round(x,1)},{round(y,1)}" for x, y in (p0, p1, p2, p3))
        op = ".95" if i % 2 == 0 else ".62"
        parts.append(f'<polygon points="{pts}" fill="url(#seg)" opacity="{op}"/>')
        line = " ".join(f"{round(x,1)},{round(y,1)}" for x, y in (p0, p1))
        parts.append(f'<polyline points="{line}" stroke="#eaf7ff" stroke-width="1.4" opacity=".55"/>')
    parts.append('<circle cx="256" cy="256" r="180" fill="none" stroke="#8fd3ff" stroke-width="2.5" opacity=".85"/>')
    for a in (45, 135, 225, 315):
        parts.append(diamond(256, 256, 252, 210, a, w=12, fill="url(#shard)", extra=' opacity=".95"'))
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


def circle_epic():
    d = (
        "<defs>"
        + grad("band", [("0", "#d9b6ff", None), (".5", "#7c3aed", None), ("1", "#c79bff", None)])
        + rgrad("aura", [(".45", "#b57bff", ".55"), ("1", "#b57bff", "0")])
        + blur("soft", 8)
        + "</defs>"
    )
    parts = ['<circle cx="256" cy="256" r="238" fill="url(#aura)" opacity=".75"/>']
    parts.append('<circle cx="256" cy="256" r="200" fill="none" stroke="url(#band)" stroke-width="22"/>')
    parts.append('<circle cx="256" cy="256" r="188" fill="none" stroke="#f0e2ff" stroke-width="2" opacity=".75"/>')
    parts.append('<circle cx="256" cy="256" r="176" fill="none" stroke="#c79bff" stroke-width="3" stroke-dasharray="7 11" opacity=".9"/>')
    for a in (45, 135, 225, 315):
        for j, (ro, rw) in enumerate(((248, 13), (232, 10), (216, 7))):
            x, y = polar(256, 256, ro, a)
            parts.append(
                f'<path d="M{round(x,1)} {round(y,1)} q{18-j*4} {-16+j*3} {36-j*6} {4} q{-14+j*3} {14-j*3} {-36+j*6} {-4}Z" '
                f'fill="url(#band)" opacity="{0.85-j*0.15:.2f}" transform="rotate({a+90} {round(x,1)} {round(y,1)})"/>')
    for a in (18, 152, 268):
        x, y = polar(256, 256, 214, a)
        parts.append(f'<circle cx="{round(x,1)}" cy="{round(y,1)}" r="7" fill="#f4ecff" filter="url(#soft)"/>')
        parts.append(f'<circle cx="{round(x,1)}" cy="{round(y,1)}" r="3.4" fill="#ffffff"/>')
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


def circle_legendary():
    d = (
        "<defs>"
        + grad("gold", [("0", "#fff3c4", None), (".45", "#ffb545", None), ("1", "#b26a12", None)])
        + grad("flame", [("0", "#ffd98a", None), ("1", "#ff5c1a", None)], x1=0, y1=1, x2=0, y2=0)
        + rgrad("halo", [(".55", "#ffb545", ".45"), ("1", "#ffb545", "0")])
        + blur("soft", 9)
        + "</defs>"
    )
    parts = ['<circle cx="256" cy="256" r="246" fill="none" stroke="#ffb545" stroke-width="10" opacity=".3" filter="url(#soft)"/>']
    parts.append('<circle cx="256" cy="256" r="240" fill="url(#halo)" opacity=".8"/>')
    parts.append('<circle cx="256" cy="256" r="196" fill="none" stroke="url(#gold)" stroke-width="26"/>')
    for i in range(24):
        a = i * 15
        x1, y1 = polar(256, 256, 184, a)
        x2, y2 = polar(256, 256, 208, a + 4)
        parts.append(f'<path d="M{round(x1,1)} {round(y1,1)} A22 22 0 0 1 {round(x2,1)} {round(y2,1)}" fill="none" stroke="#8a4b08" stroke-width="1.6" opacity=".55"/>')
    parts.append('<circle cx="256" cy="256" r="182" fill="none" stroke="#fff3c4" stroke-width="2.5" opacity=".9"/>')
    for a in (0, 60, 120, 180, 240, 300):
        x1, y1 = polar(256, 256, 210, a - 9)
        x2, y2 = polar(256, 256, 210, a + 9)
        xt, yt = polar(256, 256, 244, a)
        parts.append(
            f'<path d="M{round(x1,1)} {round(y1,1)} Q{round(xt,1)} {round(yt,1)} {round(x2,1)} {round(y2,1)} '
            f'Q{round((x1+x2)/2,1)} {round((y1+y2)/2,1)} {round(x1,1)} {round(y1,1)}Z" fill="url(#flame)" opacity=".9"/>')
    parts.append('<path d="M196 96 L216 44 L236 88 L256 32 L276 88 L296 44 L316 96 Z" fill="url(#gold)" stroke="#8a4b08" stroke-width="2.5"/>')
    parts.append('<circle cx="256" cy="66" r="6" fill="#ff3d6e"/><circle cx="216" cy="72" r="4.5" fill="#63b3ff"/><circle cx="296" cy="72" r="4.5" fill="#5cff9d"/>')
    for i, (a, rr) in enumerate(((20, 4), (75, 3), (140, 5), (200, 3), (260, 4), (310, 3))):
        x, y = polar(256, 256, 238 - (i % 3) * 12, a)
        parts.append(f'<circle cx="{round(x,1)}" cy="{round(y,1)}" r="{rr}" fill="#ffd98a" opacity=".9"/>')
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


def circle_mythic():
    d = (
        "<defs>"
        + grad("irid", [("0", "#ff6ad5", None), (".25", "#a855f7", None), (".5", "#63b3ff", None), (".75", "#5cffd0", None), ("1", "#ffb545", None)])
        + grad("ring2", [("0", "#ffb545", None), ("1", "#ff6ad5", None)])
        + rgrad("neb", [(".35", "#6d28d9", ".5"), (".7", "#db2777", ".25"), ("1", "#000000", "0")])
        + blur("soft", 10)
        + "</defs>"
    )
    parts = ['<circle cx="256" cy="256" r="246" fill="url(#neb)" opacity=".85"/>']
    parts.append('<circle cx="256" cy="256" r="232" fill="none" stroke="url(#irid)" stroke-width="5" opacity=".9"/>')
    parts.append('<circle cx="256" cy="256" r="206" fill="none" stroke="url(#irid)" stroke-width="16" opacity=".95"/>')
    parts.append('<circle cx="256" cy="256" r="190" fill="none" stroke="#ffffff" stroke-width="1.6" opacity=".35"/>')
    colors = ["#ff6ad5", "#a855f7", "#63b3ff", "#5cffd0", "#ffb545", "#ff8a3d", "#f472b6", "#8b5cf6"]
    for i in range(8):
        a0 = i * 45
        x1, y1 = polar(256, 256, 238, a0 + 4)
        x2, y2 = polar(256, 256, 238, a0 + 41)
        parts.append(f'<path d="M{round(x1,1)} {round(y1,1)} A238 238 0 0 1 {round(x2,1)} {round(y2,1)}" fill="none" stroke="{colors[i]}" stroke-width="7" opacity=".9" filter="url(#soft)"/>')
    import random
    rnd = random.Random(7)
    for i in range(34):
        a = i * (360 / 34) + rnd.uniform(-4, 4)
        rr = rnd.uniform(196, 240)
        x, y = polar(256, 256, rr, a)
        parts.append(f'<circle cx="{round(x,1)}" cy="{round(y,1)}" r="{round(rnd.uniform(1.4,3.6),1)}" fill="#ffffff" opacity="{round(rnd.uniform(.45,.95),2)}"/>')
    for i in range(6):
        a = i * 60 + 18
        parts.append(diamond(256, 256, 246, 212, a, w=10, fill="url(#ring2)", extra=' opacity=".95"'))
    parts.append('<circle cx="392" cy="118" r="17" fill="#8b5cf6"/><circle cx="386" cy="112" r="6" fill="#d8b4fe" opacity=".85"/>')
    parts.append('<ellipse cx="392" cy="118" rx="29" ry="9" fill="none" stroke="#ffd27a" stroke-width="3" transform="rotate(-22 392 118)" opacity=".9"/>')
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


# ------------------------------------------------------------------ rects
RC = dict(x=76, y=76, w=360, h=360)


def rect_path(cx=0, cy=0, x=None, y=None, w=None, h=None, r=48):
    x = RC["x"] if x is None else x
    y = RC["y"] if y is None else y
    w = RC["w"] if w is None else w
    h = RC["h"] if h is None else h
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}"'


def rect_common():
    d = f"<defs>{grad('band',[('0','#b08a5e',None),('1','#8a6b45',None)])}</defs>"
    parts = [
        rect_path() + ' fill="none" stroke="url(#band)" stroke-width="11"/>',
        rect_path(x=98, y=98, w=316, h=316, r=34) + ' fill="none" stroke="#8a6b45" stroke-width="2" opacity=".5"/>',
    ]
    for x, y in ((76, 76), (436, 76), (76, 436), (436, 436)):
        parts.append(f'<circle cx="{x}" cy="{y}" r="6" fill="#d9b48a"/>')
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


def rect_rare():
    d = (
        "<defs>"
        + grad("seg", [("0", "#dff4ff", None), ("1", "#3b82f6", None)])
        + grad("shard", [("0", "#ffffff", None), ("1", "#63b3ff", None)], x1=0, y1=0, x2=0, y2=1)
        + blur("soft", 7)
        + "</defs>"
    )
    parts = [rect_path(x=70, y=70, w=372, h=372, r=52) + ' fill="none" stroke="#63b3ff" stroke-width="8" opacity=".3" filter="url(#soft)"/>']
    x0, y0, w, h = 84, 84, 344, 344
    step = 24
    seg = 0
    for i in range(0, w, step):
        op = ".95" if seg % 2 == 0 else ".6"
        parts.append(f'<rect x="{x0+i}" y="{y0}" width="{step-2}" height="18" fill="url(#seg)" opacity="{op}"/>')
        parts.append(f'<rect x="{x0+i}" y="{y0+h-18}" width="{step-2}" height="18" fill="url(#seg)" opacity="{op}"/>')
        seg += 1
    for i in range(0, h - 2 * step, step):
        op = ".95" if seg % 2 == 0 else ".6"
        parts.append(f'<rect x="{x0}" y="{y0+18+i}" width="18" height="{step-2}" fill="url(#seg)" opacity="{op}"/>')
        parts.append(f'<rect x="{x0+w-18}" y="{y0+18+i}" width="18" height="{step-2}" fill="url(#seg)" opacity="{op}"/>')
        seg += 1
    parts.append(rect_path(x=112, y=112, w=288, h=288, r=28) + ' fill="none" stroke="#8fd3ff" stroke-width="2.5" opacity=".85"/>')
    for x, y, rot in ((84, 84, 0), (428, 84, 90), (428, 428, 180), (84, 428, 270)):
        parts.append(
            f'<polygon points="{x},{y-30} {x+14},{y} {x},{y+30} {x-14},{y}" fill="url(#shard)" opacity=".95" transform="rotate({rot} {x} {y})"/>'
        )
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


def rect_epic():
    d = (
        "<defs>"
        + grad("band", [("0", "#d9b6ff", None), (".5", "#7c3aed", None), ("1", "#c79bff", None)])
        + rgrad("aura", [(".4", "#b57bff", ".5"), ("1", "#b57bff", "0")])
        + blur("soft", 9)
        + "</defs>"
    )
    parts = [rect_path(x=64, y=64, w=384, h=384, r=60) + ' fill="url(#aura)" opacity=".8"/>']
    parts.append(rect_path() + ' fill="none" stroke="url(#band)" stroke-width="20"/>')
    parts.append(rect_path(x=98, y=98, w=316, h=316, r=34) + ' fill="none" stroke="#f0e2ff" stroke-width="2" opacity=".7"/>')
    parts.append(rect_path(x=110, y=110, w=292, h=292, r=28) + ' fill="none" stroke="#c79bff" stroke-width="3" stroke-dasharray="8 10" opacity=".9"/>')
    for cx, cy, base in ((76, 76, 0), (436, 76, 90), (436, 436, 180), (76, 436, 270)):
        for j in range(3):
            parts.append(
                f'<path d="M{cx} {cy} q{26+j*8} {-20-j*6} {44+j*10} {2} q{-16-j*4} {18+j*4} {-44-j*10} {-2}Z" '
                f'fill="url(#band)" opacity="{0.9-j*0.18:.2f}" transform="rotate({base} {cx} {cy})"/>')
    for x, y in ((78, 256), (434, 256), (256, 78), (256, 434)):
        parts.append(f'<circle cx="{x}" cy="{y}" r="8" fill="#f4ecff" filter="url(#soft)"/><circle cx="{x}" cy="{y}" r="3.6" fill="#fff"/>')
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


def rect_legendary():
    d = (
        "<defs>"
        + grad("gold", [("0", "#fff3c4", None), (".45", "#ffb545", None), ("1", "#b26a12", None)])
        + grad("flame", [("0", "#ffd98a", None), ("1", "#ff5c1a", None)], x1=0, y1=1, x2=0, y2=0)
        + rgrad("halo", [(".5", "#ffb545", ".42"), ("1", "#ffb545", "0")])
        + blur("soft", 10)
        + "</defs>"
    )
    parts = [rect_path(x=62, y=62, w=388, h=388, r=64) + ' fill="url(#halo)" opacity=".9"/>']
    parts.append(rect_path() + ' fill="none" stroke="url(#gold)" stroke-width="24"/>')
    parts.append(rect_path(x=98, y=98, w=316, h=316, r=34) + ' fill="none" stroke="#fff3c4" stroke-width="2.5" opacity=".9"/>')
    for i in range(18):
        x = 88 + i * 19
        parts.append(f'<path d="M{x} 84 q6 12 0 22" fill="none" stroke="#8a4b08" stroke-width="1.6" opacity=".5"/>')
        parts.append(f'<path d="M{x} 428 q6 -12 0 -22" fill="none" stroke="#8a4b08" stroke-width="1.6" opacity=".5"/>')
    for cx, cy, rot in ((76, 76, 45), (436, 76, 135), (436, 436, 225), (76, 436, 315)):
        parts.append(
            f'<g transform="rotate({rot} {cx} {cy})">'
            f'<path d="M{cx} {cy-34} q14 22 0 44 q-14 -22 0 -44Z" fill="url(#gold)"/>'
            f'<path d="M{cx-26} {cy-16} q22 10 22 26 q-22 -4 -22 -26Z" fill="url(#flame)" opacity=".9"/>'
            f'<path d="M{cx+26} {cy-16} q-22 10 -22 26 q22 -4 22 -26Z" fill="url(#flame)" opacity=".9"/>'
            "</g>"
        )
    parts.append('<path d="M206 74 L224 30 L244 66 L256 18 L268 66 L288 30 L306 74 Z" fill="url(#gold)" stroke="#8a4b08" stroke-width="2.4"/>')
    parts.append('<circle cx="256" cy="52" r="5" fill="#ff3d6e"/><circle cx="224" cy="58" r="4" fill="#63b3ff"/><circle cx="288" cy="58" r="4" fill="#5cff9d"/>')
    for a in range(0, 360, 40):
        x, y = polar(256, 256, 232, a)
        if 76 < x < 436 and 76 < y < 436:
            continue
        parts.append(f'<circle cx="{round(x,1)}" cy="{round(y,1)}" r="2.6" fill="#ffd98a" opacity=".85"/>')
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


def rect_mythic():
    d = (
        "<defs>"
        + grad("irid", [("0", "#ff6ad5", None), (".25", "#a855f7", None), (".5", "#63b3ff", None), (".75", "#5cffd0", None), ("1", "#ffb545", None)])
        + rgrad("neb", [(".3", "#6d28d9", ".55"), (".75", "#db2777", ".22"), ("1", "#000000", "0")])
        + blur("soft", 11)
        + "</defs>"
    )
    parts = [rect_path(x=60, y=60, w=392, h=392, r=68) + ' fill="url(#neb)" opacity=".9"/>']
    parts.append(rect_path(x=66, y=66, w=380, h=380, r=62) + ' fill="none" stroke="url(#irid)" stroke-width="4" opacity=".85"/>')
    parts.append(rect_path() + ' fill="none" stroke="url(#irid)" stroke-width="15"/>')
    parts.append(rect_path(x=100, y=100, w=312, h=312, r=32) + ' fill="none" stroke="#ffffff" stroke-width="1.4" opacity=".3"/>')
    colors = ["#ff6ad5", "#a855f7", "#63b3ff", "#5cffd0", "#ffb545", "#ff8a3d"]
    for i in range(6):
        x = 82 + i * 58
        parts.append(f'<rect x="{x}" y="70" width="34" height="6" rx="3" fill="{colors[i]}" opacity=".9" filter="url(#soft)"/>')
        parts.append(f'<rect x="{x}" y="436" width="34" height="6" rx="3" fill="{colors[(i+3)%6]}" opacity=".9" filter="url(#soft)"/>')
    for i in range(5):
        y = 92 + i * 66
        parts.append(f'<rect x="70" y="{y}" width="6" height="34" rx="3" fill="{colors[(i+1)%6]}" opacity=".9" filter="url(#soft)"/>')
        parts.append(f'<rect x="436" y="{y}" width="6" height="34" rx="3" fill="{colors[(i+4)%6]}" opacity=".9" filter="url(#soft)"/>')
    import random
    rnd = random.Random(11)
    for i in range(26):
        edge = i % 4
        t = rnd.uniform(0.08, 0.92)
        if edge == 0:
            x, y = 76 + t * 360, 76
        elif edge == 1:
            x, y = 76 + t * 360, 436
        elif edge == 2:
            x, y = 76, 76 + t * 360
        else:
            x, y = 436, 76 + t * 360
        parts.append(f'<circle cx="{round(x,1)}" cy="{round(y,1)}" r="{round(rnd.uniform(1.4,3.4),1)}" fill="#fff" opacity="{round(rnd.uniform(.5,.95),2)}"/>')
    parts.append('<circle cx="408" cy="104" r="15" fill="#8b5cf6"/><circle cx="403" cy="99" r="5" fill="#d8b4fe" opacity=".85"/>')
    parts.append('<ellipse cx="408" cy="104" rx="25" ry="8" fill="none" stroke="#ffd27a" stroke-width="2.6" transform="rotate(-22 408 104)" opacity=".9"/>')
    return head(d) + "<g>" + "".join(parts) + "</g></svg>\n"


files = {
    "frame-c-common.svg": circle_common,
    "frame-c-rare.svg": circle_rare,
    "frame-c-epic.svg": circle_epic,
    "frame-c-legendary.svg": circle_legendary,
    "frame-c-mythic.svg": circle_mythic,
    "frame-r-common.svg": rect_common,
    "frame-r-rare.svg": rect_rare,
    "frame-r-epic.svg": rect_epic,
    "frame-r-legendary.svg": rect_legendary,
    "frame-r-mythic.svg": rect_mythic,
}

for name, fn in files.items():
    svg = fn()
    (OUT / name).write_text(svg, encoding="utf-8")
    print(name, len(svg))

import xml.dom.minidom as md

for name in files:
    md.parse(str(OUT / name))
print("all valid xml")
