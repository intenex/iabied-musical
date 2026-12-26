#!/bin/bash
# go-first.sh COMMAND ... : run a native render ahead of the long one under give-way.sh, which pauses until this is done.
#   - It pauses itself while a page render, a quick look or a test is on the GPU (tools/dev/gpu-lane.sh, render/browser.ts).
#   - Two of these: the newer one goes ahead and the older one waits for it.
#   - It works one second in four while someone has touched the Mac in the last 90 s, and freely (at low priority) otherwise.
#   - It stands still while the Mac runs on its battery, as give-way.sh does.
set -uo pipefail
set -m
root=$(cd "$(dirname "$0")/../.." && pwd); lane=$root/out/.gpu-lane; mkdir -p "$lane"
mine=$lane/quick-$$; echo first > "$mine"; trap 'rm -f "$mine"' EXIT
[ -d "$lane/long" ] && sleep 1.2
GIVES_WAY=1 nice -n 15 caffeinate -i "$@" &
job=$!
trap 'kill -CONT -$job 2>/dev/null; kill -TERM -$job 2>/dev/null; exit 143' INT TERM
idle(){ ioreg -r -d1 -k HIDIdleTime -c IOHIDSystem | awk '/HIDIdleTime/{print int($NF/1000000000);exit}'; }
others(){ local f p; for f in "$lane"/quick-*; do [ -e "$f" ] || continue; [ "$f" = "$mine" ] && continue; p=${f##*-}; if kill -0 "$p" 2>/dev/null; then grep -qs first "$f" && [ "$mine" -nt "$f" ] && continue; return 0; else rm -f "$f"; fi; done; return 1; }
battery(){ pmset -g batt | grep -q "'Battery Power'"; }
while kill -0 $job 2>/dev/null; do
  if battery; then kill -STOP -$job 2>/dev/null; while battery; do sleep 10; done; kill -CONT -$job 2>/dev/null
  elif others; then kill -STOP -$job 2>/dev/null; while others; do sleep .3; done; kill -CONT -$job 2>/dev/null
  elif [ "$(idle)" -lt 90 ] 2>/dev/null; then
    kill -STOP -$job 2>/dev/null; sleep 3; kill -CONT -$job 2>/dev/null; sleep 1
  else for _ in 1 2 3 4 5 6 7 8 9 10; do others && break; sleep .5; done; fi
done
wait $job
