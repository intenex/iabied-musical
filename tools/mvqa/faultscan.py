#!/usr/bin/env python3
"""Render and encode faults in a master: frames a viewer would call a glitch, not design. One decode per master.
  python3 tools/mvqa/faultscan.py <master.mp4> [--out faults.tsv] [--cache DIR] [--slug where-theres-life]
  python3 tools/mvqa/faultscan.py --ranges faults.tsv [--pad 0.5]     the sure rows as padded patch ranges, one a line
Prints a TSV (or writes --out): start end frames type verdict detail. start/end are the first and last bad frame's time,
as a critic writes them (frame index / fps). verdict is "sure" or "maybe". Exit 0 always (the caller reads the rows).
Types:
  black   a run of 1-6 near-black frames inside a shot: the frames either side are lit and alike (No. 19 16:9 279.23).
          A cut to black (dark on the next frame), a fade (the light falls off first) or a black beat between two
          different shots is not one.
  flick   a run of 1-4 frames whose light jumps away from both neighbours, all one way, and comes back, in one shot:
          the whole frame (a white bloom, No. 19 169.03) or one of 16 cells (a local bloom pop, No. 16 96.47).
          A designed flash that lasts longer than 4 frames, or rides a cut, is not one.
  green   corrupt decode blocks: pure green or magenta pixels that appear for 1-6 frames and go (No. 19 9:16 180.40).
  frozen  the picture stops (ffmpeg freezedetect, n=0.0005 at least 0.13 s: No. 16 16:9 23.30-25.93) while the song moves:
          sure if a sung word starts inside the hold (songs/NN-<slug>/timing.json), maybe if the lyric rests too (a title
          or end card held on purpose). Also 2-3 identical frames between moving ones (a dropped or repeated frame): maybe.
How: ffmpeg at quarter size (nice 10): a 32x18 gray thumbnail per frame (light, cells and likeness), a colour key for
green/magenta, freezedetect. Thresholds are named below; they were set on No. 16 and No. 19 (out/review/mv10/faults/)."""
import gzip, json, os, re, subprocess, sys, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
# --- thresholds (luma 0-255 on the thumbnail) ---
BLACK_MAX = 20        # a black frame's mean is under this (video black is 16; the faults seen were 2) ...
BLACK_REL = 0.35      # ... and under this share of the darker neighbour
BLACK_DEEP = 0.15     # this deep a drop is sure even when the neighbours only nearly match
LIT_MIN = 28          # the neighbours of a black run are lit
ALIKE_SURE = 10       # mean abs difference of the two neighbours: the same shot, sure
ALIKE_MAYBE = 22      # up to this: maybe the same shot (a fast move)
FLICK_FULL = 8.0      # whole-frame jump that is a flick (sure); from FLICK_FULL_MAYBE it is a maybe
FLICK_FULL_MAYBE = 4.5
FLICK_CELL = 28.0     # one cell's jump that is a local flick (sure); maybe from FLICK_CELL_MAYBE
FLICK_CELL_MAYBE = 18.0
RETURN = 0.3          # after the run the light is back within this share of the jump
GREEN_MIN = 0.0008    # share of keyed pixels in a green frame
GREEN_REL = 0.2       # its neighbours have under this share of it
GREEN_PURE_MIN = 40   # and the full frame has this many decode-pure pixels (every 4th pixel counted; No. 19 had 1215)
FREEZE_N, FREEZE_D = 0.0005, 0.13


def probe(path):
    j = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                                            'stream=width,height,r_frame_rate', '-of', 'json', path]))['streams'][0]
    a, b = j['r_frame_rate'].split('/')
    return j['width'], j['height'], float(a) / float(b)


