#!/bin/bash
# Run after cast.sh and actions.sh. The book also needs programme.mts.
# Neither build reads movie frames. The films can render separately.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
cache=out/june-felix
name=Apartment
script=production
guide=STAGE
proof=stage
args=()
flags=()
sourceDir=characters
if [[ ${1:-} == --curtain ]]; then
  name=Send-off
  script=send_off
  guide=SEND-OFF
  proof=send-off
  flags+=(-DJF_CURTAIN)
  shift
fi
package=false
if [[ ${1:-} == --package ]]; then
  package=true
  shift
elif [[ ${1:-} == --fine ]]; then
  flags+=(-DJF_FINE=1)
  sourceDir=characters/detail
  args+=(--fine)
  shift
fi
verify=()
if [[ ${1:-} == --every-frame && $name == Apartment && $package == false ]]; then
  verify+=(--every-frame)
  shift
fi
if (( $# > 1 )) || [[ ${1:-} == --* ]]; then
  echo 'Usage: bash stage.sh [--curtain] [--package | --fine [--every-frame]] [screening-folder]' >&2;exit 2
fi
dest=${1:-$cache}
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [[ ! -x "$blender" ]]; then blender=$(command -v blender); fi
if $package; then
  proof+="-package"
  if [[ $name == Send-off ]]; then
    assets=(review/Apartment.zip)
  else
    assets=()
  fi
else
  assets=("$sourceDir"/performances/{June,Felix,Okafor,Ada}.blend)
fi
if [[ $name == Apartment ]]; then assets+=(programme.json);fi
for asset in "${assets[@]}"; do
  if [[ ! -s "$dest/$asset" ]]; then echo "Missing $dest/$asset" >&2;exit 1;fi
done
if [[ -f "$dest/stage" ]]; then
  echo "Move the old $dest/stage file aside to make room for the editable sets, then rerun." >&2
  exit 1
fi
mkdir -p "$dest/stage" "$dest/checks" "$cache/qa"
job=$(mktemp -d "$dest/.$proof.XXXXXXXX")
trap 'rm -rf "$job"' EXIT
geometry=$cache/qa/$proof-geometry.log
log=$cache/qa/$proof-blender.log
# macOS ships Bash 3.2. Guard empty arrays under nounset.
xcrun -sdk macosx clang++ -std=c++20 -fobjc-arc -O3 -Wall -Wextra -Wno-unused-parameter \
  ${flags[@]+"${flags[@]}"} -framework Foundation -framework CoreGraphics -framework CoreText \
  "$src/kitchen.mm" -o "$job/kitchen"
if [[ $name == Apartment ]]; then
  ids=()
  while IFS= read -r id; do
    ids+=("$id")
  done < <(PYTHONPATH="$src" python3 -B -c "from movies import catalogue;print(*(s[5:] for s in catalogue()),sep=chr(10))")
  if (( 0 == ${#ids[@]} )); then echo 'No scenes in catalogue' >&2;exit 1;fi
  "$job/kitchen" "$job/source" "${ids[@]}" >"$geometry"
else
  "$job/kitchen" "$job/source" >"$geometry"
  if ! $package; then
    xcrun -sdk macosx clang++ -std=c++20 -fobjc-arc -O3 -Wall -Wextra -Wno-unused-parameter \
      -framework Foundation -framework CoreGraphics -framework CoreText -framework Metal \
      "$src/library/climate.mm" -o "$job/climate"
    JF_GI=0 "$job/climate" "$job/source"
  fi
  node_modules/.bin/tsx "$src/curtain/sheet.mts" >"$job/source/scene.json"
fi
tail -1 "$geometry"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=1
runner=("$blender" --factory-startup --background --disable-autoexec -t 3 --python-exit-code 1)
if $package; then
  if [[ $name == Send-off ]]; then args+=(--curtain);fi
  if ! "${runner[@]}" -P "$src/library/pack_stage.py" -- "$job/source" "$dest" "$dest/review" \
      ${args[@]+"${args[@]}"} >"$log" 2>&1; then
    tail -18 "$log" >&2;exit 1
  fi
  grep '^Matched' "$log"
  echo "Ready in $dest/review/$name.zip"
  exit 0
fi
if ! "${runner[@]}" -P "$src/library/$script.py" -- "$job/source" "$dest" "$job/$name.blend" \
    ${args[@]+"${args[@]}"} >"$log" 2>&1; then
  tail -18 "$log" >&2;exit 1
fi
grep -E 'scenes? in' "$log"
# Move generated files before reopening. Packed materials and audio
# must still work after the original paths cease to exist.
mv "$job/source" "$job/review"
testArgs=("$job/$name.blend" "$job/review")
if [[ $name == Apartment ]]; then testArgs+=("$dest" ${verify[@]+"${verify[@]}"});fi
if ! "${runner[@]}" -P "$src/library/check_$script.py" -- "${testArgs[@]}" \
    --report "$job/report.json" >>"$log" 2>&1; then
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
cp "$src/library/$guide.md" "$dest/stage/"
mv "$job/report.json" "$dest/checks/$proof.json"
echo "Ready in $dest/stage/$name.blend"
