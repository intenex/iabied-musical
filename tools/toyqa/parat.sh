#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = $REPO/out/wt-props, TOYQA_OUT = where outputs go)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
# usage: parat.sh <commit> <video> <from> <to> <aspect> [kinds] [extra]  -> out/wt-rel (:5192) at <commit> with today's QA
# (the working tree's qa.ts and toy-qa.ts); prints each skin/cloth record with its parity stats
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
C=$1; VID=$2; F=$3; TO=$4; A=$5; K=${6:-skin-through,cloth-through}; X=$7
WT=$REPO/out/wt-rel
git -C $WT checkout -q -- . 2>/dev/null
git -C $WT checkout -q --detach "$C" || exit 1
bash "$(git -C $WT rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $WT
cp $REPO/src/cinema/look/toy/qa.ts $WT/src/cinema/look/toy/qa.ts
cp $REPO/render/toy-qa.ts $WT/render/toy-qa.ts
sleep 6
O=$M/parity/$C-$VID-$F-$A
mkdir -p $O
cd $WT && npx tsx render/toy-qa.ts --video "$VID" --base http://127.0.0.1:5192 --kinds $K --skin $A --from $F --to $TO --crops 0 $X --out $O > $O.log 2>&1
python3 -c "
import json,sys,re
d=json.load(open('$O/$VID-qa.json'))
r=[x for x in d['records'] if x['kind'] in ('skin-through','cloth-through')]
print('$C $VID $F-$T $A:', len(r), 'records')
for x in r:
    m=re.search(r'(\d+)% of it inside the solid[^;]*?inside out(, \d+% just over them)?', x['note'])
    print(' ', x['t'], x['kind'], x['a'], x['b'], round(x['depth']*100,1), 'cm |', m.group(0) if m else '-', '|', x['note'].split(';')[1][:40] if ';' in x['note'] else '')
"
