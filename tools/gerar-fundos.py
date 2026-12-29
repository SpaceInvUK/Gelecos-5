# Desenha os fundos da loja em public/img/fundos/. Uso: python3 tools/gerar-fundos.py (precisa de fonttools e brotli)
# Cada figura mede 240 x 120 e se repete para os lados sem emenda. Tudo é forma simples: nada de filtros, que pesam no celular.
import math, os, random
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

W, H, INK = 240, 120, "#2a1c4a"
here = os.path.dirname(__file__)
out = os.path.join(here, "../public/img/fundos")
os.makedirs(out, exist_ok=True)
font = TTFont(os.path.join(here, "../public/fonts/titan-one.woff2")); glyphs, cmap, em = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm

def word(text, x, y, size, fill, stroke=INK, w=7, turn=0, shine=True):
    """Letras de grafite: contorno grosso, sombra e brilho."""
    s, at, d = size / em, 0, ""
    for ch in text:
        g = glyphs[cmap[ord(ch)]]; pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v, 1)).removesuffix(".0")); g.draw(TransformPen(pen, (s, 0, 0, -s, at, 0))); d += pen.getCommands(); at += g.width * s * 0.93
    return f'<g transform="translate({x} {y}) rotate({turn}) translate({-at/2:.1f} {size*.35:.1f})" stroke-linejoin="round"><path d="{d}" transform="translate(3 4)" fill="{stroke}" stroke="{stroke}" stroke-width="{w}"/><path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" paint-order="stroke"/>' + (f'<path d="{d}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" transform="translate(-1 -1.2)"/>' if shine else "") + "</g>"
def star(x, y, r, inner=0.45, n=5, a=-90):
    return "M" + "L".join(f"{x+math.cos(math.radians(a+i*180/n))*(r if i%2==0 else r*inner):.1f} {y+math.sin(math.radians(a+i*180/n))*(r if i%2==0 else r*inner):.1f}" for i in range(2*n)) + "Z"
def twinkle(x, y, r, o=1):
    k = r * 0.13
    return f'<path d="M{x} {y-r}Q{x+k} {y-k} {x+r} {y}Q{x+k} {y+k} {x} {y+r}Q{x-k} {y+k} {x-r} {y}Q{x-k} {y-k} {x} {y-r}Z" fill="#fff" fill-opacity="{o}"/>'
def around(x, r, draw):
    """Repete do outro lado o que passa da borda, para não haver emenda."""
    return draw(x) + (draw(x + W) if x - r < 0 else "") + (draw(x - W) if x + r > W else "")
def splat(x, y, r, color, rnd, drip=True):
    n = 16; pts = [(x + math.cos(i / n * 6.283) * r * (1.05 if i % 2 else 0.8) * rnd.uniform(.82, 1.18), y + math.sin(i / n * 6.283) * r * (1.05 if i % 2 else 0.8) * rnd.uniform(.82, 1.18)) for i in range(n)]
    mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    m0 = mid(pts[-1], pts[0]); d = f"M{m0[0]:.1f} {m0[1]:.1f}" + "".join(f"Q{p[0]:.1f} {p[1]:.1f} {mid(p, pts[(i+1)%n])[0]:.1f} {mid(p, pts[(i+1)%n])[1]:.1f}" for i, p in enumerate(pts)) + "Z"
    s = f'<path d="{d}" fill="{color}"/>' + "".join(f'<circle cx="{x+math.cos(a)*r*k:.1f}" cy="{y+math.sin(a)*r*k:.1f}" r="{r*q:.1f}" fill="{color}"/>' for a, k, q in [(rnd.uniform(0, 6.28), rnd.uniform(1.15, 1.5), rnd.uniform(.06, .16)) for _ in range(5)])
    if drip:
        for dx in (-.35, .1, .45): s += f'<path d="M{x+dx*r:.1f} {y}v{r*rnd.uniform(.9, 1.9):.1f}" stroke="{color}" stroke-width="{r*.17:.1f}" stroke-linecap="round"/>'
    return s
