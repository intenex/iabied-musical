"""Do June and Felix make the same move twice? Finds hands that travel the same path in two places, across all scenes.

    for f in 05 07 12; do out/figure/living $f out/capture/living/$f.bin; done     # show/figure/living.cpp
    ~/.venvs/iabied-capture/bin/python tools/capture/again.py out/capture/living

Compares every three seconds of both hands, seen from the chest, with every other three seconds. A pair at the SAME second
of two scenes means the choreography runs on a clock: look at REST_BEATS in src/cinema/look/toy/perform.ts. Pairs at
different seconds are the same kind of gesture (VARY in gestures.ts), or a walk.
"""
import sys
from collections import Counter
from pathlib import Path

import numpy as np

RATE, WINDOW, STEP = 30, 90, 5
MOVES = 18  # mm: hands stiller than this are at rest
ALIKE = .93

files = sorted(Path(sys.argv[1]).glob('*.bin'))
for j, who in enumerate(('JUNE', 'FELIX')):
    paths, marks = [], []
    for file in files:
        d = np.fromfile(file, '<f4').reshape(-1, 2, 59)[:, j]
        chest, place = d[:, 13:22].reshape(-1, 3, 3), d[:, 22:25]
        hands = np.concatenate([np.einsum('nij,nj->ni', chest, d[:, k:k+3]-place) for k in (25, 28)], 1)
        for s in range(0, len(d)-WINDOW, STEP):
            if not (d[s:s+WINDOW, 0] > 0).all():
                continue
            x = hands[s:s+WINDOW:3]
            path = x-x.mean(0)
            size = np.sqrt((path**2).sum(1).mean())
            if size >= MOVES:
                paths.append((path/np.linalg.norm(path)).ravel())
                marks.append((file.stem, s/RATE, size, x.mean(0)))
    if not paths:
        continue
    paths = np.array(paths, 'f4')
    ids = np.array([m[0] for m in marks])
    t = np.array([m[1] for m in marks])
    spot = np.array([m[3] for m in marks])
    r = paths@paths.T
    r[(ids[:, None] == ids[None]) & (abs(t[:, None]-t[None]) < 4)] = -1
    a, b = np.where(np.triu(r > ALIKE, 1))
    near = np.linalg.norm(spot[a]-spot[b], axis=1) < 60
    a, b = a[near], b[near]
    count, best = Counter(), {}
    for p, q in zip(a, b):
        key = ids[p], ids[q], round(t[q]-t[p])
        count[key] += 1
        if key not in best or r[p, q] > best[key][0]:
            best[key] = r[p, q], t[p], t[q], marks[p][2]
    clock = sum(n for (x, y, lag), n in count.items() if x != y and lag == 0)
    print(f'{who}: {len(marks)} moving windows, {len(count)} pairs of places alike, {clock} windows alike at the same second')
    for key, n in count.most_common(12):
        c, p, q, size = best[key]
        print(f'  {key[0]:17}{p:6.1f} s   {key[1]:17}{q:6.1f} s   {n:3} windows, r {c:.3f}, {size:.0f} mm')
