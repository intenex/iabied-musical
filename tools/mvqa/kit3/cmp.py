#!/usr/bin/env python3.14
"""mv-kit3: before/after pairs of the check frames, cropped to where they differ (or the whole frame with --full).
usage: KIT3_S=<scratch> python3.14 cmp.py <video> [--a before] [--b after] [--full] [--max 960]
Writes $KIT3_S/pairs/<video>/<L|P>_<t>.jpg (A above B for 16:9, side by side for 9:16) and prints one line per frame."""
import os, sys, glob
import numpy as np
from PIL import Image, ImageDraw
S = os.environ['KIT3_S']
args = sys.argv[1:]
v = args[0]
opt = lambda k, d: args[args.index(k) + 1] if k in args else d
A, B, MAX, FULL = opt('--a', 'before'), opt('--b', 'after'), int(opt('--max', '960')), '--full' in args
OUT = os.path.join(S, 'pairs', v); os.makedirs(OUT, exist_ok=True)
for asp in ('L', 'P'):
    for fa in sorted(glob.glob(os.path.join(S, 'shots', v, f'{asp}-{A}', '*.png'))):
        fb = fa.replace(f'/{asp}-{A}/', f'/{asp}-{B}/')
        if not os.path.exists(fb): continue
        t = os.path.basename(fa).rsplit('_', 1)[1][:-4]
        x, y = np.asarray(Image.open(fa).convert('RGB')), np.asarray(Image.open(fb).convert('RGB'))
        d = np.abs(x.astype(np.int16) - y.astype(np.int16)).max(axis=2) > 8
        FH, FW = d.shape
        if not d.any() and not FULL: print(f'{asp} {t}: identical'); continue
        if FULL or not d.any(): x0, y0, x1, y1 = 0, 0, FW, FH
        else:
            ys, xs = np.nonzero(d)
            m = 40
            x0, x1, y0, y1 = max(0, xs.min() - m), min(FW, xs.max() + m), max(0, ys.min() - m), min(FH, ys.max() + m)
        ca, cb = Image.fromarray(x[y0:y1, x0:x1]), Image.fromarray(y[y0:y1, x0:x1])
        w, h = ca.size
        side = asp == 'P' and not FULL or (w < h)
        sc = min(1.0, (MAX / (2 * w + 6)) if side else (MAX / w), (900 / h) if side else (900 / (2 * h + 6)))
        tw, th = max(1, int(w * sc)), max(1, int(h * sc))
        ca, cb = ca.resize((tw, th), Image.LANCZOS), cb.resize((tw, th), Image.LANCZOS)
        sheet = Image.new('RGB', ((2 * tw + 6, th) if side else (tw, 2 * th + 6)), (255, 0, 255))
        sheet.paste(ca, (0, 0)); sheet.paste(cb, ((tw + 6, 0) if side else (0, th + 6)))
        dst = os.path.join(OUT, f'{asp}_{t}.jpg'); sheet.save(dst, quality=85)
        print(f'{asp} {t}: box {w}x{h}+{x0}+{y0} -> {dst} {sheet.size[0]}x{sheet.size[1]}')
