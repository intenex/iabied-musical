# followangles.py <follow.json> [step]: each follow-through bone's turn (deg) per frame, its largest frame-to-frame change and its peak
import json,sys
rows=json.load(open(sys.argv[1])); st=int(sys.argv[2]) if len(sys.argv)>2 else 2
keys=sorted({k for r in rows for k in r if ':' in k and not k.startswith('dbg') and not k.endswith(':head') and k.split(':')[0].islower()})
print('t     '+' '.join(k.split(':')[1][:6].rjust(6) for k in keys))
for r in rows[::st]: print(f"{r['t']:.2f}  "+' '.join(f"{r[k]['deg']:6.2f}" if k in r else '     -' for k in keys))
import math
def ang(a,b):
    # angle between two turn vectors (deg*axis)
    va=[a['deg']*c for c in a['ax']]; vb=[b['deg']*c for c in b['ax']]
    return math.sqrt(sum((va[i]-vb[i])**2 for i in range(3)))
print('max/frame '+' '.join(f"{max([ang(rows[i][k],rows[i+1][k]) for i in range(len(rows)-1) if k in rows[i] and k in rows[i+1]] or [0]):6.2f}" for k in keys))
print('max      '+' '.join(f"{max([r[k]['deg'] for r in rows if k in r] or [0]):6.2f}" for k in keys))
