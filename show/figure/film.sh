#!/bin/bash
# film.sh NAME "ID:SECONDS ..." [WIDTH HEIGHT SAMPLES] : stills from the June and Felix films with the new figures, out/figure/NAME.png (OLD=1: the old ones)
set -euo pipefail
cd "$(dirname "$0")/../.."
. tools/dev/gpu-lane.sh
name=$1 w=${3:-960} h=${4:-540} s=${5:-6}; d=out/figure/film-$name; mkdir -p "$d"; find "$d" -name '*.png' -delete
export FIGURE=$([ -n "${OLD:-}" ] && echo 0 || echo 1)
python3 -c 'import sys
for part in sys.argv[1].split():
    name,times=part.split(":")
    for t in times.split(","): print(name,round(float(t)*30))' "$2" > "$d/list"
nice -n 10 "${ENGINE:-out/june-felix/stage-standard}" "$w" "$h" "$s" scan < "$d/list" | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s "${w}x$h" -i - -start_number 0 "$d/%03d.png"
n=$(wc -l < "$d/list" | tr -d ' ') c=${COLS:-3}; ((n<c)) && c=$n
ffmpeg -loglevel error -y -i "$d/%03d.png" -vf "tile=${c}x$(((n+c-1)/c)):padding=4" -frames:v 1 "out/figure/$name.png"; echo "out/figure/$name.png"
