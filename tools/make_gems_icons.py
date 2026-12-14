"""Draws the «Самоцветы» app icons. Usage: python3 tools/make_gems_icons.py gems/icons"""
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]
BG = (106, 76, 147)
# a small heart picture in gems: 0 = empty socket, others = colors
GRID = ["0110110",
        "1221221",
        "1222221",
        "1222221",
        "0122210",
        "0012100",
        "0001000"]
COL = {"1": (236, 64, 122), "2": (255, 138, 170)}

def gem(d, cx, cy, R, col):
    r, g, b = col
    for k in range(int(R), 0, -1):
        t = k / R
        c = tuple(int(min(255, v * (0.65 + 0.35 * (1 - t)) + 70 * (1 - t) ** 2)) for v in (r, g, b))
        d.ellipse((cx - k - R * 0.12 * (1 - t), cy - k - R * 0.14 * (1 - t), cx + k - R * 0.12 * (1 - t), cy + k - R * 0.14 * (1 - t)), fill=c)
    d.ellipse((cx - R * 0.45, cy - R * 0.5, cx - R * 0.1, cy - R * 0.25), fill=(255, 255, 255))

def draw(size, maskable):
    S = size * 4
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable: d.rectangle((0, 0, S, S), fill=BG)
    else: d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=BG)
    k = 0.8 if maskable else 1.0
    cell = S * 0.11 * k
    x0 = S / 2 - cell * 3.5
    y0 = S / 2 - cell * 3.5
    for y, row in enumerate(GRID):
        for x, ch in enumerate(row):
            cx, cy = x0 + (x + 0.5) * cell, y0 + (y + 0.5) * cell
            if ch == "0":
                d.ellipse((cx - cell * 0.38, cy - cell * 0.38, cx + cell * 0.38, cy + cell * 0.38), fill=(132, 104, 172))
            else:
                gem(d, cx, cy, cell * 0.46, COL[ch])
    return im.resize((size, size), Image.LANCZOS)

for name, size, mask in [("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True)]:
    draw(size, mask).save(f"{out}/{name}")
    print("wrote", name)
