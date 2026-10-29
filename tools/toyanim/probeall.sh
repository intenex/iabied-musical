#!/bin/bash
# Probe whole films (tools/toyanim/animprobe.mts, posed fast, no render) into <dir>/<film>-<land|port>.json, one lane:
#   bash tools/toyanim/probeall.sh <dir> <base> <land|port|both> [query] -- <film> [<film>...]
# Skips a film whose JSON is there; writes <dir>/probeall.log and "PROBEALL DONE" at the end. FPS=n probes at n fps (30).
set -uo pipefail
D=$1; B=$2; A=$3; Q=${4:-}; shift 4; [ "${1:-}" = -- ] && shift
T=$(cd "$(dirname "$0")/../.." && pwd)
N=$(ls -d $HOME/.nvm/versions/node/v22.* 2>/dev/null | sort -V | tail -1); [ -n "$N" ] && export PATH=$N/bin:$PATH
mkdir -p "$D"; cd "$T"
for f in "$@"; do
  for asp in land port; do
    [ "$A" != both ] && [ "$A" != $asp ] && continue
    o="$D/$f-$asp.json"; [ -s "$o" ] && continue
    P=; [ $asp = port ] && P=--port
    nice -n 10 npx tsx tools/toyanim/animprobe.mts "$f" "$B" 0 end "$o.part" --face $P ${FPS:+--fps $FPS} ${Q:+--q "$Q"} >> "$D/probeall.log" 2>&1 && mv "$o.part" "$o" || echo "FAILED $f $asp" >> "$D/probeall.log"
  done
done
echo "PROBEALL DONE" >> "$D/probeall.log"
