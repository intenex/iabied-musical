import json,sys,os
# strobetab.py <dir> [films...]: strobe issues per film (aspect, owner.part, time span, worst px)
D=sys.argv[1]
films=sys.argv[2:] or sorted(x for x in os.listdir(D) if os.path.isdir(os.path.join(D,x)))
for v in films:
    f=f'{D}/{v}/{v}-qa.json'
    if not os.path.exists(f): print('==',v,'MISSING'); continue
    d=json.load(open(f))
    iss=[i for i in d['issues'] if i['kind']=='strobe']
    by={}
    for i in iss: by.setdefault(i['b'],[]).append(i)
    print('==',v,len(iss),'strobe issues', ', '.join(f"{a}: {len(l)}, worst {max(x['worst']['depth'] for x in l):.1f} px" for a,l in sorted(by.items())))
    for i in sorted(iss,key=lambda i:-i['worst']['depth'])[:int(os.environ.get('TOP','12'))]:
        w=i['worst']
        print(f"  {i['b']:4s} {i['t0']:6.2f}-{i['t1']:6.2f} n{i['n']:3d} {i['a']:28s} {w['depth']:5.1f}px @{w['t']}  {i.get('crop','').split('/')[-1]}")
