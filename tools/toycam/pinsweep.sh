#!/bin/zsh
# usage: tools/toycam/pinsweep.sh <out> <release worktree> <release port> <pinned base> [film ...]
#
# The pin check for a batch: finaldiff.sh of each film's live render (released.json "live", the worktree checked out at
# it, served by its own vite dev server on the port) against the pinned tree (a server at <pinned base>, e.g. a worktree
# at the batch commit on http://127.0.0.1:5197). Every listed film, or the ones named (as 14, 14~warning). Rows go to
# <out>/log.txt, ALLDONE at the end; a film already in the log is skipped, so the same command resumes a stopped run.
# One headless job (nice it under a render batch).
out=${1:a}; W=${2:a}; port=$3; B=$4; shift 4; mkdir -p $out; touch $out/log.txt
ROOT=${0:a:h:h:h}; cd $ROOT; . $ROOT/tools/toyqa/env.sh; toyqa_wt $ROOT $W
groups=$(python3 -I - "$@" <<'PY'
import json, sys
want = set('book-' + f for f in sys.argv[1:])
g = {}
for e in json.load(open('tools/toycam/released.json'))['films']:
    if not want or e['film'] in want: g.setdefault(e['live'], []).append(e['film'][5:])
for c, fs in g.items(): print(c, *fs)
PY
)
for line in ${(f)groups}; do
  set -- ${=line}; c=$1; shift
  todo=(); for v in "$@"; do grep -q " $v port:" $out/log.txt || todo+=$v; done
  (( ${#todo} )) || continue
  git -C $W checkout -q --detach -f $c || exit 1; bash "$(git -C $W rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $W; sleep 15; curl -s -o /dev/null http://127.0.0.1:$port/; sleep 3
  for v in $todo; do
    rm -rf $out/w; tools/toycam/finaldiff.sh $out/w http://127.0.0.1:$port $B $v > /dev/null 2>&1
    grep -v ALLDONE $out/w/log.txt | sed "s/^/$c /" >> $out/log.txt
  done
done
rm -rf $out/w; echo ALLDONE >> $out/log.txt
