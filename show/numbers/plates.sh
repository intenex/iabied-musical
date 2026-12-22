#!/bin/bash
# plates.sh SONG LOOK [FROM TO] : a staged song's frames as pictures, for the read-along to be laid over
#   LOOK  wide | tall, or wide-ja etc. for the signs in another language (words/SONG.LANG.json)
#   FROM TO  seconds (default: the whole song)
#   out/plates/SONG/LOOK/00000.jpg ...   read by src/cinema/kit/plates.ts
# LANES=2 pieces at once   SAMPLES=16   SIZE=1080 (the shorter side)   STEP=1 (every nth frame)
set -euo pipefail
cd "$(dirname "$0")/../.."
song=$1 look=$2 from=${3:-0} to=${4:-}
size=${SIZE:-1080} s=${SAMPLES:-16} lanes=${LANES:-2} step=${STEP:-1}
long=$((size*16/9))
case $look in tall*) w=$size h=$long;; *) w=$long h=$size;; esac
lang=en; case $look in *-*) lang=${look#*-};; esac
[ -n "$to" ] || to=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "public/audio/$song.m4a")
first=$(awk "BEGIN{printf \"%d\",$from*30+.5}") n=$(awk "BEGIN{x=($to-$from)*30/$step; printf \"%d\",x+.999}")
out=out/plates/$song/$look; mkdir -p "$out"
per=$(( (n+lanes-1)/lanes ))
for i in $(seq 0 $((lanes-1))); do
  c=$per; [ $(( (i+1)*per )) -gt "$n" ] && c=$((n-i*per)); [ "$c" -gt 0 ] || continue
  f=$((first+i*per*step))
  (
    tmp=$out/.lane$i; rm -rf "$tmp"; mkdir -p "$tmp"
    JF_LANG=$lang nice -n 10 out/numbers/stage "$song" "$w" "$h" "$s" "$f" "$c" "$step" |
      ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s "${w}x$h" -r 30 -i - -c:v mjpeg -q:v 2 -pix_fmt yuvj444p -start_number 0 "$tmp/%05d.jpg"
    for p in "$tmp"/*.jpg; do k=$((10#$(basename "$p" .jpg))); mv "$p" "$out/$(printf %05d $((f+k*step))).jpg"; done
    rmdir "$tmp"
  ) &
done
wait
echo "$out: $(ls "$out" | wc -l | tr -d ' ') pictures, $(du -sh "$out" | cut -f1)"
