#!/bin/bash
# A before/after review clip of the animation pass (anim-r1, 2026-10-30): renders <film> from <t0> to <t1> twice with its sound
# (render/render.ts, Chrome for Testing, one worker each), before with <before query> (e.g. '&toyoff=animr1': main's
# animation) and after with [after query], and puts them side by side under a label bar (16:9 at 1280x720 each, 9:16 at
# 540x960 each) into out/review/anim-r1-<name>-<film>-<t0>-<t1>-<land|port>.mp4 of the main checkout (REVIEW= elsewhere).
#   bash tools/toyanim/clippair.sh <name> <film> <t0> <t1> <land|port> <before query> [after query] [base]
#   e.g. bash tools/toyanim/clippair.sh hands book-01 82.9 84.8 land '&toyoff=fingerwave,handlag'
# Skips a clip that's already there; the two halves are deleted once paired (KEEP=1 keeps them).
set -uo pipefail
NAME=$1; FILM=$2; T0=$3; T1=$4; ASP=$5; QB=$6; QA=${7:-}; BASE=${8:-http://127.0.0.1:5302}
T=$(cd "$(dirname "$0")/../.." && pwd)
N=$(ls -d $HOME/.nvm/versions/node/v22.* 2>/dev/null | sort -V | tail -1); [ -n "$N" ] && export PATH=$N/bin:$PATH
R=${REVIEW:-/Users/intenex/code/iabied-musical/out/review}
mkdir -p "$R"
# (PREFIX names the clips: anim-r1 by default, anim-r2 for round 2)
O=$R/${PREFIX:-anim-r1}-$NAME-$FILM-$T0-$T1-$ASP
[ -s "$O.mp4" ] && { echo "$O.mp4 (there)"; exit 0; }
if [ "$ASP" = port ]; then WH="--w 540 --h 960"; W=540; else WH="--w 1280 --h 720"; W=1280; fi
cd "$T"
for side in before after; do
  q=$QB; [ $side = after ] && q=$QA
  [ -s "$O-$side.mp4" ] && continue
  npx tsx render/render.ts --video "$FILM" --from "$T0" --to "$T1" $WH --workers 1 --base "$BASE" --crf 20 \
    --audio "public/show/audio/$FILM.m4a" --out "$O-$side.mp4" ${q:+--q "$q"} > "$O-$side.log" 2>&1 || { echo "render $side failed: $O-$side.log"; exit 1; }
done
python3.11 -I - "$O-label.png" "$W" "$NAME" "$QB" "$QA" <<'EOF'
import sys
from PIL import Image, ImageDraw, ImageFont
out, w, name, qb, qa = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5]
f = ImageFont.truetype('/System/Library/Fonts/SFNS.ttf', 22 if w >= 1000 else 16)
im = Image.new('RGB', (2 * w, 40), (12, 12, 12))
d = ImageDraw.Draw(im)
d.text((12, 8), 'before  ' + (qb.replace('&toyoff=', 'off: ') or 'main'), fill=(220, 220, 220), font=f)
d.text((w + 12, 8), 'after  (anim-r1 ' + name + ')' + ('  ' + qa if qa else ''), fill=(255, 214, 120), font=f)
im.save(out)
EOF
ffmpeg -y -loglevel error -i "$O-before.mp4" -i "$O-after.mp4" -i "$O-label.png" \
  -filter_complex "[0:v][1:v]hstack=inputs=2[v];[2:v][v]vstack=inputs=2,format=yuv420p[o]" -map "[o]" -map 0:a? -c:v libx264 -crf 20 -preset medium -c:a aac -b:a 160k "$O.mp4" || { echo "pair failed"; exit 1; }
rm -f "$O-label.png" "$O-before.log" "$O-after.log"
[ "${KEEP:-0}" = 1 ] || rm -f "$O-before.mp4" "$O-after.mp4"
echo "$O.mp4"
