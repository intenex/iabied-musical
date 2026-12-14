#!/bin/bash
# Build a portable set and photograph it through the saved lenses.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
cache=out/june-felix/qa/rooms
dest=
flags=()
verify=false
for arg in "$@"; do
  case "$arg" in
    --metal) flags=(--metal) ;;
    --verify) verify=true ;;
    -*) echo "Usage: rooms.sh [--metal] [--verify] [screening-folder]" >&2; exit 2 ;;
    *) if [[ -n $dest ]];then echo "Only one screening folder is supported" >&2; exit 2; fi
       dest=$arg ;;
  esac
done
dest=${dest:-out/june-felix}
if $verify; then
    exec python3 -B "$src/room_plates.py" "$dest" --verify
fi
if [[ ! -s $dest/stage/Apartment.blend || ! -s $dest/checks/stage.json ]]; then
    echo "Build the stage with stage.sh --fine first." >&2
    exit 2
fi
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [[ ! -x $blender ]]; then blender=$(command -v blender); fi
proof=$(python3 -B "$src/room_plates.py" "$dest")
# A new edition of the apartment, its shot list or the set source gets
# its own cache. Each completed, verified exposure can be resumed.
key=$({ echo "$proof"; "$blender" --version; shasum -a 256 "$dest/stage/Apartment.json" \
        "$src/library/"*.py "$src/library/ROOMS.md"; } | shasum -a 256 | cut -c1-24)
work="$cache/$key"
mkdir -p "$work"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=1
runner=("$blender" --factory-startup --background --disable-autoexec -t 3 --python-exit-code 1)
log="$work/rooms.log"
run_blender() {
    if ! "${runner[@]}" -P "$src/library/$1.py" -- "${@:2}" >>"$log" 2>&1; then
        tail -24 "$log" >&2
        exit 1
    fi
}
echo "Local render log at $log"
if [[ ! -s $work/Rooms.blend || ! -s $work/Rooms.json ]]; then
    run_blender rooms "$dest/stage/Apartment.blend" "$work"
fi
run_blender check_rooms "$work/Rooms.blend" "$work/room-check.json"
run_blender photograph_rooms "$work/Rooms.blend" ${flags[@]+"${flags[@]}"}
python3 -B "$src/room_plates.py" "$dest" "$work" "$proof"
