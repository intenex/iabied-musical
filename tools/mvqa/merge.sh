#!/bin/bash
# Merge a branch into main from out/wt-director, tsc, push, refresh the sweep base (BASE, default mv9-base) and the main checkout, move unstarted jobs to the new sha.
#   bash out/queue/merge.sh <branch-or-sha> "<message>" [NN to queue ...]
set -u
cd ~/code/iabied-musical/out/wt-director
git fetch -q origin
git merge -q --no-edit origin/main 2>&1 | tail -1
git merge --no-ff "$1" -m "$2" 2>&1 | grep -E "CONFLICT|failed" | cut -c1-110
c=$(git status --short | grep -cE "^(UU|AA|DU|UD)")
[ "$c" = 0 ] || { echo "CONFLICTS: $c, not pushed"; git status --short | grep -E "^(UU|AA|DU|UD)" | cut -c1-90; exit 1; }
out=$(npx tsc --noEmit -p . 2>&1 | tail -3 | cut -c1-150); [ -z "$out" ] || { echo "TSC: $out"; exit 1; }
for t in 1 2 3 4 5; do git push -q origin HEAD:main && break; sleep 5; git fetch -q origin; git merge -q --no-edit origin/main; done; git push -q -f origin HEAD:refs/heads/${BASE:-mv9-base}
git -C ~/code/iabied-musical fetch -q origin; git -C ~/code/iabied-musical merge -q --ff-only origin/main
SH=$(git rev-parse HEAD); shift 2
python3 ~/code/iabied-musical/out/queue/requeue.py "$SH"
for n in "$@"; do echo "$n $SH en" >> ~/code/iabied-musical/out/queue/rolling.txt; done
git log --oneline -1 | cut -c1-80; date -u +%H:%M
