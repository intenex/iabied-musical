#!/bin/bash
# plancheck.sh <commit> <patch> <films...>: does a change move any camera plan? Every shot of each film rendered at its start and its
# middle in both aspects (planlog.mts: the camera poses and the planner's [toy-plan]/[toy-wide] lines), at <commit> (A) and at
# <commit> with <patch> applied (B), in out/wt-props (:5191); then plandiff.py A.json B.json (0 differences = no plan moved).
# (the hood's raise, 27738474, was checked so: 19 films x 2 aspects, 0 differences)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
C=$1; P=$(cd "$(dirname "$2")" && pwd)/$(basename "$2"); shift 2
O=$M/plancheck; mkdir -p $O
WT=$REPO/out/wt-props
git -C $WT checkout -q -- . ; git -C $WT checkout -q --detach "$C" || exit 1
bash "$(git -C $WT rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $WT
sleep 8
cd $WT && npx tsx $T/planlog.mts http://127.0.0.1:5191 $O/A.json "$@" > $O/A.log 2>&1
grep PLANLOG $O/A.log
git -C $WT apply "$P" || exit 1
sleep 8
cd $WT && npx tsx $T/planlog.mts http://127.0.0.1:5191 $O/B.json "$@" > $O/B.log 2>&1
grep PLANLOG $O/B.log
git -C $WT checkout -q -- .
python3 $T/plandiff.py $O/A.json $O/B.json
