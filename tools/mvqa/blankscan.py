#!/usr/bin/env python3
"""Whole-master blank-frame check: is any frame of these masters blank (far darker than both neighbours) or a one-frame stale copy?
  python3 tools/mvqa/blankscan.py <master.mp4> [more.mp4 ...]     exits 1 if any master has a BLANK frame; STALE only warns
Decodes each master to 64x36 gray (about half a minute for a 1080p film) and compares frames by their mean and difference.
  BLANK  a frame nearly black between two lit ones (a blank retry kept by a render: No. 02's 77.567 and 160.100, sweep 9)
  STALE  a frame identical to the last while both neighbours move a lot (a dropped frame or a stale copy)
A real cut to black isn't blank: it stays dark on the next frame. Prints one line per hit: path kind frame time mean prev next."""
import subprocess, sys

W, H = 64, 36
FS = W * H


def fps_of(path):
    s = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', path], text=True).strip().rstrip(',')
    x, y = s.split('/')
    return float(x) / float(y)


def scan(path):
    p = subprocess.Popen(['nice', '-n', '10', 'ffmpeg', '-v', 'error', '-hwaccel', 'videotoolbox', '-i', path, '-an', '-vf', f'scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
    data = p.stdout.read()
    if p.wait() != 0:
        raise SystemExit(f'{path}: ffmpeg failed')
    n = len(data) // FS
    if not n:
        raise SystemExit(f'{path}: no frames decoded')
    fps = fps_of(path)
    means = [0.0] * n
    diffs = [0.0] * n
    prev = None
    for i in range(n):
        f = data[i * FS:(i + 1) * FS]
        means[i] = sum(f) / FS
        if prev is not None:
            diffs[i] = 0.0 if f == prev else sum(abs(x - y) for x, y in zip(f[::3], prev[::3])) / len(f[::3])
        prev = f
    hits = []
    for i in range(1, n - 1):
        lo = min(means[i - 1], means[i + 1])
        if means[i] < 4 and lo > 12 and means[i] < 0.3 * lo:
            hits.append(('BLANK', i, i / fps, means[i], means[i - 1], means[i + 1]))
        if i > 2 and diffs[i] < 0.02 and diffs[i - 1] > 1.5 and diffs[i + 1] > 1.5:
            hits.append(('STALE', i, i / fps, diffs[i], diffs[i - 1], diffs[i + 1]))
    return n, hits


bad = 0
for path in sys.argv[1:]:
    n, hits = scan(path)
    for kind, i, t, v, a, b in hits:
        print(f'{path}\t{kind}\t{i}\t{t:.3f}\t{v:.2f}\t{a:.2f}\t{b:.2f}')
    blanks = sum(1 for h in hits if h[0] == 'BLANK')
    bad += blanks
    print(f'{path}: {n} frames, {blanks} blank, {len(hits) - blanks} stale', file=sys.stderr)
sys.exit(1 if bad else 0)
