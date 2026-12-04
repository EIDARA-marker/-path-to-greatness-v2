"""Shop buyumlari uchun neon o'yin uslubidagi SVG rasmlar generatori.

Har bir fayl 512x512: qorong'i fon, yorug' halqa (ring), toj/laurel/gul kabi
bezaklar va ichki yorug'lik. Reference: QuestHubE uslubidagi katalog.
"""
import math, os

OUT = "public/shop/items"
os.makedirs(OUT, exist_ok=True)

def crown(cx, cy, w=86, h=58, gold=("#ffe38a", "#f0b429", "#8a5a10")):
    a, b, c = gold
    s = w / 86.0
    return f'''<g transform="translate({cx},{cy}) scale({s})" filter="url(#softGlow)">
<path d="M-43 22 L-43 -18 L-24 -2 L-12 -34 L0 -8 L12 -34 L24 -2 L43 -18 L43 22 Z" fill="url(#gold)" stroke="{c}" stroke-width="2.4" stroke-linejoin="round"/>
<rect x="-43" y="22" width="86" height="12" rx="6" fill="url(#gold)" stroke="{c}" stroke-width="2.2"/>
<circle cx="-43" cy="-18" r="5.5" fill="#fff6cf"/><circle cx="0" cy="-8" r="4.6" fill="#fff6cf"/><circle cx="43" cy="-18" r="5.5" fill="#fff6cf"/>
<circle cx="0" cy="12" r="4.4" fill="#ff6fa8" opacity=".9"/>
</g>'''

def laurel(cx, cy, r, color, side=1, count=7):
    out = []
    for i in range(count):
        t = math.radians(-118 + i * 20) if side > 0 else math.radians(-62 - i * 20)
        x = cx + math.cos(t) * r
        y = cy + math.sin(t) * r
        rot = math.degrees(t) + (90 if side > 0 else -90)
        out.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="17" ry="7.5" transform="rotate({rot:.1f} {x:.1f} {y:.1f})" fill="{color}" opacity=".92"/>')
    return "".join(out)

def flower(x, y, r, color, core="#fff2f8"):
    petals = "".join(
        f'<ellipse cx="0" cy="{-r*0.62:.2f}" rx="{r*0.34:.2f}" ry="{r*0.52:.2f}" transform="rotate({a})" fill="{color}" opacity=".95"/>'
        for a in range(0, 360, 72))
    return f'<g transform="translate({x:.1f},{y:.1f})">{petals}<circle r="{r*0.24:.2f}" fill="{core}"/></g>'

def snowflake(x, y, r, color="#dff4ff"):
    arms = "".join(
        f'<g transform="rotate({a})"><rect x="-1.6" y="{-r}" width="3.2" height="{r}" rx="1.6" fill="{color}"/>'
        f'<path d="M0 {-r*0.62} l{r*0.3} {r*0.24} M0 {-r*0.62} l{-r*0.3} {r*0.24}" stroke="{color}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>'
        for a in range(0, 360, 60))
    return f'<g transform="translate({x:.1f},{y:.1f})">{arms}</g>'

def pumpkin(x, y, r):
    return (f'<g transform="translate({x:.1f},{y:.1f})"><ellipse rx="{r}" ry="{r*0.82:.1f}" fill="#ff8a2b"/>'
            f'<ellipse rx="{r*0.66:.1f}" ry="{r*0.8:.1f}" fill="#ff9f43"/>'
            f'<ellipse rx="{r*0.3:.1f}" ry="{r*0.78:.1f}" fill="#ffb765" opacity=".8"/>'
            f'<rect x="-3" y="{-r*1.05:.1f}" width="6" height="{r*0.34:.1f}" rx="3" fill="#5c3a12"/>'
            f'<path d="M-{r*0.3:.1f} 0 l{r*0.14:.1f} {-r*0.16:.1f} l{r*0.14:.1f} {r*0.16:.1f} Z" fill="#2a1503"/>'
            f'<path d="M{r*0.05:.1f} 0 l{r*0.14:.1f} {-r*0.16:.1f} l{r*0.14:.1f} {r*0.16:.1f} Z" fill="#2a1503"/></g>')

