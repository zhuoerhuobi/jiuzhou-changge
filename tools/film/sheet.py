#!/usr/bin/env python3
"""把若干素材拼成一页缩略图（自查用）：sheet.py 输出.jpg 名字..."""
import sys
from PIL import Image, ImageDraw
out, names = sys.argv[1], sys.argv[2:]
cols = 5 if len(names) > 8 else 4; tw, th = 480, 320
s = Image.new('RGB', (tw * cols, th * ((len(names) + cols - 1) // cols)), (58, 50, 44)); d = ImageDraw.Draw(s)
for k, n in enumerate(names):
    im = Image.open(f'assets/{n}.webp' if not n.endswith('.png') else f'assets/{n}').convert('RGBA'); w, h = im.size
    bg = Image.new('RGBA', im.size, (58, 50, 44, 255)); bg.alpha_composite(im); bg = bg.convert('RGB'); bg.thumbnail((tw - 8, th - 8))
    x, y = (k % cols) * tw + 4, (k // cols) * th + 4; s.paste(bg, (x, y)); d.text((x + 4, y + 2), f'{n} {w}x{h}', fill=(255, 255, 255))
s.save(out, quality=84)
