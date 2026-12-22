#!/bin/bash
# cut.sh [june felix okafor ada june-gown felix-tails ...] : fit the bodies and cut the clothes, out/figure/cast/NAME.fig
# everyday clothes are cut by wardrobe.py, the stage costumes (their names have a dash) by costumes.py; with no names, everything
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p out/figure/cast
[ -f out/figure/rigs.json ] || { xcrun -sdk macosx clang++ -std=c++20 -O1 -DJF_STAGE=1 show/figure/rigs.cpp -o out/figure/rigs; out/figure/rigs > out/figure/rigs.json; }
cut(){ nice -n 10 ref/gnm/venv/bin/python "show/figure/$1.py" "${@:2}"; }
if (($#==0)); then cut wardrobe; cut costumes; exit; fi
for n in "$@"; do if [[ $n == *-* ]]; then cut costumes "$n"; else cut wardrobe "$n"; fi; done
