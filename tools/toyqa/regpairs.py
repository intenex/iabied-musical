#!/usr/bin/env python3
"""regpairs.py <dir> <times> [portTimes]: LIVE (left) | HEAD (right) pairs per time, labelled, and sheets of 3 pairs per aspect
(9:16 at portTimes when given: its own shot list's times, PORT_SHOT)"""
import sys, os, glob
from PIL import Image, ImageDraw, ImageFont
D, AT = sys.argv[1], sys.argv[2].split(',')
ATP = sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] else AT
V = os.path.basename(D)
try:
    font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 24)
except Exception:
    font = ImageFont.load_default()
def label(im, text):
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = d.textbbox((10, 8), text, font=font)
    d.rectangle((x0 - 6, y0 - 4, x1 + 6, y1 + 4), fill=(0, 0, 0))
    d.text((10, 8), text, font=font, fill=(255, 255, 255))
for asp, (w, h) in (('land', (960, 540)), ('port', (540, 960))):
    live = sorted(glob.glob(f'{D}/live/{asp}/f*.png'))
    head = sorted(x for x in glob.glob(f'{D}/head/{asp}/*.png') if 'sheet' not in x)
    pairs = []
    for k, t in enumerate(ATP if asp == 'port' else AT):
        if k >= len(live) or k >= len(head): break
        a = Image.open(live[k]).convert('RGB').resize((w, h), Image.LANCZOS)
        b = Image.open(head[k]).convert('RGB').resize((w, h), Image.LANCZOS)
        label(a, f'LIVE  {V}  {float(t):.2f} s'); label(b, 'HEAD')
        p = Image.new('RGB', (w * 2 + 6, h), (255, 255, 255)); p.paste(a, (0, 0)); p.paste(b, (w + 6, 0))
        out = f'{D}/pair_{asp}_{k + 1:02d}_{float(t):.2f}.jpg'; p.save(out, quality=88); pairs.append(p)
    for s in range(0, len(pairs), 3):
        grp = pairs[s:s + 3]
        if asp == 'land':
            sh = Image.new('RGB', (grp[0].width, sum(g.height for g in grp) + 8 * (len(grp) - 1)), (255, 255, 255)); y = 0
            for g in grp: sh.paste(g, (0, y)); y += g.height + 8
        else:
            sh = Image.new('RGB', (sum(g.width for g in grp) + 16 * (len(grp) - 1), grp[0].height), (255, 255, 255)); x = 0
            for g in grp: sh.paste(g, (x, 0)); x += g.width + 16
        sh.save(f'{D}/sheet_{asp}_{s // 3 + 1}.jpg', quality=85)
    print(asp, len(pairs), 'pairs')
