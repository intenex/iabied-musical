#!/bin/zsh
# usage: tools/toycam/finaldiff.sh <out> <baseA> <baseB> <film...>     (bases as http://127.0.0.1:5198)
# (Node 22 and PY, a python3 with numpy and PIL, from tools/toyqa/env.sh: NODE_BIN / nvm; check a machine with
#  tools/toyqa/preflight.sh)
#
# A pin against its release: every shot of each film at 0.02, 0.25, 0.5, 0.75 and 0.98 of it, both aspects, rendered
# small from two servers (A the release commit, B the pinned tree). Compares each frame's final camera ([toy-final],
# &toycamdebug: moved past 1.5 mm or 0.05 deg) and its pixels (mean absolute difference per channel). One line per
# film and aspect in <out>/log.txt. A camera that holds while the pixels move is the cast or the set, not the pin.
# SHOTS: the tree whose director gives the shot list (default this repo; set it to B's worktree when this tree is ahead).
# One headless job: run nothing else that renders meanwhile.
out=${1:a}; A=$2; B=$3; shift 3; mkdir -p $out
ROOT=${0:a:h:h:h}; cd $ROOT; . $ROOT/tools/toyqa/env.sh
for v in "$@"; do
  for asp in land port; do
    # (each aspect's own list: 9:16 has the script's `@shot port …` cuts, director.ts PORT_SHOT)
    if [[ $v == *~* ]]; then sh=$(ASP=$asp R=${SHOTS:-$ROOT} npx tsx tools/toycam/shots.mts ${v%%~*} ${v#*~} 2>/dev/null); else sh=$(ASP=$asp R=${SHOTS:-$ROOT} npx tsx tools/toycam/shots.mts $v 2>/dev/null); fi
    ts=$(echo "$sh" | awk '/^SHOT/ {a=$2; b=$3; for (k=0;k<5;k++) { f=(k==0?0.02:(k==4?0.98:k*0.25)); printf "%s%.3f", (c++?",":""), a+(b-a)*f }}')
    if [ $asp = port ]; then WH="--w 216 --h 384"; else WH="--w 384 --h 216"; fi
    for s in A B; do
      base=${(P)s}; rm -rf $out/f$s
      npx tsx render/frames.ts --video book-$v ${=WH} --base $base --at $ts --q "&toycamdebug" --out $out/f$s > $out/full$s.txt 2>&1
      grep -o '\[toy-final\].*' $out/full$s.txt | awk '{print $3, $4, $6, $8, $10}' | sort -u -k1,1n > $out/$v-$asp-$s.txt
    done
    $PY -I - $out $v $asp <<'PY' >> $out/log.txt
import sys, os
import numpy as np
from PIL import Image
o, v, asp = sys.argv[1:]
def rd(s):
    d = {}
    for l in open(f'{o}/{v}-{asp}-{s}.txt'):
        t, k, p, q, f = l.split(); d[t] = (k, [float(x) for x in p.split(',')], [float(x) for x in q.split(',')], float(f))
    return d
a, b = rd('A'), rd('B')
ts = [t for t in a if t in b]
dl = {t: (max(abs(x - y) for x, y in zip(a[t][1] + a[t][2], b[t][1] + b[t][2])), abs(a[t][3] - b[t][3]), a[t][0], b[t][0]) for t in ts}
moved = [t for t in ts if dl[t][2] != dl[t][3] or dl[t][0] > 0.0015 or dl[t][1] > 0.05]
px = []
for f in sorted(os.listdir(f'{o}/fA')):
    if not f.endswith('.png') or not os.path.exists(f'{o}/fB/{f}'): continue
    x = np.asarray(Image.open(f'{o}/fA/{f}').convert('RGB')).astype(int); y = np.asarray(Image.open(f'{o}/fB/{f}').convert('RGB')).astype(int)
    px.append((np.abs(x - y).mean(), float(f.split('_')[-1][:-4])))
worst = sorted(moved, key=lambda t: -dl[t][0])[:6]
w = ', '.join(f'{dl[t][2]} {t} {dl[t][0] * 100:.1f}cm' for t in worst)
print(f'{v} {asp}: cameras {len(moved)}/{len(ts)} moved, max {max([dl[t][0] for t in ts] or [0]) * 100:.1f} cm' + (f' (worst {w})' if worst else '') + f'; frames {len(px)}, px mean max {max(px)[0]:.2f} at {max(px)[1]:.2f}, >0.5: {sum(d > 0.5 for d, _ in px)}, >2: {sum(d > 2 for d, _ in px)}')
PY
    rm -rf $out/fA $out/fB $out/fullA.txt $out/fullB.txt $out/$v-$asp-A.txt $out/$v-$asp-B.txt
  done
done
echo ALLDONE >> $out/log.txt
