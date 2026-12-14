"""Draws the «Гайки и болты» app icons. Usage: python3 tools/make_bolts_icons.py bolts/icons"""
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]
BG = (61, 90, 128)
NUTS = [((229, 57, 53), (168, 36, 32)), ((253, 216, 53), (201, 168, 0)), ((30, 99, 200), (18, 63, 134))]

def draw(size, maskable):
    S = size * 4
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable: d.rectangle((0, 0, S, S), fill=BG)
    else: d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=BG)
    k = 0.8 if maskable else 1.0
    cx = S / 2
    u = S * k
    rod_w, rod_top, base_y = u * 0.09, S / 2 - u * 0.33, S / 2 + u * 0.30
    d.rounded_rectangle((cx - u * 0.25, base_y, cx + u * 0.25, base_y + u * 0.06), radius=int(u * 0.02), fill=(200, 208, 216))
    d.rounded_rectangle((cx - rod_w / 2, rod_top, cx + rod_w / 2, base_y), radius=int(u * 0.02), fill=(220, 226, 232))
    for t in range(14):
        y = rod_top + u * 0.02 + t * u * 0.045
        d.line((cx - rod_w / 2, y + u * 0.01, cx + rod_w / 2, y), fill=(150, 160, 170), width=max(1, int(u * 0.008)))
    nut_h, nut_w = u * 0.15, u * 0.44
    for n, (light, dark) in enumerate(NUTS):
        y1 = base_y - (n + 1) * nut_h
        x0, x1, y0b = cx - nut_w / 2, cx + nut_w / 2, y1 + nut_h * 0.92
        bev = nut_w * 0.09
        poly = [(x0 + bev, y1), (x1 - bev, y1), (x1, (y1 + y0b) / 2), (x1 - bev, y0b), (x0 + bev, y0b), (x0, (y1 + y0b) / 2)]
        d.polygon(poly, fill=light)
        d.polygon([(x0, (y1 + y0b) / 2), (x1, (y1 + y0b) / 2), (x1 - bev, y0b), (x0 + bev, y0b)], fill=dark)
    return im.resize((size, size), Image.LANCZOS)

for name, size, mask in [("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable-512.png", 512, True)]:
    draw(size, mask).save(f"{out}/{name}")
    print("wrote", name)
