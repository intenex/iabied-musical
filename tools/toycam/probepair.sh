#!/bin/zsh
# usage: tools/toycam/probepair.sh <out> <release worktree> <release port> <pinned base> "<commit> <film>:<t,t> ..." ...
# Where finaldiff shows a camera moving: the poses at those times at the release commit (the worktree, checked out per
# group, served on its port) and on the pinned tree's server (probe.mts); then python3 -I tools/toycam/probecmp.py <out>
out=${1:a}; W=${2:a}; port=$3; B=$4; shift 4; mkdir -p $out
ROOT=${0:a:h:h:h}; cd $ROOT
for spec in "$@"; do
  set -- ${=spec}; c=$1; shift
  git -C $W checkout -q --detach -f $c || exit 1; bash "$(git -C $W rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $W; sleep 15; curl -s -o /dev/null http://127.0.0.1:$port/; sleep 3
  for vt in "$@"; do v=${vt%%:*}; ts=${vt#*:}
    npx tsx tools/toycam/probe.mts book-$v $ts http://127.0.0.1:$port > $out/$v-A.jsonl 2> $out/$v-A.err
    npx tsx tools/toycam/probe.mts book-$v $ts $B > $out/$v-B.jsonl 2> $out/$v-B.err
  done
done
echo ALLDONE > $out/done
