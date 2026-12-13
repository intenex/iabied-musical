#!/bin/bash
# Run after cast.sh, actions.sh and programme.mts. This local build only
# needs the motion cache and cast. Films can still be rendering separately.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
cache=out/june-felix
dest=${1:-$cache}
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [[ ! -x "$blender" ]]; then blender=$(command -v blender); fi
if (( $# > 1 )); then echo 'Usage: bash stage.sh [screening-folder]' >&2;exit 2;fi
for asset in programme.json characters/performances/{June,Felix,Okafor,Ada}.blend; do
  if [[ ! -s "$dest/$asset" ]]; then echo "Missing $dest/$asset" >&2;exit 1;fi
done
mkdir -p "$dest/stage" "$dest/checks" "$cache/qa"
job=$(mktemp -d "$dest/.stage.XXXXXXXX")
trap 'rm -rf "$job"' EXIT
ids=()
while IFS= read -r id; do
  ids+=("$id")
done < <(PYTHONPATH="$src" python3 -B -c "from movies import catalogue;print(*(s[5:] for s in catalogue()),sep=chr(10))")
if (( 0 == ${#ids[@]} )); then echo 'No scenes in catalogue' >&2;exit 1;fi
xcrun -sdk macosx clang++ -std=c++20 -fobjc-arc -O3 -Wall -Wextra -Wno-unused-parameter \
  -framework Foundation -framework CoreGraphics -framework CoreText "$src/kitchen.mm" -o "$job/kitchen"
"$job/kitchen" "$job/source" "${ids[@]}" >"$cache/qa/stage-geometry.log"
tail -1 "$cache/qa/stage-geometry.log"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=1
runner=("$blender" --factory-startup --background --disable-autoexec -t 3 --python-exit-code 1)
name=Apartment
log=$cache/qa/stage-blender.log
if ! "${runner[@]}" -P "$src/library/production.py" -- "$job/source" "$dest" "$job/$name.blend" >"$log" 2>&1; then
  tail -18 "$log" >&2;exit 1
fi
grep 'scenes in' "$log"
# Move the generated WAVs and textures before reopening the file.
mv "$job/source" "$job/review"
if ! "${runner[@]}" -P "$src/library/check_production.py" -- "$job/$name.blend" \
    "$job/review" "$dest" --report "$job/report.json" >>"$log" 2>&1; then
  tail -18 "$log" >&2;exit 1
fi
grep -E 'sampled frames|Max errors' "$log"
PYTHONPATH="$src" python3 -B - "$job" "$name" <<'PY'
import json,sys
from pathlib import Path
from movies import sha,record
folder=Path(sys.argv[1])
report=folder/'report.json'
info=json.loads(report.read_text())
for ext in ('blend','json'):
    path=folder/(sys.argv[2]+'.'+ext)
    info[ext]={'bytes':path.stat().st_size,'sha256':sha(path)}
record(report,info)
PY
mv "$job/$name.blend" "$job/$name.json" "$dest/stage/"
cp "$src/library/STAGE.md" "$dest/stage/"
mv "$job/report.json" "$dest/checks/stage.json"
echo "Ready in $dest/stage/$name.blend"
