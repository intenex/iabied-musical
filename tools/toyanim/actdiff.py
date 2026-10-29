#!/usr/bin/env python3
"""Two acting plans (tools/toyanim/actplan.mts) of the same films: per film and actor, each list's events compared in order:
the time fields (t, t0, t1, tS, tH, end, sS) by how far they moved, everything else (kinds, hands, signs, sizes, words) must
match; prints IDENTICAL, or MOVED with the largest move per list, or the lists whose choices differ (anim-r1, 2026-10-30).

    python3 tools/toyanim/actdiff.py <A.json> <B.json> [--show 5]
"""
import argparse, json
ap = argparse.ArgumentParser(); ap.add_argument('a'); ap.add_argument('b'); ap.add_argument('--show', type=int, default=5)
A = ap.parse_args()
pa = json.load(open(A.a))['plans']; pb = json.load(open(A.b))['plans']
TIME = {'t', 't0', 't1', 'tS', 'tH', 'end', 'sS'}
def split(x):
    """an event's time fields and the rest (recursively for strokes and pulses)"""
    if isinstance(x, dict):
        tm, rest = {}, {}
        for k, v in x.items():
            if k in TIME and isinstance(v, (int, float)): tm[k] = v
            elif isinstance(v, (list, dict)):
                st = [split(e) for e in v] if isinstance(v, list) else [split(v)]
                tm[k] = [s[0] for s in st]; rest[k] = [s[1] for s in st]
            else: rest[k] = v
        return tm, rest
    if isinstance(x, (int, float)): return {'v': x}, {}
    return {}, x
def tmax(ta, tb):
    m = 0.0
    if isinstance(ta, dict):
        for k in ta:
            if isinstance(ta[k], (int, float)) and isinstance(tb.get(k), (int, float)): m = max(m, abs(ta[k] - tb[k]))
            elif isinstance(ta[k], list): m = max([m] + [tmax(x, y) for x, y in zip(ta[k], tb.get(k, []))])
    return m
def close(ra, rb):
    if isinstance(ra, float) or isinstance(rb, float):
        return isinstance(ra, (int, float)) and isinstance(rb, (int, float)) and abs(ra - rb) < 1e-9
    if isinstance(ra, dict) and isinstance(rb, dict):
        return ra.keys() == rb.keys() and all(close(ra[k], rb[k]) for k in ra)
    if isinstance(ra, list) and isinstance(rb, list):
        return len(ra) == len(rb) and all(close(x, y) for x, y in zip(ra, rb))
    return ra == rb
tot = {'identical': 0, 'moved': 0, 'changed': 0}
for film in pa:
    for actor in pa[film]:
        A1, B1 = pa[film][actor], pb[film].get(actor, {})
        lines = []
        state = 'identical'
        for key in A1:
            la, lb = A1[key], B1.get(key, [])
            if not isinstance(la, list): continue
            if len(la) != len(lb):
                state = 'changed'; lines.append(f'    {key}: {len(la)} -> {len(lb)} events'); continue
            sa = [split(e) for e in la]; sb = [split(e) for e in lb]
            bad = [i for i, (x, y) in enumerate(zip(sa, sb)) if not close(x[1], y[1])]
            mv = max([tmax(x[0], y[0]) for x, y in zip(sa, sb)] + [0.0])
            if bad:
                state = 'changed'; lines.append(f'    {key}: {len(bad)} of {len(la)} differ beyond time, e.g. #{bad[0]}: {json.dumps(la[bad[0]])[:160]} | {json.dumps(lb[bad[0]])[:160]}')
            elif mv > 1e-9:
                if state == 'identical': state = 'moved'
                n = sum(1 for x, y in zip(sa, sb) if tmax(x[0], y[0]) > 1e-9)
                lines.append(f'    {key}: {n} of {len(la)} moved, at most {mv:.3f} s')
        tot[state] += 1
        print(f'{film:24s} {actor:6s} {state.upper()}')
        for l in lines[:A.show]: print(l)
print(f"\n{tot['identical']} identical, {tot['moved']} only moved in time, {tot['changed']} with other changes")
