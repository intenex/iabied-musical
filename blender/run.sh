#!/bin/bash
# Run a Blender script headless with the repo's blender/ folder importable.
#   bash blender/run.sh blender/shots/june_mcu.py -- --still 30
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
script="$1"; shift
exec "$B" -b --factory-startup --python-exit-code 1 -P "$script" "$@"
