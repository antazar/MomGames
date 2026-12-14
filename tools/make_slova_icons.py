"""Draws the «Слова из слова» app icons. Usage: python3 tools/make_slova_icons.py slova/icons"""
import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
BG, TILE, INK, SHADOW = (168, 83, 42), (251, 247, 240), (168, 83, 42), (120, 55, 25)

def draw(size, maskable):
    S = size * 4  # draw large, then shrink for smooth edges
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable: d.rectangle((0, 0, S, S), fill=BG)
    else: d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=BG)
    scale = 0.8 if maskable else 1.0
    rows = ["СЛО", "ВО"]
    t = S * 0.25 * scale; gap = S * 0.04 * scale
    font = ImageFont.truetype(FONT, int(t * 0.68))
    total_h = 2 * t + gap
    y0 = (S - total_h) / 2
    for r, row in enumerate(rows):
        w = len(row) * t + (len(row) - 1) * gap
        x0 = (S - w) / 2
        y = y0 + r * (t + gap)
        for k, ch in enumerate(row):
            x = x0 + k * (t + gap)
            d.rounded_rectangle((x, y + t * 0.06, x + t, y + t * 1.06), radius=int(t * 0.18), fill=SHADOW)
            d.rounded_rectangle((x, y, x + t, y + t), radius=int(t * 0.18), fill=TILE)
            d.text((x + t / 2, y + t / 2), ch, font=font, fill=INK, anchor="mm")
    return im.resize((size, size), Image.LANCZOS)

for name, size, mask in [("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True)]:
    draw(size, mask).save(f"{out}/{name}")
    print("wrote", name)
