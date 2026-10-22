#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = $REPO/out/wt-props, served by its vite on PORT (5188),
#  TOYQA_OUT = where outputs go; Node 22 and PY from env.sh; check a machine with tools/toyqa/preflight.sh)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
# usage: regsweep.sh <HEAD commit> <out> <film:rev:release-commit>...  -> per live film, one job at a time (out/wt-props :5188 at HEAD,
# out/wt-rel for the release commit's shot list):
#   1. the shot list (and its do-events) at the release commit against HEAD's (shotdiff.py)
#   2. LIVE frames from the release's HLS (out/films-site/<film>/<rev>, 1080p) and HEAD frames (frames.ts) at 8-12 key times
#      (the release's shot midpoints and staged moments, regtimes.mts), both aspects: pairs, sheets, regdiff scores
#      (9:16 from its own shot list where the script has `@shot port …` cuts, PORT_SHOT: rel-port.json, head-port.json,
#      shotdiff-port.txt, times-port.txt)
#   3. the full QA at HEAD (the landscape scan with the contacts, the continuity and skin/cloth passes in both aspects, the
#      portrait scan; no crops)
# the PNGs are deleted once paired
. "$T/env.sh"
H=$1; OUT=$2; shift 2
WT=$REPO/out/wt-props; WR=$REPO/out/wt-rel; PORT=${PORT:-5188}
toyqa_wt "$REPO" "$WT"; toyqa_wt "$REPO" "$WR"
git -C $WT checkout -q -- . ; git -C $WT checkout -q --detach $H || exit 1
bash "$(git -C $WT rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $WT
sleep 8
mkdir -p $OUT
for spec in "$@"; do
  V=${spec%%:*}; rest=${spec#*:}; REV=${rest%%:*}; C=${rest#*:}
  NN=$(echo $V | sed -E 's/^book-([0-9]+b?).*/\1/'); SIDE=$(echo $V | sed -nE 's/^book-[0-9]+b?~(.+)$/\1/p')
  O=$OUT/$V; mkdir -p $O/live/land $O/live/port $O/head/land $O/head/port
  git -C $WR checkout -q -- . ; git -C $WR checkout -q --detach -f $C; bash "$(git -C $WR rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" $WR
  R=$WR npx tsx $T/regtimes.mts $NN $SIDE > $O/rel.json 2> $O/regtimes.err
  R=$WT npx tsx $T/regtimes.mts $NN $SIDE > $O/head.json 2>> $O/regtimes.err
  ASP=port R=$WR npx tsx $T/regtimes.mts $NN $SIDE > $O/rel-port.json 2>> $O/regtimes.err
  ASP=port R=$WT npx tsx $T/regtimes.mts $NN $SIDE > $O/head-port.json 2>> $O/regtimes.err
  python3 $T/shotdiff.py $O > $O/shotdiff.txt
  python3 $T/shotdiff.py $O port > $O/shotdiff-port.txt
  AT=$(python3 -c "import json; print(','.join(f\"{x['t']:.4f}\" for x in json.load(open('$O/rel.json'))['times']))")
  ATP=$(python3 -c "import json; print(','.join(f\"{x['t']:.4f}\" for x in json.load(open('$O/rel-port.json'))['times']))")
  # (a film of one long shot, the overture: TIMES_<NN> gives its own times)
  TV="TIMES_$NN"; [ -n "${!TV}" ] && AT=${!TV} && ATP=${!TV}
  echo "$AT" > $O/times.txt
  rm -f $O/times-port.txt; [ "$ATP" != "$AT" ] && echo "$ATP" > $O/times-port.txt
  for asp in land port; do
    [ $asp = land ] && A=landscape || A=portrait
    TS=$AT; [ $asp = port ] && TS=$ATP
    SEL=$(python3 -c "print('+'.join(f'eq(n\\\\,{round(float(t)*30)})' for t in '$TS'.split(',')))")
    ffmpeg -y -loglevel error -i "$REPO/out/films-site/$V/$REV/$A/v1080/index.m3u8" -vf "select='$SEL'" -vsync 0 "$O/live/$asp/f%02d.png"
  done
  cd $WT
  npx tsx render/frames.ts --video "$V" --base http://127.0.0.1:$PORT --at "$AT" --w 1920 --h 1080 --out "$O/head/land" > $O/head-land.log 2>&1
  npx tsx render/frames.ts --video "$V" --base http://127.0.0.1:$PORT --at "$ATP" --w 1080 --h 1920 --out "$O/head/port" > $O/head-port.log 2>&1
  $PY $T/regpairs.py "$O" "$AT" "$ATP" > $O/pairs.log 2>&1
  $PY $T/regdiff.py "$O" > $O/regdiff.txt 2>&1
  rm -rf $O/live $O/head
  npx tsx render/toy-qa.ts --video "$V" --base http://127.0.0.1:$PORT --crops 0 --out "$O/qa/$V" > "$O/qa.log" 2>&1
  npx tsx render/toy-qa.ts --video "$V" --base http://127.0.0.1:$PORT --scanport --jump 0 --skin 0 --crops 0 --out "$O/qa/$V-port" > "$O/qa-port.log" 2>&1
  cd - > /dev/null
  echo "FILM $V ($REV @ $C): shots: $(head -1 $O/shotdiff.txt | sed 's/^[^:]*: //'); $(($(wc -l < $O/shotdiff.txt) - 1)) diff lines; 9:16 $(head -1 $O/shotdiff-port.txt | sed 's/^.*shots /shots /'), $(($(wc -l < $O/shotdiff-port.txt) - 1)) | qa: $(grep -E '^  [a-z-]+ +[0-9]+ issues' $O/qa.log | sed 's/  */ /g' | tr '\n' ';') | port: $(grep -E '^  [a-z-]+ +[0-9]+ issues' $O/qa-port.log | sed 's/  */ /g' | tr '\n' ';')"
done
echo "regsweep $H done"
