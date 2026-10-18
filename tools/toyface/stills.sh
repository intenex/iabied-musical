#!/bin/bash
# The face's review stills (pixar-face, 2026-10-18): the jaw and neck in warm and cool light, June's grin, the mouth.
#   tools/toyface/stills.sh <outdir> [base, default http://127.0.0.1:5178] [extra query]
# Compare a before and an after rendered with the SAME list (frames.ts's follow-through state runs over the sampled times).
O=$1; B=${2:-http://127.0.0.1:5178}; Q=${3:-}
cd "$(dirname "$0")/../.."
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
for spec in "book-01 39.8,89.6" "book-06 16.88" "book-16 24.0,33.76" "book-19 51.4,52.15,60.6" "book-12 11.46"; do
  set -- $spec
  npx tsx render/frames.ts --video $1 --at $2 --out "$O" --base "$B" --q "&toysamples=4$Q" 2>&1 | grep -iE "^error|Error:" | head -3
done
ls "$O" | wc -l
