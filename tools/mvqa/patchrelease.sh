#!/usr/bin/env bash
# Release patched films to the live site, unattended and resumable: releasesome.sh, but each film re-renders only the
# frames that changed (tools/mvqa/patchfilm.py) on top of its newest master, and re-encodes and re-uploads only the HLS
# segments those frames touch (tools/mvqa/hlspatch.py).
#   nohup bash tools/mvqa/patchrelease.sh <sha> <list> > /dev/null 2>&1 &
# <list> has one film a line: "NN ranges [aspect]".
#   ranges  a file of ranges (one per line or comma-separated, # comments), or inline seconds: 41.2-46.0,88-91.5
#           - means no render at all: only a new rev from the master as it is (a ladder change: render/hls.sh changed)
#   aspect  16:9 or 9:16 to patch only that one (default both)
# Watch: tail -f out/release/mv/patch-<sha8>/release.log   Stop: kill the pid in release.pid
# It runs itself under tools/mvqa/watchdog.py: a failed pass is retried, a stalled one (nothing changing for STALE_MIN) is
# killed and retried, and it ends with "done" or "STOP". Rerun the same command to resume: finished steps are skipped.
# A dry run's folder is dry-patch-<sha8>.
# Env:
#   DRY=1          nothing leaves the Mac and nothing outside the run's folder changes: HLS goes to <run>/site, the "deploy"
#                  is a local server on that folder, the catalog edit is a diff in <run>/dry. Patches really render.
#   LANG_CUT=ja    a language (also read from LANG=ja): masters in out/i18n/masters/ja, page param &lang=ja, HLS to
#                  out/i18n/sites/ja/<id>/<rev>, its own Pages project iabied-films-ja (created if missing), the live table
#                  src/i18n/film-revs.json. The sha must carry src/cinema/kit/i18n.ts.
#   JOBS=2         film-aspects patched at once;  WORKERS=2  render.ts workers each;  PORT=5293  the server for the sha
#   Q='&x=1'       extra page params for every patch (No. 02 in a language: see EXTRA_Q below)
#   DRIFT=auto     auto: grow the ranges to whatever the drift check finds (default); check: stop if it finds any; off: skip
#   CAP=19900      never deploy a site above this many files
#   NAME=<x>       the run's folder is patch-<sha8>-<x>;  STALE_MIN=90  PASSES=6  the watchdog's limits
#  1. Freezes each film-aspect's base master (the newest, tools/mvqa/masters.py) in <run>/bases.tsv.
#  2. A worktree at the sha with its own no-reload server. patchfilm.py on each film-aspect, with the drift check.
#  3. Checks every output (size, audio, frames and duration equal to its base).
# Then, as many batches as the cap needs. Each batch:
#  4. Moves superseded revs to the archive (tools/mvqa/filmroom.py: live revs and the book films stay) and takes as many films
#     as fit under the cap. All 19 at once don't fit while the old live revs are up: the first batch takes about 15, its
#     films' old revs become superseded when its catalog flips, and the next batch takes the rest.
#  5. Packages at a new rev with the fallbacks (tools/mvqa/repack.sh).
#  6. Deploys the site's folder (wrangler, never --force; deploy-staged.py when the network drops uploads), waits for 200s.
#  7. Fallbacks into public/films, the catalog, tsc, commit, push, site deploy (render/show-release.sh site).
#  8. Checks the live bundle names the batch's new folders. Lines start "ok", "note", "FAIL", "CHECK", "DRY", "STOP" or "done".
set -u
HERE=${PATCHREL_HERE:-$(cd "$(dirname "$0")/../.." && pwd)}
R=/Users/intenex/code/iabied-musical
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
export RENDER_FRAME_TIMEOUT=${RENDER_FRAME_TIMEOUT:-900}
[ $# -ge 2 ] || { echo "usage: bash tools/mvqa/patchrelease.sh <sha> <list>"; exit 2; }
START_DIR=$PWD
cd "$R"
SHA=$(git rev-parse "$1") || exit 2
LIST=$2; [ -f "$LIST" ] || LIST="$START_DIR/$2"; [ -f "$LIST" ] || { echo "no list at $2"; exit 2; }
LIST=$(cd "$(dirname "$LIST")" && pwd)/$(basename "$LIST")
case "${LANG:-}" in ja|ko|zh|zh-Hans|zh-Hant|es|fr|de|pt|ru|ar|hi) LANG_CUT=${LANG_CUT:-$LANG};; esac
LANG_CUT=${LANG_CUT:-}
DRY=${DRY:-}
JOBS=${JOBS:-2}; WORKERS=${WORKERS:-2}; PORT=${PORT:-5293}; DRIFT=${DRIFT:-auto}; CAP=${CAP:-19900}
# (a dry run's folder has its own prefix, so masters.py never takes its masters as a later run's base)
OUT=$R/out/release/mv/${DRY:+dry-}patch-$(echo $SHA | cut -c1-8)${NAME:+-$NAME}${LANG_CUT:+-$LANG_CUT}
W=$R/out/wt-patchrel${LANG_CUT:+-$LANG_CUT}
if [ -n "$LANG_CUT" ]; then
  SITE=$R/out/i18n/sites/$LANG_CUT
  PROJECT=iabied-films-$(echo "$LANG_CUT" | tr 'A-Z' 'a-z')
  TABLE=src/i18n/film-revs.json
