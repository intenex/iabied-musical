#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = $REPO/out/wt-props, TOYQA_OUT = where outputs go)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
G=$M/phone11
H=$1; shift
WT=$REPO/out/wt-props
git -C $WT checkout -q -- . ; git -C $WT checkout -q --detach $H; bash "$(git -C $WT rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $WT
cd $WT
for v in "$@"; do
  cp $G/set-props.$v.ts src/cinema/look/toy/set-props.ts; sleep 6
  npx tsx render/toy-qa.ts --video book-11 --base http://127.0.0.1:5191 --skin 0 --from 43 --to 52.8 --crops 0 --out $G/$v-11 > $G/$v-11.log 2>&1
  npx tsx render/toy-qa.ts --video book-02 --base http://127.0.0.1:5191 --skin 0 --from 0 --to 14.5 --crops 0 --out $G/$v-02 > $G/$v-02.log 2>&1
  npx tsx render/toy-qa.ts --video book-12 --base http://127.0.0.1:5191 --skin 0 --from 0 --to 1.6 --crops 0 --out $G/$v-12 > $G/$v-12.log 2>&1
  npx tsx render/frames.ts --video book-11 --base http://127.0.0.1:5191 --at 49.5 --w 1920 --h 1080 --out $G/$v-f11 > $G/$v-f11.log 2>&1
  npx tsx render/frames.ts --video book-11 --base http://127.0.0.1:5191 --at 49.5 --w 1080 --h 1920 --out $G/$v-f11p > $G/$v-f11p.log 2>&1
  for f in 11 02 12; do echo "VARIANT $v $f: $(grep -E '^  [a-z-]+ +[0-9]+ issues' $G/$v-$f.log | sed 's/  */ /g' | grep -v 'cut-jump\|overspeed' | tr '\n' ';')"; done
done
git -C $WT checkout -q -- .
echo PHONE DONE
