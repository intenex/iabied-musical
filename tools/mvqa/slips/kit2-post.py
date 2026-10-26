#!/usr/bin/env python3
"""mv-kit2: per film, (1) before/after strips per window and aspect, cropped to where they differ (30 fps, small),
(2) the 16:9 clip pair from the padded windows with the song's audio.
usage: KIT2_S=<scratch dir> kit2-post.py <video> <NN> <slug> [--clips | --clips-only]
(kit2-cmp.py makes the same strips much faster where python3.14 has PIL and numpy)   (frames from kit2-shoot.sh, in $KIT2_S/shots)"""
import json, os, subprocess, sys

H = os.path.dirname(os.path.abspath(__file__))
WT = os.path.abspath(os.path.join(H, '..', '..', '..'))
S = os.environ['KIT2_S']
W = json.load(open(os.path.join(H, 'kit2-windows.json')))
v, NN, slug = sys.argv[1], sys.argv[2], sys.argv[3]
PAD = 1.0
AUD = os.path.join(WT, 'public', 'audio', f'{slug}.m4a')
OUT = os.path.join(S, 'strips', v)
os.makedirs(OUT, exist_ok=True)


def fn(d, t):
    # (render/frames.ts names a frame `${video}_${t.toFixed(3).padStart(8, '0')}.png`)
    return os.path.join(S, 'shots', v, d, f'{v}_{f"{t:.3f}".zfill(8)}.png')


def run(*a):
    return subprocess.run(a, capture_output=True, text=True)


report = []
for wi, (a, b, label) in enumerate([] if '--clips-only' in sys.argv else W[v]):
    times = [f / 30 for f in range(round(a * 30), round(b * 30) + 1)]
    for asp in ('L', 'P'):
        pairs = [(fn(f'{asp}-before', t), fn(f'{asp}-after', t), t) for t in times]
        pairs = [p for p in pairs if os.path.exists(p[0]) and os.path.exists(p[1])]
        if not pairs:
            report.append(f'{a:.3f}-{b:.3f} {asp} MISSING')
            continue
        same = 0
        diffs = []
        for i, (x, y, _) in enumerate(pairs):
            ae = run('magick', 'compare', '-metric', 'AE', x, y, 'null:').stderr.strip().split()[0]
            if float(ae) == 0:
                same += 1
            d = os.path.join(OUT, f'_d{i}.png')
            run('magick', x, y, '-compose', 'difference', '-composite', '-colorspace', 'gray', '-threshold', '3%', d)
            diffs.append(d)
        acc = os.path.join(OUT, '_acc.png')
        run('magick', *diffs, '-evaluate-sequence', 'max', acc)
        geo = run('magick', acc, '-format', '%@', 'info:').stdout.strip()
        for d in diffs + [acc]:
            os.remove(d)
        tag = f'{a:.3f}-{b:.3f} {asp} {label}: {len(pairs)} frames, {same} identical'
        if same == len(pairs) or not geo or geo.startswith('0x0'):
            report.append(tag + ' (no change)')
            continue
        # the differing box, padded and clamped
        wh, xy = geo.split('+', 1)
        w, h = map(int, wh.split('x'))
        x0, y0 = map(int, xy.split('+'))
        FW, FH = (1280, 720) if asp == 'L' else (720, 1280)
        pad = 30
        x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
        w, h = min(FW - x0, w + 2 * pad), min(FH - y0, h + 2 * pad)
        # each frame a tile (before over after, its time under), at most TW wide, PER_ROW to a row (sheet <= ~1500 px wide)
        TW = 300 if asp == 'L' else 240
        # (a tile's crop at most TH high, so a sheet stays small enough to read: <= ~1500 x ~900)
        TH = 200
        sc = min(1.0, TW / w, TH / h)
        tw = int(w * sc)
        per_row = max(1, 1500 // (tw + 4))
        tiles = []
        for i, p in enumerate(pairs):
            tile = os.path.join(OUT, f'_t{i}.png')
            run('magick', p[0], p[1], '-crop', f'{w}x{h}+{x0}+{y0}', '+repage', '-resize', f'{tw}x', '-bordercolor', '#808080', '-border', '1', '-append',
                '-gravity', 'south', '-background', '#202020', '-splice', '0x14', '-fill', '#e0e0e0', '-pointsize', '12', '-annotate', '+0+1', f'{p[2]:.3f}', '-bordercolor', '#202020', '-border', '1', tile)
            tiles.append(tile)
        rows = []
        for r0 in range(0, len(tiles), per_row):
            row = os.path.join(OUT, f'_r{r0}.png')
            run('magick', *tiles[r0:r0 + per_row], '-background', '#202020', '-gravity', 'north', '+append', row)
            rows.append(row)
        sheet = os.path.join(OUT, f'w{wi}-{asp}.jpg')
        run('magick', *rows, '-background', '#202020', '-gravity', 'west', '-append', '-quality', '82', sheet)
        for r in rows + tiles:
            os.remove(r)
        report.append(tag + f'; diff box {w}x{h}+{x0}+{y0} -> {sheet}')

if '--clips' in sys.argv or '--clips-only' in sys.argv:
    for ver in ('before', 'after'):
        segs = []
        for wi, (a, b, label) in enumerate(W[v]):
            f0, f1 = round((a - PAD) * 30), round((b + PAD) * 30)
            lst = os.path.join(OUT, f'_l{wi}.txt')
            with open(lst, 'w') as fh:
                for f in range(f0, f1 + 1):
                    fh.write(f"file '{fn('L-' + ver, f / 30)}'\nduration {1/30:.6f}\n")
            seg = os.path.join(OUT, f'_seg{wi}-{ver}.mp4')
            r = run('ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-ss', f'{f0/30:.4f}', '-t', f'{(f1-f0+1)/30:.4f}', '-i', AUD,
                    '-map', '0:v', '-map', '1:a', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', '-shortest', seg)
            if r.returncode:
                print(r.stderr)
            os.remove(lst)
            segs.append(seg)
        cl = os.path.join(OUT, '_cl.txt')
        with open(cl, 'w') as fh:
            fh.write(''.join(f"file '{s}'\n" for s in segs))
        dst = os.path.join(os.environ.get('REVIEW', '/Users/intenex/code/iabied-musical/out/review/mv'), f'{NN}-slips-{ver}.mp4')
        r = run('ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', cl, '-c', 'copy', dst)
        if r.returncode:
            print(r.stderr)
        for s in segs + [cl]:
            os.remove(s)
        report.append(f'clip {dst}')
print('\n'.join(report))
