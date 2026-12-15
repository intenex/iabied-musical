#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
out=out/june-felix
mkdir -p "$out"
suffix=
level=0
if [[ "${1:-}" == --fine ]]; then
  suffix=-fine
  level=1
  shift
fi
if (( $# )); then echo "Usage: $0 [--fine]" >&2; exit 2; fi
node_modules/.bin/tsx "$src/fitting.mts"
xcrun -sdk macosx clang++ -DJF_FINE="$level" -std=c++20 -fobjc-arc -O3 -Wall -Wextra -Wno-unused-parameter \
  -framework Metal -framework Foundation -framework CoreGraphics -framework CoreText "$src/studio.mm" -o "$out/studies$suffix"
"$out/studies$suffix" --check
