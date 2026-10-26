#!/usr/bin/env python3
"""Flash meter (photosensitivity check, from mv-04b 2026-10-25): per-frame relative luminance of the whole frame and its four quadrants (each 25% of the area),
frame-to-frame jumps, and flash counts in the Harding/WCAG sense (a flash = a pair of opposing luminance changes,
each >= DELTA of relative luminance, the darker state below 0.8), max flashes in any 1 s window.
Usage: python3 tools/mvqa/flashmeter.py clip.mp4 [t0 t1] [--fps 30] [--list]"""
import sys, subprocess, struct
argv = sys.argv[1:]
fps = float(argv[argv.index('--fps') + 1]) if '--fps' in argv else 30.0  # the clip's frame rate
args = [a for i, a in enumerate(argv) if not a.startswith('--') and not (i and argv[i - 1] == '--fps')]
path = args[0]; t0 = float(args[1]) if len(args) > 1 else 0.0; t1 = float(args[2]) if len(args) > 2 else None
LIST = '--list' in sys.argv
LUMA = '--luma' in sys.argv  # gamma luma (Y'/255) instead of linear relative luminance
DELTA = 0.10      # a transition: relative luminance changes by 10% (WCAG general flash)
JUMP_WARN = 0.06  # report frame-to-frame jumps of the whole frame over this
N = 8
cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-ss', str(t0)] + (['-to', str(t1)] if t1 else []) + ['-i', path, '-vf', f'scale={N}:{N}:flags=area,format=gray', '-f', 'rawvideo', '-']
raw = subprocess.run(cmd, capture_output=True).stdout
lin = [((v / 255) / 12.92) if v / 255 <= 0.04045 else (((v / 255) + 0.055) / 1.055) ** 2.4 for v in range(256)]
if LUMA: lin = [v / 255 for v in range(256)]; DELTA = 0.04; JUMP_WARN = 0.04
frames = [raw[i:i + N * N] for i in range(0, len(raw) - N * N + 1, N * N)]
def regions(fr):
    px = [lin[b] for b in fr]
    def avg(x0, x1, y0, y1):
        s = [px[y * N + x] for y in range(y0, y1) for x in range(x0, x1)]; return sum(s) / len(s)
    h = N // 2
    return [avg(0, N, 0, N), avg(0, h, 0, h), avg(h, N, 0, h), avg(0, h, h, N), avg(h, N, h, N), avg(h//2, h//2+h, h//2, h//2+h)]
R = [regions(f) for f in frames]
names = ['full', 'TL', 'TR', 'BL', 'BR', 'centre']
worst = []
for i in range(1, len(R)):
    d = R[i][0] - R[i - 1][0]
    dq = max(abs(R[i][k] - R[i - 1][k]) for k in range(1, 6))
    if abs(d) >= JUMP_WARN or dq >= DELTA: worst.append((t0 + i / fps, d, dq))
def flashes(sig):
    # transitions: from the last extreme, a move >= DELTA in the opposite direction (with darker < 0.8)
    ts = []; ext = sig[0]; dirn = 0
    for i, v in enumerate(sig):
        if dirn >= 0 and v > ext: ext = v if dirn == 1 or dirn == 0 and False else ext
        if dirn == 0:
            if abs(v - sig[0]) >= DELTA: dirn = 1 if v > sig[0] else -1; ext = v; ts.append(i)
            continue
        if (dirn == 1 and v > ext) or (dirn == -1 and v < ext): ext = v; continue
        if abs(v - ext) >= DELTA and min(v, ext) < 0.8: ts.append(i); dirn = -dirn; ext = v
    return ts  # indices of transitions; 2 transitions = 1 flash
out = []; RUNS = []; LIMIT = 3.0
for k in range(6):
    tr = flashes([r[k] for r in R]); best = 0; at = None
    for j in range(len(tr)):
        n = sum(1 for x in tr[j:] if x - tr[j] < fps)
        if n > best: best, at = n, tr[j]
    out.append((names[k], len(tr), best / 2, None if at is None else t0 + at / fps))
    if '--runs' in sys.argv:
        runs = []
        for j in range(len(tr)):
            n = sum(1 for x in tr[j:] if x - tr[j] < fps)
            if n / 2 > LIMIT:
                a = t0 + tr[j] / fps
                if runs and a - runs[-1][1] < 1.0: runs[-1][1] = a; runs[-1][2] = max(runs[-1][2], n / 2)
                else: runs.append([a, a, n / 2])
        RUNS.append((names[k], runs))
mx = max((abs(R[i][0] - R[i-1][0]) for i in range(1, len(R))), default=0)
mxq = max((max(abs(R[i][k] - R[i-1][k]) for k in range(1, 6)) for i in range(1, len(R))), default=0)
print(f'{path.split("/")[-1]} {t0}-{t1}: {len(R)} frames; max frame jump full {mx:.3f} / quadrant {mxq:.3f} (rel. luminance)')
for n, c, b, at in out: print(f'  {n:6s} transitions {c:3d}, most flashes in 1 s: {b:.1f}' + (f' (from {at:.2f})' if at is not None and b >= 1 else ''))
print(f'  jumps (|full| >= {JUMP_WARN} or quadrant >= {DELTA}): {len(worst)}')
if LIST:
    for t, d, dq in worst: print(f'    {t:7.2f}  full {d:+.3f}  quad {dq:.3f}')
for n, runs in RUNS:
    if runs: print(f'  {n:6s} over {LIMIT}/s: ' + ', '.join(f'{a:.2f}-{b+1:.2f} ({m:.1f})' for a, b, m in runs))
