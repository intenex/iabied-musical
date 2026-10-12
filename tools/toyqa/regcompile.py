#!/usr/bin/env python3
"""regcompile.py <sweep dir>...: per film, the shot list's diff, the pair scores over 3 (and the highest), and the QA items at HEAD
beyond the informational kinds (cut-jump, overspeed, cam-overspeed) and the portrait occluders (the director's)"""
import json, os, sys, glob, re
SKIP = {'cut-jump', 'overspeed', 'cam-overspeed'}
for D in sys.argv[1:]:
    for F in sorted(glob.glob(f'{D}/book-*')):
        if not os.path.isdir(F): continue
        v = os.path.basename(F)
        sd = open(f'{F}/shotdiff.txt').read().strip().split('\n') if os.path.exists(f'{F}/shotdiff.txt') else ['?']
        rd = open(f'{F}/regdiff.txt').read().strip().split('\n') if os.path.exists(f'{F}/regdiff.txt') else []
        hi = []
        for line in rd:
            asp = line.split()[1]
            for tok in line.split()[2:]:
                t, sc = tok.split(':'); a = float(sc.split('/')[0])
                if a > 3: hi.append((a, asp, t))
        hi.sort(reverse=True)
        items = []
        for sub, port in ((v, False), (v + '-port', True)):
            f = f'{F}/qa/{sub}/{v}-qa.json'
            if not os.path.exists(f): continue
            for i in json.load(open(f))['issues']:
                k = i['kind']
                if k in SKIP or k == 'occluder': continue
                if port and k in ('jump', 'cam-jump', 'strobe', 'snap', 'skin-through', 'cloth-through', 'face-away', 'iris-hidden'): continue
                d = i['worst']['depth']
                amt = f"{d:.1f}px" if k in ('strobe', 'snap') else (f"{d*100:.0f}%" if k in ('foreground', 'other-in-single', 'face-hidden', 'lens-near', 'iris-hidden', 'edge-prop') else (f"{(d*180/3.14159+90):.0f}deg" if k == 'face-away' else f"{d*100:.1f}cm"))
                items.append(f"{k} {i['a']} | {i['b']} {i['t0']}-{i['t1']} {amt}{' (port scan)' if port else ''}")
        items = sorted(set(items))
        print(f"== {v}: {sd[0].split(': ',1)[-1]}; {len(sd)-1} shot-list diff lines")
        print(f"   pairs over 3: {', '.join(f'{t} {asp} {a:.1f}' for a, asp, t in hi[:6]) or 'none'}")
        for it in items: print('   ' + it)