def defs(c1, c2, c3, glow):
    return f'''<defs>
<radialGradient id="bg" cx="50%" cy="42%" r="72%"><stop stop-color="#111024"/><stop offset=".62" stop-color="#0a0818"/><stop offset="1" stop-color="#050410"/></radialGradient>
<radialGradient id="inner" cx="50%" cy="46%" r="52%"><stop stop-color="{glow}" stop-opacity=".42"/><stop offset=".7" stop-color="{glow}" stop-opacity=".12"/><stop offset="1" stop-color="{glow}" stop-opacity="0"/></radialGradient>
<radialGradient id="skin" cx="42%" cy="34%" r="72%"><stop stop-color="#ffe0c8"/><stop offset=".62" stop-color="#f6c3a1"/><stop offset="1" stop-color="#cf9068"/></radialGradient>
<radialGradient id="portrait" cx="50%" cy="34%" r="66%"><stop stop-color="{glow}" stop-opacity=".42"/><stop offset=".62" stop-color="#1a1430"/><stop offset="1" stop-color="#0b0917"/></radialGradient>
<radialGradient id="rim" cx="50%" cy="50%" r="50%"><stop offset=".66" stop-color="{glow}" stop-opacity="0"/><stop offset=".9" stop-color="{glow}" stop-opacity=".38"/><stop offset="1" stop-color="{glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{c1}"/><stop offset=".5" stop-color="{c2}"/><stop offset="1" stop-color="{c3}"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff3b8"/><stop offset=".45" stop-color="#ffd667"/><stop offset="1" stop-color="#d99a17"/></linearGradient>
<linearGradient id="metal" x1=".1" y1="0" x2=".9" y2="1"><stop stop-color="{c1}"/><stop offset=".5" stop-color="{c2}"/><stop offset="1" stop-color="{c3}"/></linearGradient>
<filter id="softGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="hardGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>'''

def backdrop(glow):
    stars = "".join(
        f'<circle cx="{(i*97)%500+6}" cy="{(i*151)%500+6}" r="{(i%3)*0.8+0.7:.1f}" fill="#ffffff" opacity="{0.08+((i%5)*0.05):.2f}"/>'
        for i in range(26))
    return f'<rect width="512" height="512" fill="url(#bg)"/>{stars}<circle cx="256" cy="240" r="196" fill="url(#inner)"/>'

