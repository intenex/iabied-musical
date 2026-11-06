#!/usr/bin/env bash
# Render, check and package whole films in another language: every word burned in, the read-along included, from one
# render switch (?lang=<lang>, src/cinema/kit/i18n.ts). Unattended and resumable: rerun the same command and every
# finished step is skipped.
#
#   bash tools/i18n/langrelease.sh <lang> <song id> [<song id> ...]
#   ALL=1 bash tools/i18n/langrelease.sh ja                         every song with a table for that language
#   env: SHA=<commit>      required: render from this commit (the film release's, with the tables merged)
#        JOBS=3            renders at once       WORKERS=4     pages per render
#        AUDIT_STEP=1      seconds between the gate's looks
#        NO_AUDIT=1        skip the gate (only for a first look)
#        SPP_<song id with - as _>=3            a film's own release sample scale (No. 02: SPP_and_yet=3)
#        RANGE="10 16"     test the whole path on a slice of each film, into out/i18n/lang-test/ and out/i18n/test-films/
#
# Steps per film:
#  1. The gate: tools/i18n/film-audit.mts in both aspects (out/i18n/audit/<lang>/<video>/). A failure stops that film.
#  2. Masters at 1920x1080 and 1080x1920, flags as tools/mvqa/releasesome.sh (--crf 20 --maxrate 16M, the song's own
#     audio) into out/i18n/lang/<lang>/masters/ (keep them: a language's picture only changes with a film release).
#  3. Checks: size, aac audio, length within 0.5 s of the song's audio.
#  4. HLS (render/hls.sh) into out/i18n/films/<song>/<lang>/<rev>/{landscape,portrait}/master.m3u8, the next rev for
#     that film and language, chosen once (out/i18n/lang/<lang>/revs.tsv).
# Uses its own worktree at $SHA (out/wt-lang-<lang>) and its own server that never reloads. It never deploys and never
# edits the site: when it's done it prints the deploy command and the FILM_I18N lines for src/i18n/films.ts.
# Watch: tail -f out/i18n/lang/<lang>/release.log
set -u
R=/Users/intenex/code/iabied-musical
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
cd $R
LANG_ID=${1:?usage: langrelease.sh <lang> <song ids>}; shift
JOBS=${JOBS:-3}; WORKERS=${WORKERS:-4}; AUDIT_STEP=${AUDIT_STEP:-1}; RANGE=${RANGE:-}
[ -n "${SHA:-}" ] || { echo "SHA=<commit> is required (the film release's commit, with the tables merged)"; exit 1; }
SHA=$(git rev-parse "$SHA")
git cat-file -e $SHA:src/cinema/kit/i18n.ts 2>/dev/null || { echo "$SHA has no src/cinema/kit/i18n.ts"; exit 1; }
if [ -n "$RANGE" ]; then OUT=$R/out/i18n/lang-test/$LANG_ID; FILMS=$R/out/i18n/test-films; else OUT=$R/out/i18n/lang/$LANG_ID; FILMS=$R/out/i18n/films; fi
W=$R/out/wt-lang-$LANG_ID
P=$((5500 + $(printf '%s' "$LANG_ID" | cksum | cut -d' ' -f1) % 80))
mkdir -p $OUT/logs $OUT/masters $FILMS
echo $$ > $OUT/release.pid
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a $OUT/release.log; }
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1" 2>/dev/null; }

