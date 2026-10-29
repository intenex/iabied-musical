#!/bin/bash
# A lip-sync step's before/after review clips (pixar-lips, 2026-10-29), from one dev server of this tree:
#   [PREFIX=lips-r2 FULL=1] bash tools/toyface/lipspair.sh <step> <film> <t0> <t1> <land|port> <before query> [after query] [base]
#   e.g. bash tools/toyface/lipspair.sh talksmile book-19 50.2 58.3 land '&toyoff=talksmile'
# Renders the span twice at 1280x720 (port: 720x1280) with the film's sound, 2 workers each (render/render.ts, Chrome for
# Testing), tracks the mouth (tools/toyface/mouthtrack.mts) and composes the pair (tools/toyface/lipsclip.py: the frames,
# the lower face as big in every shot, the wave and the words) into out/review/10-lips-<step>-<film>-<t0>-<t1>-<aspect>-{before,after,pair}.mp4
# of the main checkout (REVIEW= to put them elsewhere). Skips a render whose file is already there.
set -uo pipefail
STEP=$1; FILM=$2; T0=$3; T1=$4; ASP=$5; QB=$6; QA=${7:-}; BASE=${8:-http://127.0.0.1:5281}
T=$(cd "$(dirname "$0")/../.." && pwd)
N=$(ls -d $HOME/.nvm/versions/node/v22.* 2>/dev/null | sort -V | tail -1); [ -n "$N" ] && export PATH=$N/bin:$PATH
PY=${PY:-$HOME/.venvs/iabied-align/bin/python}
R=${REVIEW:-/Users/intenex/code/iabied-musical/out/review}
mkdir -p "$R"
# (pixar-lips r2: PREFIX names the clips (default 10-lips), FULL=1 renders them at full size, 1920x1080 / 1080x1920)
O=$R/${PREFIX:-10-lips}-$STEP-$FILM-$T0-$T1-$ASP
if [ "$ASP" = port ]; then WH="--w 720 --h 1280"; else WH="--w 1280 --h 720"; fi
if [ "${FULL:-0}" = 1 ]; then if [ "$ASP" = port ]; then WH="--w 1080 --h 1920"; else WH="--w 1920 --h 1080"; fi; fi
cd "$T"
for side in before after; do
  q=$QB; [ $side = after ] && q=$QA
  [ -s "$O-$side.mp4" ] && continue
  npx tsx render/render.ts --video "$FILM" --from "$T0" --to "$T1" $WH --workers 2 --base "$BASE" --crf 20 \
    --audio "public/show/audio/$FILM.m4a" --out "$O-$side.mp4" --q "$q" > "$O-$side.log" 2>&1 || { echo "render $side failed: $O-$side.log"; exit 1; }
done
[ -s "$O-track.json" ] || npx tsx tools/toyface/mouthtrack.mts --video "$FILM" --from "$T0" --to "$T1" --aspect "$ASP" --base "$BASE" --out "$O-track.json" > /dev/null || exit 1
"$PY" -I tools/toyface/lipsclip.py --a "$O-before.mp4" --b "$O-after.mp4" --track "$O-track.json" --t0 "$T0" \
  --timing "public/show/timing/$FILM.json" --out "$O-pair.mp4" --labels "before,after"
rm -f "$O-before.log" "$O-after.log"
