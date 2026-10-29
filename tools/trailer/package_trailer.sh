#!/usr/bin/env bash
# Package a built trailer (tools/trailer/build2.py --name <name>) into the site media folder out/trailer/site/<rev>/:
#   landscape/ + portrait/        adaptive HLS (render/hls.sh)
#   trailer-1280x720.mp4, trailer-720x1280.mp4   fallbacks, two-pass under Cloudflare's 25 MiB per-file cap
#   trailer-1920x1080.jpg, trailer-1080x1920.jpg   posters (the title card), og-1200x630.jpg the link preview
# The hero loop and the song tiles are packaged by hero.py and previews.py (into the rev hero.json names).
#   bash tools/trailer/package_trailer.sh trailer4 r4
# A translated cut (build2.py --lang ja) packages into its own folder beside the English, <rev>/<lang>/ (the site's
# trailerIn(lang) in src/site/home/media.ts):
#   bash tools/trailer/package_trailer.sh trailer5 r5 ja
set -euo pipefail
cd "$(dirname "$0")/../.."
NAME=${1:?trailer name, e.g. trailer4}
REV=${2:?media rev, e.g. r4}
LANG_ID=${3:-en}
PY=~/.venvs/iabied-align/bin/python
if [ "$LANG_ID" = en ]; then OUT=out/trailer/site/$REV; CUT=$NAME; else OUT=out/trailer/site/$REV/$LANG_ID; CUT=$NAME-$LANG_ID; fi
L=out/trailer/$CUT-1920x1080.mp4
P=out/trailer/$CUT-1080x1920.mp4
mkdir -p "$OUT"

bash render/hls.sh "$L" "$P" "$OUT"

# the fallbacks: size the video bitrate to the length so each file lands near 22 MB
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$L")
VK=$($PY -c "print(int((22e6 * 8 / $DUR - 128e3) / 1000))")
fallback() {
  ffmpeg -v error -y -i "$1" -vf "scale=${2}:${3}:flags=lanczos" -c:v libx264 -preset slow -b:v ${VK}k -maxrate $((VK * 16 / 10))k \
    -bufsize $((VK * 3))k -pass 1 -passlogfile "out/trailer/fb-$CUT" -an -f mp4 /dev/null
  ffmpeg -v error -y -i "$1" -vf "scale=${2}:${3}:flags=lanczos" -c:v libx264 -preset slow -b:v ${VK}k -maxrate $((VK * 16 / 10))k \
    -bufsize $((VK * 3))k -pass 2 -passlogfile "out/trailer/fb-$CUT" -c:a aac -b:a 128k -movflags +faststart "$OUT/$4.mp4"
  rm -f out/trailer/fb-$CUT*
}
fallback "$L" 1280 720 trailer-1280x720
fallback "$P" 720 1280 trailer-720x1280

# posters and the link preview: the title card, once it has fully set
TT=$($PY -c "import json;d=json.load(open('out/trailer/$NAME-timeline.json'));s=next(x for x in d['shots'] if x['id']=='n-title');print(s['start']+2.4)")
ffmpeg -v error -y -ss "$TT" -i "$L" -frames:v 1 -q:v 3 "$OUT/trailer-1920x1080.jpg"
ffmpeg -v error -y -ss "$TT" -i "$P" -frames:v 1 -q:v 3 "$OUT/trailer-1080x1920.jpg"
ffmpeg -v error -y -ss "$TT" -i "$L" -frames:v 1 -vf "scale=1200:-2:flags=lanczos,crop=1200:630" -q:v 3 "$OUT/og-1200x630.jpg"

find "$OUT" -type f | wc -l
du -sh "$OUT"
find "$OUT" -type f -size +24M  # must print nothing (Cloudflare caps files at 25 MiB)
