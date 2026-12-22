#!/bin/bash
# clip.sh SHOW FROM TO NAME [WIDTH HEIGHT SAMPLES] : a clip with the song's sound, out/numbers/NAME.mp4
set -euo pipefail
cd "$(dirname "$0")/../.."
. tools/dev/gpu-lane.sh
show=$1 from=$2 to=$3 name=$4 w=${5:-960} h=${6:-540} s=${7:-8}
f=$(awk "BEGIN{printf \"%d\",$from*30+.5}") n=$(awk "BEGIN{printf \"%d\",($to-$from)*30+.5}")
nice -n 10 out/numbers/stage "$show" "$w" "$h" "$s" "$f" "$n" | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s "${w}x$h" -r 30 -i - \
  -ss "$from" -i "public/audio/${AUDIO:-$show}.m4a" -shortest -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 160k "out/numbers/$name.mp4"
echo "out/numbers/$name.mp4"
