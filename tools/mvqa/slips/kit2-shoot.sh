#!/usr/bin/env bash
# kit lyric slips: render a version's check frames for the given films (both aspects, 2 processes at a time)
# usage: KIT2_S=<scratch dir> PORT=<dev port> kit2-shoot.sh <before|after> <video>...
#   (run from the worktree; its kit/lyrics.ts must already be that version; frames land in $KIT2_S/shots/<video>/<L|P>-<ver>)
set -u
H=$(cd "$(dirname "$0")" && pwd)
W=$(cd "$H/../../.." && pwd)
S=${KIT2_S:?set KIT2_S to a scratch dir}
PORT=${PORT:-5297}
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
ver=$1; shift
cd "$W"
for v in "$@"; do
  mkdir -p $S/shots/$v/L-$ver $S/shots/$v/P-$ver
  npx tsx render/frames.ts --video $v --base http://127.0.0.1:$PORT --w 1280 --h 720 --at "$(python3 $H/kit2-times.py $v L ${CORE:+--core})" --out $S/shots/$v/L-$ver < /dev/null > $S/shots/$v/L-$ver.log 2>&1 &
  p1=$!
  [ "${SEQ:-0}" = 1 ] && wait $p1
  npx tsx render/frames.ts --video $v --base http://127.0.0.1:$PORT --w 720 --h 1280 --at "$(python3 $H/kit2-times.py $v P)" --out $S/shots/$v/P-$ver < /dev/null > $S/shots/$v/P-$ver.log 2>&1 &
  p2=$!
  wait $p1 $p2
  echo "$v $ver L $(ls $S/shots/$v/L-$ver | wc -l) P $(ls $S/shots/$v/P-$ver | wc -l) $(grep -h FAILED $S/shots/$v/*-$ver.log)"
done
