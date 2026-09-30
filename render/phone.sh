#!/usr/bin/env bash
# Phone-sized cuts of a render (messaging apps cap attachments near 30 MB).
#   bash render/phone.sh out/video.mp4 [highlight_start highlight_len]
# Writes <name>_540p.mp4 (whole song, two-pass ~0.85 Mbps) and
# <name>_highlight.mp4 (a 1080p excerpt at ~4 Mbps).
set -euo pipefail
src="$1"
hs="${2:-38}"
hl="${3:-45}"
base="${src%.mp4}"
pass="$(mktemp -d)/x264"
# fit the long side to 960, keeping portrait renders portrait
scale="scale='if(gt(iw,ih),960,540)':'if(gt(iw,ih),540,960)':flags=lanczos"
ffmpeg -v error -y -i "$src" -vf "$scale" -c:v libx264 -preset slow -b:v 820k -pass 1 -passlogfile "$pass" -an -f mp4 /dev/null
ffmpeg -v error -y -i "$src" -vf "$scale" -c:v libx264 -preset slow -b:v 820k -maxrate 1600k -bufsize 3200k -pass 2 -passlogfile "$pass" \
  -c:a aac -b:a 128k -movflags +faststart "${base}_540p.mp4"
ffmpeg -v error -y -ss "$hs" -t "$hl" -i "$src" -c:v libx264 -preset slow -b:v 3800k -maxrate 5000k -bufsize 8000k \
  -af "afade=t=in:d=0.4,afade=t=out:st=$(echo "$hl - 1.2" | bc):d=1.2" -vf "fade=t=out:st=$(echo "$hl - 0.8" | bc):d=0.8" \
  -c:a aac -b:a 160k -movflags +faststart "${base}_highlight.mp4"
ls -la "${base}_540p.mp4" "${base}_highlight.mp4"
