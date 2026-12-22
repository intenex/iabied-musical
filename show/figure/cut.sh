#!/bin/bash
# cut.sh [june felix okafor ada] : fit the bodies and cut the clothes, out/figure/cast/NAME.fig
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out/figure/cast
[ -f out/figure/rigs.json ] || { xcrun -sdk macosx clang++ -std=c++20 -O1 -DJF_STAGE=1 show/figure/rigs.cpp -o out/figure/rigs; out/figure/rigs > out/figure/rigs.json; }
nice -n 10 ref/gnm/venv/bin/python show/figure/wardrobe.py "$@"
