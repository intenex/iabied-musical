#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
out=out/june-felix
mkdir -p "$out/qa"
xcrun -sdk macosx clang++ -std=c++20 -O3 -Wall -Wextra "$src/audit.cpp" -o "$out/audit"
xcrun -sdk macosx clang++ -std=c++20 -O3 -Wall -Wextra "$src/movement.cpp" -o "$out/movement"
xcrun -sdk macosx clang++ -std=c++20 -O3 -Wall -Wextra "$src/check-props.cpp" -o "$out/contacts"
xcrun -sdk macosx clang++ -std=c++20 -O3 -Wall -Wextra "$src/speech.cpp" -o "$out/speech"
xcrun -sdk macosx clang++ -std=c++20 -O3 -Wall -Wextra "$src/check-sightlines.cpp" -o "$out/sightlines"
if (($#==0)); then
  for f in "$out"/poses/book-*.pose; do
    id=${f##*/book-}
    set -- "$@" "${id%.pose}"
  done
fi
"$out/audit" 1.77777778 "$@" > "$out/qa/landscape.csv"
"$out/audit" 0.5625 "$@" > "$out/qa/portrait.csv"
"$out/movement" "$@" > "$out/qa/movement.csv"
"$out/contacts" "$@" > "$out/qa/contacts.csv"
"$out/speech" "$@" > "$out/qa/speech.csv"
"$out/sightlines" "$@" > "$out/qa/sightlines.csv"
node_modules/.bin/tsx "$src/speech.mts"
python3 -B "$src/check_releases.py"
