#!/bin/bash
# The small samples for the source branch. None of these files are used by
# the show or its release pipeline. Use full masters and camera negatives.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix/review
out=${1:-out/june-felix}
sample_image() {
  ffmpeg -v error -y -nostdin -xerror -threads 2 "$@" -q:v 2 -pix_fmt yuvj444p \
    -frames:v 1 -update 1 "$src/$name.jpg"
}
name=cast
sample_image -i "$out/characters/June.png" -i "$out/characters/Felix.png" \
  -i "$out/characters/Okafor.png" -i "$out/characters/Ada.png" \
  -filter_complex_threads 3 -filter_complex \
  '[0:v]scale=480:600:flags=lanczos[a];[1:v]scale=480:600:flags=lanczos[b];[2:v]scale=480:600:flags=lanczos[c];[3:v]scale=480:600:flags=lanczos[d];[a][b][c][d]hstack=4'
name=offer
sample_image -i "$out/stills/book-01-0368-landscape.png" -vf 'scale=1920:1080:flags=lanczos'
ffmpeg -v error -nostdin -y -xerror -threads 3 -i "$out/landscape/book-01.mp4" \
  -map 0:v -map 0:a -map_metadata -1 -t 36.5 -vf 'scale=1280:720:flags=lanczos' \
  -c:v libx264 -preset slow -crf 18 -threads 3 -pix_fmt yuv420p -g 120 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a copy -movflags +faststart "$src/offer.mp4"
