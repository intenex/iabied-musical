#!/usr/bin/env bash
# A whole film per language: every word burned in, the read-along included, from one render switch (?lang=<lang>,
# src/cinema/kit/i18n.ts). Unattended and resumable: start it and walk away, rerun the same command to resume; every
# finished step is skipped. Anything failing for one film is logged and the others carry on: the site falls back for
# that film (its clean cut with live lyrics, then English).
#
#   SHA=<commit> nohup bash tools/i18n/langrelease.sh <lang> <song id> [<song id> ...] > /dev/null 2>&1 &
#   SHA=<commit> ALL=1 DEPLOY=1 SITE=1 nohup bash tools/i18n/langrelease.sh ja > /dev/null 2>&1 &     the whole language, live
#
#   env: SHA=<commit>      required: the film release's commit, with the tables merged
#        ALL=1             every song with a table for that language
#        DEPLOY=1          after packaging: the language's Pages project (created if missing), deploy, wait for 200s
#        SITE=1            then src/i18n/film-revs.json: commit, push to main, deploy the site (render/show-release.sh site)
#        GATE=warn         a film failing the audit is still released (default: stop that film). The report stays.
#        NO_AUDIT=1        skip the gate (only for a first look)
#        AUDIT_STEP=1      seconds between the gate's looks
#        JOBS=3            films at once; WORKERS=4 pages per render
#        SPP_<song id with - as _>=3            a film's own release sample scale (default: SPP_and_yet=3, as its clean cut;
#                          tools/mvqa/patchrelease.sh assumes the same for No. 02's language masters)
#        RANGE="10 16"     test the whole path on a slice of each film: state in out/i18n/lang-test/, site in out/i18n/test-sites/
#
# Steps per film:
#  1. The gate: tools/i18n/film-audit.mts in both aspects (out/i18n/audit/<lang>/<video>/).
#  2. Masters at 1920x1080 and 1080x1920, flags as tools/mvqa/releasesome.sh (--crf 20 --maxrate 16M, the song's own
#     audio): out/i18n/masters/<lang>/<id>-<WxH>.mp4. Keep them: tools/mvqa/patchrelease.sh LANG_CUT=<lang> patches them.
#  3. Checks: size, aac audio, length within 0.5 s of the song's audio.
#  4. HLS (render/hls.sh of the release commit): out/i18n/sites/<lang>/<id>/<rev>/{landscape,portrait}/master.m3u8, the next
#     rev for that film, chosen once (out/i18n/lang/<lang>/revs.tsv). Noted in out/release/mv/packs.tsv for later patches.
# Then, whatever packaged: DEPLOY and SITE above. It refuses to deploy above 19,900 files (Pages caps a project at 20,000;
# tools/mvqa/filmroom.py moves superseded revs out). It uses its own worktree at $SHA (out/wt-lang-<lang>) and its own
# server that never reloads. Watch: tail -f out/i18n/lang/<lang>/release.log    Stop: kill $(cat out/i18n/lang/<lang>/release.pid)
set -u
R=/Users/intenex/code/iabied-musical
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
export RENDER_FRAME_TIMEOUT=${RENDER_FRAME_TIMEOUT:-900}
cd $R
LANG_ID=${1:?usage: SHA=<commit> langrelease.sh <lang> <song ids>}; shift
JOBS=${JOBS:-3}; WORKERS=${WORKERS:-4}; AUDIT_STEP=${AUDIT_STEP:-1}; RANGE=${RANGE:-}
[ -n "${SHA:-}" ] || { echo "SHA=<commit> is required (the film release's commit, with the tables merged)"; exit 1; }
SHA=$(git rev-parse "$SHA")
git cat-file -e $SHA:src/cinema/kit/i18n.ts 2>/dev/null || { echo "$SHA has no src/cinema/kit/i18n.ts"; exit 1; }
if [ -n "$RANGE" ]; then
  OUT=$R/out/i18n/lang-test/$LANG_ID; FILMS=$R/out/i18n/test-sites/$LANG_ID; MASTERS=$OUT/masters
else
  OUT=$R/out/i18n/lang/$LANG_ID; FILMS=$R/out/i18n/sites/$LANG_ID; MASTERS=$R/out/i18n/masters/$LANG_ID
