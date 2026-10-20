#!/usr/bin/env bash
# The gauntlet review pack (docs/17-pixar-bar.md): renders the fixed review set (tools/gauntlet/moments.txt) at one commit,
# so a fresh critic judges the real pixels against Pixar, blind.
#
#   bash tools/gauntlet/pack.sh <commit|work> <out-dir> [set=all] [port=5195]   (pack ports: 5195, 5197, 5199; builders use 5188, 5191, 5207)
#
#   <commit>  a clean worktree out/wtpack-<port> is checked out at it and served by its own vite dev server on <port>
#   work      renders from the shared dev server on :5178 instead (the working tree with everyone's edits; quick look only)
#   set       face | body | acting | all (the moments' first column)
#
# Writes <out-dir>/ours/<label>_<land|port>.jpg (a full-size still at the moment's middle) and <label>_<aspect>_strip.jpg
# (12 fps, 6 across, each frame captioned with time, word and expected mouth shape), <out-dir>/lab/ (the face lab sheet),
# <out-dir>/pairs/<cat>_<label>_<strip|still>_{X,Y}.jpg (ours against a random ref/pixar/bar/<cat>/ frame, order random)
# and the answer key at <out-dir>.key.json (outside the pack: never show it to the critic). Log: <out-dir>.log.
set -euo pipefail
REPO=$(cd "$(dirname "$0")/../.." && pwd)
cd "$REPO"
NODE22=${NODE_BIN:-$(ls -d "$HOME"/.nvm/versions/node/v22.*/bin 2>/dev/null | sort -V | tail -1)}  # Node 22: NODE_BIN, else the newest nvm 22.x
[ -n "$NODE22" ] && export PATH=$NODE22:$PATH
PY=${PACK_PY:-$HOME/.venvs/iabied-align/bin/python}   # any python with Pillow (PACK_PY); falls back to python3
[ -x "$PY" ] || PY=$(command -v python3)
commit=${1:?commit or work}
out=${2:?out dir}
set=${3:-all}
port=${4:-5195}
STRIP_W=960; STRIP_H=540      # strip frames render at this size (port swaps them), then tile 480 px wide (port 300)
STILL_Q='&toysamples=8'        # full-size stills: a fixed sample count, so a heavy frame can't stall the pack
STRIP_Q='&toysamples=4'
mkdir -p "$out/ours" "$out/lab" "$out/pairs"
exec > >(tee -a "$out.log") 2>&1

if [ "$commit" = work ]; then
  base=http://127.0.0.1:5178
  sha=$(git rev-parse --short HEAD)+work
else
  wt=$REPO/out/wtpack-$port
  for pid in $(lsof -ti tcp:$port -sTCP:LISTEN 2>/dev/null); do  # free the port only if it's this pack's own server
    if lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | grep -q "wtpack-$port"; then kill "$pid"; else echo "port $port is in use by another server (pid $pid); pick another port"; exit 1; fi
  done
  if [ -d "$wt" ]; then
    git -C "$wt" checkout -q --detach "$commit"
  else
    git worktree prune
    git worktree add -q --detach "$wt" "$commit"
    ln -s "$REPO/node_modules" "$wt/node_modules"
  fi
  bash "$(git -C "$wt" rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" "$wt"  # Chrome for Testing, never the user's Chrome
  sha=$(git -C "$wt" rev-parse --short HEAD)
  (cd "$wt" && nohup ./node_modules/.bin/vite --port "$port" --strictPort --host 127.0.0.1 > "$out.vite.log" 2>&1 &)
  for i in $(seq 1 60); do
    [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/")" = 200 ] && break
    sleep 1
  done
  base=http://127.0.0.1:$port
fi
echo "=== pack $set at $sha from $base → $out ($(date -u +%H:%M:%S))"
echo "$sha" > "$out/COMMIT"

times() { # t0 dur → 12 fps times
  python3 -c "import sys; t0,d=float(sys.argv[1]),float(sys.argv[2]); print(','.join(f'{t0+k/12:.3f}' for k in range(round(d*12))))" "$1" "$2"
}

