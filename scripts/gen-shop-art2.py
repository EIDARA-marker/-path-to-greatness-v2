"""Do'konning qolgan bo'limlari: dizaynlar, effektlar, to'plamlar, nom taxtasi."""
import math, os, runpy

_base = runpy.run_path(os.path.join(os.path.dirname(__file__), "gen-shop-art.py"))
defs, crown, flower, snowflake = _base["defs"], _base["crown"], _base["flower"], _base["snowflake"]
OUT = "public/shop/items"

def theme_svg(name, c1, c2, c3, glow, label=""):
    stars = "".join(f'<circle cx="{(i*89)%500+6}" cy="{(i*143)%500+6}" r="{(i%3)*0.8+0.8:.1f}" fill="#fff" opacity="{0.08+(i%4)*0.05:.2f}"/>' for i in range(24))
    art = [f'<rect width="512" height="512" fill="url(#bg)"/>{stars}',
           '<circle cx="256" cy="250" r="210" fill="url(#inner)"/>',
           '<g transform="translate(76,86)">',
           f'<rect width="360" height="340" rx="42" fill="url(#metal)" opacity=".22"/>',
           f'<rect x="10" y="10" width="340" height="320" rx="34" fill="#0d0b1c" opacity=".86" stroke="{c1}" stroke-opacity=".55" stroke-width="2"/>',
           f'<path d="M10 210 C90 150 150 260 230 190 C290 138 320 180 350 150 L350 330 L10 330 Z" fill="url(#ring)" opacity=".5"/>',
           f'<circle cx="268" cy="96" r="30" fill="url(#gold)" opacity=".9"/>',
           f'<path d="M10 236 C90 176 150 286 230 216 C290 164 320 206 350 176" stroke="{c1}" stroke-width="3.5" fill="none" opacity=".85"/>',
           f'<rect x="30" y="286" width="120" height="9" rx="4.5" fill="{c2}" opacity=".8"/>',
           f'<rect x="30" y="304" width="74" height="7" rx="3.5" fill="#ffffff" opacity=".35"/>',
           '</g>',
           f'<text x="256" y="474" text-anchor="middle" font-family="Arial Black,Arial" font-size="24" font-weight="900" letter-spacing="3" fill="{c1}" opacity=".9">{label}</text>']
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="{name}">{defs(c1,c2,c3,glow)}{"".join(art)}</svg>'

def effect_svg(name, c1, c2, c3, glow):
    rays = "".join(
        f'<path d="M256 256 L{256+math.cos(math.radians(a))*230:.0f} {256+math.sin(math.radians(a))*230:.0f}" stroke="{c1}" stroke-width="{4 if a%30==0 else 2}" opacity="{0.5 if a%30==0 else 0.24}" stroke-linecap="round"/>'
        for a in range(0, 360, 15))
    parts = "".join(
        f'<circle cx="{256+math.cos(math.radians(i*47))* (120+(i*23)%90):.0f}" cy="{256+math.sin(math.radians(i*47))*(120+(i*23)%90):.0f}" r="{(i%3)+2}" fill="#fff" opacity="{0.35+(i%4)*0.15:.2f}"/>'
        for i in range(26))
    art = [f'<rect width="512" height="512" fill="url(#bg)"/>', '<circle cx="256" cy="256" r="210" fill="url(#inner)"/>',
           f'<circle cx="256" cy="256" r="150" fill="{glow}" opacity=".18" filter="url(#hardGlow)"/>', rays, parts,
           f'<circle cx="256" cy="256" r="92" fill="none" stroke="url(#ring)" stroke-width="16" opacity=".8"/>',
           f'<circle cx="256" cy="256" r="92" fill="none" stroke="{c1}" stroke-width="34" opacity=".28" filter="url(#hardGlow)"/>',
           f'<path d="M256 196 l20 44 46 6 -34 32 9 46 -41 -23 -41 23 9 -46 -34 -32 46 -6 Z" fill="url(#gold)" opacity=".95"/>']
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="{name}">{defs(c1,c2,c3,glow)}{"".join(art)}</svg>'

