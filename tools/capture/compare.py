"""How alive is it? The same numbers for the reference clips and for our films, from show/figure/living.cpp.

    ~/.venvs/iabied-capture/bin/python tools/capture/compare.py LABEL=out/figure/x.bin [...]
"""
import sys
from pathlib import Path

import numpy as np
from scipy.signal import savgol_filter
from scipy.spatial.transform import Rotation

sys.path.insert(0, str(Path(__file__).resolve().parent))
import library
import perform

E = ('jaw close press pucker funnel tuck stretch lift lower side tongue th smile wry frown pout cheek blink squint wide droop '
     'inner outer knit arch gazeX gazeY speech').split()


def numbers(turn, place, face, fps):
    """turn: Rotation per frame, place in face heights, face: dict of tracks."""
    t = savgol_filter(turn.as_matrix().reshape(len(place), 9), int(.27 * fps) | 1, 2, axis=0).reshape(-1, 3, 3)
    turn = Rotation.from_matrix(t)
    w = np.linalg.norm((turn[1:] * turn[:-1].inv()).as_rotvec(degrees=True), axis=1) * fps
    place = savgol_filter(place, int(.27 * fps) | 1, 2, axis=0)
    v = np.linalg.norm(np.diff(place, axis=0), axis=1) * fps * 100
    out = dict(turn_mean=w.mean(), turn_p90=np.percentile(w, 90), turn_still=(w < 5).mean() * 100, move_mean=v.mean(), move_p90=np.percentile(v, 90),
               move_still=(v < 4).mean() * 100)
    for k, x in face.items():
        x = savgol_filter(x, int(.27 * fps) | 1, 2)
        out[k + '_sd'] = x.std() * 100
        out[k + '_speed'] = np.abs(np.diff(x)).mean() * fps * 100
    return out


def ours(path):
    d = np.fromfile(path, '<f4').reshape(-1, 2, 1 + 9 + 3 + 9 + 3 + 6 + 28)
    got = []
    for j in range(2):
        a = d[:, j]
        on = a[:, 0] > 0
        a = a[on]
        if len(a) < 60:
            continue
        m = a[:, 1:10].reshape(-1, 3, 3).transpose(0, 2, 1)
        m /= np.linalg.norm(m, axis=1, keepdims=True)
        place = a[:, 10:13] / 220
        e = {k: a[:, 31 + i] for i, k in enumerate(E)}
        jump = np.r_[False, np.linalg.norm(np.diff(place, axis=0), axis=1) > .3]
        # ten-second pieces, as long as the clips
        for s in range(0, len(a) - 150, 300):
            piece = slice(s, s + 300)
            if jump[piece].any():
                continue
            got.append(numbers(Rotation.from_matrix(m[piece]), place[piece], {k: e[k][piece] for k in ('inner', 'outer', 'knit', 'smile', 'cheek')}, 30)
                       | dict(blinks=((e['blink'][piece][1:] > .5) & (e['blink'][piece][:-1] <= .5)).sum() * 6.))
    return got


def reference():
    rows, _ = library.performances()
    perform.channels(rows)
    got = []
    for r in rows:
        if r['height'] < 90 or len(r['at']) < 100:
            continue
        near = 6.5 * r['f']['near']
        place = np.stack([r['f']['headx'], r['f']['heady'], library.smooth(near, .5, r['fps'])], 1)
        got.append(numbers(Rotation.from_matrix(library.clean(r['at'], r['turn'].reshape(-1, 9), None)[1].reshape(-1, 3, 3)), place,
                           {}, r['fps']) |
                   {k: v for k, v in numbers(Rotation.identity(len(r['c'])), np.zeros((len(r['c']), 3)) + np.arange(len(r['c']))[:, None] * 1e-9,
                                             {k: r['c'][:, perform.F[k]] for k in ('inner', 'outer', 'knit', 'smile', 'cheek')}, 30).items() if '_s' in k and k[:4] not in ('turn', 'move')}
                   | dict(blinks=((r['c'][1:, perform.F['blink']] > .5) & (r['c'][:-1, perform.F['blink']] <= .5)).sum() * 1800 / len(r['c'])))
    return got


if __name__ == '__main__':
    table = {'reference': reference()}
    for a in sys.argv[1:]:
        k, p = a.split('=')
        table[k] = ours(p)
    print(' ' * 14 + ''.join(f'{k[:13]:>14s}' for k in table))
    for k in table['reference'][0]:
        print(f'{k:14s}' + ''.join(f'{np.median([x[k] for x in v]):14.1f}' for v in table.values()))
