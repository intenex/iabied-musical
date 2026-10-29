#!/usr/bin/env python3
"""A character's on-screen motion per frame, A against B (anim-r1, 2026-10-30): the head (its world point and its facing, as
px of a point 15 cm in front of it), the chest and both hands, at 1920x1080 (or 1080x1920), in the shot as played.

    python3 tools/toyanim/headmove.py <A.json> [<B.json>] --who JUNE [--t0 33.3 --t1 34.4] [--every 1]

Prints per frame: the shot, the head's height on screen, and each point's move from the frame before (px), A then B.
Ends with each side's mean head move over the span and the frames under 0.3 px (near-identical).
"""
from __future__ import annotations

import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from animlib import cam_jump, head_px, load, project  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('a')
ap.add_argument('b', nargs='?')
ap.add_argument('--who', default='JUNE')
ap.add_argument('--t0', type=float, default=-1)
ap.add_argument('--t1', type=float, default=1e9)
ap.add_argument('--every', type=int, default=1)
A = ap.parse_args()


def series(path):
    d = load(path)
    port = d['port']
    out = {}
    rows = d['rows']
    for p, r in zip(rows, rows[1:]):
        if not (A.t0 <= r['t'] <= A.t1):
            continue
        a, b = p['act'].get(A.who), r['act'].get(A.who)
        if not a or not b or cam_jump(p['cam'], r['cam']):
            out[round(r['t'], 3)] = None
            continue

        def pts(x):
            hf = x.get('hf') or [0, 0, 1]
            nose = [x['hw'][i] + 0.15 * hf[i] for i in range(3)]
            return {'head': x['hw'], 'face': nose, 'chest': x['j']['chest'], 'hL': x['j']['handL'], 'hR': x['j']['handR']}

        pa, pb = pts(a), pts(b)
        mv = {}
        for k in pa:
            s1, s2 = project(p['cam'], pa[k], port), project(r['cam'], pb[k], port)
            mv[k] = math.hypot(s1[0] - s2[0], s1[1] - s2[1]) if s1 and s2 else float('nan')
        out[round(r['t'], 3)] = (r['cam']['shot'], head_px(r['cam'], b, port), mv)
    return out


sa = series(A.a)
sb = series(A.b) if A.b else None
keys = sorted(sa)
for i, t in enumerate(keys):
    if i % A.every:
        continue
    x = sa[t]
    if not x:
        print(f'{t:8.3f}  (cut / off)')
        continue
    line = f'{t:8.3f} {x[0]:14s} {x[1]:4.0f}px | ' + ' '.join(f'{k} {v:5.2f}' for k, v in x[2].items())
    if sb and sb.get(t):
        y = sb[t]
        line += ' || ' + ' '.join(f'{k} {v:5.2f}' for k, v in y[2].items())
    print(line)
for name, s in [('A', sa), ('B', sb)]:
    if not s:
        continue
    hv = [v[2]['face'] for v in s.values() if v and not math.isnan(v[2]['face'])]
    if hv:
        print(f'{name}: face point mean {sum(hv) / len(hv):.2f} px/frame, frames under 0.3 px {sum(1 for v in hv if v < 0.3)} of {len(hv)}')