def decode(path, cache):
    """One ffmpeg pass: thumbnails (gz), green/magenta shares, freezedetect lines, into the cache folder."""
    W, H, fps = probe(path)
    qw, qh = W // 4 // 2 * 2, H // 4 // 2 * 2
    tw, th = (32, 18) if W >= H else (18, 32)
    os.makedirs(cache, exist_ok=True)
    g, mg, fz, tn = (os.path.join(cache, n) for n in ('green.txt', 'magenta.txt', 'freeze.txt', 'thumbs.raw'))
    esc = lambda p: p.replace('\\', '\\\\').replace(':', '\\:').replace("'", "\\'")
    key = lambda c, f: f'format=rgba,colorkey=color={c}:similarity=0.12:blend=0,alphaextract,negate,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file={esc(f)}'
    fc = (f'[0:v]scale={qw}:{qh}:flags=neighbor,split=4[a][b][c][d];'
          f'[a]scale={tw}:{th}:flags=area,format=gray[tho];[b]{key("0x00a010", g)}[bo];[c]{key("0xff00ff", mg)}[co];'
          f'[d]freezedetect=n={FREEZE_N}:d={FREEZE_D},metadata=print:file={esc(fz)}[do]')
    cmd = ['nice', '-n', '10', 'ffmpeg', '-nostdin', '-v', 'error', '-y', '-hwaccel', 'videotoolbox', '-i', path, '-filter_complex', fc,
           '-map', '[tho]', '-f', 'rawvideo', tn, '-map', '[bo]', '-f', 'null', '-', '-map', '[co]', '-f', 'null', '-',
           '-map', '[do]', '-f', 'null', '-']
    subprocess.run(cmd, check=True)
    with open(tn, 'rb') as f, gzip.open(tn + '.gz', 'wb') as o:
        o.write(f.read())
    os.remove(tn)
    json.dump(dict(path=os.path.abspath(path), size=[W, H], fps=fps, thumb=[tw, th]), open(os.path.join(cache, 'meta.json'), 'w'))