grep -v '^#' tools/gauntlet/moments.txt | grep -v '^\s*$' | while IFS='|' read -r mset cat video t0 dur cam aspects label; do
  mset=$(echo $mset); cat=$(echo $cat); video=$(echo $video); t0=$(echo $t0); dur=$(echo $dur)
  cam=$(echo $cam); aspects=$(echo $aspects); label=$(echo $label)
  [ "$set" = all ] || [ "$set" = "$mset" ] || continue
  # (cam: shot, wide, or a free camera x,y,z,tx,ty,tz,fov)
  q=''; case "$cam" in shot) ;; wide) q='&toycam=wide' ;; *) q="&toycam=$cam" ;; esac
  for asp in land port; do
    [ "$aspects" = both ] || [ "$aspects" = "$asp" ] || continue
    if [ $asp = land ]; then sw=$STRIP_W; sh=$STRIP_H; fw=1920; fh=1080; tw=480; else sw=$STRIP_H; sh=$STRIP_W; fw=1080; fh=1920; tw=300; fi
    tmp="$out/.tmp/$label-$asp"; rm -rf "$tmp"; mkdir -p "$tmp/strip" "$tmp/still"
    mid=$(python3 -c "print(f'{$t0+$dur/2:.3f}')")
    echo "--- $label $asp ($video $t0+$dur, $cam)"
    npx tsx render/frames.ts --base "$base" --video "$video" --w $sw --h $sh --at "$(times $t0 $dur)" --q "$STRIP_Q$q" --out "$tmp/strip" < /dev/null > "$tmp/strip.log" 2>&1 \
      || { echo "FAIL strip $label $asp (see $tmp/strip.log)"; continue; }
    npx tsx render/frames.ts --base "$base" --video "$video" --w $fw --h $fh --at "$mid" --q "$STILL_Q$q" --out "$tmp/still" < /dev/null > "$tmp/still.log" 2>&1 \
      || { echo "FAIL still $label $asp"; continue; }
    "$PY" -I tools/gauntlet/packlib.py strip "$tmp/strip" "public/show/timing/$video.json" "$t0" "$out/ours/${label}_${asp}_strip.jpg" $tw < /dev/null
    "$PY" -I -c "from PIL import Image; import glob,sys; Image.open(sorted(glob.glob(sys.argv[1]+'/*.png'))[0]).convert('RGB').save(sys.argv[2], quality=92)" "$tmp/still" "$out/ours/${label}_${asp}.jpg"
  done
done

# The face lab: the face builder's expression sheet if it exists at this commit, else the cast lab's heads and visemes.
src=${wt:-$REPO}
if [ -f "$src/src/cinema/labs/look-toy-face.ts" ]; then
  lab=look-toy-face
  at=$(grep -o 'LAB_TIMES: *[0-9.,]*' "$src/src/cinema/labs/look-toy-face.ts" | head -1 | sed 's/LAB_TIMES: *//')
else
  lab=look-toy; at=4,5,6,7,8,9,10,11,14,15,16,17
fi
if [ "$set" = all ] || [ "$set" = face ]; then
  echo "--- lab $lab at $at"
  npx tsx render/frames.ts --base "$base" --lab $lab --video easy-3d --at "$at" --q "$STILL_Q" --out "$out/lab" --sheet < /dev/null > "$out/.tmp/lab.log" 2>&1 || echo "FAIL lab"
  for f in "$out"/lab/*.png; do [ -f "$f" ] && "$PY" -I -c "from PIL import Image; import sys; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[1][:-4]+'.jpg', quality=92)" "$f" && rm "$f"; done
fi

"$PY" -I tools/gauntlet/packlib.py pairs "$out" tools/gauntlet/moments.txt "$set" ref/pixar/bar "$out.key.json" "$(basename "$out")"
rm -rf "$out/.tmp"
if [ "$commit" != work ]; then for pid in $(lsof -ti tcp:$port -sTCP:LISTEN 2>/dev/null); do lsof -a -p "$pid" -d cwd -Fn | grep -q "wtpack-$port" && kill "$pid"; done; fi
echo "=== pack done $(date -u +%H:%M:%S): $(ls "$out/ours" | wc -l | tr -d ' ') ours, $(ls "$out/pairs" | wc -l | tr -d ' ') pair images, $(ls "$out/lab" | wc -l | tr -d ' ') lab"
