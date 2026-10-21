#!/usr/bin/env python3
"""Each iris in its opening, as the frame shows it (pixar-face, run 7).

Reads tools/toyface/eyeline.mts's JSON and its frames rendered with `&toyeyeid` (the iris magenta, the white green), and
per eye finds, inside the ball's projected disc, the opening the lids and the face leave (every eye pixel) and the iris in
it. `read` is the iris's middle across the opening, -1 at its screen-left end and +1 at its screen-right end; `pair` is
the two eyes' mean, the way the pair reads (+ = looking screen-right). `want` is where the look target lies from the lens
on screen (eyeline.mts' tgt: + = screen-right of the lens): a pair whose read has the other sign, its head not turned
past the target, looks away from the person it looks at (WRONG); two reads far apart read crossed or wall-eyed (CROSS,
WALL).

  python3.11 tools/toyface/eyeread.py <eyeline.json> <frames dir> [--video book-01] [--who felix] [--min 0.12] [--detail 1]
"""
import json, sys, os
import numpy as np
from PIL import Image

args = sys.argv[1:]
opt = {}
pos = []
i = 0
while i < len(args):
    if args[i].startswith('--'):
        opt[args[i][2:]] = args[i + 1]
        i += 2
    else:
        pos.append(args[i])
        i += 1
recs = json.load(open(pos[0]))
fdir = pos[1]
video = opt.get('video')
MIN = float(opt.get('min', 0.12))
cache = {}


def frame(t):
    if t not in cache:
        names = [f for f in os.listdir(fdir) if f.endswith('_%s.png' % ('%.3f' % t).rjust(8, '0'))]
        if video:
            names = [f for f in names if f.startswith(video)]
        cache[t] = np.asarray(Image.open(os.path.join(fdir, names[0])).convert('RGB')).astype(np.float32) / 255 if names else None
    return cache[t]


def framef(name):
    if name not in cache:
        p = os.path.join(fdir, name)
        cache[name] = np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255 if os.path.exists(p) else None
    return cache[name]


def read_eye(im, e):
    (cx, cy), r = e['pc'], e['px']
    h, w, _ = im.shape
    # (1.6 r: the far eye of a three-quarter view opens up to ~1.4 r from its ball's middle; the other eye is 3.5 r away)
    R = r * 1.6
    x0, x1 = max(0, int(cx - R)), min(w, int(cx + R) + 1)
    y0, y1 = max(0, int(cy - R)), min(h, int(cy + R) + 1)
    if x1 <= x0 or y1 <= y0:
        return None
    sub = im[y0:y1, x0:x1]
    yy, xx = np.mgrid[y0:y1, x0:x1]
    inside = (xx - cx) ** 2 + (yy - cy) ** 2 <= R * R
    r_, g_, b_ = sub[..., 0], sub[..., 1], sub[..., 2]
    # (the grade moves the flat colours: magenta comes out ~(0.85, 0.4-0.5, 0.83), green ~(0.35-0.6, 0.85, 0.3-0.4); the
    # skin is ~(0.85, 0.6, 0.45))
    white = inside & (g_ > 0.5) & (g_ > r_ + 0.12) & (g_ > b_ + 0.2)
    iris = inside & (r_ > 0.5) & (b_ > 0.5) & (g_ < np.minimum(r_, b_) - 0.15)
    eye = white | iris
    n, ni = int(eye.sum()), int(iris.sum())
    if n < 12 or ni < 4:
        return {'n': n, 'ni': ni}
    ex = xx[eye]
    lo, hi = np.percentile(ex, 2), np.percentile(ex, 98)
    mid, half = (lo + hi) / 2, max(1.0, (hi - lo) / 2)
    ic = float(xx[iris].mean())
    # (in the ball's projected radii from its middle: the opening's middle and half-width, the iris's middle)
    return {'n': n, 'ni': ni, 'lo': float(lo), 'hi': float(hi), 'iris': ic, 'read': (ic - mid) / half, 'vmid': (mid - cx) / r, 'vhalf': half / r, 'virs': (ic - cx) / r}


