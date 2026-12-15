#!/bin/bash
# Build and exercise the editable Blender and portable GLB editions.
# Optional --fine followed by zero or more lowercase cast names.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
cache=out/june-felix
level=0
suffix=
folder="$cache/studio"
dest="${CAST_DIR:-$cache/characters}"
if [[ "${1:-}" == --fine ]]; then
  level=1
  suffix=-fine
  folder="$folder/detail"
  dest="${CAST_DIR:-$cache/characters/detail}"
  shift
fi
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
if [[ ! -x "$blender" ]]; then blender=$(command -v blender); fi
if (($#==0)); then set -- june felix okafor ada; fi
for name in "$@"; do
  case "$name" in
    june|felix|okafor|ada) ;;
    *) echo "Unknown cast member $name" >&2; exit 2 ;;
  esac
done
mkdir -p "$dest" "$cache/qa"
node_modules/.bin/tsx "$src/fitting.mts"
if (( level )); then
  mkdir -p "$folder"
  for name in "$@"; do cp "$cache/studio/$name-"{bind,stand}.rig "$folder/"; done
fi
xcrun -sdk macosx clang++ -DJF_FINE="$level" -std=c++20 -O3 -Wall -Wextra "$src/cast.cpp" -o "$cache/cast$suffix"
"$cache/cast$suffix" "$@"
job=$(mktemp -d "$dest/.fitting.XXXXXXXX")
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=3
runner=("$blender" --factory-startup --background --disable-autoexec -t 4 --python-exit-code 1)
for name in "$@"; do
  case "$name" in
    june) label=June ;;
    felix) label=Felix ;;
    okafor) label=Okafor ;;
    ada) label=Ada ;;
  esac
  log="$cache/qa/cast$suffix-$name.log"
  echo "Preparing $label"
  if ! "${runner[@]}" -P "$src/library/make_cast.py" -- "$name" --studio "$folder" --output "$job" --glb >"$log" 2>&1; then
    tail -24 "$log" >&2
    exit 1
  fi
  if ! "${runner[@]}" -P "$src/library/check_cast.py" -- "$job/$label.blend" "$job/$label.glb" >>"$log" 2>&1; then
    tail -24 "$log" >&2
    exit 1
  fi
  grep '^Verified ' "$log"
  for ext in blend glb; do mv "$job/$label.$ext" "$dest/"; done
done
rmdir "$job"
cp "$src/library/CAST.md" "$dest/CAST.md"
