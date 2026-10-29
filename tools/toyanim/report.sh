#!/bin/bash
# The animation pass's numbers over every probed film (anim-r1, 2026-10-30), from three probe folders of animprobe.mts runs:
#   bash tools/toyanim/report.sh <base dir[,dir2]> <off dir> <on dir> <out dir>
# base = main; off = this tree with &toyoff=animr1 (must be IDENTICAL to base); on = this tree as it plays. Writes
# <out>/identity.txt, scope.txt (the joints' spans that move over 1 cm, the follow-through's and the cameras' change),
# holds.txt (dead holds, base -> on) and walks.txt (the walk's low-to-high and the stance knee, base -> on).
set -uo pipefail
B=$1; OFF=$2; ON=$3; O=$4
T=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$O"
base_of() { local b; for d in ${B//,/ }; do [ -s "$d/$1" ] && { echo "$d/$1"; return; }; done; }
: > "$O/identity.txt"; : > "$O/scope.txt"; : > "$O/holds.txt"; : > "$O/walks.txt"
for f in "$OFF"/*.json; do
  n=$(basename "$f"); b=$(base_of "$n"); [ -n "$b" ] || { echo "$n: no base" >> "$O/identity.txt"; continue; }
  python3 "$T/animdiff.py" "$b" "$f" | head -1 | sed "s|$(dirname "$b")/||; s|$(dirname "$f")/||" >> "$O/identity.txt"
done
for f in "$ON"/*.json; do
  n=$(basename "$f"); b=$(base_of "$n"); [ -n "$b" ] || continue
  { echo "== $n"; python3 "$T/animdiff.py" "$b" "$f" --spans 0.01 | sed 1d; python3 "$T/camdelta.py" "$b" "$f"; } >> "$O/scope.txt"
  { echo "== $n"; python3 "$T/holds.py" "$b" --px 0.3 --face 0.05 | sed 1d | sed 's/^/  base /'; python3 "$T/holds.py" "$f" --px 0.3 --face 0.05 | sed 1d | sed 's/^/  on   /'; } >> "$O/holds.txt"
  { python3 "$T/walkbob.py" "$b" | sed 's/^/base /'; python3 "$T/walkbob.py" "$f" | sed 's/^/on   /'; } >> "$O/walks.txt"
done
echo "identity: $(grep -c IDENTICAL "$O/identity.txt") identical of $(wc -l < "$O/identity.txt")"
