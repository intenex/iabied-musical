#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = $REPO/out/wt-props, TOYQA_OUT = where outputs go)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
# usage: rel.sh <out> "<commit> <film...>"...  -> iris-hidden (the eye pass alone, both aspects) on each film at its release
# commit, with today's qa.ts and toy-qa.ts (out/wt-props :5191); one line per film
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
O=$1; shift
R=$REPO; WT=$REPO/out/wt-props
mkdir -p $O
for grp in "$@"; do
  set -- $grp; C=$1; shift
  git -C $WT checkout -q -- . ; git -C $WT checkout -q --detach $C || continue; bash "$(git -C $WT rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $WT
  cp $REPO/src/cinema/look/toy/qa.ts $WT/src/cinema/look/toy/qa.ts; cp $REPO/render/toy-qa.ts $WT/render/toy-qa.ts
  sleep 8
  for v in "$@"; do
    (cd $WT && npx tsx render/toy-qa.ts --base http://127.0.0.1:5191 --video "$v" --kinds iris-hidden --jump 0 --skin both --crops 0 --out "$O/$v" > "$O/$v.log" 2>&1)
    echo "IRIS $v @$C: $(grep -E '^  [a-z-]+ +[0-9]+ issues' "$O/$v.log" | sed 's/  */ /g' | tr '\n' ';') $(grep -c 'skin (' "$O/$v.log") passes"
  done
done
git -C $WT checkout -q -- .
echo "IRIS REL DONE"