def bricks(fill, line):
    s = f'<path fill="{fill}" d="M0 0h{W}v{H}H0z"/><path stroke="{line}" stroke-width="2" d="' + "".join(f"M0 {y}h{W}" for y in range(0, H + 1, 15))
    for r in range(8): s += "".join(f"M{x + (15 if r % 2 else 0)} {r*15}v15" for x in range(0, W, 30))
    return s + '"/>'
def save(name, body, defs=""):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">' + (f"<defs>{defs}</defs>" if defs else "") + body + "</svg>"
    open(f"{out}/{name}.svg", "w").write(svg); print(name, len(svg))
def grad(i, stops, x2=0, y2=1): return f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">' + "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + "</linearGradient>"

rnd = random.Random(5)
C = ["#3ddc84", "#ff5fae", "#35b8ff", "#ff4757", "#ff9f1c", "#8f5bff", "#ffd93b"]
save("respingos", f'<path fill="#fff8ef" d="M0 0h{W}v{H}H0z"/>' + "".join(around(x, r * 1.7, lambda q, y=y, r=r, c=c, s=s: splat(q, y, r, c, random.Random(s))) for s, (x, y, r, c) in enumerate([(24, 26, 21, C[1]), (78, 62, 18, C[2]), (122, 22, 22, C[6]), (168, 66, 20, C[0]), (214, 24, 19, C[5]), (40, 88, 13, C[4]), (112, 92, 12, C[3]), (210, 92, 14, C[2])])))
def boom(x, y, r, a, b, t, turn): return f'<path d="{star(x, y, r, .66, 11, turn)}" fill="{a}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/><path d="{star(x, y, r*.76, .7, 11, turn+8)}" fill="{b}"/>' + word(t, x, y, r * .62, "#fff", w=5, turn=turn / 9, shine=False)
half = '<pattern id="p" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="2.1" fill="#ff8a3d"/><circle cx="7.5" cy="7.5" r="2.1" fill="#ff8a3d"/></pattern>'
save("gibi", f'<path fill="#ffd93b" d="M0 0h{W}v{H}H0z"/><path fill="url(#p)" d="M0 60h{W}v60H0z"/><path fill="#35b8ff" d="M0 0L90 0L30 {H}L0 {H}zM240 0L190 0L150 {H}L240 {H}z" fill-opacity=".9"/>' + boom(66, 54, 46, "#ff4757", "#ffd93b", "SPLAT", -20) + boom(176, 66, 44, "#8f5bff", "#ff8ac6", "BOING", 14), half)
arrow = lambda x, y, s, c, t: f'<g transform="translate({x} {y}) rotate({t}) scale({s})"><path d="M-22 6Q-4 -10 10 -2" fill="none" stroke="{INK}" stroke-width="13" stroke-linecap="round"/><path d="M6 -16L26 3L2 12z" fill="{c}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-22 6Q-4 -10 10 -2" fill="none" stroke="{c}" stroke-width="7" stroke-linecap="round"/></g>'
crown = lambda x, y, s, c, t=0: f'<path transform="translate({x} {y}) rotate({t}) scale({s})" d="M-16 10L-19 -9L-8 0L0 -14L8 0L19 -9L16 10z" fill="{c}" stroke="{INK}" stroke-width="3.5" stroke-linejoin="round"/>'
bolt = lambda x, y, s, c, t=0: f'<path transform="translate({x} {y}) rotate({t}) scale({s})" d="M4 -20L-11 3H-2L-6 20L12 -5H2z" fill="{c}" stroke="{INK}" stroke-width="3.5" stroke-linejoin="round"/>'
halo = lambda x, y, r, c, o=.55: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" fill-opacity="{o}"/>'
tag = grad("g", [(0, "#ff5fae"), (.55, "#ffd93b"), (1, "#ff9f1c")]) + grad("h", [(0, "#5dfcff"), (1, "#3b7bff")])
save("grafite", bricks("#d9805f", "#b9603f") + halo(60, 56, 52, "#fff", .32) + halo(180, 62, 50, "#8f5bff", .38) + splat(12, 98, 11, C[0], rnd) + around(236, 24, lambda q: splat(q, 22, 12, C[2], random.Random(3))) + word("GOO", 62, 58, 62, "url(#g)", w=9, turn=-7) + word("YEAH", 178, 66, 40, "url(#h)", w=8, turn=6) + crown(62, 14, .8, "#ffd93b", -8) + arrow(178, 100, .9, "#3ddc84", -4) + bolt(122, 92, .8, "#ffd93b", 14), tag)
save("noite", bricks("#33295c", "#241c45") + halo(56, 60, 56, "#ff2f92", .28) + halo(180, 54, 58, "#00d1ff", .24) + word("BLOB", 62, 62, 46, "url(#g)", "#120b2b", 9, -6) + word("ZAP", 182, 56, 52, "url(#h)", "#120b2b", 9, 7) + bolt(120, 34, .95, "#ffe94a", 10) + crown(182, 102, .8, "#3ddc84", 5) + "".join(f'<path d="{star(x, y, r)}" fill="{c}"/>' for x, y, r, c in [(18, 16, 7, "#ffe94a"), (106, 102, 8, "#ff5fae"), (222, 98, 6, "#ffe94a"), (140, 104, 5, "#5dfcff")]), tag)
def glow(d, c): return "".join(f'<path d="{d}" fill="none" stroke="{k}" stroke-opacity="{o}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>' for w, o, k in [(15, .14, c), (9, .28, c), (4.4, 1, c), (1.6, .95, "#fff")])
heart = "M{x} {y}c-24 -15 -15 -34 0 -22c15 -12 24 7 0 22z"
save("neon", f'<path fill="url(#n)" d="M0 0h{W}v{H}H0z"/>' + glow(f"M-10 96L30 74L60 96L90 74L120 96L150 74L180 96L210 74L250 96", "#00e5ff") + glow(heart.format(x=44, y=54), "#ff3fa4") + glow(star(120, 34, 20), "#ffe94a") + glow("M180 38a16 16 0 1 0 32 0a16 16 0 1 0 -32 0", "#7dff6a") + glow("M80 14l10 10m0 -10l-10 10M150 58l8 8m0 -8l-8 8", "#c58bff"), grad("n", [(0, "#1d1147"), (1, "#3a1465")]))
r2 = random.Random(9)
save("glitter", f'<path fill="url(#a)" d="M0 0h{W}v{H}H0z"/>' + "".join(f'<path fill="{c}" fill-opacity=".9" d="' + "".join(f"M{r2.uniform(2, W-4):.0f} {r2.uniform(1, H-3):.0f}l{s} {s}l{-s} {s}l{-s} {-s}z" for _ in range(80)) + '"/>' for c, s in [("#fff", 1.3), ("#ffc3e6", 1.9), ("#ff4fb0", 1.6), ("#ffe58a", 1.4)]) + "".join(twinkle(*t) for t in [(34, 30, 13), (96, 88, 10), (140, 26, 9), (196, 66, 15), (66, 66, 6), (222, 18, 7), (150, 100, 6)]), grad("a", [(0, "#ff9ed6"), (.5, "#ff6fc0"), (1, "#e54bab")]))
shard, cols = "", ["#a8fff4", "#ffc2f1", "#c9b6ff", "#fff6b0", "#b5ffc9", "#a9d4ff"]
for i in range(9):
    x = i * 30 - 15; shard += f'<path d="M{x} 0L{x+34} 0L{x+10} {H}L{x-24} {H}z" fill="{cols[i % 6 if i < 8 else 0]}"/><path d="M{x+14} 0L{x+20} 0L{x-4} {H}L{x-10} {H}z" fill="#fff" fill-opacity=".6"/>'
