#!/usr/bin/env python3
"""shotdiff.py <film dir> [port]: the release commit's shot list against HEAD's (cuts moved, kinds or subjects changed, duration)
(port: the 9:16 lists, rel-port.json and head-port.json, with the script's `@shot port …` cuts: PORT_SHOT)"""
import json, sys
D = sys.argv[1]
X = '-port' if len(sys.argv) > 2 and sys.argv[2] == 'port' else ''
a, b = json.load(open(D + f'/rel{X}.json')), json.load(open(D + f'/head{X}.json'))
out = [f"{a['id']}{' 9:16' if X else ''}: duration {a['dur']:.2f} -> {b['dur']:.2f} s; shots {len(a['shots'])} -> {len(b['shots'])}"]
sa = [(round(s['t0'], 2), s['kind'], s['subject']) for s in a['shots']]
sb = [(round(s['t0'], 2), s['kind'], s['subject']) for s in b['shots']]
for s in sa:
    if s not in sb:
        near = min(sb, key=lambda x: abs(x[0] - s[0]))
        out.append(f"  release {s[0]:6.2f} {s[1]} {s[2]}  ->  HEAD nearest {near[0]:6.2f} {near[1]} {near[2]}")
for s in sb:
    if s not in sa and not any(abs(s[0] - x[0]) < 0.05 for x in sa):
        out.append(f"  HEAD only {s[0]:6.2f} {s[1]} {s[2]}")
ea = {(round(e['t'], 2), e['text']) for e in a['events']}
eb = {(round(e['t'], 2), e['text']) for e in b['events']}
for e in sorted(ea - eb): out.append(f"  event at release only: {e[0]:.2f} {e[1]}")
for e in sorted(eb - ea): out.append(f"  event at HEAD only: {e[0]:.2f} {e[1]}")
print('\n'.join(out))
