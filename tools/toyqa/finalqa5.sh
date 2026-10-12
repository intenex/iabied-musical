#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = $REPO/out/wt-props, TOYQA_OUT = where outputs go)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
# usage: finalqa5.sh <commit> <out> <films...>  -> out/wt-props (:5191) at <commit>, one job at a time: every kind (the 8 fps
# landscape scan with the cast contacts and face-hidden, the continuity pass and the skin/cloth pass in both aspects, CROPS
# crops), then the portrait scan (the on-screen kinds and face-hidden judged on the 9:16 cut); one line per film when done
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
C=$1; O=$2; shift 2
WT=$REPO/out/wt-props
git -C $WT checkout -q -- . 2>/dev/null
git -C $WT checkout -q --detach "$C" || exit 1
sleep 8
mkdir -p $O
cd $WT
for v in "$@"; do
  nice -n 10 npx tsx render/toy-qa.ts --video "$v" --base http://127.0.0.1:5191 --crops ${CROPS:-4} --out "$O/$v" > "$O/$v.log" 2>&1
  nice -n 10 npx tsx render/toy-qa.ts --video "$v" --base http://127.0.0.1:5191 --scanport --jump 0 --skin 0 --crops 0 --out "$O/$v-port" > "$O/$v-port.log" 2>&1
  echo "FILM $v: $(grep -E '^  [a-z-]+ +[0-9]+ issues' "$O/$v.log" | sed 's/  */ /g' | tr '\n' ';') | port scan: $(grep -E '^  [a-z-]+ +[0-9]+ issues' "$O/$v-port.log" | sed 's/  */ /g' | tr '\n' ';')"
done
echo "finalqa5 $C done"
