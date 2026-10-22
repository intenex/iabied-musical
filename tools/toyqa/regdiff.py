#!/usr/bin/env python3
"""regdiff.py <film dir>...: how different each LIVE/HEAD pair is (mean abs difference of a 192x108 grey thumbnail, 0-255; and of a 48x27 one)"""
import sys, glob, os
from PIL import Image, ImageChops, ImageStat
for D in sys.argv[1:]:
    V = os.path.basename(D)
    for asp in ('land', 'port'):
        live = sorted(glob.glob(f'{D}/live/{asp}/f*.png'))
        head = sorted(x for x in glob.glob(f'{D}/head/{asp}/*.png') if 'sheet' not in x)
        # (9:16 at its own list's times where regsweep.sh wrote them: PORT_SHOT)
        tf = f'{D}/times-port.txt' if asp == 'port' and os.path.exists(f'{D}/times-port.txt') else f'{D}/times.txt'
        ts = open(tf).read().strip().split(',')
        row = []
        for k, (a, b) in enumerate(zip(live, head)):
            sz = (192, 108) if asp == 'land' else (108, 192)
            A = Image.open(a).convert('L').resize(sz, Image.BILINEAR); B = Image.open(b).convert('L').resize(sz, Image.BILINEAR)
            d = ImageStat.Stat(ImageChops.difference(A, B)).mean[0]
            sz2 = (sz[0] // 4, sz[1] // 4)
            d2 = ImageStat.Stat(ImageChops.difference(A.resize(sz2), B.resize(sz2))).mean[0]
            row.append(f'{float(ts[k]):.2f}:{d:.1f}/{d2:.1f}')
        print(f'{V:22s} {asp}  ' + '  '.join(row))