else
  SITE=$R/out/films-site; PROJECT=iabied-films; TABLE=src/content/catalog.ts
fi
[ -n "$DRY" ] && SITE=$OUT/site
mkdir -p "$OUT/logs" "$OUT/fallback" "$OUT/prev-films" "$OUT/ranges" "$SITE"
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a "$OUT/release.log"; }
if [ -z "${PATCHREL_INNER:-}" ]; then
  echo $$ > "$OUT/release.pid"
  export PATCHREL_INNER=1 PATCHREL_HERE=$HERE LANG_CUT DRY
  # bash reads a script as it runs, and step 7's rebase can rewrite this file: every pass runs a private copy
  rm -f "$OUT/patchrelease.run.sh"; cp "$HERE/tools/mvqa/patchrelease.sh" "$OUT/patchrelease.run.sh"
  exec python3 "$HERE/tools/mvqa/watchdog.py" --watch "$OUT" --watch "$SITE" --stale-min "${STALE_MIN:-90}" --passes "${PASSES:-6}" --log "$OUT/release.log" -- bash "$OUT/patchrelease.run.sh" "$SHA" "$LIST"
fi
if [ -s "$OUT/list.txt" ]; then cmp -s "$LIST" "$OUT/list.txt" || { log "STOP $OUT was started with a different list: rerun with NAME=<new>"; exit 0; }; else cp "$LIST" "$OUT/list.txt"; fi
# the page params each film's masters were rendered with (docs/progress/mv/sweep8/release-tool.md)
EXTRA_Q() { # id
  # English: releasesome.sh renders every film at the sections' own samples. A language: langrelease.sh gives No. 02 spp=3.
  [ -n "$LANG_CUT" ] && printf '&lang=%s' "$LANG_CUT"
  case "$LANG_CUT:$1" in :*) ;; *:and-yet) printf '&spp=3' ;; esac
  printf '%s' "${Q:-}"
}

# 1. The bases
python3 "$HERE/tools/mvqa/films.py" --tsv > "$OUT/films-all.tsv"
if [ ! -s "$OUT/films.tsv" ]; then
  while read -r nn ranges aspect _; do
    case "$nn" in ''|\#*) continue;; esac
    [ "$ranges" = - ] && aspect=none
    awk -v n="$nn" -v a="${aspect:-both}" 'BEGIN{FS=OFS="\t"} $1==n{print $1,$2,$3,a}' "$OUT/films-all.tsv" >> "$OUT/films.tsv"
    if [ "$ranges" = - ]; then : > "$OUT/ranges/$nn.txt"
    elif [ -f "$ranges" ]; then cp "$ranges" "$OUT/ranges/$nn.txt"
    elif [ -f "$(dirname "$LIST")/$ranges" ]; then cp "$(dirname "$LIST")/$ranges" "$OUT/ranges/$nn.txt"
    else echo "$ranges" | tr ',' '\n' > "$OUT/ranges/$nn.txt"; fi
  done < "$OUT/list.txt"
