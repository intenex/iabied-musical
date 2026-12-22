#!/bin/bash
# strip.sh NAME SHOW FROM TO [EVERY] [WIDTH HEIGHT] : one small picture every EVERY seconds, 8 across, to check how things move. STAGE=another build
# out/numbers/NAME-1.png, -2.png ... (80 pictures each; row 1 starts at FROM, each row is 8*EVERY seconds)
set -euo pipefail
cd "$(dirname "$0")/../.."
. tools/dev/gpu-lane.sh
name=$1 show=$2 from=$3 to=$4 every=${5:-.4} w=${6:-480} h=${7:-270}
frames=$(awk -v a="$from" -v b="$to" -v e="$every" 'BEGIN{for(t=a;t<b;t+=e)printf "%d,",t*30+.5}')
find out/numbers -maxdepth 1 -name "$name-[0-9]*.png" -delete
nice -n 10 ${STAGE:-out/numbers/stage} "$show" "$w" "$h" 4 "$frames" | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s "${w}x$h" -i - -vf "tile=8x10:padding=4:color=0x202020" "out/numbers/$name-%d.png"
ls out/numbers/"$name"-*.png
