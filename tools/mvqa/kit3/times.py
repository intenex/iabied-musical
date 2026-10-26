#!/usr/bin/env python3
"""mv-kit3: frame times for a film's check moments (windows.json). usage: times.py <video> <L|P> [u|w|h ...]
'u' times snap to the lead line on screen at that time (its first word + SNAP s), and keep the time itself;
'w' times as given; 'h' windows every 30 fps frame. Prints comma-separated times (exact 30 fps frames)."""
import json, os, sys
H = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(H, '..', '..', '..'))
SNAP = 0.15
DIRS = {'easy-3d': '01-easy-call', 'andyet-3d': '02-and-yet', 'grown-3d': '03-grown-not-crafted', 'gohard-3d': '04-go-hard',
        'icecream-3d': '05-ice-cream', 'nest-3d': '06-correct-nest', 'hopes-3d': '07-hopes-and-copes', 'stick-3d': '08-point-a-stick',
        'quiz-3d': '09-could-a-superintelligence-do-that', 'sixteen-3d': '10-sixteen-hours', 'mini-3d': '11-sable-mini',
        'world-3d': '12-the-world-doesnt-end-when-you-die', 'try-3d': '13-first-try', 'pc-3d': '14-prompt-critical',
        'gold-3d': '15-lead-into-gold', 'alarm-3d': '16-i-dont-want-to-be-alarmist', 'ladder-3d': '17-ladder-in-the-dark',
        'shut-3d': '18-shut-it-down', 'life-3d': '19-where-theres-life'}
W = json.load(open(os.path.join(H, 'windows.json')))
v, asp = sys.argv[1], sys.argv[2]
kinds = sys.argv[3:] or ['u', 'w', 'h']
lines = [l for l in json.load(open(os.path.join(ROOT, 'songs', DIRS[v], 'timing.json')))['lines'] if l.get('detected') is not False and l['words'] and l.get('voice') != 'backing']
fr = set()
q = lambda t: round(t * 30)
for k in kinds:
    for item in W[v].get(k, []):
        if asp not in item[-2]: continue
        if k == 'h':
            for f in range(q(item[0]), q(item[1]) + 1): fr.add(f)
            continue
        t = item[0]
        fr.add(q(t))
        if k == 'u':
            on = [l for l in lines if l['words'][0]['t0'] - 0.4 <= t <= l['words'][-1]['t1'] + 0.7]
            if on: fr.add(q(on[-1]['words'][0]['t0'] + SNAP))
print(','.join(f'{f/30:.4f}' for f in sorted(fr)))
