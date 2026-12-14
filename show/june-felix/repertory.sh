#!/bin/bash
# Make a portable Blender library for new scenes from the standard performances.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
cache=out/june-felix
screen=${1:-$cache}
dest=${2:-$screen/characters/repertory}
if (( $# > 2 )) || [[ $screen == -* || $dest == -* ]]; then
  echo "Usage: $0 [screening-folder [new-library-folder]]" >&2
  exit 2
fi
if [[ -e $dest ]]; then echo "Choose a new folder for the library" >&2; exit 2; fi
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [[ ! -x $blender ]]; then blender=$(command -v blender); fi
command -v zstd >/dev/null
source "$src/library/pack.sh"
mkdir -p "$cache/qa" "$(dirname "$dest")"
work=$(mktemp -d "$cache/qa/cast.XXXXXXXX")
job=$(mktemp -d "$(dirname "$dest")/.ensemble.XXXXXXXX")
trap 'rm -rf "$work" "$job"' EXIT
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=1
runner=("$blender" --factory-startup --background --disable-autoexec -t 3 --python-exit-code 1)
log="$cache/qa/repertory.log"
echo "Checking the performers and actions" > "$log"
run_blender() {
  if ! "${runner[@]}" -P "$src/library/$1.py" -- "${@:2}" >>"$log" 2>&1; then
    tail -18 "$log" >&2
    exit 1
  fi
}
# Check the saved motions against the actual film poses, in a fresh process.
clips=()
while IFS= read -r id; do clips+=("$id"); done < <(
  PYTHONPATH="$src" python3 -B -c 'from movies import catalogue;print(*(s[5:] for s in catalogue()),sep=chr(10))'
)
if (( ${#clips[@]} != 36 )); then echo 'Expected the full book' >&2; exit 1; fi
xcrun -sdk macosx clang++ -std=c++20 -O3 -Wall -Wextra "$src/acting.cpp" -o "$work/acting"
mkdir "$work/curves"
"$work/acting" "$work/curves" "${clips[@]}" >>"$log"
for name in Felix June Okafor Ada Performances; do
  echo "Packing $name"
  run_blender repertory "$screen" "$work" "$name"
  pack_blend "$work/$name.blend" "$job/$name.blend"
done
cp "$src/library/REPERTORY.md" "$job/"
run_blender check_repertory "$job" "$work/curves"
grep 'Cast library' "$log"
mv "$job" "$dest"
echo "Saved in $dest"
