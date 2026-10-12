import json,sys,os
# skintab.py <dir> [films...]: one line per skin-through issue (worst sample)
D=sys.argv[1]
films=sys.argv[2:] or sorted(x for x in os.listdir(D) if os.path.isdir(os.path.join(D,x)))
for v in films:
    f=f'{D}/{v}/{v}-qa.json'
    if not os.path.exists(f): print('==',v,'MISSING'); continue
    d=json.load(open(f))
    iss=[i for i in d['issues'] if i['kind']=='skin-through']
    seen=d.get('skinSeen',{})
    sv='; '.join(f"{a}: "+', '.join(f"{w} {'/'.join(str(x.get(k,0)) for k in ['back','three-quarters behind','side','front'])}" for w,x in s.items()) for a,s in seen.items())
    print('==',v,len(iss),'issues |',sv)
    for i in iss:
        w=i['worst']
        print(f"  {i['t0']:6.2f}-{i['t1']:6.2f} n{i['n']:3d} {i['a']:14s} {i['b']:14s} {w['depth']*100:5.1f}cm @{w['t']} {w['note'][:150]}  {i.get('crop','').split('/')[-1]}")
