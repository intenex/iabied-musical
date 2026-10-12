#!/bin/zsh
# qa1.sh <tag> <base> <video>: jump + strobe + snap over one film, one job, 2 workers
cd ${0:A:h}/../..
T=${TOYCAST_OUT:-${0:A:h}/../../out/toycast}
mkdir -p $T/qa-$1
npx tsx render/toy-qa.ts --video $3 --base $2 --kinds jump,strobe,snap --crops 0 --workers 2 --out $T/qa-$1/$3 > $T/qa-$1/$3.log 2>&1
echo "$3: $(sed -n 3p $T/qa-$1/$3/$3-qa.md | grep -o '[0-9]* issues')"