if [ ! -d $W ]; then git worktree add --detach $W $SHA >/dev/null; else git -C $W checkout -q --detach $SHA; fi
[ -e $W/node_modules ] || ln -s $R/node_modules $W/node_modules
[ -e $W/public/.cache ] || ln -s $R/public/.cache $W/public/.cache
[ -e $W/assets/models ] || ln -s $R/assets/models $W/assets/models
mkdir -p $W/ref; [ -e $W/ref/book ] || ln -s $R/ref/book $W/ref/book; [ -e $W/ref/styles ] || ln -s $R/ref/styles $W/ref/styles
bash tools/dev/cft.sh $W >/dev/null 2>&1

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
    else log "FAIL gate $id: $(tail -1 $OUT/logs/$id-audit.log | cut -c1-140)"; return 1; fi
  fi
  # 2. masters
  for wh in 1920x1080 1080x1920; do
    local f=$OUT/masters/$id-$wh.mp4
    [ -s $f ] && continue
    log "start $id $wh"
    (cd $W && npx tsx render/render.ts --video $v --w ${wh%x*} --h ${wh#*x} --workers $WORKERS --base $BASE --crf 20 --maxrate 16M \
       ${RANGE:+--from ${RANGE% *} --to ${RANGE#* }} --q "&lang=$LANG_ID${spp:+&spp=$spp}" --audio $R/public/audio/$id.m4a --out $f.tmp.mp4 < /dev/null > $OUT/logs/$id-$wh.log 2>&1) \
      && mv $f.tmp.mp4 $f && log "done $id $wh $(dur $f)s" || { log "FAIL $id $wh (logs/$id-$wh.log; rerun to retry)"; return 1; }
  done
  # 3. checks
  local ad=$(dur $R/public/audio/$id.m4a)
  for wh in 1920x1080 1080x1920; do
    local f=$OUT/masters/$id-$wh.mp4 size audio d
    size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x $f | head -1 | sed 's/x$//')
    audio=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 $f | head -1)
    d=$(dur $f)
    [ -n "$RANGE" ] && ad=$(python3 -c "print(${RANGE#* } - ${RANGE% *})")
    if [ "$size" != "$wh" ] || [ -z "$audio" ] || ! python3 -c "import sys; sys.exit(0 if abs(float('$d' or 0)-float('$ad' or 0))<0.5 else 1)"; then
      log "FAIL $id $wh: size $size audio ${audio:-none} ${d}s vs ${ad}s"; return 1
    fi
  done
  # 4. HLS
  touch $OUT/revs.tsv
  local rev=$(awk -v i=$id '$1==i{print $2}' $OUT/revs.tsv)
  if [ -z "$rev" ]; then
    local n=$(ls $FILMS/$id/$LANG_ID 2>/dev/null | sed -n 's/^r\([0-9]*\).*/\1/p' | sort -n | tail -1)
    rev=r$(( ${n:-0} + 1 ))
    echo -e "$id\t$rev" >> $OUT/revs.tsv
  fi
  local d=$FILMS/$id/$LANG_ID/$rev
  if [ ! -s $d/landscape/master.m3u8 ] || [ ! -s $d/portrait/master.m3u8 ]; then
    mkdir -p $(dirname $d); rm -rf $d.tmp
    bash render/hls.sh $OUT/masters/$id-1920x1080.mp4 $OUT/masters/$id-1080x1920.mp4 $d.tmp > $OUT/logs/hls-$id.log 2>&1 \
      && rm -rf $d && mv $d.tmp $d && log "ok HLS $id/$LANG_ID/$rev" || { log "FAIL HLS $id (logs/hls-$id.log)"; return 1; }
    # (hls.sh writes the site's _headers two levels up from its folder: the root's is what counts)
    rm -f $FILMS/$id/_headers
  fi
  log "packaged $id"
}

for id in "$@"; do
  while [ $(jobs -rp | wc -l) -ge $JOBS ]; do sleep 5; done
  one $id < /dev/null &
  sleep 15
done
wait

[ -f $OUT/server.pid ] && { kill $(cat $OUT/server.pid) 2>/dev/null; lsof -ti tcp:$P | xargs kill 2>/dev/null; rm -f $OUT/server.pid; }
done=0
for id in "$@"; do
  rev=$(awk -v i=$id '$1==i{print $2}' $OUT/revs.tsv 2>/dev/null)
  [ -n "$rev" ] && [ -s $FILMS/$id/$LANG_ID/$rev/landscape/master.m3u8 ] && [ -s $FILMS/$id/$LANG_ID/$rev/portrait/master.m3u8 ] && done=$((done+1))
done
log "$done of $# packaged."
log "Count the files first (Cloudflare Pages caps a deployment at 20,000): find out/i18n/films -type f | wc -l"
log "Deploy: npx wrangler pages deploy out/i18n/films --project-name iabied-clean --branch main   (slow network: python3 tools/mvqa/deploy-staged.py out/i18n/films iabied-clean <log> 32 <song>/$LANG_ID/<rev> ...)"
log "Then in src/i18n/films.ts, FILM_I18N['$LANG_ID'] gets:"
awk -F'\t' '{printf "  \"%s\": \"%s\",\n", $1, $2}' $OUT/revs.tsv | tee -a $OUT/release.log
[ $done = $# ]
