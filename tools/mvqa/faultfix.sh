#!/usr/bin/env bash
# Scan a master that was just made for render faults (tools/mvqa/faultscan.py), re-render the sure ones once, scan again.
#   bash tools/mvqa/faultfix.sh <master.mp4> <slug> -- <patchfilm.py args without --master, --ranges-file and --out>
# patchrelease.sh runs it on every master it makes, while its render server is up. It writes <master>.faults (the last
# scan's TSV: what is still wrong) and prints log lines for the caller: "ok ...", "note ...". The caller logs a FAIL for any
# sure row left in <master>.faults.
# A re-render patches <master> in place: patchfilm.py on the master itself, with the sure rows padded by PAD seconds
# (default 0.5). Its plan is folded into <master>.patch.json, so the HLS patch (repack.sh, hlspatch.py) re-encodes those
# segments too and the patch still names its first base. A copy of its base (no .patch.json, FAULT_BASE=<base>) gets the
# fix's json naming that base; a full render (no .patch.json, no FAULT_BASE) stays one: the fix's json is dropped.
# Env: PATCHFILM (default: python3 <tools>/patchfilm.py; the test swaps it for a stub), PAD, NO_FIX=1 (scan only).
set -u
M=$1 SLUG=$2; shift 3
HERE=$(cd "$(dirname "$0")/../.." && pwd)
PATCHFILM=${PATCHFILM:-python3 $HERE/tools/mvqa/patchfilm.py}
# a scan is faultscan.py's rows plus errscan.py's (the red section-error line a failed section draws; NO_ERRSCAN=1 skips it)
scan() { python3 "$HERE/tools/mvqa/faultscan.py" "$M" --slug "$SLUG" --out "$1" 2>> "$M.faultscan.log" || return 1
  [ -n "${NO_ERRSCAN:-}" ] || nice -n 10 python3 "$HERE/tools/mvqa/errscan.py" "$M" --step 0 --rows >> "$1" 2>> "$M.faultscan.log"; return 0; }
sure() { awk -F'\t' '$5=="sure"{printf "%s-%s %s, ", $1, $2, $4}' "$1" | sed 's/, $//'; }
[ -f "$M.faults" ] && { echo "ok faults already scanned"; exit 0; }
scan "$M.faults.1" || { echo "note faultscan failed on $(basename "$M") ($M.faultscan.log): not checked"; exit 0; }
# only real range lines count: a scan whose rows are all maybe (or designed, so dropped) leaves the file empty
python3 "$HERE/tools/mvqa/faultscan.py" --ranges "$M.faults.1" --pad "${PAD:-0.5}" | grep -E '^[0-9.]+-[0-9.]+$' > "$M.faults.ranges"
if [ ! -s "$M.faults.ranges" ] || [ -n "${NO_FIX:-}" ]; then
  [ -s "$M.faults.ranges" ] && echo "note faults: $(sure "$M.faults.1") (NO_FIX: not re-rendered)" || echo "ok no faults"
  mv "$M.faults.1" "$M.faults"; rm -f "$M.faults.ranges"; exit 0
fi
echo "note faults: $(sure "$M.faults.1"): re-rendering $(tr '\n' ' ' < "$M.faults.ranges")once"
if $PATCHFILM "$@" --master "$M" --ranges-file "$M.faults.ranges" --out "$M.fix.mp4" > "$M.fix.log" 2>&1 && [ -s "$M.fix.mp4" ]; then
  # fold the fix's plan into the master's own patch json (union of frame spans), keep its first base
  python3 - "$M.patch.json" "$M.fix.mp4.patch.json" <<'EOF'
import json, os, sys
own, fix = sys.argv[1:]
if not os.path.exists(own):
    base = os.environ.get('FAULT_BASE')
    if not base:
        os.remove(fix); sys.exit(0)  # a full render stays a full render
    # an unpatched copy of its base ("nothing to patch"): the fix is the patch, on that base
    f = json.load(open(fix)); f['master'] = base
    json.dump(f, open(own, 'w'), indent=1); os.remove(fix); sys.exit(0)
j, f = json.load(open(own)), json.load(open(fix))
spans = sorted([p['frames'] for p in j['plan']] + [p['frames'] for p in f['plan']])
out = []
for a, b in spans:
    if out and a <= out[-1][1]: out[-1][1] = max(out[-1][1], b)
    else: out.append([a, b])
fps = j['frames'] / j['duration'] if j.get('duration') else 30
j['plan'] = [dict(frames=[a, b], seconds=[round(a / fps, 3), round(b / fps, 3)]) for a, b in out]
j['patched_frames'] = sum(b - a for a, b in out)
j['fault_fix'] = dict(plan=f['plan'], patched_frames=f['patched_frames'])
json.dump(j, open(own + '.tmp', 'w'), indent=1); os.replace(own + '.tmp', own); os.remove(fix)
EOF
  mv "$M.fix.mp4" "$M"
  scan "$M.faults.2" || { echo "note faultscan failed after the re-render: not checked"; mv "$M.faults.1" "$M.faults"; exit 0; }
  left=$(sure "$M.faults.2")
  [ -n "$left" ] && echo "note faults still there after the re-render: $left" || echo "ok faults gone after the re-render"
  mv "$M.faults.2" "$M.faults"; rm -f "$M.faults.1"
else
  echo "note the fault re-render failed ($M.fix.log): $(grep -m1 FAIL "$M.fix.log" | cut -c1-120)"
  mv "$M.faults.1" "$M.faults"
fi
rm -f "$M.faults.ranges"
