#!/usr/bin/env bash
# Check the fresh renders in out/review/mv/current/: each finished mp4 has video at the asked size, an audio stream,
# and a length within 0.5 s of the release's (or of the song's audio when there is no release).
# Usage: bash tools/mvqa/checkrenders.sh        (prints one line per film and aspect; "BAD" marks a problem)
R=$(cd "$(dirname "$0")/../.." && pwd)
CUR=$R/out/review/mv/current
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1" 2>/dev/null; }
while IFS=$'\t' read -r nn id video; do
  for tag in 720p 720x1280; do
    f=$CUR/$nn-$id-$tag.mp4
    [ -f "$f" ] || { echo "$nn $id $tag: not rendered yet"; continue; }
    size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$f" | head -1 | sed "s/x$//")
    want=$([ $tag = 720p ] && echo 1280x720 || echo 720x1280)
    audio=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$f" | head -1)
    d=$(dur "$f")
    ref=$R/public/films/$id-$tag.mp4; [ -f "$ref" ] || ref=$R/public/audio/$id.m4a
    rd=$(dur "$ref")
    ok=$(python3 -c "print('ok' if abs(float('$d' or 0)-float('$rd' or 0))<0.5 else 'BAD length')")
    bad=""; [ "$size" = "$want" ] || bad="$bad BAD size $size"; [ -n "$audio" ] || bad="$bad BAD no audio"; [ $ok = ok ] || bad="$bad $ok"
    echo "$nn $id $tag: ${d}s (ref ${rd}s, $(basename "$ref")) $size audio=${audio:-none}${bad:- ok}"
  done
done < "$CUR/films.tsv"
