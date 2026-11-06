#!/usr/bin/env bash
# Package a rendered film as adaptive HLS (fMP4 segments) for free static hosting
# (Cloudflare Pages caps files at 25 MiB; 4 s segments at 1080p are ~3 MB).
#   bash render/hls.sh <landscape.mp4> <portrait.mp4> <out-dir>
# Writes <out>/landscape/master.m3u8 and <out>/portrait/master.m3u8, each with
# 1080p / 720p / 480p / 360p variants (bitrates tuned for grainy dark footage).
#
# Built to decode on anything (docs/progress/site-player.md):
#  - H.264 levels most hardware decoders and TVs take: 1080p at Level 4.0 (x264's -preset slow alone uses 5 reference
#    frames, which pushed 1080p to Level 5.0, past many decoders' limit, and they fell back to the CPU), 720p and 480p at
#    3.1, 360p at Main 3.0 for the oldest devices. 30 fps is what Level 4.0 allows at 1080p, and what the films are.
#  - Closed GOPs, a keyframe every 4 s, no scene-cut keyframes: every segment starts clean, so any rung can follow any
#    other, and a seek lands on a segment's first frame.
#  - The 360p rung (about 700 kbit/s with its sound) keeps a film moving on an awful link.
L="$1"; P="$2"; OUT="$3"
pack() {
  local src="$1" dir="$2" w1 h1 w2 h2 w3 h3 w4 h4
  if [ "$3" = "landscape" ]; then w1=1920 h1=1080 w2=1280 h2=720 w3=854 h3=480 w4=640 h4=360; else w1=1080 h1=1920 w2=720 h2=1280 w3=480 h3=854 w4=360 h4=640; fi
  mkdir -p "$dir"
  ffmpeg -v error -y -i "$src" \
    -filter_complex "[0:v]split=4[a][b][c][d];[a]scale=${w1}:${h1}:flags=lanczos[v1];[b]scale=${w2}:${h2}:flags=lanczos[v2];[c]scale=${w3}:${h3}:flags=lanczos[v3];[d]scale=${w4}:${h4}:flags=lanczos[v4]" \
    -map "[v1]" -map 0:a -map "[v2]" -map 0:a -map "[v3]" -map 0:a -map "[v4]" -map 0:a \
    -c:v libx264 -preset slow -pix_fmt yuv420p -g 120 -keyint_min 120 -sc_threshold 0 -flags:v +cgop -refs 4 \
    -profile:v:0 high -level:v:0 4.0 -b:v:0 6500k -maxrate:v:0 9000k -bufsize:v:0 13000k \
    -profile:v:1 high -level:v:1 3.1 -b:v:1 2800k -maxrate:v:1 4000k -bufsize:v:1 6000k \
    -profile:v:2 high -level:v:2 3.1 -b:v:2 1200k -maxrate:v:2 1800k -bufsize:v:2 2600k \
    -profile:v:3 main -level:v:3 3.0 -b:v:3 600k -maxrate:v:3 850k -bufsize:v:3 1200k \
    -c:a aac -ac 2 -b:a:0 160k -b:a:1 160k -b:a:2 128k -b:a:3 96k \
    -f hls -hls_time 4 -hls_playlist_type vod -hls_segment_type fmp4 \
    -hls_flags independent_segments \
    -master_pl_name master.m3u8 \
    -hls_segment_filename "$dir/v%v/seg_%03d.m4s" \
    -var_stream_map "v:0,a:0,name:1080 v:1,a:1,name:720 v:2,a:2,name:480 v:3,a:3,name:360" \
    "$dir/v%v/index.m3u8"
}
# a master given as - skips that aspect; the two aspects encode in parallel
pids=()
[ "$L" = - ] || { pack "$L" "$OUT/landscape" landscape & pids+=($!); }
[ "$P" = - ] || { pack "$P" "$OUT/portrait" portrait & pids+=($!); }
for p in "${pids[@]}"; do wait "$p" || { echo "hls.sh: an aspect failed" >&2; exit 1; }; done
cat > "$(dirname "$(dirname "$OUT")")/_headers" <<'H'
/*
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Headers: Range
  Access-Control-Expose-Headers: Content-Length, Content-Range
/*.m3u8
  Content-Type: application/vnd.apple.mpegurl
  Cache-Control: public, max-age=300
/*.m4s
  Content-Type: video/iso.segment
  Cache-Control: public, max-age=31536000, immutable
/*.mp4
  Cache-Control: public, max-age=31536000, immutable
H
find "$OUT" -type f | wc -l
du -sh "$OUT"
find "$OUT" -type f -size +24M
