#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
out=out/june-felix
mkdir -p "$out"
suffix=
level=0
name=stage
options=()
if [[ "${1:-}" == --fine ]]; then
  suffix=-fine
  level=1
  shift
fi
if [[ "${1:-}" == --curtain ]]; then
  name=curtain
  options=(-DJF_CURTAIN=1)
  shift
fi
# The editable sets live in $out/stage/ alongside both renderer editions.
if [[ $name == stage && -z $suffix ]]; then suffix=-standard; fi
if (( $# )); then echo "Usage: $0 [--fine] [--curtain]" >&2; exit 2; fi
xcrun -sdk macosx clang++ ${options[@]+"${options[@]}"} -DJF_FINE="$level" -std=c++20 -fobjc-arc -O3 -Wall -Wextra -Wno-unused-parameter \
  -framework Metal -framework Foundation -framework CoreGraphics -framework CoreText "$src/main.mm" -o "$out/$name$suffix"
