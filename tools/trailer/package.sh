#!/usr/bin/env bash
# Package the trailer and the homepage's media into out/trailer/site/<rev>/ (see tools/trailer/README.md):
#   landscape/ + portrait/   adaptive HLS of the trailer (render/hls.sh)
#   trailer-1280x720.mp4, trailer-720x1280.mp4   progressive fallbacks
#   trailer-1920x1080.jpg, trailer-1080x1920.jpg the player's poster (the title card)
#   loop-1920x1080.mp4, loop-720x1280.mp4 (+ .jpg)  the silent hero loop (tools/trailer/loop.json)
#   previews/<song>.mp4 + .jpg                    the programme tiles (tools/trailer/previews.json)
# Needs the masters from build.py:  out/trailer/trailer-1920x1080.mp4 and trailer-1080x1920.mp4
set -euo pipefail
cd "$(dirname "$0")/../.."
PY=~/.venvs/iabied-align/bin/python
REV=$($PY -c "import json;print(json.load(open('tools/trailer/edit.json')).get('rev','r1'))")
OUT=out/trailer/site/$REV
L=out/trailer/trailer-1920x1080.mp4 P=out/trailer/trailer-1080x1920.mp4
mkdir -p "$OUT"

# 1. HLS (1080/720/480 renditions per aspect)
bash render/hls.sh "$L" "$P" "$OUT"

# 2. progressive fallbacks
ffmpeg -v error -y -i "$L" -vf scale=1280:720:flags=lanczos -c:v libx264 -preset slow -crf 22 -maxrate 3500k -bufsize 7000k \
  -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart "$OUT/trailer-1280x720.mp4"
ffmpeg -v error -y -i "$P" -vf scale=720:1280:flags=lanczos -c:v libx264 -preset slow -crf 22 -maxrate 3000k -bufsize 6000k \
  -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart "$OUT/trailer-720x1280.mp4"

# 3. the player's poster: the title card at full light
TT=$($PY -c "import json;tl=json.load(open('out/trailer/trailer-timeline.json'));s=next(x for x in tl if x['id']=='title');print(s['start']+2.4)")
ffmpeg -v error -y -ss "$TT" -i "$L" -frames:v 1 -q:v 3 "$OUT/trailer-1920x1080.jpg"
ffmpeg -v error -y -ss "$TT" -i "$P" -frames:v 1 -q:v 3 "$OUT/trailer-1080x1920.jpg"

# 4. the silent hero loop
$PY tools/trailer/build.py --edit tools/trailer/loop.json --name loop
ffmpeg -v error -y -i out/trailer/loop-1920x1080.mp4 -an -c:v libx264 -preset slow -crf 24 -maxrate 1800k -bufsize 3600k \
  -pix_fmt yuv420p -movflags +faststart -x264-params keyint=60 "$OUT/loop-1920x1080.mp4"
ffmpeg -v error -y -i out/trailer/loop-1080x1920.mp4 -an -vf scale=720:1280:flags=lanczos -c:v libx264 -preset slow -crf 24 \
  -maxrate 1200k -bufsize 2400k -pix_fmt yuv420p -movflags +faststart -x264-params keyint=60 "$OUT/loop-720x1280.mp4"
ffmpeg -v error -y -ss 0.5 -i "$OUT/loop-1920x1080.mp4" -frames:v 1 -q:v 4 "$OUT/loop-1920x1080.jpg"
ffmpeg -v error -y -ss 0.5 -i "$OUT/loop-720x1280.mp4" -frames:v 1 -q:v 4 "$OUT/loop-720x1280.jpg"

# 5. programme tiles
python3 tools/trailer/previews.py

find "$OUT" -type f | wc -l
du -sh "$OUT"
