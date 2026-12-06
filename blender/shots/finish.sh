#!/bin/bash
# Turn a shot's rendered frames into an mp4 with the reference cut's audio, plus a side-by-side
# against the reference (ours left, the cut right) for review.
#
#   bash blender/shots/finish.sh june_mcu 72.033 5.267 [reference.mp4]
# Writes out/blender/shots/<shot>/<shot>.mp4 and <shot>_vs_ref.mp4.
set -euo pipefail
shot="$1"; t0="$2"; dur="$3"
ref="${4:-$HOME/Downloads/scene01-anim-full-phone.mp4}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
dir="$root/out/blender/shots/$shot"
ffmpeg -y -loglevel error -framerate 24 -i "$dir/f_%04d.png" -ss "$t0" -t "$dur" -i "$ref" \
  -map 0:v -map 1:a -c:v libx264 -pix_fmt yuv420p -crf 17 -c:a aac -b:a 192k -shortest "$dir/$shot.mp4"
ffmpeg -y -loglevel error -i "$dir/$shot.mp4" -ss "$t0" -t "$dur" -i "$ref" \
  -filter_complex "[0:v]scale=960:540,setsar=1[a];[1:v]fps=24,scale=960:540,setsar=1[b];[a][b]hstack[v]" \
  -map "[v]" -map 0:a -c:v libx264 -pix_fmt yuv420p -crf 20 -c:a aac -b:a 160k -shortest "$dir/${shot}_vs_ref.mp4"
echo "$dir/$shot.mp4"
echo "$dir/${shot}_vs_ref.mp4"
