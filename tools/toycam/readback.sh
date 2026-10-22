#!/bin/zsh
# usage: tools/toycam/readback.sh <worktree> <port> <commit> <film...>     (a film as 14, or a side as 14~warning)
#
# Reads back the cameras a release commit gave its films, for look-approved.ts. Checks the worktree (a git worktree of
# this repo, served by its own vite dev server on the port; or a vite preview of a build, if the worktree is already at
# the commit) out at the commit, then writes each film's read-back into
# tools/toycam/readback/book-<film>/:
#   commit, shots.txt   the commit, and the film's shot list there (shots.mts)
#   plans-{land,port}.txt  each planned shot's plan ([toy-plan], &toycamdebug) at its first frame, rendered on its own
#                       page as a render worker meets it, small, both aspects
#   masters.jsonl       each establish/wide master there (relwide.mts)
#   retimed.json        the film's timing's `retimed` passes there ([] if none): genapproved.py maps the starts back to
#                       the timing the film was first released in, where the pins match (look.ts beforeRetime)
# Then list the film in released.json (with the same commit), set its rules in look-approved.ts's APPROVED_RULES, run
# genapproved.py, and check the pin against the release with finaldiff.sh.
# One headless job: run nothing else that renders meanwhile.

W=${1:a}; port=$2; c=$3; shift 3
ROOT=${0:a:h:h:h}; OUT=$ROOT/tools/toycam/readback; . $ROOT/tools/toyqa/env.sh; toyqa_wt $ROOT $W
git -C $W checkout -q --detach -f $c || exit 1
bash "$(git -C $W rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $W
sleep 15; curl -s -o /dev/null http://127.0.0.1:$port/; sleep 3
cd $ROOT
for v in "$@"; do
  O=$OUT/book-$v; mkdir -p $O; rm -f $O/*(N)
  if [[ $v == *~* ]]; then R=$W npx tsx tools/toycam/shots.mts ${v%%~*} ${v#*~} > $O/shots.txt; else R=$W npx tsx tools/toycam/shots.mts $v > $O/shots.txt; fi
  # (the 9:16 list, with the script's `@shot port …` cuts, PORT_SHOT; kept only where it differs from the 16:9 one)
  if [[ $v == *~* ]]; then ASP=port R=$W npx tsx tools/toycam/shots.mts ${v%%~*} ${v#*~} > $O/shots-port.txt; else ASP=port R=$W npx tsx tools/toycam/shots.mts $v > $O/shots-port.txt; fi
  cmp -s $O/shots.txt $O/shots-port.txt && rm -f $O/shots-port.txt
  for asp in land port; do
    SH=$O/shots.txt; [ $asp = port ] && [ -f $O/shots-port.txt ] && SH=$O/shots-port.txt
    ts=$(awk '$4!="establish" && $4!="wide" {printf "%s%.3f", (c++?",":""), $2+0.02}' $SH)
    if [ $asp = port ]; then WH="--w 216 --h 384"; else WH="--w 384 --h 216"; fi
    if [ -n "$ts" ]; then
      npx tsx render/frames.ts --video book-$v ${=WH} --base http://127.0.0.1:$port --at $ts --q "&toycamdebug" --out $O/f > $O/full.txt 2>&1
      grep -o '\[toy-plan\].*' $O/full.txt | sed 's/ blockers.*//' | sort -u > $O/plans-$asp.txt
      rm -rf $O/f $O/full.txt
    else : > $O/plans-$asp.txt; fi
  done
  if [[ $v == *~* ]]; then R=$W npx tsx tools/toycam/relwide.mts ${v%%~*} ${v#*~} > $O/masters.jsonl; else R=$W npx tsx tools/toycam/relwide.mts $v > $O/masters.jsonl; fi
  python3 -I -c 'import json, sys; print(json.dumps(json.load(open(sys.argv[1])).get("retimed", [])))' $W/public/show/timing/book-$v.json > $O/retimed.json
  git -C $W rev-parse --short=8 HEAD > $O/commit
  echo "book-$v at $(cat $O/commit): $(wc -l < $O/plans-land.txt | tr -d ' ') + $(wc -l < $O/plans-port.txt | tr -d ' ') plans, $(wc -l < $O/masters.jsonl | tr -d ' ') masters"
done
