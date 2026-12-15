#!/bin/bash
# The small samples for the source branch. None of these files are used by
# the show or its release pipeline. Use full masters and camera negatives.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix/review
mode=offer
scale=1280:720
case ${1:-} in
  --home) mode=home;shift ;;
  --home-portrait) mode=home-portrait;scale=720:1280;shift ;;
  --props) mode=props;shift ;;
  --morning) mode=morning;shift ;;
  --window) mode=window;shift ;;
  --curtain) mode=curtain;shift ;;
  --curtain-portrait) mode=curtain-portrait;scale=720:1280;shift ;;
esac
if [[ $# -gt 1 || ${1:-} == --* ]]; then
  echo "usage: $0 [--curtain|--curtain-portrait|--home|--home-portrait|--morning|--props|--window] [screening-folder]" >&2
  exit 2
fi
out=${1:-out/june-felix}
work=$(mktemp -d "$src/.samples.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
sample_image() {
  local name=$1
  shift
  ffmpeg -v error -y -nostdin -xerror -threads 2 "$@" -q:v 2 -pix_fmt yuvj444p \
    -frames:v 1 -update 1 "$work/$name.jpg"
}
sample_movie() {
  ffmpeg -v error -nostdin -y -xerror -threads 3 -i "$input" \
    -map 0:v "$@" -map_metadata -1 -vf "scale=$scale:flags=lanczos" \
    -c:v libx264 -preset slow -crf 18 -threads 3 -pix_fmt yuv420p -g 120 \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
    -movflags +faststart "$work/$mode.mp4"
}
if [[ $mode == window ]]; then
  # Two reverse angles of the same exchange. Keep all 554 pictures,
  # the original AAC and three selectable subtitle tracks per camera.
  film=book-06~learn-values
  sample_image window -i "$out/stills/$film-0210-landscape.png" \
    -threads 2 -i "$out/stills/$film-0302-landscape.png" -filter_complex_threads 2 \
    -filter_complex '[0:v]crop=1916:2160:660:0,pad=1924:2160:0:0:color=0x17181A[j];[1:v]crop=1916:2160:1190:0[f];[j][f]hstack=2,scale=1920:1080:flags=lanczos'
  for view in landscape portrait; do
    ffmpeg -nostdin -y -v error -xerror -threads 2 -i "$out/uhd/$view/$film.mp4" \
      -i "$out/captions/$film.en.vtt" -i "$out/captions/$film.ja.vtt" -i "$out/captions/$film.zh-Hans.vtt" \
      -map 0:v:0 -map 0:a:0 -map 1:s:0 -map 2:s:0 -map 3:s:0 -map_metadata -1 -filter_threads 1 \
      -c:v libx264 -threads:v 3 -crf 17 -preset slow -g 120 -pix_fmt yuv420p \
      -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a copy -c:s mov_text \
      -metadata:s:a:0 language=eng -metadata:s:s:0 language=eng -metadata:s:s:1 language=jpn \
      -metadata:s:s:2 language=zho -disposition:s 0 -movflags +faststart "$work/window-$view.mp4"
  done
elif [[ $mode == morning ]]; then
  sample_image morning -i "$out/stills/book-19-0524-landscape.png" -vf 'scale=1920:1080:flags=lanczos'
elif [[ $mode == props ]]; then
  sample_image props -i "$out/stage/props/table.png" -vf 'scale=1440:-2:flags=lanczos'
elif [[ $mode == home || $mode == home-portrait ]]; then
  camera=landscape
  if [[ $mode == home-portrait ]]; then camera=portrait;fi
  input="$out/stage/home/$camera.mp4"
  sample_movie -an
elif [[ $mode == curtain ]]; then
  input="$out/curtain-call/landscape/book-20.mp4"
  sample_image curtain -i "$out/stills/book-20-1199-landscape.png" -vf 'scale=1920:1080:flags=lanczos'
  sample_image harbour -i "$out/stills/book-20-2642-landscape.png" -vf 'scale=1920:1080:flags=lanczos'
  sample_movie -an
elif [[ $mode == curtain-portrait ]]; then
  input="$out/curtain-call/portrait/book-20.mp4"
  sample_movie -an
else
  input="$out/landscape/book-01.mp4"
  sample_image cast -i "$out/characters/June.png" -i "$out/characters/Felix.png" \
    -i "$out/characters/Okafor.png" -i "$out/characters/Ada.png" \
    -filter_complex_threads 3 -filter_complex \
    '[0:v]scale=480:600:flags=lanczos[a];[1:v]scale=480:600:flags=lanczos[b];[2:v]scale=480:600:flags=lanczos[c];[3:v]scale=480:600:flags=lanczos[d];[a][b][c][d]hstack=4'
  sample_image offer -i "$out/stills/book-01-0368-landscape.png" -vf 'scale=1920:1080:flags=lanczos'
  sample_movie -map 0:a -t 36.5 -c:a copy
fi
mv "$work"/* "$src/"
