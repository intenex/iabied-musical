#!/usr/bin/env python3
"""mv-kit2: list each panel ground's fades (vis in (0,1)) and its held hand-off dips (vis 1, every line < DIP).
usage: kit2-events.py scan/<video>-L.jsonl [--all]"""
import json, sys
from collections import defaultdict

PANEL = {'printout', 'washi', 'washiNight', 'bandRed', 'bandInk', 'bandGold', 'bandBlue', 'print', 'intertitle', 'singalong',
         'neon', 'neonGold', 'enamel', 'stitchRed', 'stitchInk', 'goldwork', 'sampler'}
DIP = 0.6
rows = [json.loads(l) for l in open(sys.argv[1]) if l.startswith('{')]
by_t = defaultdict(list)
for r in rows:
    by_t[round(r['t'] * 30)].append(r)
events = []  # (frame, kind, theme, detail)
for f in sorted(by_t):
    for r in by_t[f]:
        th = r['th']
        if th not in PANEL and '--all' not in sys.argv:
            continue
        v = r['vis']
        mx = max([a for _, a in r['d']] + [0])
        if 0 < v < 0.999:
            events.append((f, 'fade', th, f"vis {v:.2f} words {mx:.2f} lines {[i for i, _ in r['d']]}"))
        elif v >= 0.999 and r['d'] and mx < DIP and not r['b']:
            events.append((f, 'dip', th, f"words {[a for _, a in r['d']]} lines {[i for i, _ in r['d']]}"))
# cluster consecutive frames of one kind+theme
out = []
for e in events:
    if out and out[-1]['kind'] == e[1] and out[-1]['th'] == e[2] and e[0] - out[-1]['f1'] <= 1:
        out[-1]['f1'] = e[0]
        out[-1]['n'] += 1
    else:
        out.append({'f0': e[0], 'f1': e[0], 'kind': e[1], 'th': e[2], 'n': 1, 'first': e[3]})
for o in out:
    print(f"{o['f0']/30:8.3f}-{o['f1']/30:8.3f} {o['kind']:5s} {o['th']:10s} n={o['n']:2d}  {o['first']}")
