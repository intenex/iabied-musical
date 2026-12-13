#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
out=out/june-felix
mkdir -p "$out"
node_modules/.bin/tsx "$src/fitting.mts"
xcrun -sdk macosx clang++ -std=c++20 -fobjc-arc -O3 -Wall -Wextra -Wno-unused-parameter \
  -framework Metal -framework Foundation -framework CoreGraphics -framework CoreText "$src/studio.mm" -o "$out/studies"
"$out/studies" --check
