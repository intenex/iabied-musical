"""Solve how a left hand holds something, and print the wrist and the finger joints for the engine.

    ~/.venvs/iabied-capture/bin/python tools/capture/grip.py spoon      # show/june-felix/dessert.hpp: thumb on top of the handle, two fingers under it
    ~/.venvs/iabied-capture/bin/python tools/capture/grip.py toast      # show/june-felix/supper.hpp: four fingers under the sandwich, the thumb on top

Joint limits, finger lengths and pad thickness are the figures' own (Felix, millimetres, wrist frame: z to the
knuckles, y out of the back of the hand, the thumb at -x). A right hand is the mirror image.
"""
import sys

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R

BASE = np.array([[-27.3, 1.9, 75.5], [-9.2, 2.5, 78.7], [9.2, 1.3, 75.5], [26.7, -1.9, 68.7], [-25.4, -6.4, 11.9]])
LONG = np.array([[34.7, 22.4, 18.9], [37.6, 24.5, 19.6], [35.7, 23.1, 18.7], [28.2, 18.6, 16.1], [32.6, 27.0, 23.5]])
WIDE = np.array([[9.2, 8.1, 7.0, 5.5], [9.6, 8.5, 7.3, 5.8], [9.1, 8.0, 6.9, 5.5], [8.0, 7.0, 6.1, 4.8], [9.8, 10.7, 10.2, 8.8]])
EASY = np.radians([[4, 34, 66, 34], [1, 52, 74, 40], [-2, 62, 78, 42], [-7, 64, 74, 40]])   # spread, then the three bends
PINCH = -14.      # where on the handle, mm from the spoon's origin towards the bowl
HANDLE = np.array([0, 25., 0])


def hand(p):
    joints = np.zeros((5, 4, 3))
    for j in range(4):
        spread, *bend = p[4 * j:4 * j + 4]
        q, a = BASE[j], 0.
        joints[j, 0] = q
        for k in range(3):
            a += bend[k]
            d = np.array([-np.sin(spread) * np.cos(a), -np.sin(a), np.cos(spread) * np.cos(a)])
            q = q + d * LONG[j, k]
            joints[j, k + 1] = q
    # the thumb's root swings two ways and rolls; its other joints bend one way
    turn = R.from_rotvec(p[16:19])
    joints[4, 0] = BASE[4]
    q, a = BASE[4], 0.
    for k in range(3):
        a += [0, p[19], p[20]][k]
        q = q + turn.apply([np.sin(a), 0, np.cos(a)]) * LONG[4, k]
        joints[4, k + 1] = q
    return joints


REST = np.r_[EASY.ravel(), np.radians([35, -38, 0]), np.radians([12, 22])]


def spoon(p):
    return R.from_rotvec(p[21:24]), p[24:27]


def wanted():
    """The hand comes from below and in front; the bowl points across the body."""
    z = np.array([.58, .66, .48])
    z /= np.linalg.norm(z)
    x = -(np.array([0, 1, 0]) - z[1] * z)
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(z, x), z], 1).T     # spoon axes seen from the wrist, as columns


def wanted_toast():
    """The hand comes in along -x with the palm up, rolled a third of the way back towards him."""
    z = np.array([-.96, .24, .06])
    z /= np.linalg.norm(z)
    y = np.array([0, -.8, .6])
    y -= z * (y @ z)
    y /= np.linalg.norm(y)
    return np.stack([np.cross(y, z), y, z], 1).T


WHAT = sys.argv[1] if len(sys.argv) > 1 else 'spoon'
AXES = R.from_matrix(wanted() if WHAT == 'spoon' else wanted_toast())


SLAB = np.array([54., 45.])      # half the bread, and its height


FLAT = np.r_[np.radians([6, 22, 30, 16, 1, 26, 30, 16, -4, 28, 30, 16, -9, 26, 30, 16]), np.radians([20, -50, 0]), np.radians([14, 20])]


