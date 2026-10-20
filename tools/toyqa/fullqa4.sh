#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = $REPO/out/wt-props, TOYQA_OUT = where outputs go)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
# usage: fullqa4.sh <commit> <out> <films...>  -> out/wt-props at <commit>: every kind (strobe, snap, skin, jump, cam-jump, face-away;
# face-hidden on land and port scans) on the films; then strobe+snap+skin... see SNAPALL for snap over everything
C=$1; O=$2; shift 2
WT=$REPO/out/wt-props
git -C $WT checkout -q -- . 2>/dev/null
git -C $WT checkout -q --detach "$C" || exit 1
bash "$(git -C $WT rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $WT
sleep 8
mkdir -p $O
CROPS=2 JOBS=1 $T/kinds.sh $WT 5191 $O/all strobe,snap,skin-through,cloth-through,jump,cam-jump,face-away "$@" > $O/four.txt 2>&1
EXTRA="--jump 0" JOBS=1 $T/kinds.sh $WT 5191 $O/fh-land face-hidden "$@" >> $O/four.txt 2>&1
EXTRA="--jump 0 --scanport" JOBS=1 $T/kinds.sh $WT 5191 $O/fh-port face-hidden "$@" >> $O/four.txt 2>&1
echo "fullqa4 $C done"
