#!/usr/bin/env python3
"""CAMERA MOTION REPORT for a camera path from tools/mvqa/campath.mts.

  python3 tools/mvqa/camana.py cam.jsonl                 per-shot report + kinks/pops + whips
  python3 tools/mvqa/camana.py cam.jsonl --speed 8.5 13.7 [--step 3]   the speed over time, as a bar chart

Every number is how fast the picture moves on screen, in PIXELS PER FRAME at the full release size (1080 tall for
16:9, 1920 tall for 9:16; picked from the probe's aspect, or --h): the subject at the focus distance, from the pan,
tilt, truck and crane (h, v), the push / zoom (z: the image scaling at the frame's edge) and the roll.
  maxv / meanv     the shot's peak and mean speed. Calm is under ~CALM_PX; over WHIP_PX it reads as a whip.
  v@in / v@out     the speed at the shot's first / last frame (a shot that starts or ends moving cuts mid-move)
  maxacc           the largest frame-to-frame change of speed: a KINK (a move that starts or stops on a corner, two
                   moves that don't blend) or, as two equal spikes on consecutive frames, a POP (the camera jumped
                   in one frame: usually a camera tied to something that changes discretely, e.g. a figure's pose)
  never-rests      a shot over ~0.7 s whose speed never drops under REST_PX (constant drift)
  wobble xN        N reversals of direction at a visible speed (handheld shake, fidget)
Cuts are frames where the picture jumps more than CUT_PX (or zooms CUT_ZOOM / rolls CUT_ROLL); two or more "cuts"
in a row are a WHIP (a pan faster than a cut). The user's rule (2026-10-19, docs/progress/mv/brief.md): a camera
holds still within a shot or makes one slow, eased, motivated move; never jerky, never fidgety.
"""
import json, sys, math

CUT_PX = 150      # a frame that jumps more than this is a cut
CUT_ZOOM = 60     # ... or zooms this much
CUT_ROLL = 40     # ... or rolls this much
KINK_PX = 2.0     # speed change per frame worth listing (px/frame²)
MOVING_PX = 1.5   # a shot "starts/ends moving" above this
REST_PX = 0.8     # "never-rests": the speed never drops below this
WOBBLE_PX = 0.3   # a direction reversal counts as wobble above this speed
CALM_PX = 25      # rough guide: a calm move peaks under this
WHIP_PX = 60      # rough guide: a move over this reads as a whip

args = sys.argv[1:]
path = args[0]
opt = {}
i = 1
while i < len(args):
    if args[i] == '--speed':
        opt['speed'] = (float(args[i + 1]), float(args[i + 2])); i += 3
    elif args[i] in ('--h', '--step'):
        opt[args[i][2:]] = float(args[i + 1]); i += 2
    else:
        i += 1
rows, meta = [], {}
for l in open(path):
    if not l.startswith('{'): continue
    o = json.loads(l)
    if 'meta' in o: meta = o['meta']
    else: rows.append(o)
H = opt.get('h') or (1920 if meta.get('h', 216) > meta.get('w', 384) else 1080)

def sub(a, b): return [a[k] - b[k] for k in range(3)]
def dot(a, b): return sum(a[k] * b[k] for k in range(3))
def cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]

V = [None]
for i in range(1, len(rows)):
    A, B = rows[i - 1], rows[i]
    d, u = A['d'], A['u']
    r = cross(d, u)
    f = max(A['focus'], 0.3)
    k = H / (2 * math.tan(math.radians(A['fov']) / 2))
    dd, dp = sub(B['d'], A['d']), sub(B['p'], A['p'])
    hx = (dot(dd, r) + dot(dp, r) / f) * k
    vy = (dot(dd, u) + dot(dp, u) / f) * k
    zm = (math.log(math.tan(math.radians(B['fov']) / 2)) - math.log(math.tan(math.radians(A['fov']) / 2))) * H / 2 - dot(dp, d) / f * H / 2
    roll = dot(sub(B['u'], A['u']), r) * H / 2
    V.append((hx, vy, zm, roll))
