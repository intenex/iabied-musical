#!/bin/bash
# look.sh NAME SHOW "SECONDS ..." [WIDTH HEIGHT SAMPLES] : a contact sheet of single frames, out/numbers/NAME.png; SECONDS can be "shots" or "shots FROM TO"
# STAGE=another build
set -euo pipefail
cd "$(dirname "$0")/../.."
# BUILD=1 builds first, and stops if that fails
if [ -n "${BUILD:-}" ]; then show/numbers/build.sh 2> out/numbers/build.log || { grep -A4 "error:" out/numbers/build.log; echo "BUILD FAILED"; exit 1; }; fi
. tools/dev/gpu-lane.sh
name=$1 show=$2 times=$3 w=${4:-960} h=${5:-540} s=${6:-8}
d=out/numbers/look-$name; mkdir -p "$d"; rm -f "$d"/*.png
# "shots" looks at the middle of every shot; "shots 40 80" only at those between 40 and 80 seconds
if [[ "$times" == shots* ]]; then read -r _ from to <<<"$times"
  times=$(${STAGE:-out/numbers/stage} "$show" shots | awk -v a="${from:-0}" -v b="${to:-9999}" 'NR>1&&p>=a&&p<b{printf "%.2f ",(p+$1)/2}{p=$1}END{if(p>=a&&p<b)printf "%.2f ",p+1}')
fi
frames=$(for t in $times; do awk "BEGIN{printf \"%d,\",$t*30+.5}"; done)
nice -n 10 ${STAGE:-out/numbers/stage} "$show" "$w" "$h" "$s" "$frames" | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s "${w}x$h" -i - -start_number 0 "$d/%03d.png"
i=$(wc -w <<<"$times" | tr -d ' ')
echo "$times"
n=$i; c=${COLS:-$(( n<3 ? n : 3 ))}
ffmpeg -loglevel error -y -i "$d/%03d.png" -vf "tile=${c}x$(( (n+c-1)/c )):padding=6:color=0x202020" -frames:v 1 "out/numbers/$name.png"
echo "out/numbers/$name.png"
