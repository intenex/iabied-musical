#!/usr/bin/env python3
"""A film's collision candidates as a triage table, from the probe's two runs (tools/mvqa/collideall.sh).

  python3 tools/mvqa/collide_md.py <video id> [--dir out/collide] [--verdicts verdicts.json] > docs/progress/mv/sweep7/collide/NN.md

Merges the 16:9 and 9:16 runs (the same two things crossing at overlapping times are one row), ranks by depth in px,
and lists the probe's blind spots. --verdicts is {"<row key or time>": "verdict text"} to fill the verdict column
after looking (the key is the row's start time as printed, e.g. "38.60").
"""
import json, os, sys, re

args = sys.argv[1:]
vid = args[0]
d = 'out/collide'
verd = {}
if '--dir' in args: d = args[args.index('--dir') + 1]
if '--verdicts' in args: verd = json.load(open(args[args.index('--verdicts') + 1]))
TOP = 40

runs = {}
for tag in ('16x9', '9x16'):
    f = os.path.join(d, f'{vid}-{tag}.json')
    if os.path.exists(f): runs[tag] = json.load(open(f))

def strip(p): return re.sub(r'\d+$', '', p)
rows = []
for tag, j in runs.items():
    for iv in j['intervals']:
        if iv['cls'] not in ('report', 'persistent'): continue
        k = (iv['a'], iv['b'], strip(iv['pathA']), strip(iv['pathB']))
        m = next((r for r in rows if r['k'] == k and iv['t0'] <= r['t1'] + 0.2 and iv['t1'] >= r['t0'] - 0.2), None)
        if not m:
            m = {'kind': iv['cls'], 'k': k, 't0': iv['t0'], 't1': iv['t1'], 'a': iv['a'], 'b': iv['b'], 'sec': iv['sec'], 'px': {}, 'worst': {}, 'at': {}, 'rel': 0, 'cut': 0, 'paths': (iv['pathA'], iv['pathB'])}
            rows.append(m)
        m['t0'] = min(m['t0'], iv['t0']); m['t1'] = max(m['t1'], iv['t1'])
        if iv['depthPx'] > m['px'].get(tag, -1):
            m['px'][tag] = iv['depthPx']; m['worst'][tag] = iv['worst']
            b = iv.get('box')
            m['at'][tag] = f"{round((b[0]+b[2])*50)}%,{round((b[1]+b[3])*50)}%" if b else '-'
        m['rel'] = max(m['rel'], iv['rel']); m['cut'] = max(m['cut'], iv['cutPx'])
rows.sort(key=lambda r: (r['kind'] == 'persistent', -max(r['px'].values())))

def short(s): return s.replace('|', '/')[:90]
title = vid
print(f'# Collision candidates: {vid}\n')
print(f'From `tools/mvqa/collide.mts` (sweep 7). Runs: ' + ', '.join(f"{t} ({j['meta']['frames']} frames at {j['meta']['fps']} fps, {sum(1 for i in j['intervals'] if i['cls']=='report')} reported)" for t, j in runs.items()) + '.')
print('Depth is how far one thing goes through the other at the worst frame (release px at the contact; the shallower side, so a lower bound); "worst" is that frame; "at" is where on screen (x%, y% from top left). Re-run one: `npx tsx tools/mvqa/collide.mts --video ' + vid + ' --base http://127.0.0.1:<port> --from <t0-1> --to <t1+1> [--w 1080 --h 1920] --png <dir>` (marked frames). See docs/progress/mv/sweep7/probe.md.\n')
print('| # | time (s) | worst (16:9 / 9:16) | objects (a ⟂ b; @ = the code that added it) | depth px 16:9 / 9:16 | at | verdict |')
print('|---|---|---|---|---|---|---|')
for i, r in enumerate(rows[:TOP]):
    px = ' / '.join(f"{r['px'][t]:.0f}" if t in r['px'] else '–' for t in ('16x9', '9x16'))
    wt = ' / '.join(f"{r['worst'][t]:.2f}" if t in r['worst'] else '–' for t in ('16x9', '9x16'))
    at = ' / '.join(r['at'].get(t, '–') for t in ('16x9', '9x16'))
    key = f"{r['t0']:.2f}"
    v = verd.get(key) or verd.get(str(i + 1)) or ('camera: check' if r['a'].startswith('(camera)') else 'whole section (assembly/joint?): check once' if r['kind'] == 'persistent' else ('shallow and long: contact? check' if r['rel'] < 0.03 and r['t1'] - r['t0'] > 2 else 'check'))
    print(f"| {i+1} | {r['t0']:.2f}–{r['t1']:.2f} | {wt} | `{short(r['a'])}` ⟂ `{short(r['b'])}` [{r['sec']}] | {px} | {at} | {v} |")
if len(rows) > TOP: print(f'\n…and {len(rows) - TOP} shallower rows (see out/collide/{vid}-*.txt).')
if not rows: print('| – | – | – | nothing reported | – | – | – |')
uns = {}
for j in runs.values():
    for p, why in j.get('unseen', {}).items(): uns.setdefault(why, set()).add(p)
if uns:
    print('\n## What the probe can\'t see here (check by eye where these come near something)\n')
    for why, ps in sorted(uns.items(), key=lambda x: -len(x[1])):
        ps = sorted(ps)
        print(f"- {why}: {len(ps)} (" + ', '.join(f'`{p}`' for p in ps[:6]) + (', …' if len(ps) > 6 else '') + ')')
