#!/bin/bash
# Build a packed library from the verified set. All lighting and
# catalogue exposures run in Blender on the local machine.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=show/june-felix
cache=out/june-felix/qa
dest=${1:-out/june-felix}
sourceFile="$dest/stage/Apartment.blend"
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [[ ! -x $blender ]]; then blender=$(command -v blender); fi
if (( $# > 1 )) || [[ ! -s $sourceFile || ! -s "$dest/checks/stage.json" ]]; then
  echo "Run stage.sh [--fine] [screening-folder] first." >&2
  exit 2
fi
mkdir -p "$cache"
log="$cache/props.log"
job=$(mktemp -d "$dest/.props.XXXXXXXX")
trap 'rm -rf "$job"' EXIT
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=1
runner=("$blender" --factory-startup --background --disable-autoexec -t 3 --python-exit-code 1)
if ! "${runner[@]}" -P "$src/library/prop_studio.py" -- "$sourceFile" "$job" >"$log" 2>&1; then
  tail -24 "$log" >&2;exit 1
fi
if ! "${runner[@]}" -P "$src/library/check_props.py" -- "$job/Props.blend" "$sourceFile" \
    "$job/report.json" >>"$log" 2>&1; then
  tail -24 "$log" >&2;exit 1
fi
grep 'Prop checks' "$log"
PYTHONPATH="$src" python3 -B - "$job" "$dest" "$src" <<'PY'
from pathlib import Path
import json,sys
from movies import sha,record
work,screen,src=map(Path,sys.argv[1:])
proof=json.loads((screen/'checks/stage.json').read_text())['blend']['sha256']
if sha(screen/'stage/Apartment.blend')!=proof:
    raise ValueError('The apartment does not match its build report')
text=(src/'review/props.html').read_text()
catalogue=(work/'Props.json').read_text()
(work/'Props.html').write_text(text.replace('<!--CATALOGUE-->',catalogue.replace('<',r'\u003c')))
report=work/'report.json'
info=json.loads(report.read_text())
info['apartment_sha256']=proof
for ext in ('blend','json','html'):
    path=work/('Props.'+ext)
    info[ext]={'bytes':path.stat().st_size,'sha256':sha(path)}
info['images']={p.name:sha(p) for p in sorted((work/'props').glob('*.png'))}
record(report,info)
PY
mkdir -p "$dest/stage/props"
mv "$job/props/"*.png "$dest/stage/props/"
mv "$job/Props.blend" "$job/Props.json" "$job/Props.html" "$dest/stage/"
cp "$src/library/PROPS.md" "$dest/stage/"
mv "$job/report.json" "$dest/checks/props.json"
echo "Ready in $dest/stage/Props.html"
