#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
out=out/june-felix
mkdir -p "$out/qa"
xcrun -sdk macosx clang++ -std=c++20 -O3 -Wall -Wextra "$src/audit.cpp" -o "$out/audit"
if (($#==0)); then
  for f in "$out"/poses/book-*.pose; do
    id=${f##*/book-}
    set -- "$@" "${id%.pose}"
  done
fi
"$out/audit" 1.77777778 "$@" > "$out/qa/landscape.csv"
"$out/audit" 0.5625 "$@" > "$out/qa/portrait.csv"