fi
W=$R/out/wt-lang-$LANG_ID
PROJECT=iabied-films-$(printf '%s' "$LANG_ID" | tr 'A-Z' 'a-z')
CAP=19900
SPP_and_yet=${SPP_and_yet:-3}
P=$((5500 + $(printf '%s' "$LANG_ID" | cksum | cut -d' ' -f1) % 80))
mkdir -p $OUT/logs $MASTERS $FILMS $R/out/release/mv
echo $$ > $OUT/release.pid
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a $OUT/release.log; }
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1" 2>/dev/null; }

if [ ! -d $W ]; then git worktree add --detach $W $SHA >/dev/null; else git -C $W checkout -q --detach $SHA; fi
[ -e $W/node_modules ] || ln -s $R/node_modules $W/node_modules
[ -e $W/public/.cache ] || ln -s $R/public/.cache $W/public/.cache
[ -e $W/assets/models ] || ln -s $R/assets/models $W/assets/models
mkdir -p $W/ref; [ -e $W/ref/book ] || ln -s $R/ref/book $W/ref/book; [ -e $W/ref/styles ] || ln -s $R/ref/styles $W/ref/styles
bash $W/tools/dev/cft.sh $W >/dev/null 2>&1

[ -d $R/public/.cache/i18n-fonts ] || { log "FAIL no faces: run out/i18n/venv/bin/python tools/i18n/fonts.py"; exit 1; }

