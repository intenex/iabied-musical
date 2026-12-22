#!/bin/bash
# play.sh NAME FILM FROM TO [WIDTH HEIGHT SAMPLES] : a stretch of a June and Felix film with its sound, out/figure/NAME.mp4
set -euo pipefail
cd "$(dirname "$0")/../.."
. tools/dev/gpu-lane.sh
name=$1 id=$2 from=$3 to=$4 w=${5:-1280} h=${6:-720} s=${7:-4}; mkdir -p out/figure
export FIGURE=$([ -n "${OLD:-}" ] && echo 0 || echo 1)
start=$(python3 -c "print(round($from*30))") count=$(python3 -c "print(round(($to-$from)*30))")
sound=(); for a in show/voice/scene-$id.mp3 public/show/voice/scene-$id.mp3 out/june-felix/landscape/$id.mp4; do [ -f "$a" ] && sound=(-ss "$from" -t "$(python3 -c "print($to-$from)")" -i "$a") && break; done
nice -n 10 "${ENGINE:-out/june-felix/stage-standard}" "$w" "$h" "$s" scene "$id" "$start" "$count" | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s "${w}x$h" -r 30 -i - ${sound[@]+"${sound[@]}"} -pix_fmt yuv420p -crf 18 -shortest "out/figure/$name.mp4"
echo "out/figure/$name.mp4"
