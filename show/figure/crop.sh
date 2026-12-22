#!/bin/bash
# crop.sh NAME "FILM:SECOND:X:Y:W:H ..." : parts of film frames at full size (1920x1080 pixels), out/figure/NAME.png
set -euo pipefail
cd "$(dirname "$0")/../.."
name=$1; list=(); for p in $2; do list+=("$(cut -d: -f1,2 <<<"$p")"); done
show/figure/film.sh "$name-full" "${list[*]}" 1920 1080 "${S:-6}" >/dev/null
i=0; d=out/figure/film-$name-full; for p in $2; do IFS=: read -r _ _ x y w h <<<"$p"; ffmpeg -loglevel error -y -i "$(printf "$d/%03d.png" $i)" -vf "crop=$w:$h:$x:$y,scale=${W:-800}:${H:-560}:force_original_aspect_ratio=decrease,pad=${W:-800}:${H:-560}" "$(printf "$d/c%03d.png" $i)" </dev/null; i=$((i+1)); done
c=${COLS:-2}; ffmpeg -loglevel error -y -i "$d/c%03d.png" -vf "tile=${c}x$(((i+c-1)/c)):padding=4" -frames:v 1 "out/figure/$name.png"; echo "out/figure/$name.png"
