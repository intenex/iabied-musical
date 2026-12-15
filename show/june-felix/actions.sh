#!/bin/bash
# Retarget the rehearsed films into copies of the four Blender rigs. Run
# after motion.mts and cast.sh. The clean rigs are inputs only.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
cache=out/june-felix
dest=${CAST_DIR:-$cache/characters}
studio=$cache/studio
sampler=$cache/cast
fine=0
if [[ "${1:-}" == --fine ]]; then
  dest=${CAST_DIR:-$cache/characters/detail}
  studio=$studio/detail
  sampler=$cache/cast-fine
  fine=1
  shift
fi
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [[ ! -x "$blender" ]]; then blender=$(command -v blender); fi
mkdir -p "$cache/qa" "$dest/performances"
if (($#==0)); then set -- june felix okafor ada; fi
actors=("$@")
for actor in "${actors[@]}"; do
  case "$actor" in
    june|felix|okafor|ada) ;;
    *) echo "Unknown cast member $actor" >&2; exit 2 ;;
  esac
  if [[ $actor != ada && ( ! -x $sampler || ! -s $studio/$actor/lips.raw ) ]]; then
    echo "Rebuild $actor with cast.sh for this edition first." >&2
    exit 1
  fi
done
titles=()
for base in "$dest/.." "$dest/../.."; do
  if [[ -f "$base/programme.json" ]]; then
    titles=(--programme "$base/programme.json")
    break
  fi
done
job=$(mktemp -d "$dest/.acting.XXXXXXXX")
mkdir -p "$job/curves"
clips=()
# Use the same release manifest as the movie encoder.
while IFS= read -r id; do
  clips+=("$id")
done < <(PYTHONPATH="$src" python3 -B -c "from movies import catalogue;print(*(s[5:] for s in catalogue()),sep=chr(10))")
if (( ${#clips[@]} == 0 )); then echo 'No book catalogue' >&2; exit 1; fi
node_modules/.bin/tsx "$src/fitting.mts"
# Paper and handle contact use the actual surface of the fingers.
# Sample the same mesh density as the film and editable stage.
xcrun -sdk macosx clang++ -std=c++20 -O3 -Wall -Wextra -DJF_FINE="$fine" \
  "$src/acting.cpp" -o "$job/acting"
"$job/acting" "$job/curves" "${clips[@]}" >"$cache/qa/actions.csv"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=1
runner=("$blender" --factory-startup --background --disable-autoexec -t 3 --python-exit-code 1)
for actor in "${actors[@]}"; do
  case "$actor" in
    june) label=June ;;
    felix) label=Felix ;;
    okafor) label=Okafor ;;
    ada) label=Ada ;;
  esac
  log="$cache/qa/actions-$actor.log"
  echo "Retargeting $label"
  if ! "${runner[@]}" -P "$src/library/actions.py" -- "$actor" --cast "$dest" --output "$job" \
    --takes "$job/curves" ${titles[@]+"${titles[@]}"} >"$log" 2>&1; then
    tail -15 "$log" >&2; exit 1
  fi
  if ! "${runner[@]}" -P "$src/library/check_actions.py" -- "$job/$label.blend" \
    --takes "$job/curves" --extra 6 >>"$log" 2>&1; then
    tail -15 "$log" >&2; exit 1
  fi
  grep 'actions checked' "$log"
  mv "$job/$label.blend" "$dest/performances/"
done
cp "$src/library/ACTING.md" "$dest/performances/"
# Remove only the intermediate streams written to our private job folder.
find "$job/curves" -type f -name '*.jfa' -delete
find "$job/curves" -depth -type d -empty -delete
rm "$job/acting"
rmdir "$job"