def toast(p):
    j = hand(p)
    turn, o = spoon(p)
    local = turn.inv().apply(j.reshape(-1, 3) - o).reshape(5, 4, 3)
    mid = lambda f, k, u: local[f, k] * (1 - u) + local[f, k + 1] * u
    r = []
    thumb = mid(4, 2, .7)
    r += list((thumb - [36, SLAB[1] + 8.6, 26]) * [.16, 1.2, .16])
    for f, (x, z) in enumerate([(-24, 27), (-30, 8), (-24, -11), (-8, -29)]):
        pad = mid(f, 2, .6)
        r += list((pad - [x, -WIDE[f, 2] * .93, z]) * [.12, 1.2, .3])
        r += [.7 * (mid(f, 1, .8)[1] + WIDE[f, 2] * 1.02)]
    pts = [(f, mid(f, k, u), WIDE[f, k] * (1 - u) + WIDE[f, k + 1] * u) for f in range(5) for k in range(3) for u in (.25, .6, .95)]
    palm = [(9, turn.inv().apply(np.array(q) - o), w) for q, w in (([-20, -4, 45], 14), ([0, -4, 45], 14), ([20, -4, 40], 13), ([-10, -6, 15], 16), ([12, -6, 15], 15), ([-14, -8, 66], 11), ([14, -8, 62], 11))]
    for f, q, w in pts + palm:
        d = np.array([max(abs(q[0]) - SLAB[0] + 6, 0), max(q[1] - SLAB[1] + 6, 6 - q[1], 0), max(abs(q[2]) - SLAB[0] + 6, 0)])
        out = np.linalg.norm(d) - 6
        r.append(1.3 * max(0, w * .93 - out))
    for a in range(len(pts)):
        for b in range(a):
            if pts[a][0] != pts[b][0]:
                r.append(1.2 * max(0, (pts[a][2] + pts[b][2]) * .95 - np.linalg.norm(pts[a][1] - pts[b][1])))
    r += list(.11 * np.degrees(p[:21] - FLAT))
    lo, hi = np.radians([-14, -12, 0, 0]), np.radians([16, 88, 105, 62])
    f = p[:16].reshape(4, 4)
    r += list(.5 * np.degrees(np.maximum(0, lo - f) + np.maximum(0, f - hi)).ravel())
    r += list(.5 * np.degrees([max(0, -p[19] - .15), max(0, p[19] - .9), max(0, -p[20] - .3), max(0, p[20] - 1.1)]))
    r += list(.14 * np.degrees((turn * AXES.inv()).as_rotvec()))
    return np.array(r)


def cost(p):
    j = hand(p)
    turn, o = spoon(p)
    local = turn.inv().apply(j.reshape(-1, 3) - o).reshape(5, 4, 3) - HANDLE
    mid = lambda f, k, u: local[f, k] * (1 - u) + local[f, k + 1] * u
    r = []
    thumb = mid(4, 2, .72)
    r += list((thumb - [0, 1.6 + 9.0, PINCH]) / 1.)
    index = mid(0, 2, .30)
    r += list((index - [0, -1.8 - 6.8, PINCH + 9]) * [.5, 1.2, .35])
    middle = mid(1, 2, .45)
    r += list((middle - [0, -1.8 - 6.9, PINCH + 25]) * [.3, .9, .25])
    # the pads lie across the handle, not along it
    way = (local[4, 3] - local[4, 2]) / LONG[4, 2]
    r += [3 * way[1] + .6]
    # nothing passes through anything else
    pts = [(f, (local[f, k] * (1 - u) + local[f, k + 1] * u), WIDE[f, k] * (1 - u) + WIDE[f, k + 1] * u) for f in range(5) for k in range(3) for u in (.25, .6, .95)]
    for a in range(len(pts)):
        fa, pa, ra = pts[a]
        # the handle is a flat bar 12 mm wide
        if -89 < pa[2] < 23:
            dx, dy = max(abs(pa[0]) - 5.5, 0), max(abs(pa[1]) - 1.5, 0)
            r.append(1.4 * max(0, ra * .97 - np.hypot(dx, dy)))
        for b in range(a):
            fb, pb, rb = pts[b]
            if fa != fb:
                r.append(1.2 * max(0, (ra + rb) * .95 - np.linalg.norm(pa - pb)))
    # palm: a slab
    r += list(.06 * np.degrees(p[:21] - REST))
    lo, hi = np.radians([-12, -5, 0, 0]), np.radians([14, 88, 105, 62])
    f = p[:16].reshape(4, 4)
    r += list(.5 * np.degrees(np.maximum(0, lo - f) + np.maximum(0, f - hi)).ravel())
    r += list(.5 * np.degrees([max(0, -p[19] - .15), max(0, p[19] - .9), max(0, -p[20] - .2), max(0, p[20] - 1.1)]))
    r += list(.16 * np.degrees((turn * AXES.inv()).as_rotvec()))
    return np.array(r)


best = None
rng = np.random.default_rng(3)
for n in range(9):
    start = [-45, -45, 95] if WHAT == 'spoon' else AXES.apply([-108, -8, -20])
    p0 = np.r_[(REST if WHAT == 'spoon' else FLAT) + rng.normal(0, .08, 21) * (n > 0), AXES.as_rotvec(), start + rng.normal(0, 14, 3) * (n > 0)]
    s = least_squares(cost if WHAT == 'spoon' else toast, p0, max_nfev=140)
    if best is None or s.cost < best.cost:
        best = s
p = best.x
turn, o = spoon(p)
j = hand(p)
local = turn.inv().apply(j.reshape(-1, 3) - o).reshape(5, 4, 3)
axes = turn.inv().as_matrix()
w = turn.inv().apply(-o)
v = lambda a: '{' + ','.join(f'{x:.2f}f' for x in a) + '}'
if __name__ == '__main__':
    print('cost', round(best.cost, 2), 'bends', np.degrees(p[:21]).round().tolist())
    print('spoon turned from the wanted', np.degrees((turn * AXES.inv()).as_rotvec()).round(1))
    print(f'    return Frame::look({v(w)},V{v(axes[:, 2])},V{v(axes[:, 1])});')
    for f in range(5):
        print(f'    g.bend({f},{v(local[f, 0])},{v(local[f, 1])},{v(local[f, 2])},{v(local[f, 3])});')
