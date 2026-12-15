#!/bin/bash
# Run separately from the film build. This needs no reference footage.
set -euo pipefail
cd "$(dirname "$0")/../../.."
src=show/june-felix
out=out/june-felix/likeness
mkdir -p "$out"
flags=(-DJF_FINE=1 -std=c++20 -O3 -Wall -Wextra -I"$src")
xcrun -sdk macosx clang++ "${flags[@]}" "$src/likeness/comb.cpp" -o "$out/comb"
xcrun -sdk macosx clang++ "${flags[@]}" "$src/likeness/measure.cpp" -o "$out/measure"
xcrun -sdk macosx clang++ "${flags[@]}" -fobjc-arc -Wno-unused-parameter \
  -framework Metal -framework Foundation -framework CoreGraphics -framework CoreText \
  "$src/likeness/photo.mm" -o "$out/photo"
xcrun -sdk macosx clang++ "${flags[@]}" -fobjc-arc -Wno-unused-parameter -DJF_TAKE=1 \
  -framework Metal -framework Foundation -framework CoreGraphics -framework CoreText \
  "$src/likeness/photo.mm" -o "$out/motion"
