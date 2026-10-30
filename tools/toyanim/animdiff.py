#!/usr/bin/env python3
"""Two probes of one film, frame by frame (anim-r1, 2026-10-30; tools/toyanim/animprobe.mts): every joint, the head's and the
face's points, the follow-through's turns, the face's channels and the camera. With every switch off (`&toyoff=animr1`) a
film must be IDENTICAL to main: this prints the largest difference of each kind and where, and IDENTICAL when all are 0.

    python3 tools/toyanim/animdiff.py <A.json> <B.json> [--tol 0] [--spans 0.005]

--spans also lists the stretches where a joint moved more than that (m), per actor: the scope of a change.
"""
from __future__ import annotations

import argparse
import json

ap = argparse.ArgumentParser()
ap.add_argument('a')
ap.add_argument('b')
ap.add_argument('--tol', type=float, default=0.0)
ap.add_argument('--spans', type=float, default=0.0)
A = ap.parse_args()
a = json.load(open(A.a))['rows']
b = json.load(open(A.b))['rows']
if len(a) != len(b):
    print(f'frame counts differ: {len(a)} vs {len(b)}')
worst = {'joint': (0.0, None), 'head': (0.0, None), 'follow': (0.0, None), 'face': (0.0, None), 'cam': (0.0, None)}


def bump(k, v, where):
    if v > worst[k][0]:
        worst[k] = (v, where)


spans: dict[str, list] = {}
run: dict[str, list] = {}
for x, y in zip(a, b):
    t = x['t']
    for i in range(3):
        bump('cam', abs(x['cam']['pos'][i] - y['cam']['pos'][i]), (t, 'pos'))
    for i in range(4):
        bump('cam', abs(x['cam']['quat'][i] - y['cam']['quat'][i]), (t, 'quat'))
    if x['cam']['shot'] != y['cam']['shot']:
        bump('cam', 1.0, (t, 'shot ' + x['cam']['shot'] + ' / ' + y['cam']['shot']))
    for who in set(x['act']) | set(y['act']):
        p, q = x['act'].get(who), y['act'].get(who)
        if not p or not q:
            bump('joint', 1.0, (t, who, 'present'))
            continue
        mj = 0.0
        for k, v in p['j'].items():
            d = max(abs(u - w) for u, w in zip(v, q['j'][k]))
            mj = max(mj, d)
            bump('joint', d, (t, who, k))
        for k in ('hw', 'fw'):
            bump('head', max(abs(u - w) for u, w in zip(p[k], q[k])), (t, who, k))
        if A.spans:
            r = run.setdefault(who, [])
            if mj > A.spans:
                r.append((t, mj))
            elif r:
                spans.setdefault(who, []).append((r[0][0], r[-1][0], max(z[1] for z in r)))
                run[who] = []
    for k in set(x['fol']) | set(y['fol']):
        bump('follow', abs(x['fol'].get(k, 0) - y['fol'].get(k, 0)), (t, k))
    for who in set(x['face']) | set(y['face']):
        f, g = x['face'].get(who), y['face'].get(who)
        if not f or not g:
            continue
        for k in set(f['ch']) | set(g['ch']):
            bump('face', abs(f['ch'].get(k, 0) - g['ch'].get(k, 0)), (t, who, k))
        bump('face', abs(f['blink'] - g['blink']), (t, who, 'blink'))
for who, r in run.items():
    if r:
        spans.setdefault(who, []).append((r[0][0], r[-1][0], max(z[1] for z in r)))
same = all(v[0] <= A.tol for v in worst.values()) and len(a) == len(b)
print(('IDENTICAL' if same else 'DIFFERENT') + f'  ({A.a} vs {A.b}, {len(a)} frames)')
for k, (v, where) in worst.items():
    print(f'  {k:7s} max {v:.6f}  at {where}')
for who, ss in spans.items():
    print(f'  {who}: {len(ss)} spans over {A.spans} m: ' + ', '.join(f'{s[0]:.2f}-{s[1]:.2f} ({s[2] * 100:.1f} cm)' for s in ss[:40]))
