# angleplot.py <out.png> <title> <t0> <t1> <a.json> [<b.json>]: the look's, head's, shoulders' and hips' yaw (deg) and the torso's lean
import sys, json, math
from PIL import Image, ImageDraw
out, title, t0, t1, files = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5:]
def yaw(v): return math.degrees(math.atan2(v[0], v[2]))
def unwrap(a):
    o=[a[0]]
    for x in a[1:]:
        while x - o[-1] > 180: x -= 360
        while x - o[-1] < -180: x += 360
        o.append(x)
    return o
def series(f):
    rows=[r for r in json.load(open(f)) if t0 <= r['t'] <= t1]
    T=[r['t'] for r in rows]
    look=[]; head=[]; sh=[]; hip=[]; lean=[]
    for r in rows:
        j=r['j']; hw=r['hw']; fw=r['fw']
        lk=r.get('look') or fw
        look.append(yaw([lk[0]-hw[0],0,lk[2]-hw[2]]))
        head.append(yaw([fw[0]-hw[0],0,fw[2]-hw[2]]))
        a=j['upperL']; b=j['upperR']; d=[a[0]-b[0],0,a[2]-b[2]]; sh.append(yaw([-d[2],0,d[0]]))
        a=j['thighL']; b=j['thighR']; d=[a[0]-b[0],0,a[2]-b[2]]; hip.append(yaw([-d[2],0,d[0]]))
        lean.append(math.degrees(r.get('lean') or 0))
    return T, {'look':unwrap(look),'head':unwrap(head),'shoulders':unwrap(sh),'hips':unwrap(hip)}, lean
S=[series(f) for f in files]
W,H=1600,820
im=Image.new('RGB',(W,H),(250,250,250)); d=ImageDraw.Draw(im)
cols={'look':(30,30,30),'head':(200,40,40),'shoulders':(40,120,200),'hips':(150,90,20)}
def panel(top,h,getv,label,keys):
    vals=[v for s in S for k in keys for v in getv(s,k)]
    lo,hi=min(vals),max(vals); 
    if hi-lo<1e-6: hi=lo+1
    d.rectangle([60,top,W-20,top+h],outline=(180,180,180)); d.text((64,top+2),label,fill=(0,0,0))
    for si,s in enumerate(S):
        T=s[0]
        for k in keys:
            v=getv(s,k)
            pts=[(60+(t-t0)/(t1-t0)*(W-80), top+h-5-(x-lo)/(hi-lo)*(h-20)) for t,x in zip(T,v)]
            c=cols.get(k,(0,0,0))
            if si==0 and len(S)>1: c=tuple(int(x*0.35+255*0.65) for x in c)
            d.line(pts,fill=c,width=2 if (si==len(S)-1) else 1)
    for tt in [round(t0+i*0.1,1) for i in range(int((t1-t0)/0.1)+1)]:
        x=60+(tt-t0)/(t1-t0)*(W-80); d.line([(x,top+h),(x,top+h+4)],fill=(0,0,0))
        if abs(tt*2-round(tt*2))<1e-6: d.text((x-8,top+h+5),f'{tt:.1f}',fill=(0,0,0))
panel(40,480,lambda s,k:s[1][k],'yaw (deg): look black, head red, shoulders blue, hips brown',['look','head','shoulders','hips'])
panel(560,220,lambda s,k:s[2],'torso lean (deg)',['lean'])
d.text((60,10),title+('   pale: before, strong: after' if len(S)>1 else ''),fill=(0,0,0))
im.save(out); print(out)