def pure_pixels(path, frame, fps, name):
    """Pixels (every 4th) of one full-size frame in the colour of a corrupt H.264 block: green (0,~140,0) or magenta."""
    raw = subprocess.run(['nice', '-n', '10', 'ffmpeg', '-nostdin', '-v', 'error', '-ss', f'{(frame - 0.5) / fps:.4f}', '-i', path,
                          '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    n = 0
    for i in range(0, len(raw) - 2, 12):
        r, g, b = raw[i], raw[i + 1], raw[i + 2]
        if (name == 'green' and g > 110 and r < 32 and b < 32) or (name == 'magenta' and r > 200 and b > 200 and g < 40):
            n += 1
    return n


def yavg(fn):
    return [float(m[1]) / 255 for m in re.finditer(r'YAVG=([\d.]+)', open(fn).read())]


def slug_of(path, slug=None):
    m = re.match(r'(?:\d\d-)?(.+)-\d+x\d+(?:\.tmp)?\.mp4$', os.path.basename(path))
    return slug or (m and m[1])


def designed_of(slug):
    fn = os.path.join(ROOT, 'tools', 'mvqa', 'faults-designed.tsv')
    out = []
    for line in open(fn) if os.path.exists(fn) else []:
        p = line.rstrip('\n').split('\t')
        if len(p) >= 4 and not p[0].startswith('#') and p[0] == slug:
            out.append((float(p[1]) if p[1] != '*' else None, float(p[2]) if p[2] != '*' else None, p[3]))
    return out


def words_of(path, slug):
    """Sung word starts of the film's take, or None if there's no timing.json to read."""
    slug = slug_of(path, slug)
    hits = [d for d in os.listdir(os.path.join(ROOT, 'songs')) if slug and d[3:] == slug] if slug else []
    if not hits:
        return None
    t = json.load(open(os.path.join(ROOT, 'songs', hits[0], 'timing.json')))
    return sorted(w['t0'] for ln in t['lines'] for w in ln.get('words', []))


def analyse(cache, words, designed=()):
    meta = json.load(open(os.path.join(cache, 'meta.json')))
    fps = meta['fps']; tw, th = meta['thumb']; FS = tw * th
    data = gzip.open(os.path.join(cache, 'thumbs.raw.gz')).read()
    n = len(data) // FS
    fr = [data[i * FS:(i + 1) * FS] for i in range(n)]
    mean = [sum(f) / FS for f in fr]
    # 16 cells (4 x 4) of each thumbnail
    xs = [round(k * tw / 4) for k in range(5)]; ys = [round(k * th / 4) for k in range(5)]
    cidx = [[y * tw + x for y in range(ys[cy], ys[cy + 1]) for x in range(xs[cx], xs[cx + 1])] for cy in range(4) for cx in range(4)]
    cells = [[sum(f[i] for i in c) / len(c) for c in cidx] for f in fr]
    dist = lambda a, b: sum(abs(x - y) for x, y in zip(fr[a], fr[b])) / FS
    green = yavg(os.path.join(cache, 'green.txt')); mag = yavg(os.path.join(cache, 'magenta.txt'))
    t = lambda i: i / fps
    rows = []

    def add(a, b, kind, sure, detail):
        rows.append([a, b, kind, 'sure' if sure else 'maybe', detail])

    # black: runs of dark frames, lit and alike either side
    i = 1
    while i < n - 1:
        if mean[i] < BLACK_MAX:
            j = i
            while j + 1 < n and mean[j + 1] < BLACK_MAX:
                j += 1
            a, b = i - 1, j + 1
            if j - i < 6 and b < n and min(mean[a], mean[b]) > LIT_MIN and max(mean[i:j + 1]) < BLACK_REL * min(mean[a], mean[b]):
                d = dist(a, b)
                if d < ALIKE_MAYBE:
                    # a camera move can part the neighbours a little; a drop to under a sixth of the light in one frame still is no fade
                    add(i, j, 'black', d < ALIKE_SURE or max(mean[i:j + 1]) < BLACK_DEEP * min(mean[a], mean[b]), f'mean {max(mean[i:j+1]):.1f} between {mean[a]:.0f} and {mean[b]:.0f}; neighbours differ {d:.1f}')
            i = j + 1
        i += 1
    # flick: 1-4 frames all off one way from both neighbours, which agree; whole frame or one cell
    # (each start frame takes its best run length: the one whose neighbours match, so a 2-frame bloom isn't read as two 1-frame ones)
    seen = set()
    for a in range(0, n - 2):
        cands = []
        for L in (1, 2, 3, 4):
            b = a + L + 1
            if b >= n or any(x in seen for x in range(a + 1, b)) or any(mean[x] < BLACK_MAX for x in range(a + 1, b)):
                break
            best = None
            for k in range(17):
                s = [mean[x] for x in range(a, b + 1)] if k == 0 else [cells[x][k - 1] for x in range(a, b + 1)]
                sure_at, maybe_at = (FLICK_FULL, FLICK_FULL_MAYBE) if k == 0 else (FLICK_CELL, FLICK_CELL_MAYBE)
                lo, hi, run = s[0], s[-1], s[1:-1]
                ups = min(run) - max(lo, hi); downs = min(lo, hi) - max(run)
                jump = ups if ups > 0 else downs if downs > 0 else 0
                if jump >= maybe_at and abs(hi - lo) <= RETURN * jump:
                    v = (jump >= sure_at, jump, 'whole frame' if k == 0 else f'cell {k - 1}', '+' if ups > 0 else '-')
                    best = max(best, v) if best else v
            if not best:
                continue
            d = dist(a, b)
            # the neighbours must match each other far better than they match the run: else it is motion, not a flick
            if d < ALIKE_MAYBE and d < 0.5 * min(dist(a, a + 1), dist(b - 1, b)):
                cands.append((best, d, L, b))
        if not cands:
            continue
        best, d, L, b = max(cands)
        seen.update(range(a + 1, b))
        add(a + 1, b - 1, 'flick', best[0] and d < ALIKE_SURE, f'{best[2]} {best[3]}{best[1]:.1f} for {L} frame(s); neighbours differ {d:.1f}')
    # green / magenta blocks that come and go
    for name, sig in (('green', green), ('magenta', mag)):
        i = 1
        while i < len(sig) - 1:
            if sig[i] > GREEN_MIN and sig[i] > sig[i - 1] / GREEN_REL:
                j = i
                while j + 1 < len(sig) and sig[j + 1] > GREEN_MIN and sig[j + 1] > sig[i - 1] / GREEN_REL:
                    j += 1
                if j - i < 6 and j + 1 < len(sig) and sig[j + 1] < GREEN_REL * max(sig[i:j + 1]):
                    # the key is loose: confirm on the full frame that the pixels are decode-block pure (R and B near 0)
                    k = max(range(i, j + 1), key=lambda x: sig[x])
                    pure = pure_pixels(meta['path'], k, fps, name)
                    if pure >= GREEN_PURE_MIN:
                        add(i, j, 'green', True, f'{name} blocks on {100 * max(sig[i:j+1]):.2f}% of the frame ({pure} pure px)')
                i = j
            i += 1
    # frozen: freezedetect holds; sure if a word starts inside
    txt = open(os.path.join(cache, 'freeze.txt')).read()
    st = [float(x) for x in re.findall(r'freeze_start=([\d.]+)', txt)]
    en = [float(x) for x in re.findall(r'freeze_end=([\d.]+)', txt)]
    spans = []
    for k, s in enumerate(st):
        e = en[k] if k < len(en) else n / fps
        if spans and s - spans[-1][1] < 3 / fps:
            spans[-1][1] = e  # freezedetect can split one hold where the noise floor wobbles: one hold
        else:
            spans.append([s, e])
    for s, e in spans:
        a, b = round(s * fps), max(round(s * fps), round(e * fps) - 1)
        sung = [w for w in (words or []) if s + 0.05 < w < e - 0.05]
        edge = a <= 1 or b >= n - 2
        if words is None:
            add(a, b, 'frozen', False, f'{e - s:.2f} s hold; no timing.json to say if the lyric moves')
        else:
            add(a, b, 'frozen', bool(sung) and not edge, f'{e - s:.2f} s hold; {len(sung)} sung word(s) start inside' + (' (first or last frames)' if edge else ''))
    held = [(r[0], r[1]) for r in rows if r[2] == 'frozen']
    # 2-3 identical frames between moving ones (too short for freezedetect)
    i = 1
    while i < n - 3:
        if fr[i] == fr[i - 1]:
            j = i
            while j + 1 < n and fr[j + 1] == fr[j]:
                j += 1
            if j - i < 2 and j + 1 < n and i >= 2 and 1.5 < dist(i - 1, i - 2) < ALIKE_MAYBE and 1.5 < dist(j + 1, j) < ALIKE_MAYBE and not any(a <= i <= b + 1 for a, b in held):
                add(i - 1, j, 'frozen', False, f'{j - i + 2} identical frames while the picture moves ({dist(i-1, i-2):.1f}, {dist(j+1, j):.1f})')
            i = j
        i += 1
    # one row per bad stretch: overlapping rows merge, under the strongest type (green > black > frozen > flick)
    rank = dict(green=0, black=1, frozen=2, flick=3)
    rows.sort()
    merged = []
    for r in rows:
        m = merged[-1] if merged else None
        if m and r[0] <= m[1]:
            m[1] = max(m[1], r[1]); m[3] = 'sure' if 'sure' in (m[3], r[3]) else 'maybe'
            if rank[r[2]] < rank[m[2]]:
                m[2] = r[2]; m[4] = r[4] + '; ' + m[4]
            else:
                m[4] += '; ' + r[4]
        else:
            merged.append(list(r))
    # designed moments the review settled (tools/mvqa/faults-designed.tsv: slug, start, end, type, why) are not faults
    # (start and end '*': the whole film; type 'flick-cell': local flicks only, e.g. neon that flickers at random each render)
    def is_designed(r, a, b, k):
        when = a is None or (abs(r[0] / fps - a) < 0.1 + 2 / fps and abs(r[1] / fps - b) < 0.1 + 2 / fps)
        kind = k in (r[2], '*') or (k == 'flick-cell' and r[2] == 'flick' and r[4].startswith('cell'))
        return when and kind
    rows = [r for r in merged if not any(is_designed(r, a, b, k) for a, b, k in designed)]
    return [(f'{t(a):.3f}', f'{t(b):.3f}', f'{a}-{b}', k, v, d) for a, b, k, v, d in rows], n


def to_ranges(tsv, pad):
    out = []
    for line in open(tsv):
        p = line.rstrip('\n').split('\t')
        if len(p) >= 5 and p[4] == 'sure':
            out.append((max(0.0, float(p[0]) - pad), float(p[1]) + pad))
    return [f'{a:.2f}-{b:.2f}' for a, b in sorted(out)]


def main():
    args = sys.argv[1:]
    opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
    if '--ranges' in args:
        # no sure row prints nothing at all (not an empty line), so the caller's [ -s ranges ] reads it as no faults
        for r in to_ranges(opt('--ranges'), float(opt('--pad', '0.5'))):
            print(r)
        return
    path = args[0]
    cache = opt('--cache')
    tmp = None
    if not cache:
        tmp = tempfile.TemporaryDirectory(prefix='faultscan-'); cache = tmp.name
    if not os.path.exists(os.path.join(cache, 'meta.json')) or '--fresh' in args:
        decode(path, cache)
    rows, n = analyse(cache, words_of(path, opt('--slug')), designed_of(slug_of(path, opt('--slug'))))
    text = ''.join('\t'.join(r) + '\n' for r in rows)
    if opt('--out'):
        open(opt('--out') + '.tmp', 'w').write(text); os.replace(opt('--out') + '.tmp', opt('--out'))
    else:
        sys.stdout.write(text)
    sure = sum(1 for r in rows if r[4] == 'sure')
    print(f'{path}: {n} frames, {sure} sure, {len(rows) - sure} maybe', file=sys.stderr)


if __name__ == '__main__':
    main()