if [ "${ALL:-}" = 1 ] && [ $# = 0 ]; then
  set -- $(cd $W/public/i18n/films/$LANG_ID && ls *.json | grep -v '^_' | sed 's/\.json$//')
fi
[ $# -ge 1 ] || { echo "no songs"; exit 1; }

if ! lsof -ti tcp:$P >/dev/null 2>&1; then
  (cd $W && nohup npx vite --config tools/i18n/vite.norld.config.ts --port $P --strictPort --host 127.0.0.1 > $OUT/logs/server.log 2>&1 & echo $! > $OUT/server.pid)
  sleep 6
fi
BASE=http://127.0.0.1:$P
log "$LANG_ID from $SHA ($(git log -1 --format=%s $SHA | cut -c1-60)) on :$P, $# films"

video_of() { (cd $W && npx tsx -e "import { SONGS } from './src/content/catalog.ts'; console.log(SONGS.find((s) => s.id === '$1')?.film?.score ?? '')"); }

one() { # song
  local id=$1 v wh spp
  v=$(video_of $id); [ -n "$v" ] || { log "FAIL $id: no film"; return 1; }
  local tag=${id//-/_}; spp=$(eval echo \${SPP_$tag:-})
  # 1. the gate
  if [ -z "${NO_AUDIT:-}" ] && [ ! -f $OUT/logs/$id.audit-ok ]; then
    if (cd $W && npx tsx tools/i18n/film-audit.mts --lang $LANG_ID --video $v --step $AUDIT_STEP --base $BASE --out $R/out/i18n/audit < /dev/null > $OUT/logs/$id-audit.log 2>&1); then
      touch $OUT/logs/$id.audit-ok; log "ok gate $id"
    elif [ "${GATE:-}" = warn ]; then log "gate $id failed, released anyway (GATE=warn): $(tail -1 $OUT/logs/$id-audit.log | cut -c1-120)"
    else log "FAIL gate $id: $(tail -1 $OUT/logs/$id-audit.log | cut -c1-140)"; return 2; fi
  fi
  # 2. masters
  for wh in 1920x1080 1080x1920; do
    local f=$MASTERS/$id-$wh.mp4
    [ -s $f ] && continue
    log "start $id $wh"
    (cd $W && npx tsx render/render.ts --video $v --w ${wh%x*} --h ${wh#*x} --workers $WORKERS --base $BASE --crf 20 --maxrate 16M \
       ${RANGE:+--from ${RANGE% *} --to ${RANGE#* }} --q "&lang=$LANG_ID${spp:+&spp=$spp}" --audio $R/public/audio/$id.m4a --out $f.tmp.mp4 < /dev/null > $OUT/logs/$id-$wh.log 2>&1) \
      && mv $f.tmp.mp4 $f && log "done $id $wh $(dur $f)s" || { log "FAIL $id $wh (logs/$id-$wh.log; rerun to retry)"; return 1; }
  done
  # 3. checks
  local ad
  if [ -n "$RANGE" ]; then ad=$(python3 -c "print(${RANGE#* } - ${RANGE% *})"); else ad=$(dur $R/public/audio/$id.m4a); fi
  for wh in 1920x1080 1080x1920; do
    local f=$MASTERS/$id-$wh.mp4 size audio d
    size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x $f | head -1 | sed 's/x$//')
    audio=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 $f | head -1)
    d=$(dur $f)
    if [ "$size" != "$wh" ] || [ -z "$audio" ] || ! python3 -c "import sys; sys.exit(0 if abs(float('$d' or 0)-float('$ad' or 0))<0.5 else 1)"; then
      log "FAIL $id $wh: size $size audio ${audio:-none} ${d}s vs ${ad}s"; return 1
    fi
  done
  # 4. HLS
  touch $OUT/revs.tsv
  local rev=$(awk -v i=$id '$1==i{print $2}' $OUT/revs.tsv)
  if [ -z "$rev" ]; then
    local n=$(ls $FILMS/$id 2>/dev/null | sed -n 's/^r\([0-9]*\).*/\1/p' | sort -n | tail -1)
    rev=r$(( ${n:-0} + 1 ))
    printf '%s\t%s\n' "$id" "$rev" >> $OUT/revs.tsv
  fi
  local d=$FILMS/$id/$rev
  if [ ! -s $d/landscape/master.m3u8 ] || [ ! -s $d/portrait/master.m3u8 ]; then
    mkdir -p $(dirname $d); rm -rf $d.tmp
    bash $W/render/hls.sh $MASTERS/$id-1920x1080.mp4 $MASTERS/$id-1080x1920.mp4 $d.tmp > $OUT/logs/hls-$id.log 2>&1 \
      && rm -rf $d && mv $d.tmp $d || { log "FAIL HLS $id (logs/hls-$id.log)"; return 1; }
    # which masters this rev came from: a later patch re-encodes only the segments it touches (tools/mvqa/hlspatch.py)
    [ -n "$RANGE" ] || printf '%s\t%s\t%s\t%s\t%s\n' "$id" "$LANG_ID" "$rev" "$MASTERS/$id-1920x1080.mp4" "$MASTERS/$id-1080x1920.mp4" >> $R/out/release/mv/packs.tsv
    log "ok HLS $id/$rev"
  fi
  log "packaged $id"
}

# nobody is watching: a render or a pack that fails is tried again (a failed gate isn't: it would fail the same way)
attempt() { # song
  local a c
  for a in 1 2 3; do
    one $1; c=$?
    [ $c = 0 ] && return 0
    [ $c = 2 ] && return 2
    [ $a = 3 ] || { log "retry $1 (attempt $((a + 1)) of 3)"; sleep 60; }
  done
  return 1
}

for id in "$@"; do
  while [ $(jobs -rp | wc -l) -ge $JOBS ]; do sleep 5; done
  attempt $id < /dev/null &
  sleep 15
done
wait

[ -f $OUT/server.pid ] && { kill $(cat $OUT/server.pid) 2>/dev/null; lsof -ti tcp:$P | xargs kill 2>/dev/null; rm -f $OUT/server.pid; }
done=0; : > $OUT/packaged.tsv
for id in "$@"; do
  rev=$(awk -v i=$id '$1==i{print $2}' $OUT/revs.tsv 2>/dev/null)
  if [ -n "$rev" ] && [ -s $FILMS/$id/$rev/landscape/master.m3u8 ] && [ -s $FILMS/$id/$rev/portrait/master.m3u8 ]; then
    done=$((done+1)); printf '%s\t%s\n' "$id" "$rev" >> $OUT/packaged.tsv
  else log "not packaged: $id"; fi
done
files=$(find $FILMS -type f | wc -l | tr -d ' ')
log "$done of $# packaged; $files files in the site (the deploy limit is $CAP)"
[ $done -ge 1 ] || exit 1

if [ -z "${DEPLOY:-}" ]; then
  log "Next: DEPLOY=1 SITE=1 with the same command"
  [ $done = $# ]; exit $?
fi
[ -z "$RANGE" ] || { log "RANGE is only a test: no deploy"; exit 0; }
[ "$files" -le $CAP ] || { log "FAIL $files files is above $CAP: NOT deploying (tools/mvqa/filmroom.py moves superseded revs out)"; exit 1; }

# Deploy: the project, wrangler, the staged fallback, then every master must answer
if ! npx wrangler pages project list 2>/dev/null | grep -q "$PROJECT"; then
  npx wrangler pages project create $PROJECT --production-branch main >> $OUT/logs/wrangler.log 2>&1 || log "could not create $PROJECT (it may exist); trying the deploy anyway"
fi
MARK=$OUT/DEPLOYED-$(cksum < $OUT/packaged.tsv | cut -d' ' -f1)
if [ ! -f $MARK ]; then
  ok=0
  for try in 1 2; do
    npx wrangler pages deploy $FILMS --project-name $PROJECT --branch main --commit-dirty=true > $OUT/logs/wrangler.log 2>&1 \
      && grep -q "Deployment complete" $OUT/logs/wrangler.log && { ok=1; break; }
    log "deploy try $try failed: $(grep -m1 ERROR $OUT/logs/wrangler.log | cut -c1-120)"; sleep 30
  done
  if [ $ok != 1 ]; then
    log "deploy: staged (logs/staged.log)"
    python3 tools/mvqa/deploy-staged.py out/i18n/sites/$LANG_ID $PROJECT $OUT/logs/staged.log 32 $(awk -F'\t' '{print $1"/"$2}' $OUT/packaged.tsv) && ok=1
  fi
  [ $ok = 1 ] || { log "FAIL deploy; the site was NOT changed (rerun to retry)"; exit 1; }
  touch $MARK; log "ok deployed $PROJECT"
fi
for t in $(seq 1 60); do
  miss=0
  while IFS=$'\t' read -r id rev; do for a in landscape portrait; do
    [ "$(curl -s -o /dev/null -w '%{http_code}' https://$PROJECT.pages.dev/$id/$rev/$a/master.m3u8)" = 200 ] || miss=$((miss+1))
  done; done < $OUT/packaged.tsv
  [ $miss = 0 ] && break; sleep 20
done
[ $miss = 0 ] || { log "FAIL $miss masters still not 200 after 20 min; the site was NOT changed (rerun to retry)"; exit 1; }
log "ok all masters answer 200"

# The site
if [ -z "${SITE:-}" ]; then log "Next: SITE=1 with the same command (or set the revs in src/i18n/film-revs.json and deploy the site)"; exit 0; fi
git fetch -q origin && git rebase -q --autostash origin/main || { log "FAIL rebase onto origin/main (resolve, then rerun)"; exit 1; }
python3 $W/tools/i18n/film-revs.py "$LANG_ID" "$PROJECT" $OUT/packaged.tsv src/i18n/film-revs.json || { log "FAIL film-revs.json"; exit 1; }
npx tsc --noEmit -p . > $OUT/logs/tsc.log 2>&1 || { log "FAIL tsc (logs/tsc.log)"; exit 1; }
if ! git diff --quiet -- src/i18n/film-revs.json; then
  git commit -q -m "$LANG_ID: the site plays $done films rendered in the language (film-revs.json)" -- src/i18n/film-revs.json
fi
for t in 1 2 3 4 5; do git fetch -q && git rebase -q --autostash origin/main && git push -q origin HEAD:main && break; sleep 5; done
git fetch -q && git merge-base --is-ancestor HEAD origin/main || { log "FAIL push of film-revs.json; the site was NOT deployed"; exit 1; }
bash render/show-release.sh site > $OUT/logs/site.log 2>&1 && grep -q "SITE DEPLOYED" $OUT/logs/site.log || { log "FAIL site deploy (logs/site.log); rerun to retry"; exit 1; }
log "done: $LANG_ID live, $done of $# films (site $(tail -1 $OUT/logs/site.log | cut -c1-100))"
[ $done = $# ]
