"""Draws the «Словокруг» app icons. Usage: python3 tools/make_krug_icons.py krug/icons"""
import math, sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
BG, PAPER, INK, LINE, RING = (166, 58, 91), (251, 247, 240), (166, 58, 91), (242, 184, 75), (191, 92, 122)

def draw(size, maskable):
    S = size * 4
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable: d.rectangle((0, 0, S, S), fill=BG)
    else: d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=BG)
    k = 0.8 if maskable else 1.0
    c, R, r = S / 2, S * 0.29 * k, S * 0.125 * k
    d.ellipse((c - R - r * 1.25, c - R - r * 1.25, c + R + r * 1.25, c + R + r * 1.25), fill=RING)
    pts = [(c + R * math.cos(2 * math.pi * i / 5 - math.pi / 2), c + R * math.sin(2 * math.pi * i / 5 - math.pi / 2)) for i in range(5)]
    w = int(S * 0.045 * k)
    path = [pts[i] for i in (4, 0, 1, 2, 3)]
    d.line(path, fill=LINE, width=w, joint="curve")
    font = ImageFont.truetype(FONT, int(r * 1.25))
    for (x, y), ch in zip(path, "СЛОВО"):
        d.ellipse((x - r, y - r, x + r, y + r), fill=PAPER)
        d.text((x, y), ch, font=font, fill=INK, anchor="mm")
    return im.resize((size, size), Image.LANCZOS)

for name, size, mask in [("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True)]:
    draw(size, mask).save(f"{out}/{name}")
    print("wrote", name)
