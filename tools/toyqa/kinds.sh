#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = $REPO/out/wt-props, TOYQA_OUT = where outputs go)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
# usage: JOBS=3 kinds.sh <worktree> <port> <out> <kinds> <video...>  -> toy-qa.ts --kinds <kinds> per video (both aspects for the
# aspect passes), JOBS at a time, crops CROPS (0); one line per film: counts per kind
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
WT=$1; P=$2; O=$3; K=$4; shift 4
mkdir -p "$O"
cd "$WT"
one() {
  npx tsx render/toy-qa.ts --video "$1" --base http://127.0.0.1:$P --kinds "$K" --crops ${CROPS:-0} $EXTRA --out "$O/$1" > "$O/$1.log" 2>&1
  echo "$1: $(grep -E '^  [a-z-]+ +[0-9]+ issues' "$O/$1.log" | sed 's/  */ /g' | tr '\n' ';')"
}
for v in "$@"; do
  while [ "$(jobs -rp | wc -l)" -ge 1 ]; do sleep 1; done
  one "$v" &
done
wait
