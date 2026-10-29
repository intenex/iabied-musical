#!/usr/bin/env python3
# python3 tools/toyface/lipsdiff.py <a.json> <b.json> [top] [channels]   (pixar-lips, 2026-10-29)
# Two lipstrace.mts dumps compared frame by frame: per channel, the frames that differ (by over 1e-5), the largest difference
# and where; then the `top` largest differences (film, speaker, time, channel, a -> b). "IDENTICAL" when nothing differs.
# `channels`: a comma list to report only those.
import json, sys
a = json.load(open(sys.argv[1]))
b = json.load(open(sys.argv[2]))
top = int(sys.argv[3]) if len(sys.argv) > 3 else 15
only = set(sys.argv[4].split(',')) if len(sys.argv) > 4 else None
per = {}
rows = []
nf = 0
for film in sorted(set(a) | set(b)):
    for spk in sorted(set(a.get(film, {})) | set(b.get(film, {}))):
        ra = {f: o for f, o in a.get(film, {}).get(spk, [])}
        rb = {f: o for f, o in b.get(film, {}).get(spk, [])}
        for f in sorted(set(ra) | set(rb)):
            nf += 1
            oa, ob = ra.get(f, {}), rb.get(f, {})
            for c in set(oa) | set(ob):
                if only and c not in only:
                    continue
                d = ob.get(c, 0) - oa.get(c, 0)
                if abs(d) > 1e-5:
                    p = per.setdefault(c, [0, 0.0, ''])
                    p[0] += 1
                    if abs(d) > p[1]:
                        p[1] = abs(d)
                        p[2] = f'{film} {spk} {f / 30:.3f}'
                    rows.append((abs(d), film, spk, f / 30, c, oa.get(c, 0), ob.get(c, 0)))
if not per:
    print(f'IDENTICAL ({nf} frames)')
    sys.exit(0)
print(f'{nf} frames; channels that differ (frames, largest, where):')
for c, (n, m, w) in sorted(per.items(), key=lambda x: -x[1][0]):
    print(f'  {c:20s} {n:6d}  {m:.3f}  {w}')
rows.sort(key=lambda r: -r[0])
print('largest:')
for r in rows[:top]:
    print(f'  {r[1]} {r[2]} {r[3]:.3f} {r[4]} {r[5]:.3f} -> {r[6]:.3f}')