def frame_svg(name, c1, c2, c3, glow, style="plain", crown_top=False):
    stars = "".join(
        f'<circle cx="{(i*113)%500+6}" cy="{(i*167)%500+6}" r="{(i%3)*0.8+0.7:.1f}" fill="#ffffff" opacity="{0.10+((i%5)*0.06):.2f}"/>'
        for i in range(22))
    art = [f'<rect width="512" height="512" fill="none"/>{stars}', '<circle cx="256" cy="256" r="196" fill="url(#rim)"/>']
    art.append(f'<circle cx="256" cy="256" r="170" fill="none" stroke="url(#ring)" stroke-width="34" opacity=".55" filter="url(#hardGlow)"/>')
    art.append(f'<circle cx="256" cy="256" r="170" fill="none" stroke="url(#ring)" stroke-width="21"/>')
    art.append(f'<circle cx="256" cy="256" r="170" fill="none" stroke="#ffffff" stroke-opacity=".34" stroke-width="2.4"/>')
    art.append(f'<circle cx="256" cy="256" r="184" fill="none" stroke="url(#ring)" stroke-width="2.6" opacity=".55" stroke-dasharray="5 13"/>')
    art.append(f'<circle cx="256" cy="256" r="146" fill="none" stroke="{glow}" stroke-opacity=".3" stroke-width="3"/>')
    if style == "lime":
        for ch in ("-1", ""):
            art.append(f'<path d="M120 150 l22 -8 M120 150 l-2 22" stroke="{c1}" stroke-width="5" stroke-linecap="round" fill="none"/>')
        art.append(flower(352, 168, 13, c2))
    if style == "neon":
        art.append(crown(256, 74, 76, 50))
        for x, y in ((104, 300), (404, 210), (150, 400), (392, 388)):
            art.append(flower(x, y, 12, c2, "#f0e6ff"))
    if style == "crystal":
        for x, y, r in ((256, 60, 17), (96, 232, 13), (414, 300, 15), (196, 438, 12), (330, 430, 14)):
            art.append(snowflake(x, y, r))
        art.append('<circle cx="98" cy="404" r="26" fill="#eaf7ff"/><circle cx="98" cy="396" r="12" fill="#ffffff"/><circle cx="92" cy="396" r="2.6" fill="#12202e"/><circle cx="104" cy="396" r="2.6" fill="#12202e"/><path d="M98 396 l7 5 l-7 4 Z" fill="#ff9f43"/>')
    if style == "champion":
        art.append(crown(256, 66, 104, 66))
        art.append(laurel(256, 262, 176, "#ffd667", 1))
        art.append(laurel(256, 262, 176, "#ffd667", -1))
    if style == "rank":
        art.append(crown(256, 70, 78, 50, ("#c9f6ff", "#5ec8ff", "#1b6f9c")))
        for a in range(0, 360, 45):
            art.append(f'<rect x="252" y="52" width="8" height="18" rx="3" fill="{c1}" opacity=".85" transform="rotate({a} 256 256)"/>')
    if style == "newyear":
        art.append(crown(256, 68, 74, 48))
        for x, y, r in ((104, 180, 12), (400, 196, 13), (128, 380, 11), (392, 372, 12), (256, 452, 10)):
            art.append(snowflake(x, y, r, "#e8f7ff"))
        for x, y in ((150, 96), (372, 108), (206, 448), (330, 442)):
            art.append(f'<rect x="{x-5}" y="{y-5}" width="10" height="10" rx="2" fill="#ff5b6e"/>')
    if crown_top and style != "champion" and style != "rank":
        art.append(crown(256, 72, 72, 46))
    art.append(f'<circle cx="256" cy="386" r="24" fill="#0b0a16" stroke="url(#ring)" stroke-width="3"/>')
    art.append('<text x="256" y="394" text-anchor="middle" font-family="Arial Black,Arial" font-size="22" font-weight="900" fill="#e9e6ff" opacity=".85">Q</text>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="{name}">{defs(c1,c2,c3,glow)}{"".join(art)}</svg>'

def avatar_svg(name, c1, c2, c3, glow, kind="hero"):
    skin = "url(#skin)"
    art = ['<rect width="512" height="512" fill="none"/>',
           f'<circle cx="256" cy="250" r="196" fill="url(#rim)"/>',
           f'<circle cx="256" cy="234" r="152" fill="url(#portrait)"/>',
           # tana / yelka
           f'<path d="M150 386 C152 300 200 262 256 262 C312 262 360 300 362 386 Z" fill="#1a1630"/>',
           f'<path d="M150 386 C152 300 200 262 256 262 C312 262 360 300 362 386" fill="none" stroke="{c1}" stroke-width="3" opacity=".55"/>',
           # yoqa
           f'<path d="M214 268 L256 316 L298 268 L286 262 L256 296 L226 262 Z" fill="#2b2450" stroke="{c2}" stroke-width="2" opacity=".9"/>',
           # bo'yin
           f'<rect x="238" y="240" width="36" height="30" rx="14" fill="{skin}"/>',
           # bosh
           f'<ellipse cx="256" cy="212" rx="62" ry="66" fill="{skin}"/>',
           # soch
           '<path d="M194 206 C196 152 316 152 318 206 C318 176 300 164 256 164 C212 164 194 176 194 206 Z" fill="#221b3d"/>']
    if kind == "girl":
        art.append('<path d="M188 214 C188 236 196 268 214 286 C202 252 200 226 200 208 Z" fill="#2b2049"/>')
        art.append('<path d="M324 214 C324 236 316 268 298 286 C310 252 312 226 312 208 Z" fill="#2b2049"/>')
        art.append(f'<path d="M186 200 a70 70 0 0 1 140 0" stroke="{c1}" stroke-width="8" fill="none" stroke-linecap="round"/>')
        art.append(f'<circle cx="184" cy="206" r="15" fill="{c2}"/><circle cx="328" cy="206" r="15" fill="{c2}"/>')
        art.append(f'<circle cx="184" cy="206" r="6" fill="#0d0b18" opacity=".6"/><circle cx="328" cy="206" r="6" fill="#0d0b18" opacity=".6"/>')
    elif kind == "hood":
        art.append('<path d="M186 210 C186 148 326 148 326 210 C326 232 314 244 300 248 C306 210 296 186 256 186 C216 186 206 210 212 248 C198 244 186 232 186 210 Z" fill="#141126"/>')
        art.append(f'<rect x="204" y="204" width="104" height="24" rx="12" fill="#0b0917" stroke="{c1}" stroke-width="2" opacity=".9"/>')
        art.append(f'<circle cx="232" cy="216" r="5" fill="{c1}" filter="url(#softGlow)"/><circle cx="280" cy="216" r="5" fill="{c1}" filter="url(#softGlow)"/>')
    elif kind == "cat":
        art.append('<circle cx="256" cy="214" r="64" fill="#d7d2e4"/>')
        art.append('<path d="M204 170 l-8 -48 l48 28 Z M308 170 l8 -48 l-48 28 Z" fill="#d7d2e4"/>')
        art.append('<path d="M212 168 l-4 -30 l30 18 Z M300 168 l4 -30 l-30 18 Z" fill="#ffb9c9"/>')
        art.append('<rect x="196" y="202" width="120" height="26" rx="10" fill="#12101f"/>')
        art.append(f'<rect x="200" y="206" width="112" height="18" rx="9" fill="{c2}" opacity=".6"/>')
        art.append('<path d="M248 240 q8 8 16 0" stroke="#8f8aa5" stroke-width="3.5" fill="none" stroke-linecap="round"/>')
        art.append('<path d="M256 236 l-6 6 h12 Z" fill="#ff9fb2"/>')
    # ko'zlar / yuz (catdan tashqari)
    if kind != "cat":
        art.append('<circle cx="234" cy="216" r="7" fill="#20182f"/><circle cx="278" cy="216" r="7" fill="#20182f"/>')
        art.append(f'<circle cx="236" cy="214" r="2.6" fill="{c1}" opacity=".9"/><circle cx="280" cy="214" r="2.6" fill="{c1}" opacity=".9"/>')
        if kind != "hood":
            art.append('<path d="M244 240 q12 9 24 0" stroke="#c8687e" stroke-width="4" fill="none" stroke-linecap="round"/>')
    # halqa
    art.append(f'<circle cx="256" cy="234" r="152" fill="none" stroke="url(#ring)" stroke-width="32" opacity=".5" filter="url(#hardGlow)"/>')
    art.append(f'<circle cx="256" cy="234" r="152" fill="none" stroke="url(#ring)" stroke-width="17"/>')
    art.append(f'<circle cx="256" cy="234" r="152" fill="none" stroke="#ffffff" stroke-opacity=".32" stroke-width="2.2"/>')
    art.append(crown(256, 58, 86, 54))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="{name}">{defs(c1,c2,c3,glow)}{"".join(art)}</svg>'

def badge_svg(name, tier, c1, c2, c3, glow, icon="star"):
    art = [backdrop(glow)]
    wings = ""
    for side in (-1, 1):
        for i, (ox, oy, ln) in enumerate(((112, 168, 58), (104, 214, 50), (112, 260, 40))):
            x = 256 + side * ox
            y = oy
            wings += (f'<path d="M{x:.0f} {y} q {side*ln} {-ln*0.34} {side*ln*1.05} {ln*0.22} '
                      f'q {-side*ln*0.5} {ln*0.3} {-side*ln*1.05} {ln*0.1} Z" fill="url(#metal)" '
                      f'stroke="#ffffff55" stroke-width="1.6" opacity="{0.95-i*0.14:.2f}"/>')
    art.append(f'<g filter="url(#softGlow)">{wings}</g>')
    art.append('<path d="M256 58 L404 112 V258 C404 350 336 418 256 456 C176 418 108 350 108 258 V112 Z" fill="none" stroke="url(#ring)" stroke-width="26" opacity=".45" filter="url(#hardGlow)"/>')
    art.append('<path d="M256 58 L404 112 V258 C404 350 336 418 256 456 C176 418 108 350 108 258 V112 Z" fill="url(#metal)" stroke="#ffffff55" stroke-width="3"/>')
    art.append('<path d="M256 82 L380 126 V256 C380 336 322 396 256 428 C190 396 132 336 132 256 V126 Z" fill="#0d0b1c" opacity=".82"/>')
    art.append('<path d="M256 82 L380 126 V256 C380 336 322 396 256 428 C190 396 132 336 132 256 V126 Z" fill="none" stroke="#ffffff33" stroke-width="2"/>')
    if icon == "star":
        pts = []
        for i in range(10):
            ang = math.radians(-90 + i * 36)
            rr = 62 if i % 2 == 0 else 26
            pts.append(f"{256+math.cos(ang)*rr:.1f},{256+math.sin(ang)*rr:.1f}")
        art.append(f'<polygon points="{" ".join(pts)}" fill="url(#gold)" stroke="#fff3bf" stroke-width="2.5"/>')
        art.append(f'<circle cx="256" cy="256" r="86" fill="none" stroke="{c1}" stroke-width="2.5" opacity=".55" stroke-dasharray="6 10"/>')
    art.append(f'<text x="256" y="352" text-anchor="middle" font-family="Arial Black,Arial" font-size="26" font-weight="900" fill="#ffffff" opacity=".92" letter-spacing="2">{tier}</text>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="{name}">{defs(c1,c2,c3,glow)}{"".join(art)}</svg>'

FILES = {
    "frame-01.svg": frame_svg("Lime frame", "#c8ff62", "#6ee02a", "#2e7a08", "#9dff3c", "lime"),
    "frame-02.svg": frame_svg("Neon frame", "#d79bff", "#8b4bff", "#4a1f9e", "#a86bff", "neon"),
    "frame-03.svg": frame_svg("Crystal frame", "#c9f4ff", "#63c9ff", "#1d5f9e", "#6fd8ff", "crystal"),
    "frame-04.svg": frame_svg("Champion frame", "#ffe9a3", "#ffc53d", "#a86a08", "#ffcf52", "champion"),
    "frame-05.svg": frame_svg("Neon rank frame", "#b8f5ff", "#4fa8ff", "#5233ff", "#5fc0ff", "rank"),
    "frame-06.svg": frame_svg("New year frame", "#e6f7ff", "#7cd0ff", "#2f6bd8", "#8fdcff", "newyear"),
    "avatar-pack-01.svg": avatar_svg("Explorer avatars", "#ffe08a", "#ff9f43", "#8a4a10", "#ffb75e", "girl"),
    "avatar-pack-02.svg": avatar_svg("Neon avatars", "#d79bff", "#7c3bff", "#3a1470", "#9a5cff", "hero"),
    "avatar-pack-03.svg": avatar_svg("Wild nature avatars", "#b6ff8a", "#2bb673", "#0d4a2c", "#5cff9d", "cat"),
    "avatar-pack-04.svg": avatar_svg("Pixel hero", "#9bff9b", "#2bb673", "#124a2a", "#6bff9b", "hood"),
    "badge-01.svg": badge_svg("Flame badge", "BRONZE", "#ffb27a", "#c8722f", "#6b3510", "#ff9a5c"),
    "badge-02.svg": badge_svg("Bookworm badge", "SILVER", "#eef4ff", "#9fb2c9", "#4b5c72", "#c6d8ea"),
    "badge-03.svg": badge_svg("Globe badge", "GOLD", "#ffe9a3", "#ffc53d", "#a86a08", "#ffcf52"),
    "badge-04.svg": badge_svg("Boss hunter badge", "DIAMOND", "#d9c4ff", "#9b6bff", "#4a2596", "#b98cff"),
    "badge-05.svg": badge_svg("2027 badge", "MASTER", "#c2f0ff", "#4fb8ff", "#1a4f9e", "#6fd0ff"),
}

for name, svg in FILES.items():
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(svg)
    print("wrote", name, len(svg))
