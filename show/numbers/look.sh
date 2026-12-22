#!/bin/bash
# look.sh NAME SHOW "SECONDS ..." [WIDTH HEIGHT SAMPLES] : a contact sheet of single frames, out/numbers/NAME.png
set -euo pipefail
cd "$(dirname "$0")/../.."
# BUILD=1 builds first, and stops if that fails
if [ -n "${BUILD:-}" ]; then show/numbers/build.sh 2> out/numbers/build.log || { grep -A4 "error:" out/numbers/build.log; echo "BUILD FAILED"; exit 1; }; fi
. tools/dev/gpu-lane.sh
name=$1 show=$2 times=$3 w=${4:-960} h=${5:-540} s=${6:-8}
d=out/numbers/look-$name; mkdir -p "$d"; rm -f "$d"/*.png
i=0
for t in $times; do
  f=$(awk "BEGIN{printf \"%d\",$t*30+.5}")
  nice -n 10 out/numbers/stage "$show" "$w" "$h" "$s" "$f" 1 | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s "${w}x$h" -i - -frames:v 1 "$d/$(printf %03d $i).png"
  i=$((i+1))
done
n=$i; c=${COLS:-$(( n<3 ? n : 3 ))}
ffmpeg -loglevel error -y -i "$d/%03d.png" -vf "tile=${c}x$(( (n+c-1)/c )):padding=6:color=0x202020" -frames:v 1 "out/numbers/$name.png"
echo "out/numbers/$name.png"
