#!/bin/bash
# Exercise extreme window angles with the lighting filter enabled. Bad
# radiance now fails before a frame is written. The last case is the old
# depth-overflow regression in the close shot at 28.2 seconds.
set -euo pipefail
cd "$(dirname "$0")/../.."
export JF_PASS=0 JF_GI=64 JF_SHUTTER=.42
check_window_frames() {
  local count
  count=$(printf '06 90\n06 525\n06 846\n' |
    out/june-felix/stage-standard "$1" "$2" 5 scan | wc -c)
  if (( count != 3 * $1 * $2 * 4 )); then
    echo 'Missing window frame' >&2
    exit 1
  fi
  echo "$1 x $2  three window views passed"
}
check_window_frames 896 504
check_window_frames 504 896
