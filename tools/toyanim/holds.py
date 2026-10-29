#!/usr/bin/env python3
"""Dead holds (anim-r1, 2026-10-30): stretches where a character on screen, in a still shot, moves less than `px` pixels a
frame at every tracked point (head, face, neck, chest, hips, forearms, hands; 1920x1080 or 1080x1920) and the face's
channels change less than `face` (summed |change| a frame), for `min` s or more. Critic r17: "7 near-identical frames read
as dead" (16 at 34.01-34.59 in its timing).

    python3 tools/toyanim/holds.py <probe.json> [--px 0.5] [--face 0.03] [--min 0.4] [--who JUNE] [--all]

Reads tools/toyanim/animprobe.mts's output (with --face). Prints each dead span (t0-t1, its length, the shot, the head's
height on screen) and a summary: the dead share of each character's on-screen time in still shots.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from animlib import cam_jump, head_px, load, on_screen, project  # noqa: E402

PTS = ['head', 'neck', 'chest', 'hips', 'foreL', 'foreR', 'handL', 'handR']

ap = argparse.ArgumentParser()
ap.add_argument('probe')
ap.add_argument('--px', type=float, default=0.5)
ap.add_argument('--face', type=float, default=0.03)
ap.add_argument('--min', type=float, default=0.4)
ap.add_argument('--who', default='')
ap.add_argument('--all', action='store_true', help='print every span (default: the summary and spans over 2 x min)')
A = ap.parse_args()

d = load(A.probe)
# (only the film as released: the render's last bar runs past the voice, and the release cuts it at the audio's end)
try:
    _T = json.load(open(os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'show', 'timing', d['video'] + '.json')))
    _dur = _T['duration']
except (OSError, KeyError):
    _dur = 1e9
rows = [r for r in d['rows'] if r['t'] <= _dur]
port = d['port']
fps = d['fps']


def pts_of(act):
    j = act['j']
    out = {k: j[k] for k in PTS if k in j}
    out['hw'] = act['hw']
    out['fw'] = act['fw']
    # (the nose's way: a point 15 cm along the head's facing, so a turn of the head counts, not just its place)
    hf = act.get('hf') or [0, 0, 1]
    out['nose'] = [act['hw'][i] + 0.15 * hf[i] for i in range(3)]
    return out


def face_delta(fa, fb):
    if fa is None or fb is None:
        return 0.0
    ka, kb = fa['ch'], fb['ch']
    s = sum(abs(ka.get(k, 0) - kb.get(k, 0)) for k in set(ka) | set(kb))
    return s + abs(fa['blink'] - fb['blink']) + abs(fa['eyesX'] - fb['eyesX'])


CID = {'JUNE': 'june', 'FELIX': 'felix', 'OKAFOR': 'okafor', 'ADA': 'ada'}
actors = sorted({k for r in rows for k in r['act']})
if A.who:
    actors = [A.who]
total = {}
spans = []
for who in actors:
    run = []
    seen = 0
    for i in range(1, len(rows)):
        a, b = rows[i - 1], rows[i]
        aa, bb = a['act'].get(who), b['act'].get(who)
        still_cam = not cam_jump(a['cam'], b['cam'])
        vis = bb is not None and aa is not None and on_screen(b['cam'], bb['hw'], port)
        dead = False
        info = None
        if vis and still_cam:
            seen += 1
            pa, pb = pts_of(aa), pts_of(bb)
            mv, worst = 0.0, ''
            for k in pb:
                if not on_screen(b['cam'], pb[k], port, margin=50):
                    continue
                sa, sb = project(a['cam'], pa[k], port), project(b['cam'], pb[k], port)
                if not sa or not sb:
                    continue
                m = math.hypot(sa[0] - sb[0], sa[1] - sb[1])
                if m > mv:
                    mv, worst = m, k
            fd = face_delta(a['face'].get(CID.get(who, who.lower())), b['face'].get(CID.get(who, who.lower())))
            dead = mv < A.px and fd < A.face
            info = (mv, fd, worst)
        if dead:
            run.append((b['t'], info, b['cam']['shot'], head_px(b['cam'], bb, port)))
        if (not dead or i == len(rows) - 1) and run:
            dur = run[-1][0] - run[0][0] + 1 / fps
            if dur >= A.min - 1e-6:
                spans.append((who, run[0][0] - 1 / fps, run[-1][0], dur, run[0][2], max(x[3] for x in run), max(x[1][0] for x in run), max(x[1][1] for x in run)))
            run = []
    total[who] = seen / fps

spans.sort(key=lambda s: s[1])
print(f'{d["video"]} {"port" if port else "land"}  (px < {A.px}/frame at every point and face < {A.face}, for >= {A.min} s)')
for who in actors:
    ws = [s for s in spans if s[0] == who]
    dead = sum(s[3] for s in ws)
    if total.get(who):
        print(f'  {who}: on screen in still shots {total[who]:.1f} s, dead {dead:.1f} s ({100 * dead / total[who]:.0f}%) in {len(ws)} spans')
for s in spans:
    if A.all or s[3] >= 2 * A.min:
        print(f'  {s[0]:7s} {s[1]:7.2f}-{s[2]:6.2f} {s[3]:4.2f}s  {s[4]:16s} head {s[5]:5.0f}px  max move {s[6]:.2f}px face {s[7]:.3f}')
