#!/usr/bin/env python3
"""The head's facing A against B per frame (anim-r1, 2026-10-30): the angle between the two heads' facings (the face's point
from the head's joint, deg), the chest's lean, and how far each head turned since the frame before (deg).

    python3 tools/toyanim/headturn.py <A.json> <B.json> --who FELIX [--t0 --t1]
"""
import argparse
import json
import math

ap = argparse.ArgumentParser()
ap.add_argument('a')
ap.add_argument('b')
ap.add_argument('--who', default='JUNE')
ap.add_argument('--t0', type=float, default=-1)
ap.add_argument('--t1', type=float, default=1e9)
A = ap.parse_args()


def facing(act):
    h, f = act['j']['head'], act['fw']
    v = [f[i] - h[i] for i in range(3)]
    n = math.sqrt(sum(x * x for x in v)) or 1
    return [x / n for x in v]


def ang(u, v):
    return math.degrees(math.acos(max(-1, min(1, sum(p * q for p, q in zip(u, v))))))


ra = json.load(open(A.a))['rows']
rb = json.load(open(A.b))['rows']
pa = pb = None
mx = 0
for x, y in zip(ra, rb):
    if not (A.t0 <= x['t'] <= A.t1):
        continue
    p, q = x['act'].get(A.who), y['act'].get(A.who)
    if not p or not q:
        continue
    fa, fb = facing(p), facing(q)
    d = ang(fa, fb)
    mx = max(mx, d)
    sa = ang(fa, pa) if pa else 0
    sb = ang(fb, pb) if pb else 0
    print(f"{x['t']:8.3f}  A-B {d:5.2f} deg   lean {p['lean']:6.3f}   turn/frame A {sa:5.2f} B {sb:5.2f}")
    pa, pb = fa, fb
print(f'max A-B {mx:.2f} deg')
