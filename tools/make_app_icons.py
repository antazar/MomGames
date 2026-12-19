"""Draws the «Мамины игры» icons: a heart made of tiles in the games' colors.
Usage: python3 tools/make_app_icons.py icons"""
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]
BG = (255, 236, 214)
COLORS = [(47, 111, 94), (201, 104, 56), (61, 90, 128), (106, 76, 147), (178, 58, 72)]
HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."]

def draw(size, maskable):
    S = size * 4
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable: d.rectangle((0, 0, S, S), fill=BG)
    else: d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=BG)
    t = S * (0.092 if maskable else 0.114)          # tile pitch
    x0, y0, g = S / 2 - 3.5 * t, S / 2 - 2.9 * t, t * 0.06
    for r, row in enumerate(HEART):
        for c, ch in enumerate(row):
            if ch == "X":
                x, y = x0 + c * t, y0 + r * t
                d.rounded_rectangle((x + g, y + g, x + t - g, y + t - g), radius=t * 0.24, fill=COLORS[(c + 2 * r) % 5])
    return im.resize((size, size), Image.LANCZOS)

for name, size, mask in [("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True)]:
    draw(size, mask).save(f"{out}/{name}")
    print("wrote", name)
