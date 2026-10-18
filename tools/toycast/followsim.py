# followsim.py <follow.json> <id:name> hz:zeta ...: a follow-through mass's lag (mm) by ODE over its logged world places (tools/toycast/follow.mts), for
# trying springs offline (follow.ts LOCKS / CLOTH); the last column is the lag the look computed
import json,sys,math
rows=json.load(open(sys.argv[1])); key='dbg:'+sys.argv[2]
specs=[tuple(map(float,s.split(':'))) for s in sys.argv[3:]]
R=[r for r in rows if key in r]
t=[r['t'] for r in R]; x=[r[key]['x'] for r in R]; n=len(t); dt=1/30
sub=lambda a,b:[a[i]-b[i] for i in range(3)]
nrm=lambda a:math.sqrt(sum(c*c for c in a))
v=[[ (x[min(i+1,n-1)][k]-x[max(i-1,0)][k])/((min(i+1,n-1)-max(i-1,0))*dt) for k in range(3)] for i in range(n)]
a=[[ (v[min(i+1,n-1)][k]-v[max(i-1,0)][k])/((min(i+1,n-1)-max(i-1,0))*dt) for k in range(3)] for i in range(n)]
res=[]
for hz,z in specs:
    w=2*math.pi*hz; d=[0,0,0]; dv=[0,0,0]; out=[]; S=20; h=dt/S
    for i in range(n):
        out.append(nrm(d)*1000)
        if i+1<n:
            for k in range(S):
                aa=[a[i][c]+(a[i+1][c]-a[i][c])*k/S for c in range(3)]
                acc=[-aa[c]-2*z*w*dv[c]-w*w*d[c] for c in range(3)]
                dv=[dv[c]+acc[c]*h for c in range(3)]; d=[d[c]+dv[c]*h for c in range(3)]
    res.append(out)
print('t     |v|m/s  |a|m/s2 ' + ' '.join(f'{h}/{z}'.rjust(8) for h,z in specs) + '  logged')
for i in range(0,n,int(sys.argv[-1]) if False else 2):
    print(f"{t[i]:.2f} {nrm(v[i]):6.2f} {nrm(a[i]):7.2f}  "+' '.join(f'{r[i]:8.1f}' for r in res)+f"  {R[i][key]['d']:7.1f}")
