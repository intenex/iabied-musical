#!/usr/bin/env bash
# Runs the collision probe (tools/mvqa/collide.mts) over whole films in both aspects, 2 at a time, into out/collide/:
#   <id>-16x9.{json,txt} and <id>-9x16.{json,txt}  (a film whose two .json files exist is skipped: delete them to redo)
# Usage: bash tools/mvqa/collideall.sh <dev-server port> [video ids...]     (no ids = all 19 films)
# Then: python3 tools/mvqa/collide_md.py <id> > docs/progress/mv/sweep7/collide/NN.md  (a triage table per film)
set -uo pipefail
R=$(cd "$(dirname "$0")/../.." && pwd)
P=${1:?port}; shift
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
IDS=${*:-easy-3d andyet-3d grown-3d gohard-3d icecream-3d nest-3d hopes-3d stick-3d quiz-3d sixteen-3d mini-3d world-3d try-3d pc-3d gold-3d alarm-3d ladder-3d shut-3d life-3d}
O=$R/out/collide; mkdir -p $O
jobs_=()
for id in $IDS; do
  for a in "1920 1080 16x9" "1080 1920 9x16"; do set -- $a; jobs_+=("$id $1 $2 $3"); done
done
printf '%s\n' "${jobs_[@]}" | xargs -P 2 -L 1 bash -c '
  id=$0; w=$1; h=$2; tag=$3; O='"$O"'; R='"$R"'; P='"$P"'
  [ -s $O/$id-$tag.json ] && { echo "skip $id $tag"; exit 0; }
  cd $R && timeout 3600 npx tsx tools/mvqa/collide.mts --video $id --base http://127.0.0.1:$P --w $w --h $h --json $O/$id-$tag.json > $O/$id-$tag.txt 2> $O/$id-$tag.err
  echo "$(date -u +%H:%M:%S) done $id $tag (exit $?)"'
