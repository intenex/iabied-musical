#!/usr/bin/env python3
"""The walk's down and up (anim-r1, 2026-10-30): for every walk in a probe (tools/toyanim/animprobe.mts; the hips travelling
faster than 0.35 m/s for 0.6 s or more), the head's height through each step away from the walk's ends: its low after a
contact and its high over the passing pose (cm, the median step), how far under its standing height it rides at its highest,
and the planted leg's knee bend as the other foot passes it (deg; standing is ~20).

    python3 tools/toyanim/walkbob.py <probe.json>... [--cmp <probe B>...]
"""
from __future__ import annotations

import argparse
import json
import math
import statistics as st

ap = argparse.ArgumentParser()
ap.add_argument('probes', nargs='+')
A = ap.parse_args()


def ang(a, b, c):
    v1 = [a[i] - b[i] for i in range(3)]
    v2 = [c[i] - b[i] for i in range(3)]
    n1 = math.sqrt(sum(x * x for x in v1))
    n2 = math.sqrt(sum(x * x for x in v2))
    return 180 - math.degrees(math.acos(max(-1, min(1, sum(v1[i] * v2[i] for i in range(3)) / n1 / n2))))


for path in A.probes:
    d = json.load(open(path))
    rows = d['rows']
    fps = d['fps']
    for who in sorted({k for r in rows for k in r['act']}):
        sp = []
        cur = None
        for p, r in zip(rows, rows[1:]):
            a, b = p['act'].get(who), r['act'].get(who)
            if not a or not b:
                cur = None
                continue
            v = math.hypot(b['j']['hips'][0] - a['j']['hips'][0], b['j']['hips'][2] - a['j']['hips'][2]) * fps
            if v > 0.35:
                if cur is None:
                    cur = [r['t'], r['t']]
                    sp.append(cur)
                cur[1] = r['t']
            else:
                cur = None
        for t0, t1 in sp:
            if t1 - t0 < 0.6:
                continue
            seg = [r for r in rows if t0 + 0.3 <= r['t'] <= t1 - 0.3 and r['act'].get(who)]
            if len(seg) < 8:
                continue
            ys = [r['act'][who]['j']['head'][1] for r in seg]
            # (standing height: the head just before the walk)
            pre = [r['act'][who]['j']['head'][1] for r in rows if t0 - 0.5 <= r['t'] <= t0 - 0.2 and r['act'].get(who)]
            # (each step: between two local lows)
            lows = [i for i in range(1, len(ys) - 1) if ys[i] <= ys[i - 1] and ys[i] <= ys[i + 1]]
            p2p = [max(ys[lows[k]:lows[k + 1] + 1]) - min(ys[lows[k]], ys[lows[k + 1]]) for k in range(len(lows) - 1)]
            knees = []
            for r in seg:
                j = r['act'][who]['j']
                fl, fr = j['footL'][1], j['footR'][1]
                if abs(fl - fr) > 0.04:
                    s = 'L' if fl < fr else 'R'
                    knees.append(ang(j['thigh' + s], j['shin' + s], j['foot' + s]))
            hi = max(ys)
            print(f"{d['video']:20s} {'port' if d['port'] else 'land'} {who:6s} walk {t0:6.2f}-{t1:6.2f}  head low-high per step {st.median(p2p) * 100 if p2p else float('nan'):4.1f} cm"
                  f"  highest {((st.median(pre) - hi) * 100) if pre else float('nan'):4.1f} cm under standing  stance knee passing {st.median(sorted(knees)[: max(1, len(knees) // 3)]) if knees else float('nan'):4.1f} deg")
