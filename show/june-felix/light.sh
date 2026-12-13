#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
out=out/june-felix
mkdir -p "$out"
xcrun -sdk macosx clang++ -std=c++20 -fobjc-arc -O3 -Wall -Wextra \
  -framework Metal -framework Foundation "$src/lighting.mm" -o "$out/lighting"
"$out/lighting" "$@"
