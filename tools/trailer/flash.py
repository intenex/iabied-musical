"""Find cuts, short shots and one-frame flashes in a video: python flash.py video.mp4 [timeline.json] [from] [to]"""
import json, subprocess, sys
import numpy as np
v = sys.argv[1]
tl = json.load(open(sys.argv[2])) if len(sys.argv) > 2 and sys.argv[2] != '-' else None
t0 = float(sys.argv[3]) if len(sys.argv) > 3 else 0
t1 = float(sys.argv[4]) if len(sys.argv) > 4 else 1e9
w, h = 96, 96
cmd = ['ffmpeg', '-v', 'error', '-ss', str(t0), '-i', v] + (['-t', str(t1 - t0)] if t1 < 1e8 else []) + ['-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-']
raw = subprocess.run(cmd, capture_output=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32)
n = len(F)
# histogram-ish + pixel diff: mean abs diff of 8x8 block means (robust to grain)
B = F.reshape(n, 12, 8, 12, 8).mean((2, 4))
d = np.abs(np.diff(B, axis=0)).mean((1, 2))
med = np.median(d)
cut = np.where(d > max(12, 6 * med))[0] + 1  # frame index that starts a new picture
bounds = [s['start'] for s in tl['shots']] if tl else []
names = [s['id'] for s in tl['shots']] if tl else []
def shot_of(t):
    if not bounds: return ''
    k = max(i for i, b in enumerate(bounds) if b <= t + 0.02)
    return f"{names[k]}+{t - bounds[k]:.2f}"
print(f'{n} frames, median diff {med:.2f}')
prev = None
for c in cut:
    t = t0 + c / 30
    near = min((abs(t - b) for b in bounds), default=9)
    tag = 'boundary' if near < 0.05 else 'INSIDE'
    gap = (c - prev) / 30 if prev is not None else None
    print(f"  cut {t:8.3f}  d={d[c-1]:6.1f}  {tag:8s} {shot_of(t):18s} {'' if gap is None else f'after {gap:.2f}s'}")
    prev = c
# one-frame flashes: frame i far from both neighbours while the neighbours match
for i in range(1, n - 1):
    a, b, c2 = B[i - 1], B[i], B[i + 1]
    dab = np.abs(b - a).mean(); dbc = np.abs(c2 - b).mean(); dac = np.abs(c2 - a).mean()
    if dab > 10 and dbc > 10 and dac < 0.4 * min(dab, dbc):
        print(f"  FLASH frame at {t0 + i / 30:8.3f} ({shot_of(t0 + i / 30)}) d={dab:.1f}/{dbc:.1f} neighbours {dac:.1f}")