save("holo", f'<path fill="#d9ccff" d="M0 0h{W}v{H}H0z"/>' + shard + '<path fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" d="M0 40L60 20L120 50L180 24L240 40M0 92L60 74L120 100L180 78L240 92"/>' + "".join(twinkle(*t) for t in [(60, 20, 11), (120, 50, 8), (180, 78, 12), (30, 78, 7), (212, 26, 8)]))
r3, tiles = random.Random(2), {}
for y in range(8):
    for x in range(16): tiles.setdefault(r3.choice(["#c9d3ff", "#9fb0f0", "#7f8fe0", "#e9edff", "#b79cf5", "#ff9fdc", "#8fe6ff"]), []).append(f"M{x*15+1} {y*15+1}h13v13h-13z")
save("disco", f'<path fill="#4a3f8f" d="M0 0h{W}v{H}H0z"/>' + "".join(f'<path fill="{c}" d="{"".join(v)}"/>' for c, v in tiles.items()) + f'<path fill="#fff" fill-opacity=".22" d="M20 0L60 0L10 {H}L-30 {H}zM150 0L215 0L150 {H}L85 {H}z"/>' + "".join(twinkle(*t) for t in [(38, 30, 14), (112, 74, 11), (186, 34, 16), (218, 96, 9), (76, 100, 8)]))
def gem(x, y, s, a, b, c): return f'<g transform="translate({x} {y}) scale({s})" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"><path d="M-24 -8L-13 -20H13L24 -8L0 22z" fill="{a}"/><path d="M-24 -8H-9L0 22zM9 -8H24L0 22z" fill="{b}"/><path d="M-13 -20L-9 -8L0 -20L9 -8L13 -20z" fill="{c}"/></g>'
save("diamantes", f'<path fill="url(#d)" d="M0 0h{W}v{H}H0z"/><path stroke="#fff" stroke-opacity=".25" stroke-width="1.4" d="M0 0L120 120M120 0L240 120M0 120L120 0M120 120L240 0"/>' + gem(32, 32, 1, "#8fe9ff", "#4cc3f7", "#dffaff") + gem(118, 40, 1.2, "#c8b8ff", "#8f78f5", "#efe9ff") + gem(204, 32, 1, "#ffb3e2", "#f56abb", "#ffe5f5") + gem(72, 92, .85, "#b6ffdc", "#4fd8a0", "#ebfff6") + gem(164, 92, .9, "#8fe9ff", "#4cc3f7", "#dffaff") + "".join(twinkle(*t) for t in [(48, 14, 10), (136, 20, 9), (190, 52, 8), (86, 78, 7), (20, 100, 8), (222, 88, 9)]), grad("d", [(0, "#2b52c9"), (1, "#5b2bb0")]))
quilt = "".join(f"M{x} 0l60 60l-60 60M{x+60} 0l-60 60l60 60" for x in range(0, W, 60))
save("ouro", f'<path fill="url(#o)" d="M0 0h{W}v{H}H0z"/><path d="{quilt}" fill="none" stroke="#a86400" stroke-opacity=".55" stroke-width="3.5"/><path d="{quilt}" fill="none" stroke="#fff6c2" stroke-width="1.3" transform="translate(-1 -1.4)"/><path fill="#fff" fill-opacity=".28" d="M40 0L80 0L30 {H}L-10 {H}zM170 0L190 0L140 {H}L120 {H}z"/>' + "".join(around(x, 7, lambda q, y=y: f'<circle cx="{q}" cy="{y}" r="6" fill="#ffe27a" stroke="#a86400" stroke-width="1.6"/><circle cx="{q-1.6}" cy="{y-1.8}" r="1.9" fill="#fff"/>') for x in range(0, W, 60) for y in (0, 120)) + "".join(f'<circle cx="{x}" cy="60" r="6" fill="#ffe27a" stroke="#a86400" stroke-width="1.6"/><circle cx="{x-1.6}" cy="58.2" r="1.9" fill="#fff"/>' for x in range(30, W, 60)) + "".join(twinkle(*t) for t in [(56, 26, 14), (128, 88, 11), (200, 34, 15), (22, 94, 9), (164, 22, 7)]), grad("o", [(0, "#ffe27a"), (.45, "#ffc02e"), (.7, "#ffd65c"), (1, "#e79a0c")]))
