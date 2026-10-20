#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = the QA worktree (default $REPO/out/wt-props), PORT = its vite (5188),
#  TOYQA_OUT = where outputs go; NOCHECKOUT=1 runs the worktree as it stands; EXTRA = more toy-qa args for the landscape run,
#  e.g. "--jump 0 --skin 0" for the 8 fps scan only; NOPORT=1 skips the portrait scan)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
# (Node 22 and PY from env.sh: NODE_BIN / nvm; check a machine first with tools/toyqa/preflight.sh <WT> <PORT>)
# usage: finalqa5.sh <commit> <out> <films...>  -> out/wt-props (:5188) at <commit>, one job at a time: every kind (the 8 fps
# landscape scan with the cast contacts and face-hidden, the continuity pass and the skin/cloth pass in both aspects, CROPS
# crops), then the portrait scan (the on-screen kinds and face-hidden judged on the 9:16 cut); one line per film when done
. "$T/env.sh"
C=$1; O=$2; shift 2
WT=${WT:-$REPO/out/wt-props}
PORT=${PORT:-5188}
toyqa_wt "$REPO" "$WT"
if [ -z "$NOCHECKOUT" ]; then
  git -C $WT checkout -q -- . 2>/dev/null
  git -C $WT checkout -q --detach "$C" || exit 1
  bash "$(git -C $WT rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $WT
  sleep 8
fi
mkdir -p $O
cd $WT
for v in "$@"; do
  nice -n 10 npx tsx render/toy-qa.ts --video "$v" --base http://127.0.0.1:$PORT --crops ${CROPS:-4} $EXTRA --out "$O/$v" > "$O/$v.log" 2>&1
  [ -z "$NOPORT" ] && nice -n 10 npx tsx render/toy-qa.ts --video "$v" --base http://127.0.0.1:$PORT --scanport --jump 0 --skin 0 --crops 0 --out "$O/$v-port" > "$O/$v-port.log" 2>&1
  echo "FILM $v: $(grep -E '^  [a-z-]+ +[0-9]+ issues' "$O/$v.log" | sed 's/  */ /g' | tr '\n' ';') | port scan: $(grep -E '^  [a-z-]+ +[0-9]+ issues' "$O/$v-port.log" | sed 's/  */ /g' | tr '\n' ';')"
done
echo "finalqa5 $C done"
