# usage: python3 -I tools/toycam/probecmp.py <out of probepair.sh> -> per film, time and actor: how far the head, face point, look
# target and hands moved (cm), release A against pinned B, and the scripted events in the 1.5 s before each time
import json, os, sys, math
d = sys.argv[1]
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def rd(f):
    out = {}
    if not os.path.exists(f): return out
    for l in open(f):
        l = l.strip()
        if l.startswith('{'):
            r = json.loads(l); out[(round(r['t'], 3), r['id'])] = r
    return out
def dist(a, b): return math.dist(a, b) * 100 if a and b else float('nan')
for f in sorted(os.listdir(d)):
    if not f.endswith('-A.jsonl'): continue
    v = f[:-8]
    A, B = rd(os.path.join(d, f)), rd(os.path.join(d, v + '-B.jsonl'))
    tm = json.load(open(f'{R}/public/show/timing/book-{v}.json'))
    for (t, id_) in sorted(A):
        a, b = A[(t, id_)], B.get((t, id_))
        if not b: continue
        lk = 'same' if a['look'] == b['look'] else (f"{dist(a['look'], b['look']):.0f}cm" if a['look'] and b['look'] else f"{'none' if not a['look'] else 'set'}->{'none' if not b['look'] else 'set'}")
        print(f"{v} {t:.2f} {id_:6s} head {dist(a['hw'], b['hw']):4.1f}  face {dist(a['fw'], b['fw']):4.1f}  look {lk:>8s}  handR {dist(a['hR'], b['hR']):4.1f}  handL {dist(a['hL'], b['hL']):4.1f}")
    ts = sorted({t for t, _ in A})
    for t in ts:
        ev = [f"{e['t']:.2f} {e['text'][:40]}" for e in tm['events'] if e['kind'] in ('do', 'shot') and t - 1.5 <= e['t'] <= t + 0.05]
        print(f"   {v} {t:.2f} events: {'; '.join(ev) or '-'}")