fi
NF=$(wc -l < "$OUT/films.tsv" | tr -d ' '); [ "$NF" -ge 1 ] || { log "STOP no films in the list"; rm -f "$OUT/films.tsv"; exit 0; }
if [ ! -s "$OUT/bases.tsv" ]; then
  : > "$OUT/bases.tmp"
  while IFS=$'\t' read -r nn id vid aspect; do
    for wh in 1920x1080 1080x1920; do
      b=$(python3 "$HERE/tools/mvqa/masters.py" "$id" $wh ${LANG_CUT:+--lang "$LANG_CUT"} --not-in "$OUT") || { log "FAIL no base master for $id $wh"; exit 1; }
      printf '%s\t%s\t%s\n' "$id" $wh "$b" >> "$OUT/bases.tmp"
    done
  done < "$OUT/films.tsv"
  mv "$OUT/bases.tmp" "$OUT/bases.tsv"
fi
log "ok $NF films from $SHA ($(git log -1 --format=%s $SHA | cut -c1-60))${DRY:+; DRY}${LANG_CUT:+; language $LANG_CUT}"
base_of() { awk -F'\t' -v i="$1" -v w="$2" '$1==i && $2==w{print $3}' "$OUT/bases.tsv"; }
out_of() { [ -n "$LANG_CUT" ] && echo "$OUT/$2-$3.mp4" || echo "$OUT/$1-$2-$3.mp4"; }
wants() { # aspect-column WxH
  case "$1:$2" in both:*|16:9:1920x1080|9:16:1080x1920) return 0;; esac; return 1
}

# 2. Patches, from one commit
stop_server() { [ -f "$OUT/dev.pid" ] && { pkill -P "$(cat "$OUT/dev.pid")" 2>/dev/null; kill "$(cat "$OUT/dev.pid")" 2>/dev/null; rm -f "$OUT/dev.pid"; }; lsof -ti tcp:$PORT 2>/dev/null | xargs kill 2>/dev/null; true; }
drop_worktree() {
  stop_server
  if [ -d "$W" ]; then
    rm -f "$W/node_modules" "$W/public/.cache" "$W/assets/models" "$W/ref/book" "$W/ref/styles"
    git worktree remove --force "$W" 2>/dev/null; git worktree prune
  fi
}
one() { # nn id vid wh
  local nn=$1 id=$2 vid=$3 wh=$4 f; f=$(out_of "$nn" "$id" "$wh")
  [ -s "$f" ] && [ -s "$f.patch.json" ] && return 0
  local dr=(); case "$DRIFT" in auto) dr=(--auto);; check) dr=(--drift);; esac
  log "start $nn $id $wh on $(base_of "$id" $wh | sed "s#$R/##")"
  # a window of its own for the drift check and the render; rerun = resume from its work folder
  if (cd "$HERE" && python3 tools/mvqa/patchfilm.py --video "$vid" --master "$(base_of "$id" $wh)" --w "${wh%x*}" --h "${wh#*x}" --base "http://127.0.0.1:$PORT" \
       --q "$(EXTRA_Q "$id")" --ranges-file "$OUT/ranges/$nn.txt" "${dr[@]}" --workers "$WORKERS" --audio "$W/public/audio/$id.m4a" --out "$f" < /dev/null > "$OUT/logs/$nn-$wh.log" 2>&1); then
    # no ranges given, and the drift check found nothing: this aspect stays as it is
    if [ ! -s "$f" ]; then cp -c "$(base_of "$id" $wh)" "$f" 2>/dev/null || cp "$(base_of "$id" $wh)" "$f"; log "note $nn $id $wh: nothing to patch"; return 0; fi
    log "done  $nn $id $wh: $(python3 -c "import json,sys;j=json.load(open(sys.argv[1]));print(f\"{j['patched_frames']} of {j['frames']} frames, packets {j['packets_identical_outside']} identical, {j['seconds']['total']} s\")" "$f.patch.json")"
    python3 -c "
