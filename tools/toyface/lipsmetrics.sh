#!/bin/bash
# The lip-sync's offline metrics on a tree, no browser (pixar-lips, 2026-10-29): every tools/toyface probe the lip-sync
# work is judged by, each into its own file in <out>.
#   bash tools/toyface/lipsmetrics.sh <tree> <out> [TOY_OFF list]
#   e.g. bash tools/toyface/lipsmetrics.sh out/wt-lips /tmp/m/after
#        bash tools/toyface/lipsmetrics.sh out/wt-lips /tmp/m/before corners1,uhshape,pausejaw   (the same tree, switches off)
# TOY_OFF is lipsync.ts' node-side `&toyoff=` (the same names). Compare two runs with tools/toyface/lipscmp.py.
T=$(cd "$1" && pwd); O=$2; OFF=${3:-}
mkdir -p "$O"
H=$(cd "$(dirname "$0")" && pwd)
export TOY_OFF="$OFF"
cd "$T"
run() { local n=$1; shift; local s=$(date +%s); npx tsx "$@" > "$O/$n.txt" 2>&1; echo "$n $(( $(date +%s) - s ))s" >> "$O/_times.txt"; }
: > "$O/_times.txt"
run lipsprobe "$H/lipsprobe.mts" "$T"
run snaps "$H/snaps.mts" "$T" 30
run vowelvis "$H/vowelvis.mts" "$T" 40
run shut "$H/shut.mts" "$T" 30
run closures "$H/closures.mts" "$T"
run lowpeaks "$H/lowpeaks.mts" "$T"
run mouthpeak "$H/mouthpeak.mts" "$T"
run envcorr "$H/envcorr.mts" "$T"
# (pixar-lips r2: the voice at each line's true placement, tools/toyface/voicemap.mts; and the wrong-mouth spans)
ENVCORR_MAP=offset run envcorr-o "$H/envcorr.mts" "$T"
run lipssweep "$H/lipssweep.mts" "$T"
echo "done $(date -u +%H:%M:%S)" >> "$O/_times.txt"