spd = lambda v: math.hypot(v[0], v[1]) + abs(v[2]) + abs(v[3])

if 'speed' in opt:
    a, b = opt['speed']
    st = int(opt.get('step', 3))
    sel = [i for i in range(1, len(rows)) if a <= rows[i]['t'] <= b]
    for i in sel[::st]:
        hx, vy, zm, roll = V[i]
        print(f"{rows[i]['t']:7.2f} h{hx:6.1f} v{vy:6.1f} z{zm:6.1f} {'#' * int(min(80, spd(V[i])))}")
    sys.exit(0)

cuts = set(i for i in range(1, len(V)) if math.hypot(V[i][0], V[i][1]) > CUT_PX or abs(V[i][2]) > CUT_ZOOM or abs(V[i][3]) > CUT_ROLL)
whips, run = [], []
for i in sorted(cuts):
    if run and i == run[-1] + 1: run.append(i)
    else:
        if len(run) >= 2: whips.append(run)
        run = [i]
if len(run) >= 2: whips.append(run)
bounds = [0] + sorted(cuts) + [len(rows)]
print(f"{meta.get('video', '?')} {meta.get('w', '?')}x{meta.get('h', '?')} · px per frame at {int(H)} tall")
print("shot      t0      t1   dur  maxv meanv  v@in v@out  maxacc   flags")
kinks = []
for s in range(len(bounds) - 1):
    a, b = bounds[s], bounds[s + 1]
    vs = [V[i] for i in range(a + 1, b) if V[i]]
    if not vs: continue
    sp = [spd(v) for v in vs]
    acc = []
    for i in range(a + 2, b):
        p, q = V[i - 1], V[i]
        acc.append((math.hypot(q[0] - p[0], q[1] - p[1]) + abs(q[2] - p[2]) + abs(q[3] - p[3]), i))
    ma = max(acc) if acc else (0, a)
    flags = []
    if sp[0] > MOVING_PX: flags.append(f"starts-moving({sp[0]:.1f})")
    if sp[-1] > MOVING_PX: flags.append(f"ends-moving({sp[-1]:.1f})")
    if min(sp) > REST_PX and len(sp) > 20: flags.append("never-rests")
    rev = sum(1 for j in range(2, len(vs)) for c in (0, 1) if vs[j][c] * vs[j - 1][c] < 0 and abs(vs[j][c]) > WOBBLE_PX and abs(vs[j - 1][c]) > WOBBLE_PX)
    if rev >= 3: flags.append(f"wobble x{rev}")
    if max(sp) > WHIP_PX: flags.append("FAST")
    for x, i in acc:
        if x > KINK_PX: kinks.append((i, x))
    print(f"{s:4d} {rows[a]['t']:7.2f} {rows[b - 1]['t']:7.2f} {(b - a) / 30:5.2f} {max(sp):5.1f} {sum(sp) / len(sp):5.1f} {sp[0]:5.1f} {sp[-1]:5.1f} {ma[0]:5.1f}@{rows[ma[1]]['t']:.2f}  {' '.join(flags)}")
print("\nwhips (the picture moves faster than a cut for 2+ frames):")
for w in whips: print(f"  {rows[w[0]]['t']:7.2f}–{rows[w[-1]]['t']:7.2f}  {len(w)} frames, up to {max(spd(V[i]) for i in w):.0f} px/frame")
if not whips: print("  none")
print(f"\nkinks and pops (speed change > {KINK_PX} px/frame², runs merged; a 'pop' is a one-frame jump):")
runs = []
for i, x in kinks:
    if runs and i <= runs[-1][1] + 1: runs[-1] = [runs[-1][0], i, max(runs[-1][2], x), runs[-1][3] + 1]
    else: runs.append([i, i, x, 1])
for a, b, x, n in runs:
    pop = n <= 2 and x > 3 * KINK_PX
    print(f"  {rows[a]['t']:7.2f}–{rows[b]['t']:7.2f}  peak {x:5.1f}{'  POP' if pop else ''}")
if not runs: print("  none")
