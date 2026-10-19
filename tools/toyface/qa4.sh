#!/bin/bash
# pixar-face, run 3. Usage: [WT=<worktree>] [PORT=<vite port>] tools/toyface/qa4.sh <out> book-16 book-14 book-19 book-01
# QA the face's kinds (+ self, skin, cloth, penetration) on 16, 14, 19, 01 against the vite at $PORT (default 5191), one film at a time
# Node 22 (nvm's newest v22, as tools/toyqa/env.sh)
N=$(ls -d $HOME/.nvm/versions/node/v22.* 2>/dev/null | sort -V | tail -1); [ -n "$N" ] && export PATH=$N/bin:$PATH
OUT=$1; shift
cd "${WT:-$(cd "$(dirname "$0")/../.." && pwd)}"
for f in "$@"; do
  npx tsx render/toy-qa.ts --video $f --out $OUT/$f --crops 0 --base http://127.0.0.1:${PORT:-5191} --jump 0 --kinds skin-through,cloth-through,iris-hidden,teeth-through,lid-through,lip-cross,penetration,self > $OUT/$f.log 2>&1
  echo "FILM $f: $(tail -3 $OUT/$f.log | tr '\n' ' ')"
done
echo ALLDONE
