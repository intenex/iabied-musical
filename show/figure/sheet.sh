#!/bin/bash
# sheet.sh FILM [wide|tall] [WIDTH] [EVERY] : small frames from every shot of a June and Felix film, out/figure/sheets/FILM-SHAPE.jpg
set -euo pipefail
cd "$(dirname "$0")/../.."
id=$1 shape=${2:-wide} w=${3:-384} every=${4:-2.2}; d=out/figure/sheets; mkdir -p "$d"
if [ "$shape" = tall ]; then h=$w; w=$((h*9/16/2*2)); cols=${COLS:-10}; else h=$((w*9/16/2*2)); cols=${COLS:-6}; fi
times=$(out/figure/shots "$id" "$shape" "$every" | cut -d' ' -f1 | paste -sd, -)
JF_DRAFT=1 COLS=$cols show/figure/film.sh "sheet-$id-$shape" "$id:$times" "$w" "$h" "${SAMPLES:-1}" >/dev/null
ffmpeg -loglevel error -y -i "out/figure/sheet-$id-$shape.png" -q:v 3 "$d/$id-$shape.jpg"
echo "$d/$id-$shape.jpg $times"
