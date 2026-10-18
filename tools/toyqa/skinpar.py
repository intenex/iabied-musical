#!/usr/bin/env python3.11
"""skinpar.py <out> [min_face_h=0.12]: the lit cheek of every actor in every frame skinpar.mts wrote, as luminance and hue.

Per frame and actor whose face is at least min_face_h of the frame high: a box round each cheek (a twentieth of the face's
height across) whose point faces the lens (facing > 0.3); the brighter of the two is the lit cheek: its median relative
luminance (linear sRGB, Rec.709) and the hue/saturation of its mean colour. Then per film, each actor's median lit cheek and
its ratio to June's (the rule: within 10%, the same hue).
"""
import glob, json, sys, colorsys, statistics as st
import numpy as np
from PIL import Image

out = sys.argv[1]
minH = float(sys.argv[2]) if len(sys.argv) > 2 else 0.12


def lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


rows = []
for jf in sorted(glob.glob(f'{out}/cheeks-*.json')):
    for r in json.load(open(jf)):
        img = np.asarray(Image.open(f"{out}/{r['file']}").convert('RGB')).astype(float)
        H, W = img.shape[:2]
        for a in r['actors']:
            if a['faceH'] is None or a['faceH'] < minH:
                continue
            best = None
            cands = []
            for side in ('cheekL', 'cheekR'):
                p = a['pts'].get(side)
                if not p or p['facing'] is None or p['facing'] < 0.3 or not (0 < p['u'] < 1 and 0 < p['v'] < 1):
                    continue
                rad = max(2, int(a['faceH'] * H / 40))
                x, y = int(p['u'] * W), int(p['v'] * H)
                box = img[max(0, y - rad):y + rad + 1, max(0, x - rad):x + rad + 1].reshape(-1, 3)
                L = lin(box) @ np.array([0.2126, 0.7152, 0.0722])
                m = box.mean(0) / 255.0
                hh, ss, vv = colorsys.rgb_to_hsv(*m)
                cand = (float(np.median(L)), hh * 360, ss, side)
                cands.append(cand[0])
                if best is None or cand[0] > best[0]:
                    best = cand
            if best:
                # (the far cheek's luminance over the lit one's: the face's modelling; '-' when only one cheek shows)
                shade = min(cands) / best[0] if len(cands) > 1 and best[0] > 0 else None
                rows.append((r['video'], r['t'], r['shot'], a['actor'], round(a['faceH'], 3), best, shade))
print('video t shot actor faceH | lit cheek: luminance hue sat (side) | far/lit cheek')
for v, t, sh, who, fh, (L, hue, sat, side), shade in rows:
    print(f'{v} {t:7.2f} {sh:14s} {who:6s} {fh:.2f} | {L:.3f} {hue:5.1f} {sat:.2f} ({side}) | {"-" if shade is None else f"{shade:.2f}"}')
print()
for v in sorted({r[0] for r in rows}):
    per = {}
    for r in rows:
        if r[0] == v:
            per.setdefault(r[3], []).append(r[5])
    ref = st.median([x[0] for x in per['JUNE']]) if 'JUNE' in per else None
    for who, xs in sorted(per.items()):
        mL = st.median([x[0] for x in xs]); mh = st.median([x[1] for x in xs])
        rel = f' {mL / ref:.2f}× June' if ref else ''
        print(f'{v} {who:6s} n{len(xs):3d} lit cheek {mL:.3f}{rel}, hue {mh:.1f}')
