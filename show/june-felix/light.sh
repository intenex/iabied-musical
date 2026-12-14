#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
out=out/june-felix
mkdir -p "$out"
name=lighting
switch=""
if [[ "${1:-}" == --curtain ]]; then
  shift
  name=daylight
  switch=-DJF_CURTAIN
fi
xcrun -sdk macosx clang++ -std=c++20 -fobjc-arc -O3 -Wall -Wextra $switch \
  -framework Metal -framework Foundation "$src/lighting.mm" -o "$out/$name"
"$out/$name" "$@"
