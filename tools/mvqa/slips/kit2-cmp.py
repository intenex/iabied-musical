#!/usr/bin/env python3.14
"""kit lyric slips: before/after strips per window and aspect, cropped to where they differ (PIL + numpy, one process;
faster than kit2-post.py under load). usage: KIT2_S=<scratch dir> python3.14 kit2-cmp.py <video> [window indexes...]"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
S = os.environ['KIT2_S']
W = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit2-windows.json')))
v = sys.argv[1]
only = [int(a) for a in sys.argv[2:]]
OUT = os.path.join(S, 'strips', v); os.makedirs(OUT, exist_ok=True)
fn = lambda d, t: os.path.join(S, 'shots', v, d, f'{v}_{f"{t:.3f}".zfill(8)}.png')
for wi, (a, b, label) in enumerate(W[v]):
    if only and wi not in only: continue
    times = [f / 30 for f in range(round(a * 30), round(b * 30) + 1)]
    for asp in ('L', 'P'):
        pairs = [(fn(f'{asp}-before', t), fn(f'{asp}-after', t), t) for t in times]
        pairs = [p for p in pairs if os.path.exists(p[0]) and os.path.exists(p[1])]
        if not pairs: print(f'{a:.3f}-{b:.3f} {asp} MISSING'); continue
        ims = [(np.asarray(Image.open(x).convert('RGB')), np.asarray(Image.open(y).convert('RGB')), t) for x, y, t in pairs]
        same = 0; acc = None
        for x, y, _ in ims:
            d = np.abs(x.astype(np.int16) - y.astype(np.int16)).max(axis=2)
            if d.max() == 0: same += 1
            m = d > 8
            acc = m if acc is None else (acc | m)
        tag = f'{a:.3f}-{b:.3f} {asp} {label}: {len(ims)} frames, {same} identical'
        if same == len(ims) or not acc.any(): print(tag + ' (no change)'); continue
        ys, xs = np.nonzero(acc); FH, FW = acc.shape
        x0, x1, y0, y1 = max(0, xs.min() - 30), min(FW, xs.max() + 31), max(0, ys.min() - 30), min(FH, ys.max() + 31)
        w, h = x1 - x0, y1 - y0
        sc = min(1.0, (300 if asp == 'L' else 240) / w, 200 / h); tw, th = max(1, int(w * sc)), max(1, int(h * sc))
        per = max(1, 1500 // (tw + 4))
        tiles = []
        for x, y, t in ims:
            tile = Image.new('RGB', (tw + 2, 2 * th + 3 + 14), (32, 32, 32))
            for k, im in enumerate((x, y)):
                tile.paste(Image.fromarray(im[y0:y1, x0:x1]).resize((tw, th), Image.LANCZOS), (1, 1 + k * (th + 1)))
            ImageDraw.Draw(tile).text((tw // 2 - 14, 2 * th + 4), f'{t:.3f}', fill=(224, 224, 224))
            tiles.append(tile)
        rows = (len(tiles) + per - 1) // per
        sheet = Image.new('RGB', (min(len(tiles), per) * (tw + 4), rows * (2 * th + 3 + 14 + 4)), (32, 32, 32))
        for i, tile in enumerate(tiles):
            sheet.paste(tile, ((i % per) * (tw + 4), (i // per) * (2 * th + 21)))
        dst = os.path.join(OUT, f'w{wi}-{asp}.jpg'); sheet.save(dst, quality=82)
        print(tag + f'; box {w}x{h}+{x0}+{y0} -> {dst.replace(S + "/", "")} {sheet.size[0]}x{sheet.size[1]}')
