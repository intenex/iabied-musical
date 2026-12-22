#!/bin/bash
# give-way.sh COMMAND ... : run a long native render that gives way to whoever is using the Mac.
# With no key or mouse touched for 90 s it runs freely (at low priority). While someone is there it works one second in
# four. The browser renders have their own gate (render/load.ts); this is for the Metal renderers.
set -uo pipefail
set -m
nice -n 15 caffeinate -i "$@" &
job=$!
trap 'kill -CONT -$job 2>/dev/null; kill -TERM -$job 2>/dev/null' INT TERM
idle(){ ioreg -r -d1 -k HIDIdleTime -c IOHIDSystem | awk '/HIDIdleTime/{print int($NF/1000000000);exit}'; }
while kill -0 $job 2>/dev/null; do
  if [ "$(idle)" -lt 90 ] 2>/dev/null; then
    kill -STOP -$job 2>/dev/null; sleep 3; kill -CONT -$job 2>/dev/null; sleep 1
  else sleep 5; fi
done
wait $job
