#!/usr/bin/env python3
"""A/B frame strips for judging a change by eye (anim-r1, 2026-10-30): two folders of the same frames (tools/toyanim/strip.sh,
before and after), cropped (a box in 0..1 of the frame) and paired: each row is one moment, before | after | |before - after|
x4 (the difference, so a small change can be found), every `every`-th frame.

    python3.11 -I tools/toyanim/abpair.py <before dir> <after dir> <out.jpg> [--crop x0,y0,x1,y1] [--every 1] [--w 420] [--cols 1]
"""
import argparse
import glob
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('a')
ap.add_argument('b')
ap.add_argument('out')
ap.add_argument('--crop', default='0,0,1,1')
ap.add_argument('--every', type=int, default=1)
ap.add_argument('--w', type=int, default=420)
ap.add_argument('--cols', type=int, default=1, help='moments side by side (each a before|after|diff triple)')
ap.add_argument('--nodiff', action='store_true')
A = ap.parse_args()
fa = sorted(glob.glob(os.path.join(A.a, '*.png')))
fb = {os.path.basename(f): f for f in glob.glob(os.path.join(A.b, '*.png'))}
pairs = [(f, fb[os.path.basename(f)]) for f in fa if os.path.basename(f) in fb][:: A.every]
x0, y0, x1, y1 = map(float, A.crop.split(','))
try:
    font = ImageFont.truetype('/System/Library/Fonts/SFNS.ttf', 15)
except OSError:
    font = ImageFont.load_default()
rows = []
for f1, f2 in pairs:
    ims = []
    for f in (f1, f2):
        im = Image.open(f).convert('RGB')
        im = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
        ims.append(im.resize((A.w, max(1, round(im.height * A.w / im.width))), Image.LANCZOS))
    d = np.clip(np.abs(np.asarray(ims[0], dtype=np.int16) - np.asarray(ims[1], dtype=np.int16)) * 4, 0, 255).astype(np.uint8)
    parts = ims + ([] if A.nodiff else [Image.fromarray(d)])
    row = Image.new('RGB', (A.w * len(parts), ims[0].height))
    for i, p in enumerate(parts):
        row.paste(p, (i * A.w, 0))
    dr = ImageDraw.Draw(row)
    t = os.path.basename(f1).rsplit('_', 1)[1][:-4]
    dr.rectangle((0, 0, 62, 18), fill=(0, 0, 0))
    dr.text((3, 1), f'{float(t):.3f}', fill=(255, 255, 255), font=font)
    rows.append(row)
cols = A.cols
n = len(rows)
nr = (n + cols - 1) // cols
W, H = rows[0].size
sheet = Image.new('RGB', (W * cols, H * nr), (0, 0, 0))
for i, r in enumerate(rows):
    sheet.paste(r, ((i // nr) * W, (i % nr) * H))
sheet.save(A.out, quality=88)
print(A.out, n, 'moments', sheet.size)
