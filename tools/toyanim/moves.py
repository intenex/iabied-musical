#!/usr/bin/env python3
"""Where the body's big moves are on screen (anim-r1, 2026-10-30): every walk (the hips travelling faster than `walk` m/s),
sit and stand (the hips crossing halfway between standing and seated height) in a probe (tools/toyanim/animprobe.mts),
with the shots it plays in, how much of it shows (the hips and the head in frame) and the head's height on screen.

    python3 tools/toyanim/moves.py <probe.json>... [--walk 0.35]
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from animlib import head_px, load, on_screen  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('probes', nargs='+')
ap.add_argument('--walk', type=float, default=0.35)
A = ap.parse_args()
R = os.path.join(os.path.dirname(__file__), '..', '..')
for path in A.probes:
    d = load(path)
    port = d['port']
    try:
        dur = json.load(open(os.path.join(R, 'public', 'show', 'timing', d['video'] + '.json')))['duration']
    except OSError:
        dur = 1e9
    rows = [r for r in d['rows'] if r['t'] <= dur]
    fps = d['fps']
    actors = sorted({k for r in rows for k in r['act']})
    for who in actors:
        ev = []
        cur = None
        for p, r in zip(rows, rows[1:]):
            a, b = p['act'].get(who), r['act'].get(who)
            if not a or not b:
                continue
            ha, hb = a['j']['hips'], b['j']['hips']
            v = math.hypot(hb[0] - ha[0], hb[2] - ha[2]) * fps
            kind = 'walk' if v > A.walk else None
            mid = 0.64
            if (ha[1] - mid) * (hb[1] - mid) < 0:
                ev.append(('sit' if hb[1] < ha[1] else 'stand', r['t'], r['t'], [r]))
            if kind:
                if cur and cur[0] == kind and r['t'] - cur[2] < 0.2:
                    cur[2] = r['t']
                    cur[3].append(r)
                else:
                    cur = [kind, r['t'], r['t'], [r]]
                    ev.append(cur)
        for e in ev:
            k, t0, t1, rs = e[0], e[1], e[2], e[3]
            if k == 'walk' and t1 - t0 < 0.3:
                continue
            # (a sit or a stand: the second around the crossing)
            if k != 'walk':
                rs = [r for r in rows if t0 - 0.6 <= r['t'] <= t0 + 0.6]
            shown = [r for r in rs if r['act'].get(who) and on_screen(r['cam'], r['act'][who]['j']['hips'], port) and on_screen(r['cam'], r['act'][who]['hw'], port)]
            shots = sorted({r['cam']['shot'] for r in rs})
            hp = max((head_px(r['cam'], r['act'][who], port) for r in shown), default=0)
            print(f"{d['video']:22s} {'port' if port else 'land'} {who:6s} {k:5s} {t0:6.2f}-{t1:6.2f}  shown {len(shown) / max(1, len(rs)) * 100:3.0f}%  head {hp:4.0f}px  {' '.join(shots)}")