def bundle_svg(name, c1, c2, c3, glow):
    art = [f'<rect width="512" height="512" fill="url(#bg)"/>', '<circle cx="256" cy="248" r="206" fill="url(#inner)"/>',
           f'<ellipse cx="256" cy="420" rx="150" ry="24" fill="{glow}" opacity=".22" filter="url(#hardGlow)"/>',
           '<g filter="url(#softGlow)">',
           f'<rect x="120" y="236" width="272" height="160" rx="26" fill="url(#metal)" stroke="#ffffff44" stroke-width="3"/>',
           f'<path d="M120 262 h272" stroke="#00000055" stroke-width="6"/>',
           f'<rect x="120" y="196" width="272" height="56" rx="24" fill="url(#ring)" stroke="#ffffff55" stroke-width="3"/>',
           '<rect x="236" y="240" width="40" height="70" rx="10" fill="url(#gold)" stroke="#7a5210" stroke-width="2"/>',
           '<circle cx="256" cy="268" r="9" fill="#3a260a"/>',
           f'<path d="M176 196 l16 -34 22 26 Z M336 196 l-16 -34 -22 26 Z" fill="{c2}" opacity=".85"/>',
           '</g>',
           f'<circle cx="256" cy="120" r="30" fill="url(#gold)" opacity=".85" filter="url(#softGlow)"/>']
    for i in range(7):
        art.append(f'<circle cx="{140+i*38}" cy="{420 - (i%3)*16}" r="{3+(i%2)}" fill="{c1}" opacity=".7"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="{name}">{defs(c1,c2,c3,glow)}{"".join(art)}</svg>'

def plate_svg(name, c1, c2, c3, glow, label="YOUR NAME"):
    art = [f'<rect width="512" height="512" fill="url(#bg)"/>', '<circle cx="256" cy="256" r="210" fill="url(#inner)"/>',
           f'<g filter="url(#softGlow)"><path d="M60 190 L120 160 L392 160 L452 190 L452 300 L392 330 L120 330 L60 300 Z" fill="url(#metal)" stroke="{c1}" stroke-width="4"/>',
           '<path d="M74 200 L128 174 L384 174 L438 200 L438 290 L384 316 L128 316 L74 290 Z" fill="#0c0a18" opacity=".9"/>',
           f'<path d="M74 200 L128 174 L384 174 L438 200" stroke="{c1}" stroke-width="2.5" fill="none" opacity=".8"/></g>',
           f'<circle cx="150" cy="245" r="34" fill="#0b0a16" stroke="url(#ring)" stroke-width="4"/>',
           '<text x="150" y="256" text-anchor="middle" font-family="Arial Black,Arial" font-size="30" font-weight="900" fill="#e9e6ff">Q</text>',
           f'<text x="300" y="256" text-anchor="middle" font-family="Arial Black,Arial" font-size="34" font-weight="900" letter-spacing="2" fill="#ffffff" opacity=".92">{label}</text>',
           crown(256, 118, 78, 50)]
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="{name}">{defs(c1,c2,c3,glow)}{"".join(art)}</svg>'

FILES = {
    "profile-01.svg": theme_svg("Mint profile skin", "#9dffd0", "#2fd18f", "#0f6b4a", "#48ffb0", "MINT"),
    "profile-02.svg": theme_svg("Rose profile skin", "#ffb3d1", "#ff5f9e", "#8a1f4d", "#ff7fb2", "ROSE"),
    "theme-01.svg": theme_svg("Midnight theme", "#c7b3ff", "#6d5bff", "#231a5e", "#8e7dff", "MIDNIGHT"),
    "theme-02.svg": theme_svg("Aurora theme", "#a8ffe8", "#35c9ff", "#1b4d8a", "#5fe0ff", "AURORA"),
    "theme-03.svg": theme_svg("Cyber theme", "#ffd166", "#ff7a3d", "#7a2a10", "#ff9a4d", "CYBER"),
    "theme-04.svg": theme_svg("Arcade night", "#c9a2ff", "#ff5fd2", "#4a1560", "#d86bff", "ARCADE"),
    "boost-01.svg": effect_svg("Pulse aura", "#a8ff8a", "#4be07a", "#166b3a", "#5cff8f"),
    "boost-02.svg": effect_svg("Nova star", "#b8d4ff", "#5f8cff", "#1b3a8a", "#6f9dff"),
    "boost-03.svg": effect_svg("Guardian shield", "#b8f5ff", "#4fb8ff", "#1a4f9e", "#6fd0ff"),
    "boost-04.svg": effect_svg("Focus halo", "#ffe8a8", "#ffc53d", "#8a6108", "#ffd75e"),
    "effects-01.svg": effect_svg("XP burst", "#ffd0a8", "#ff8a3d", "#8a3a0f", "#ff9f5e"),
    "effects-02.svg": effect_svg("Snow storm", "#dff4ff", "#7cd0ff", "#265f9e", "#9fe4ff"),
    "bundle-01.svg": bundle_svg("Starter bundle", "#b6ff8a", "#4bd36e", "#14602f", "#6bff9b"),
    "bundle-02.svg": bundle_svg("Learner bundle", "#b8d4ff", "#5f8cff", "#1b3a8a", "#6f9dff"),
    "bundle-03.svg": bundle_svg("Champion bundle", "#ffe9a3", "#ffc53d", "#a86a08", "#ffcf52"),
    "bundle-04.svg": bundle_svg("Legendary chest", "#e0c8ff", "#9b6bff", "#40207a", "#b98cff"),
    "bundle-05.svg": bundle_svg("Snow chest", "#dff4ff", "#7cd0ff", "#265f9e", "#9fe4ff"),
}

for name, svg in FILES.items():
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(svg)
    print("wrote", name, len(svg))
