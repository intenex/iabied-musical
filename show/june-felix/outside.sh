#!/bin/bash
# Make two portable, animated sets from the checked curtain call.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
cache=out/june-felix/qa
dest=
verify=false
for arg in "$@"; do
  case "$arg" in
    --verify) verify=true ;;
    -*) echo "Usage: outside.sh [--verify] [screening-folder]" >&2; exit 2 ;;
    *) if [[ -n $dest ]]; then echo "Choose one screening folder" >&2; exit 2; fi
       dest=$arg ;;
  esac
done
dest=${dest:-out/june-felix}
if $verify; then
  exec python3 -B "$src/outside.py" "$dest" --verify
fi
source "$src/library/pack.sh"
command -v zstd >/dev/null
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [[ ! -x $blender ]]; then blender=$(command -v blender); fi
proof=$(python3 -B "$src/outside.py" "$dest")
mkdir -p "$cache"
work=$(mktemp -d "$cache/outside.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
job="$work/locations"
mkdir "$job"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=1
runner=("$blender" --factory-startup --background --disable-autoexec -t 3 --python-exit-code 1)
log="$cache/outside.log"
run_blender() {
  if ! "${runner[@]}" -P "$src/library/$1.py" -- "${@:2}" >>"$log" 2>&1; then
    tail -18 "$log" >&2
    exit 1
  fi
}
echo "Packing exteriors from $proof" > "$log"
for name in Avenue Harbour; do
  echo "Packing $name"
  run_blender exteriors "$dest/stage/Send-off.blend" "$work" "$name"
  pack_blend "$work/$name.blend" "$job/$name.blend"
  cp "$work/$name.json" "$job/"
done
run_blender check_exteriors "$dest/stage/Send-off.blend" "$job"
grep '^Location' "$log"
python3 -B "$src/outside.py" "$dest" "$job" "$proof"