import json,sys
j=json.load(open(sys.argv[1]))
for r in j['unchanged_ranges']: print(r)
for r in (j.get('drift') or {}).get('ranges',[]): print('DRIFT',r)
for k,v in (j.get('changed_outside_ranges') or {}).items(): print('OUTSIDE',k,v)" "$f.patch.json" | while read -r r; do
      case "$r" in
        DRIFT*) log "CHECK $nn $id $wh: the drift check grew the patch by $r: the fix touched more than its ranges";;
        OUTSIDE*) log "CHECK $nn $id $wh: frames changed outside the asked ranges: $r";;
        *) log "CHECK $nn $id $wh: nothing changed in $r (is the range right?)";;
      esac
    done
  else
    log "FAIL  $nn $id $wh: $(grep -m1 FAIL "$OUT/logs/$nn-$wh.log" | cut -c10-200) (logs/$nn-$wh.log)"
  fi
}
todo=0
while IFS=$'\t' read -r nn id vid aspect; do for wh in 1920x1080 1080x1920; do wants "$aspect" $wh && { f=$(out_of "$nn" "$id" $wh); [ -s "$f" ] || todo=$((todo + 1)); }; done; done < "$OUT/films.tsv"
if [ "$todo" -gt 0 ]; then
  if [ ! -d "$W" ]; then git worktree add --detach "$W" "$SHA" >/dev/null; else git -C "$W" checkout -q --detach "$SHA"; fi
  [ -e "$W/node_modules" ] || ln -s "$R/node_modules" "$W/node_modules"
  [ -e "$W/public/.cache" ] || ln -s "$R/public/.cache" "$W/public/.cache"
  [ -e "$W/assets/models" ] || ln -s "$R/assets/models" "$W/assets/models"
  mkdir -p "$W/ref"; [ -e "$W/ref/book" ] || ln -s "$R/ref/book" "$W/ref/book"; [ -e "$W/ref/styles" ] || ln -s "$R/ref/styles" "$W/ref/styles"
  bash "$HERE/tools/dev/cft.sh" "$W" >/dev/null 2>&1
  # no reloads: other builders writing to public/.cache would otherwise reload the render's pages
  stop_server
  (cd "$W" && nohup npx vite --config tools/i18n/vite.norld.config.ts --port $PORT --strictPort --host 127.0.0.1 > "$OUT/logs/dev.log" 2>&1 & echo $! > "$OUT/dev.pid")
  for t in $(seq 1 60); do [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/studio/")" = 200 ] && break; sleep 5; done
  for wh in 1920x1080 1080x1920; do
    while IFS=$'\t' read -r nn id vid aspect; do
      wants "$aspect" $wh || continue
      f=$(out_of "$nn" "$id" $wh); [ -s "$f" ] && continue
      while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do sleep 3; done
      one "$nn" "$id" "$vid" $wh < /dev/null &
    done < "$OUT/films.tsv"
  done
  wait
  stop_server
fi

