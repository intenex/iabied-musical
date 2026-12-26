#!/bin/bash
# give-way.sh COMMAND ... : run a long native render that gives way to everyone else.
#   - One long render at a time: a second one waits for the first.
#   - It pauses while a quick look, clip or test is on the GPU (tools/dev/gpu-lane.sh).
#   - It works one second in four while someone has touched the Mac in the last 90 s, and freely (at low priority) otherwise.
#   - It stands still while the Mac runs on its battery (an hour of drawing empties one) and carries on with the charger.
# The browser renders have their own gate (render/load.ts); this is for the Metal renderers.
set -uo pipefail
set -m
root=$(cd "$(dirname "$0")/../.." && pwd); lane=$root/out/.gpu-lane; mkdir -p "$lane"
until mkdir "$lane/long" 2>/dev/null; do
  held=$(cat "$lane/long/pid" 2>/dev/null)
  if [ -n "$held" ] && ! kill -0 "$held" 2>/dev/null; then rm -f "$lane/long/pid"; rmdir "$lane/long" 2>/dev/null; else sleep 5; fi
done
echo $$ > "$lane/long/pid"
free(){ rm -f "$lane/long/pid"; rmdir "$lane/long" 2>/dev/null; }
trap free EXIT
GIVES_WAY=1 nice -n 15 caffeinate -i "$@" &
job=$!
trap 'kill -CONT -$job 2>/dev/null; kill -TERM -$job 2>/dev/null; exit 143' INT TERM
idle(){ ioreg -r -d1 -k HIDIdleTime -c IOHIDSystem | awk '/HIDIdleTime/{print int($NF/1000000000);exit}'; }
quick(){ local f p; for f in "$lane"/quick-*; do [ -e "$f" ] || continue; p=${f##*-}; if kill -0 "$p" 2>/dev/null; then return 0; else rm -f "$f"; fi; done; return 1; }
battery(){ pmset -g batt | grep -q "'Battery Power'"; }
while kill -0 $job 2>/dev/null; do
  if battery; then kill -STOP -$job 2>/dev/null; while battery; do sleep 10; done; kill -CONT -$job 2>/dev/null
  elif quick; then kill -STOP -$job 2>/dev/null; while quick; do sleep .3; done; kill -CONT -$job 2>/dev/null
  elif [ "$(idle)" -lt 90 ] 2>/dev/null; then
    kill -STOP -$job 2>/dev/null; sleep 3; kill -CONT -$job 2>/dev/null; sleep 1
  else for _ in 1 2 3 4 5 6 7 8 9 10; do quick && break; sleep .5; done; fi
done
wait $job
