import json,sys,os
# qasum5.py <out> <film>: every issue of finalqa5 (landscape run, portrait scan), one line each; cut-jump/overspeed left out
D,V=sys.argv[1:3]
for sub in [V, V+'-port']:
    f=f'{D}/{sub}/{V}-qa.json'
    if not os.path.exists(f): print(sub,'MISSING'); continue
    d=json.load(open(f))
    its=[i for i in d['issues'] if i['kind'] not in ('cut-jump','overspeed','cam-overspeed')]
    if sub.endswith('-port'): its=[i for i in its if i['kind'] not in ('jump','cam-jump','strobe','snap','skin-through','cloth-through','face-away')]
    print(f'== {sub}: {len(its)} issues')
    for i in its:
        w=i['worst']; u='px' if i['kind'] in ('strobe','snap') else 'cm'
        dv=w['depth'] if u=='px' else w['depth']*100
        print(f"  {i['kind']:14s} {i['a']} | {i['b']} {i['t0']}-{i['t1']} n{i['n']} {dv:.1f}{u} :: {w.get('note','')[:140]}")