# 3. Checks
bad=0
dur() { ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$1" 2>/dev/null | head -1 | tr -d ','; }
frames() { ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$1" 2>/dev/null | head -1 | tr -d ','; }
while IFS=$'\t' read -r nn id vid aspect; do
  for wh in 1920x1080 1080x1920; do
    f=$(out_of "$nn" "$id" $wh); b=$(base_of "$id" $wh)
    if ! wants "$aspect" $wh; then
      # the untouched aspect: the base as it is, a clone with its own date, so it's this run's master from here on
      [ -s "$f" ] || cp -c "$b" "$f" 2>/dev/null || cp "$b" "$f"
      continue
    fi
    [ -s "$f" ] || { log "FAIL $nn $id $wh: not patched"; bad=1; continue; }
    size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$f" | head -1 | sed "s/x$//")
    audio=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$f" | head -1 | tr -d ',')
    if [ "$size" = "$wh" ] && [ -n "$audio" ] && [ "$(frames "$f")" = "$(frames "$b")" ] && [ "$(dur "$f")" = "$(dur "$b")" ]; then :
    else log "FAIL $nn $id $wh: size $size audio ${audio:-none} frames $(frames "$f") vs $(frames "$b")"; bad=1; fi
  done
done < "$OUT/films.tsv"
[ $bad = 0 ] || { log "FAIL checks: nothing was packaged or deployed; rerun to retry"; exit 1; }
log "ok all patched masters checked"

HOST=https://$PROJECT.pages.dev
RUNGS=$(grep -o 'name:[0-9]*' "${HLS_SH:-$HERE/render/hls.sh}" | wc -l | tr -d ' ')
est_files() { # NN id: the files a new rev of this film adds at the current ladder
  local fr; fr=$(frames "$(out_of "$1" "$2" 1920x1080)")
  python3 -c "import math;print(2*($RUNGS*(math.ceil($fr/120)+2)+1))"
}
touch "$OUT/live.txt"
: > "$OUT/revs-live.tsv"
while IFS=$'\t' read -r id old rev; do grep -qx "$id" "$OUT/live.txt" && printf '%s\t%s\t%s\n' "$id" "$old" "$rev" >> "$OUT/revs-live.tsv"; done < <(cat "$OUT/revs.tsv" 2>/dev/null)

b=0
while :; do
  b=$((b + 1)); B=$OUT/batch-$b
  # a finished batch is skipped; a batch underway keeps its films
  [ -f "$B.LIVE" ] && continue
  if [ ! -s "$B.ids" ]; then
    # 4. Room, then as many of the remaining films as fit
    left=""; n_left=0
    while IFS=$'\t' read -r nn id vid aspect; do grep -qx "$id" "$OUT/live.txt" || { left="$left $nn:$id"; n_left=$((n_left + 1)); }; done < "$OUT/films.tsv"
    [ -n "$left" ] || break
    keep=$( [ -s "$OUT/revs.tsv" ] && awk -F'\t' '{print $1"/"$3}' "$OUT/revs.tsv")
    if [ -n "$DRY" ]; then
      room=$(python3 "$HERE/tools/mvqa/filmroom.py" --cap "$CAP" --dry --flipped "$OUT/revs-live.tsv" ${LANG_CUT:+--lang "$LANG_CUT"} --keep $keep 2>&1); rc=$?
      inplay=$(find -L "$OUT/site" -type f 2>/dev/null | wc -l | tr -d ' ')
    else
      room=$(python3 "$HERE/tools/mvqa/filmroom.py" --cap "$CAP" ${LANG_CUT:+--lang "$LANG_CUT"} --keep $keep 2>&1); rc=$?; inplay=0
    fi
    echo "$room" >> "$OUT/logs/room.log"
    now=$(echo "$room" | tail -1 | grep -o '^[0-9]*'); now=$(( ${now:-0} + inplay ))
    sum=0; ids=""
    for x in $left; do
      e=$(est_files "${x%%:*}" "${x#*:}")
      [ $(( now + sum + e )) -le "$CAP" ] || break
      sum=$((sum + e)); ids="$ids ${x#*:}"
    done
    [ -n "$ids" ] || { log "FAIL no room: $now files on the site, the next film needs about $e, the cap is $CAP"; exit 1; }
    echo $ids > "$B.ids"
    log "ok batch $b: $(echo $ids | wc -w | tr -d ' ') of $n_left films left fit ($now files on the site + about $sum new, cap $CAP)"
  fi
  IDS=$(cat "$B.ids")
  N=$(echo $IDS | wc -w | tr -d ' ')

  # 5. Packaging
  if [ ! -f "$B.PACKAGED" ]; then
    STATE="$OUT" MASTERS="$OUT" BASES="$OUT/bases.tsv" SITE="$SITE" LANG_CUT="$LANG_CUT" JOBS="${PACKJOBS:-2}" DRY="$DRY" NO_CAP_CHECK=1 bash "$HERE/tools/mvqa/repack.sh" $IDS > "$OUT/logs/repack.out" 2>&1 \
      || { log "FAIL packaging: $(grep FAIL "$OUT/repack.log" | tail -1 | cut -c10-)"; exit 1; }
    touch "$B.PACKAGED"
  fi
  : > "$B.revs"; for id in $IDS; do awk -F'\t' -v i="$id" '$1==i' "$OUT/revs.tsv" >> "$B.revs"; done
  log "ok batch $b packaged: $(awk -F'\t' '{printf "%s %s, ", $1, $3}' "$B.revs" | sed 's/, $//')"
  now=$(find -L "$SITE" -type f | wc -l | tr -d ' ')
  if [ -z "$DRY" ] && [ "$now" -gt "$CAP" ]; then log "FAIL $SITE holds $now files, over the $CAP limit: NOT deploying"; exit 1; fi

  # 6. Deploy, then wait for the masters
  if [ -n "$DRY" ]; then
    mkdir -p "$OUT/dry"
    log "DRY would deploy $SITE ($now files) to $PROJECT: npx wrangler pages deploy (deploy-staged.py on failure)"
    DP=$((PORT + 100))
    lsof -ti tcp:$DP 2>/dev/null | xargs kill 2>/dev/null
    (cd "$SITE" && nohup python3 -m http.server $DP --bind 127.0.0.1 > "$OUT/logs/dry-http.log" 2>&1 & echo $! > "$OUT/dry/http.pid")
    sleep 2
    HOST=http://127.0.0.1:$DP
  elif [ ! -f "$B.DEPLOYED" ]; then
    if [ -z "$LANG_CUT" ]; then
      [ "$(ls "$SITE" | wc -l)" -ge 56 ] && [ -s "$SITE/book-01/r5/landscape/master.m3u8" ] || { log "FAIL $SITE is incomplete: NOT deploying"; exit 1; }
    else
      npx wrangler pages project list 2>/dev/null | grep -q "$PROJECT" || { npx wrangler pages project create "$PROJECT" --production-branch main > "$OUT/logs/project.log" 2>&1 && log "ok created Pages project $PROJECT" || { log "FAIL creating $PROJECT (logs/project.log)"; exit 1; }; }
    fi
    ok=0
    for try in 1 2; do
      npx wrangler pages deploy "$SITE" --project-name $PROJECT --branch main --commit-dirty=true > "$OUT/logs/wrangler.log" 2>&1 \
        && grep -q "Deployment complete" "$OUT/logs/wrangler.log" && { ok=1; break; }
      log "deploy try $try failed: $(grep -m1 ERROR "$OUT/logs/wrangler.log" | cut -c1-160)"; sleep 30
    done
    [ $ok = 1 ] || { log "deploy: staged (logs/staged.log)"
      python3 "$HERE/tools/mvqa/deploy-staged.py" "$SITE" $PROJECT "$OUT/logs/staged.log" 32 $(awk -F'\t' '{print $1"/"$3}' "$B.revs") && ok=1; }
    [ $ok = 1 ] || { log "FAIL deploy; the site was NOT deployed"; exit 1; }
    touch "$B.DEPLOYED"; log "ok batch $b deployed to $PROJECT ($now files)"
  fi
  miss=1
  for t in $(seq 1 60); do
    miss=0
    while IFS=$'\t' read -r id old rev; do for a in landscape portrait; do
      [ "$(curl -s -o /dev/null -w '%{http_code}' "$HOST/$id/$rev/$a/master.m3u8")" = 200 ] || miss=$((miss + 1))
    done; done < "$B.revs"
    [ $miss = 0 ] && break; sleep 20
  done
  [ $miss = 0 ] || { log "FAIL $miss masters still not 200 after 20 min; the catalog was NOT changed (rerun to retry)"; exit 1; }
  log "ok all $((N * 2)) masters answer 200 at $HOST"

  # 7. Fallbacks, catalog, commit, site deploy
  CATEDIT="$HERE/tools/mvqa/catalog-revs.py"
  if [ -n "$DRY" ]; then
    # the whole path to the local folder: read each new rev back over HTTP as a player would
    bad=0
    while IFS=$'\t' read -r id old rev; do for a in landscape portrait; do
      u="$HOST/$id/$rev/$a/master.m3u8"
      [ "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$u" 2>/dev/null | cut -d. -f1)" -gt 0 ] 2>/dev/null || { log "FAIL $u does not read back"; bad=1; }
    done; done < "$B.revs"
    [ $bad = 0 ] && log "ok every new master reads back over HTTP" || exit 1
    [ -f "$OUT/dry/http.pid" ] && { kill "$(cat "$OUT/dry/http.pid")" 2>/dev/null; rm -f "$OUT/dry/http.pid"; }
    if [ -n "$LANG_CUT" ]; then
      git show origin/main:src/i18n/film-revs.json > "$OUT/dry/film-revs.json" 2>/dev/null
      python3 "$CATEDIT" "$B.revs" --lang "$LANG_CUT" --table "$OUT/dry/film-revs.json" | while read -r l; do log "DRY $l"; done
    else
      git show origin/main:src/content/catalog.ts > "$OUT/dry/catalog.ts"
      python3 "$CATEDIT" "$B.revs" --catalog "$OUT/dry/catalog.ts" | while read -r l; do log "DRY $l"; done
      [ "${PIPESTATUS[0]}" = 0 ] || { log "FAIL catalog edit"; exit 1; }
    fi
    log "DRY would copy the fallbacks to public/films, run tsc, commit, push and run render/show-release.sh site"
  elif [ ! -f "$B.SITE" ]; then
    if [ -z "$LANG_CUT" ]; then
      while IFS=$'\t' read -r id old rev; do for t in 720p 720x1280; do
        [ -f "$OUT/prev-films/$id-$t.mp4" ] || cp -p "public/films/$id-$t.mp4" "$OUT/prev-films/" 2>/dev/null
        cp "$OUT/fallback/$id-$t.mp4" "public/films/$id-$t.mp4"
      done; done < "$B.revs"
    fi
    git fetch -q origin && git rebase -q --autostash origin/main || { log "FAIL rebase onto origin/main (resolve, then rerun)"; exit 1; }
    if [ -n "$LANG_CUT" ]; then python3 "$CATEDIT" "$B.revs" --lang "$LANG_CUT" --table "$TABLE" >> "$OUT/release.log" 2>&1 || { log "FAIL table edit"; exit 1; }
    else python3 "$CATEDIT" "$B.revs" --catalog "$TABLE" >> "$OUT/release.log" 2>&1 || { log "FAIL catalog edit"; exit 1; }; fi
    npx tsc --noEmit -p . > "$OUT/logs/tsc.log" 2>&1 || { log "FAIL tsc (logs/tsc.log)"; exit 1; }
    if ! git diff --quiet -- "$TABLE"; then
      git commit -q -m "Patch release ${LANG_CUT:+($LANG_CUT) }of $N music videos: the site points at the new HLS folders ($(awk '{printf "%s %s, ", $1, $3}' "$B.revs" | sed 's/, $//'))" -- "$TABLE"
    fi
    for t in 1 2 3 4 5; do git fetch -q && git rebase -q --autostash origin/main && git push -q origin HEAD:main && break; sleep 5; done
    git fetch -q && git merge-base --is-ancestor HEAD origin/main || { log "FAIL push of the catalog commit; the site was NOT deployed"; exit 1; }
    log "ok catalog committed and pushed $(git log --oneline -1 | cut -c1-12)"
    bash render/show-release.sh site > "$OUT/logs/site.log" 2>&1 && grep -q "SITE DEPLOYED" "$OUT/logs/site.log" || { log "FAIL site deploy (logs/site.log)"; exit 1; }
    touch "$B.SITE"; log "ok site deployed: $(tail -1 "$OUT/logs/site.log")"
  fi

  # 8. Live check: the deployed bundle names every new folder
  if [ -z "$DRY" ]; then
    sleep 30; js=$(mktemp)
    for a in $(curl -s https://iabied-musical.vercel.app/ | grep -o '/assets/[^"]*\.js' | sort -u); do curl -s "https://iabied-musical.vercel.app$a" >> "$js"; done
    for a in $(grep -o 'assets/[A-Za-z0-9_.-]*\.js' "$js" | sort -u); do curl -s "https://iabied-musical.vercel.app/$a" >> "$js"; done
    miss=""; while IFS=$'\t' read -r id old rev; do
      if [ -n "$LANG_CUT" ]; then grep -qE "[\"']$id[\"']:[\"']$rev[\"']|\\\\?\"$id\\\\?\": ?\\\\?\"$rev" "$js" || miss="$miss $id/$rev"
      else grep -q "pages.dev/$id/$rev/" "$js" || miss="$miss $id/$rev"; fi
    done < "$B.revs"
    rm -f "$js"
    [ -z "$miss" ] && log "ok the live site points at batch $b's folders" || log "CHECK the live bundle did not show:$miss (check by hand)"
  fi
  for id in $IDS; do grep -qx "$id" "$OUT/live.txt" || echo "$id" >> "$OUT/live.txt"; done
  cat "$B.revs" >> "$OUT/revs-live.tsv"
  touch "$B.LIVE"
done
drop_worktree
if [ -n "$DRY" ]; then log "done: DRY path complete for $NF films in $((b - 1)) batches (site folder $SITE, revs in $OUT/revs.tsv)"
else log "done: all $NF released in $((b - 1)) batches (revs in $OUT/revs.tsv). Next: update docs/13-handoff.md's song table"; fi
