#!/bin/bash
# look.sh NAME "SECONDS ..." [X] [SIDE=1] : performers up close on the rehearsal stage, in their new clothes
cd "$(dirname "$0")/../.."
export FIGURE=1 PLAIN=1 NEAR=${3:-0}
COLS=${COLS:-3} bash show/numbers/look.sh "$1" rehearsal "$2" ${W:-1100} ${H:-1000} ${S:-8} | tail -1
