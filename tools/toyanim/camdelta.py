#!/usr/bin/env python3
"""How far a change moved the cameras (anim-r1, 2026-10-30): two probes of one film (tools/toyanim/animprobe.mts), the camera's
aim (px at 1080 lines tall, from the angle between the two forward directions and the fov) and its place (mm), per frame;
prints the largest, the 95th percentile and where, and any frame whose shot differs. A posed head the camera frames moved, so
the shot's framing may move with it (STEADY/CALM average it over the shot).

    python3 tools/toyanim/camdelta.py <A.json> <B.json>
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from animlib import qrot  # noqa: E402

a = json.load(open(sys.argv[1]))
b = json.load(open(sys.argv[2]))
px, mm, where, shots = [], [], [], 0
for x, y in zip(a['rows'], b['rows']):
    if x['cam']['shot'] != y['cam']['shot']:
        shots += 1
        continue
    fa = qrot(x['cam']['quat'], (0, 0, -1))
    fb = qrot(y['cam']['quat'], (0, 0, -1))
    c = (fa[1] * fb[2] - fa[2] * fb[1], fa[2] * fb[0] - fa[0] * fb[2], fa[0] * fb[1] - fa[1] * fb[0])
    ang = math.degrees(math.atan2(math.sqrt(sum(v * v for v in c)), sum(p * q for p, q in zip(fa, fb))))
    p = ang / x['cam']['fov'] * 1080
    px.append(p)
    mm.append(math.dist(x['cam']['pos'], y['cam']['pos']) * 1000)
    where.append((p, x['t'], x['cam']['shot']))
if not px:
    print('no common frames')
    sys.exit()
s = sorted(px)
top = max(where)
print(f"{a['video']} {'port' if a['port'] else 'land'}: aim max {s[-1]:.1f} px (t {top[1]:.2f}, {top[2]}), p95 {s[int(len(s) * 0.95)]:.1f}, place max {max(mm):.1f} mm, frames with another shot {shots}")
