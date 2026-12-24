"""Turn the tracked clips into performances: who it is, and how head, shoulders and face move.

    ~/.venvs/iabied-capture/bin/python tools/capture/library.py        # out/capture/library.npz, a report on stdout

One performance is one person on screen without a cut. Its channels run at 30 a second, smoothed only
as much as the tracker's own noise asks for:

    pitch yaw roll     the head, in its own axes, degrees (chin down, to their left, crown to their left)
    fore rise          the torso, in head heights: towards whoever they face, and up
    lift               both shoulders towards the ears, in head heights
    inner outer        brows, 0 at this person's calm face, 1 at the highest they go; below 0 they press down
    knit               brows drawn together
    lids               how far the eyes are open: 0 calm, 1 wide, -1 closed
    blink              0..1
    smile              corners of the mouth up and out, -1 down .. 1 the broadest smile
    cheek              cheeks raised
    gazex gazey        iris in the eye, -1..1
    mouth              lip opening, only used to tell who is speaking
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.signal import savgol_filter
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'out/capture/raw'
OUT = ROOT / 'out/capture/library.npz'
RATE = 30
CHANNELS = 'pitch yaw roll fore rise lift inner outer knit lids blink smile cheek gazex gazey mouth'.split()
C = {n: i for i, n in enumerate(CHANNELS)}

# points of the face mesh that hardly move with expression: they carry the head
RIGID = [33, 133, 362, 263, 168, 6, 197, 195, 5, 4, 10, 151, 9, 234, 454, 127, 356, 93, 323]


def fit(a, b):
    """Rotation, scale and shift that take the points a onto b."""
    ca, cb = a.mean(0), b.mean(0)
    u, d, vt = np.linalg.svd((b - cb).T @ (a - ca))
    s = np.diag([1, 1, np.sign(np.linalg.det(u @ vt))])
    r = u @ s @ vt
    k = np.trace(np.diag(d) @ s) / ((a - ca) ** 2).sum()
    return r, k, cb - k * r @ ca


def tracks(at, face, fps):
    """Rows of the same person from frame to frame; a cut, a jump or a gap ends one."""
    c, s = face[:, :, :2].mean(1), np.ptp(face[:, :, 1], axis=1)
    live, done = [], []
    for k in range(len(at)):
        best = None
        for t in live:
            j = t[-1]
            if 0 < at[k] - at[j] <= 3 and np.hypot(*(c[k] - c[j])) < .16 * s[k] * (at[k] - at[j]) and abs(np.log(s[k] / s[j])) < .1:
                best = t
                break
        if best:
            best.append(k)
        else:
            live.append([k])
        keep = [t for t in live if at[k] - at[t[-1]] <= 3]
        done += [t for t in live if at[k] - at[t[-1]] > 3]
        live = keep
    return [t for t in done + live if len(t) > .9 * fps]


def shape_of(face, rigid):
    """Every frame's mesh in the head's own axes, one face height tall."""
    out, turn, size, place = [], [], [], []
    for p in face:
        r, k, t = fit(rigid[RIGID], p[RIGID])
        out.append((p - t) @ r / k)
        turn.append(r)
        size.append(k)
        place.append(t)
    return np.array(out), np.array(turn), np.array(size), np.array(place)


def smooth(v, seconds=.2, fps=24, order=2):
    n = int(round(seconds * fps)) | 1
    return savgol_filter(v, max(n, order + 3 - order % 2), order, axis=0, mode='interp') if len(v) > n + 2 else v


def load():
    rows = []
    for f in sorted(RAW.glob('0*.npz')):
        d = np.load(f)
        fps = float(d['fps'])
        at = d['face_at'].astype(int)
        if not len(at):
            continue
        face = d['face'].astype(float) * [1, -1, -1]      # x right, y up, z towards the camera
        for t in tracks(at, face, fps):
            rows.append(dict(clip=f.stem, fps=fps, at=at[t], face=face[t], height=float(np.median(np.ptp(face[t][:, :, 1], axis=1))),
                             body_at=d['body_at'].astype(int), body=d['body']))
    return rows


def measure():
    rows = load()
    # one mean head to measure everybody against, refined twice
    mean = rows[0]['face'][0].copy()
    mean = (mean - mean[RIGID].mean(0)) / np.ptp(mean[:, 1])
    for _ in range(3):
        acc = []
        for r in rows:
            m = shape_of(r['face'][::12], mean)[0].mean(0)
            acc.append(m)
        mean = np.mean(acc, 0)
        mean = (mean - mean[RIGID].mean(0)) / np.ptp(mean[:, 1])
    for r in rows:
        r['local'], r['turn'], r['size'], r['place'] = shape_of(r['face'], mean)
    return rows, mean


def people(rows):
    """Two leads with very different faces: the first principal direction of the mean shapes tells them apart."""
    m = np.array([r['local'].mean(0)[RIGID + [172, 397, 152, 148, 377, 58, 288, 48, 278, 64, 294, 2]].ravel() for r in rows])
    m = m - m.mean(0)
    u, s, vt = np.linalg.svd(m, full_matrices=False)
    p = u[:, 0] * s[0]
    lo, hi = p.min(), p.max()
    for _ in range(50):
        cut = (lo + hi) / 2
        lo, hi = p[p < cut].mean(), p[p >= cut].mean()
    return p, (lo + hi) / 2, s


def clean(at, v, frames):
    """Fill the few frames the tracker missed."""
    full = np.arange(at[0], at[-1] + 1)
    return full, np.stack([np.interp(full, at, v[:, k]) for k in range(v.shape[1])], 1) if v.ndim > 1 else np.interp(full, at, v)


def eye(m, up, low, a, b):
    """Opening of an eye against its width."""
    return np.linalg.norm(m[:, up] - m[:, low], axis=1) / np.linalg.norm(m[:, a] - m[:, b], axis=1)


def features(r):
    """Plain measurements in face heights and degrees; `scale_people` turns the face ones into 0..1 for each person."""
    m = r['local']
    y = lambda *k: m[:, list(k), 1].mean(1)
    x = lambda *k: m[:, list(k), 0].mean(1)
    eyes = y(33, 133, 362, 263)
    f = dict(
        inner=y(107, 336, 55, 285) - eyes, outer=y(70, 300, 105, 334) - eyes,
        knit=-(x(285, 336) - x(55, 107)),
        open=(eye(m, 159, 145, 33, 133) + eye(m, 386, 374, 362, 263)) / 2,
        corner=y(61, 291) - y(0, 17, 1, 2), wide=np.abs(x(291) - x(61)),
        cheek=y(50, 280, 205, 425) - y(1, 2),
        mouth=np.linalg.norm(m[:, 13] - m[:, 14], axis=1),
        gazex=((m[:, 468, 0] - m[:, [33, 133], 0].mean(1)) + (m[:, 473, 0] - m[:, [362, 263], 0].mean(1))) / 2,
        gazey=((m[:, 468, 1] - m[:, [33, 133], 1].mean(1)) + (m[:, 473, 1] - m[:, [362, 263], 1].mean(1))) / 2)
    f['tilt'] = (y(61) - y(291))
    base = Rotation.from_matrix(r['turn']).mean()
    small = (base.inv() * Rotation.from_matrix(r['turn'])).as_rotvec(degrees=True)
    euler = Rotation.from_matrix(r['turn']).as_euler('YXZ', degrees=True)
    f['pitch'], f['yaw'], f['roll'] = small[:, 0], small[:, 1], small[:, 2] + euler[:, 2].mean()
    r['facing'] = float(base.as_euler('YXZ', degrees=True)[0])
    # the shoulders of the body that carries this head
    h = r['height']
    neck, wide, rise = [], [], []
    for k, frame in enumerate(r['at']):
        rowsat = np.flatnonzero(r['body_at'] == frame)
        got = None
        for j in rowsat:
            b = r['body'][j]
            if np.hypot(*(b[0, :2] - r['face'][k][1, :2] * [1, -1])) < .7 * h:
                got = b
        if got is None:
            neck.append([np.nan] * 5)
        else:
            s = got[[11, 12], :2]
            neck.append([*(s.mean(0)), s[0, 1], s[1, 1], np.hypot(*(s[0] - s[1]))])
    neck = np.array(neck)
    ok = np.isfinite(neck[:, 0])
    if ok.mean() < .6:
        neck[:] = 0
        r['shoulders'] = False
    else:
        for c in range(5):
            neck[:, c] = np.interp(np.arange(len(neck)), np.flatnonzero(ok), neck[ok, c])
        r['shoulders'] = True
    f['bodyx'], f['bodyy'] = neck[:, 0] / h, -neck[:, 1] / h
    f['headx'], f['heady'] = r['place'][:, 0] / h, r['place'][:, 1] / h
    f['near'] = np.log(r['size'] / np.median(r['size']))
    return f


def performances():
    rows, mean = measure()
    p, cut, s = people(rows)
    for r, q in zip(rows, p):
        r['who'] = 'A' if q < cut else 'B'
        full = None
        for k, v in features(r).items():
            full, w = clean(r['at'], v, None)
            r.setdefault('f', {})[k] = w
        r['full'] = full
    return rows, mean


if __name__ == '__main__':
    rows, mean = performances()
    for w in 'AB':
        print(w, sum(len(r['full']) / r['fps'] for r in rows if r['who'] == w), 's')
    if len(sys.argv) > 1:
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
        r = max((r for r in rows if sys.argv[1] in r['clip']), key=lambda r: len(r['full']))
        fig, ax = plt.subplots(len(r['f']), 1, figsize=(14, 1.1 * len(r['f'])), sharex=True)
        for a, (k, v) in zip(ax, r['f'].items()):
            a.plot(r['full'] / r['fps'], v, lw=.6, c='#999')
            a.plot(r['full'] / r['fps'], smooth(v, .22, r['fps']), lw=1.2)
            a.set_ylabel(k, rotation=0, ha='right', fontsize=8)
            a.tick_params(labelsize=6)
        plt.tight_layout()
        plt.savefig(sys.argv[2], dpi=80)