def to_yaw(e, v):
    """a seen offset (ball radii from its middle) as the socket yaw (deg) of the ball's surface that shows there"""
    ys = np.arange(-60, 61, 5)
    ring = np.array(e['ring'])
    ok = np.abs(ys - e['lensYaw']) < 85
    fine = np.linspace(-60, 60, 1201)
    vals = np.interp(fine, ys, ring)
    okf = np.abs(fine - e['lensYaw']) < 85
    if not okf.any():
        return float('nan')
    j = np.argmin(np.where(okf, np.abs(vals - v), 9))
    return float(fine[j])


wrong = judged = crossed = 0
TOL = float(opt.get('tol', 0.1))
CROSS = float(opt.get('cross', 0.35))
HIDDEN = float(opt.get('hidden', 0.4))
SLIT = float(opt.get('slit', 0.2))
PROFILE = float(opt.get('profile', 0.8))
for rec in recs:
    if opt.get('who') and rec['id'] != opt['who']:
        continue
    if not rec.get('seen'):
        continue
    im = framef(rec['file']) if rec.get('file') else frame(rec['t'])
    if im is None:
        continue
    eyes = [read_eye(im, e) for e in rec['eyes']]
    ok = [x for x in eyes if x and 'read' in x]
    if len(ok) < 2:
        print('%7.2f %-22s %s  (eyes not read: %s)' % (rec['t'], rec['shot'], rec['id'], [(x or {}).get('n') for x in eyes]))
        continue
    reads = [x['read'] for x in eyes]
    # (one eye mostly out of sight, a profile's far eye or one behind a prop: its read is the sliver's, not judged as a pair)
    hid = min(x['n'] for x in eyes) < HIDDEN * max(x['n'] for x in eyes)
    # (or the lids nearly shut, a blink or a look down: the opening a slit under a fifth of the ball's disc)
    hid = hid or max(x['n'] for x in eyes) < SLIT * 3.14159 * max(e['px'] for e in rec['eyes']) ** 2
    # (or a near-profile, the head turned past `--profile` of the ball's radius from the lens: the far eye shows its front
    # edge behind the nose, its read a sliver's)
    hid = hid or abs(rec['open']) > PROFILE
    # (where a socket-centred opening would put the iris for this target: the target from the head's front, across the
    # opening the lens sees)
    wants = [(e['tgt'] - e['head']) / x['vhalf'] for x, e in zip(eyes, rec['eyes'])]
    want = sum(wants) / 2
    # (near: the eye whose opening is nearer the ball's middle, the one turned more to the lens)
    near = 0 if abs(rec['eyes'][0]['open']) < abs(rec['eyes'][1]['open']) else 1
    pair = sum(reads) / 2
    flag = ''
    judged += 1
    # (WRONG: the pair reads toward the other side of the lens from its target (more than `--tol`), and the head isn't
    # turned past the target, the one case where a real look's eyes sit back toward the lens; CROSS / WALL: the two eyes
    # read more than `--cross` apart, both toward the nose or both away from it)
    past = rec['open'] * rec['tgt'] > 0 and abs(rec['open']) > abs(rec['tgt'])
    if abs(rec['tgt']) > MIN and pair * rec['tgt'] < 0 and abs(pair) > TOL and not past:
        flag = 'WRONG'
        wrong += 1
    # (facing the lens, the left eye is on screen-right: its iris toward the nose reads -, the right eye's +)
    if abs(reads[0] - reads[1]) > CROSS and not hid:
        flag += ' CROSS' if reads[1] > reads[0] else ' WALL'
        crossed += 1
    print('%7.2f %-22s %-6s pair %+.2f want %+.2f | L %+.2f R %+.2f (near %s) | head %+.2f tgt %+.2f tgt-lens %3.0f px %2.0f %s' % (
        rec['t'], rec['shot'], rec['id'], pair, want, reads[0], reads[1], 'LR'[near], rec['open'], rec['tgt'], rec['tgtLens'], rec['px'], flag + (' (an eye hidden or shut)' if hid else '')))
    if opt.get('detail'):
        for k, (x, e) in enumerate(zip(eyes, rec['eyes'])):
            print('          %s: lens yaw %+4.0f, iris %+4.0f, target %+4.0f | seen opening at yaw %+4.0f (mid %+.2f half %.2f), iris %+.2f' % (
                'LR'[k], e['lensYaw'], e['irisYaw'], e['tgtYaw'], to_yaw(e, x['vmid']), x['vmid'], x['vhalf'], x['virs']))
print('judged %d, read away from the target %d, crossed or wall-eyed %d' % (judged, wrong, crossed))
