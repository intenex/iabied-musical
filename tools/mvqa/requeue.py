#!/usr/bin/env python3
# Point every not-yet-started line of out/queue/rolling.txt at a sha.  python3 out/queue/requeue.py <sha>
import os,sys
os.chdir(os.path.expanduser('~/code/iabied-musical'))
sh=sys.argv[1]; p='out/queue/rolling.txt'
L=open(p).read().splitlines()
started={int(f.split('-')[0]) for f in os.listdir('out/queue/rolling.state') if f[0].isdigit()}
out=[]
for i,l in enumerate(L,1):
    if i in started: out.append(l); continue
    a=l.split(); old=a[1][:8]; a[1]=sh; out.append(' '.join(a))
    import shutil
    src=f'out/queue/ranges/{a[0]}-{old}.txt'; dst=f'out/queue/ranges/{a[0]}-{sh[:8]}.txt'
    if os.path.exists(src) and src!=dst: shutil.copy(src,dst)
open(p,'w').write('\n'.join(out)+'\n')
print('started',sorted(started),'; moved',len(L)-len(started),'lines to',sh[:9])
