#!/bin/bash
# Build the songs' stage: out/numbers/stage. OUT=out/numbers/other builds beside a stage that is busy rendering.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out/numbers
xcrun -sdk macosx clang++ -DJF_STAGE=1 -Ishow/june-felix -DJF_FINE="${FINE:-0}" -std=c++20 -fobjc-arc -O3 -Wall -Wextra -Wno-unused-parameter \
  -framework Metal -framework Foundation -framework CoreGraphics -framework CoreText show/numbers/main.mm -o "${OUT:-out/numbers/stage${FINE:+-fine}}"
