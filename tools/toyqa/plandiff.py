import json,sys,math
A=json.load(open(sys.argv[1])); B=json.load(open(sys.argv[2]))
tot=0
for k in A:
    if k not in B: print(k,'missing in B'); continue
    a,b=A[k],B[k]
    la=[l for l in a['logs']]; lb=[l for l in b['logs']]
    sa,sb=set(la),set(lb)
    dl=[l for l in la if l not in sb]+['B: '+l for l in lb if l not in sa]
    dc=[]
    for x,y in zip(a['cams'],b['cams']):
        dp=math.dist(x['pos'],y['pos']); dq=1-abs(sum(p*q for p,q in zip(x['quat'],y['quat'])))
        if dp>1e-4 or dq>1e-7 or abs(x['fov']-y['fov'])>1e-4: dc.append((x['t'],x['shot'],round(dp*100,2),round(math.degrees(2*math.acos(min(1,1-dq))),3),round(x['fov'],2),round(y['fov'],2)))
    tot+=len(dl)+len(dc)
    print(f"{k}: {len(a['cams'])} samples, {len(la)} plan lines; {len(dc)} camera differences, {len(dl)} plan-line differences")
    for d in dc[:12]: print('   cam', d)
    for l in dl[:12]: print('   plan', l[:300])
print('TOTAL differences', tot)
