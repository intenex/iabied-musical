#!/usr/bin/env bash
# Package trailer r2+ and the homepage media into out/trailer/site/<rev>/ (rev from tools/trailer/hero.json):
#   landscape/ + portrait/        the trailer as adaptive HLS (render/hls.sh)
#   trailer-1280x720.mp4, trailer-720x1280.mp4   fallbacks, two-pass under Cloudflare's 25 MiB per-file cap
#   trailer-1920x1080.jpg, trailer-1080x1920.jpg, og-1200x630.jpg   posters (the title card) and the link preview
#   hero/                         the 4K hero loop as adaptive HLS (tools/trailer/hero.py)
#   previews/                     the lyric-free programme tiles in two sizes (tools/trailer/previews.py)
# Needs the masters from build2.py --name trailer2, and a dev server for the renders (--base, default :5240).
set -euo pipefail
cd "$(dirname "$0")/../.."
PY=~/.venvs/iabied-align/bin/python
BASE=${1:-http://127.0.0.1:5240}
REV=$($PY -c "import json;print(json.load(open('tools/trailer/hero.json'))['rev'])")
OUT=out/trailer/site/$REV
L=out/trailer/trailer2-1920x1080.mp4 P=out/trailer/trailer2-1080x1920.mp4
mkdir -p "$OUT"

bash render/hls.sh "$L" "$P" "$OUT"

fallback() {
  ffmpeg -v error -y -i "$1" -vf "scale=${2}:${3}:flags=lanczos" -c:v libx264 -preset slow -b:v 1250k -maxrate 2000k -bufsize 4000k \
    -pass 1 -passlogfile out/trailer/fb -an -f mp4 /dev/null
  ffmpeg -v error -y -i "$1" -vf "scale=${2}:${3}:flags=lanczos" -c:v libx264 -preset slow -b:v 1250k -maxrate 2000k -bufsize 4000k \
    -pass 2 -passlogfile out/trailer/fb -c:a aac -b:a 128k -movflags +faststart "$OUT/$4.mp4"
  rm -f out/trailer/fb-*
}
fallback "$L" 1280 720 trailer-1280x720
fallback "$P" 720 1280 trailer-720x1280

TT=$($PY -c "import json;d=json.load(open('out/trailer/trailer2-timeline.json'));s=next(x for x in d['shots'] if x['id']=='n-title');print(s['start']+2.4)")
ffmpeg -v error -y -ss "$TT" -i "$L" -frames:v 1 -q:v 3 "$OUT/trailer-1920x1080.jpg"
ffmpeg -v error -y -ss "$TT" -i "$P" -frames:v 1 -q:v 3 "$OUT/trailer-1080x1920.jpg"
ffmpeg -v error -y -ss "$TT" -i "$L" -frames:v 1 -vf "scale=1200:-2:flags=lanczos,crop=1200:630" -q:v 3 "$OUT/og-1200x630.jpg"

$PY -u tools/trailer/hero.py --base "$BASE"
$PY -u tools/trailer/previews.py --base "$BASE"

find "$OUT" -type f | wc -l
du -sh "$OUT"
find "$OUT" -type f -size +24M  # must print nothing (Cloudflare caps files at 25 MiB)
