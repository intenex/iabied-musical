#!/usr/bin/env bash
# mv-kit3: render a version's check frames (windows.json) for the given films, both aspects, 2 processes at a time
# usage: KIT3_S=<scratch dir> PORT=<dev port> KINDS="u w h" shoot.sh <ver> <video>...
#   (run with the worktree's kit/lyrics.ts at that version; frames land in $KIT3_S/shots/<video>/<L|P>-<ver>)
set -u
H=$(cd "$(dirname "$0")" && pwd)
W=$(cd "$H/../../.." && pwd)
S=${KIT3_S:?set KIT3_S to a scratch dir}
PORT=${PORT:-5297}
KINDS=${KINDS:-u w h}
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
ver=$1; shift
cd "$W"
for v in "$@"; do
  pids=()
  for a in L P; do
    at=$(python3 $H/times.py $v $a $KINDS)
    [ -z "$at" ] && continue
    if [ $a = L ]; then wh="--w 1280 --h 720"; else wh="--w 720 --h 1280"; fi
    mkdir -p $S/shots/$v/$a-$ver
    npx tsx render/frames.ts --video $v --base http://127.0.0.1:$PORT $wh --at "$at" --out $S/shots/$v/$a-$ver < /dev/null > $S/shots/$v/$a-$ver.log 2>&1 &
    pids+=($!)
  done
  wait "${pids[@]}"
  echo "$v $ver L $(ls $S/shots/$v/L-$ver 2>/dev/null | wc -l) P $(ls $S/shots/$v/P-$ver 2>/dev/null | wc -l) $(grep -h FAILED $S/shots/$v/*-$ver.log)"
done
