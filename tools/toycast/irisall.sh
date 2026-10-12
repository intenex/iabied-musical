#!/bin/zsh
# irisall.sh <tag> <base> <video>...: iris-hidden on each video in turn (one job, 2 workers)
cd ${0:A:h}/../..
T=${TOYCAST_OUT:-${0:A:h}/../../out/toycast}
tag=$1; base=$2; shift 2
mkdir -p $T/qa-$tag
for v in "$@"; do
  d=$T/qa-$tag/$v; rm -rf $d
  npx tsx render/toy-qa.ts --video $v --base $base --out $d --crops 0 --workers 2 --jump 0 --kinds iris-hidden > $d.log 2>&1
  echo "$v: $(sed -n 3p $d/$v-qa.md | grep -o '[0-9]* issues')"
done
