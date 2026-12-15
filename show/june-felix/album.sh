#!/bin/bash
# Reprint the four household snapshots from the native rigs.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
out=out/june-felix
mkdir -p "$out"
if [[ $# != 0 ]]; then echo "Usage: bash $0" >&2;exit 2;fi
node_modules/.bin/tsx "$src/fitting.mts"
job=$(mktemp -d "$out/.album.XXXXXXXX")
trap 'rm -rf "$job"' EXIT
xcrun -sdk macosx clang++ -std=c++20 -DJF_FINE=1 -fobjc-arc -O3 -Wall -Wextra -Wno-unused-parameter \
  -framework Metal -framework Foundation -framework CoreGraphics -framework CoreText "$src/album.mm" -o "$job/album"
"$job/album" 880 24 | ffmpeg -nostdin -v error -xerror -f rawvideo -pix_fmt rgba -s 880x1000 -r 1 -i - \
  -c:v mjpeg -q:v 2 -pix_fmt yuvj444p -threads 2 -start_number 0 "$job/%d.jpg"
mkdir -p "$src/prints"
index=0
for name in autumn pier school summer; do
  test -s "$job/$index.jpg"
  mv "$job/$index.jpg" "$src/prints/$name.jpg"
  index=$((index+1))
done
