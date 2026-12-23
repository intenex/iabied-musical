#!/bin/bash
# edges.sh SHOW [W H] : does anything change one frame before or after its cut? Draws the four frames on each side of every cut,
# small, and lists the cuts where the first, second or last frame of a shot jumps against its neighbours. A light that is meant
# to strike there shows up too (clothes are only roughly solved, ROUNDS=2): look at the frames (show/numbers/look.sh). STAGE=out/numbers/stage
# RANGE="FROM TO" in seconds, for a show that is only on for part of its song.
# SHEET=file.png lays the marked cuts out, one a row: three frames, the cut, and the rest.
set -euo pipefail
cd "$(dirname "$0")/../.."
. tools/dev/gpu-lane.sh
show=$1 w=${2:-480} h=${3:-270}; export STAGE=${STAGE:-out/numbers/stage}
ROUNDS=${ROUNDS:-2} nice -n 10 ref/gnm/venv/bin/python tools/dev/edges.py "$show" "$w" "$h"
