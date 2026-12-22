#!/bin/bash
# check.sh FILM[:FROM:TO] ... : builds and runs check.cpp, several films at once
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out/figure; clang++ -std=c++20 -O3 -Wno-unused show/figure/check.cpp -o out/figure/check
printf '%s\n' "$@" | nice -n 10 xargs -P "${LANES:-3}" -n 1 out/figure/check
