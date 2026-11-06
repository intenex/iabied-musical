#!/usr/bin/env bash
# Release patched films to the live site, unattended and resumable: releasesome.sh, but each film re-renders only the
# frames that changed (tools/mvqa/patchfilm.py) on top of its newest master.
#   nohup bash tools/mvqa/patchrelease.sh <sha> <list> > /dev/null 2>&1 &
# <list> has one film a line: "NN ranges [aspect]". ranges is a file of ranges (one per line or comma-separated, # comments)
# or inline seconds, 41.2-46.0,88-91.5. aspect is 16:9 or 9:16 to patch only that one (default both).
# Watch: tail -f out/release/mv/patch-<sha8>/release.log   Stop: kill $(cat out/release/mv/patch-<sha8>/release.pid)
# Rerun the same command to resume: every finished step is skipped (a different list on the same sha needs NAME=<x>).
# Env:
#   DRY=1          nothing leaves the Mac and nothing outside the run's folder changes: HLS goes to <run>/site, the "deploy"
#                  is a local server on that folder, the catalog edit is a diff in <run>/dry. Patches really render.
#   LANG_CUT=ja    a language (also read from LANG=ja): masters in out/i18n/masters/ja, page param &lang=ja, HLS to
#                  out/i18n/films/<id>/ja/<rev>, Pages project iabied-clean, the live table in src/i18n/films.ts
#   JOBS=2         film-aspects patched at once;  WORKERS=2  render.ts workers each;  PORT=5293  the server for the sha
#   Q='&x=1'       extra page params for every patch (No. 02 and clean cuts: see EXTRA_Q below)
#   DRIFT=auto     auto: grow the ranges to whatever the drift check finds (default); check: stop if it finds any; off: skip
#   NAME=<x>       the run's folder is patch-<sha8>-<x>
#  1. Freezes each film-aspect's base master (the newest, tools/mvqa/masters.py) in <run>/bases.tsv.
#  2. A worktree at the sha with its own server. patchfilm.py on each film-aspect, with the drift check.
#  3. Checks every output (size, audio, frames and duration equal to its base).
#  4. Makes room under the 20,000-file cap (tools/mvqa/filmroom.py: moves superseded revs to the archive, never deletes).
#  5. Packages at a new rev with the fallbacks (tools/mvqa/repack.sh).
#  6. Films deploy (wrangler, never --force; deploy-staged.py when the network drops uploads), waits for 200s on the masters.
#  7. Fallbacks into public/films, the catalog, tsc, commit, push, site deploy (render/show-release.sh site).
#  8. Checks the live bundle names every new folder. Lines start "ok", "FAIL", "DRY" or "done".
set -u
HERE=$(cd "$(dirname "$0")/../.." && pwd)
R=/Users/intenex/code/iabied-musical
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
export RENDER_FRAME_TIMEOUT=${RENDER_FRAME_TIMEOUT:-900}
[ $# -ge 2 ] || { echo "usage: bash tools/mvqa/patchrelease.sh <sha> <list>"; exit 2; }
cd "$R"
SHA=$(git rev-parse "$1") || exit 2
LIST=$2; [ -f "$LIST" ] || { [ -f "$OLDPWD/$LIST" ] && LIST="$OLDPWD/$LIST"; }; [ -f "$LIST" ] || { echo "no list at $2"; exit 2; }
LIST=$(cd "$(dirname "$LIST")" && pwd)/$(basename "$LIST")
case "${LANG:-}" in ja|ko|zh|zh-Hans|zh-Hant|es|fr|de|pt|ru|ar|hi) LANG_CUT=${LANG_CUT:-$LANG};; esac
LANG_CUT=${LANG_CUT:-}
DRY=${DRY:-}
JOBS=${JOBS:-2}; WORKERS=${WORKERS:-2}; PORT=${PORT:-5293}; DRIFT=${DRIFT:-auto}
OUT=$R/out/release/mv/patch-$(echo $SHA | cut -c1-8)${NAME:+-$NAME}${LANG_CUT:+-$LANG_CUT}
W=$R/out/wt-patchrel${LANG_CUT:+-$LANG_CUT}
mkdir -p "$OUT/logs" "$OUT/fallback" "$OUT/prev-films" "$OUT/ranges"
echo $$ > "$OUT/release.pid"
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a "$OUT/release.log"; }
if [ -s "$OUT/list.txt" ]; then cmp -s "$LIST" "$OUT/list.txt" || { log "FAIL $OUT was started with a different list: rerun with NAME=<new>"; exit 1; }; else cp "$LIST" "$OUT/list.txt"; fi
# the release's own render settings, per film (docs/progress/mv/sweep8/release-tool.md)
EXTRA_Q() { # id: the page params its masters were rendered with
  case "$LANG_CUT:$1" in
    :*) ;;                  # English masters: releasesome.sh renders every film at the sections' own samples
    *:and-yet) printf '&spp=3' ;;  # clean.sh renders No. 02's language cuts at SPP=3
  esac
  [ -n "$LANG_CUT" ] && printf '&lang=%s' "$LANG_CUT"
  printf '%s' "${Q:-}"
}

# 1. The bases
python3 "$HERE/tools/mvqa/films.py" --tsv > "$OUT/films-all.tsv"
if [ ! -s "$OUT/films.tsv" ]; then
  while read -r nn ranges aspect _; do
    case "$nn" in ''|\#*) continue;; esac
    awk -v n="$nn" -v a="${aspect:-both}" 'BEGIN{FS=OFS="\t"} $1==n{print $1,$2,$3,a}' "$OUT/films-all.tsv" >> "$OUT/films.tsv"
    if [ -f "$ranges" ] || [ -f "$(dirname "$LIST")/$ranges" ]; then
      [ -f "$ranges" ] || ranges="$(dirname "$LIST")/$ranges"
      cp "$ranges" "$OUT/ranges/$nn.txt"
    else
      echo "$ranges" | tr ',' '\n' > "$OUT/ranges/$nn.txt"
    fi
  done < "$OUT/list.txt"
fi
NF=$(wc -l < "$OUT/films.tsv" | tr -d ' '); [ "$NF" -ge 1 ] || { log "FAIL no films in the list"; rm -f "$OUT/films.tsv"; exit 1; }
if [ ! -s "$OUT/bases.tsv" ]; then
  while IFS=$'\t' read -r nn id vid aspect; do
    for wh in 1920x1080 1080x1920; do
      b=$(python3 "$HERE/tools/mvqa/masters.py" "$id" $wh ${LANG_CUT:+--lang "$LANG_CUT"} --not-in "$OUT") || { log "FAIL no base master for $id $wh"; rm -f "$OUT/bases.tsv"; exit 1; }
      printf '%s\t%s\t%s\n' "$id" $wh "$b" >> "$OUT/bases.tsv"
    done
  done < "$OUT/films.tsv"
fi
log "ok $NF films from $SHA ($(git log -1 --format=%s $SHA | cut -c1-60)); bases in bases.tsv${DRY:+; DRY}${LANG_CUT:+; language $LANG_CUT}"
base_of() { awk -F'\t' -v i="$1" -v w="$2" '$1==i && $2==w{print $3}' "$OUT/bases.tsv"; }
out_of() { [ -n "$LANG_CUT" ] && echo "$OUT/$2-$3.mp4" || echo "$OUT/$1-$2-$3.mp4"; }
wants() { # aspect-column WxH
  case "$1:$2" in both:*|16:9:1920x1080|9:16:1080x1920) return 0;; esac; return 1
}

# 2. Patches, from one commit
if [ ! -d "$W" ]; then git worktree add --detach "$W" "$SHA" >/dev/null; else git -C "$W" checkout -q --detach "$SHA"; fi
[ -e "$W/node_modules" ] || ln -s "$R/node_modules" "$W/node_modules"
[ -e "$W/public/.cache" ] || ln -s "$R/public/.cache" "$W/public/.cache"
[ -e "$W/assets/models" ] || ln -s "$R/assets/models" "$W/assets/models"
mkdir -p "$W/ref"; [ -e "$W/ref/book" ] || ln -s "$R/ref/book" "$W/ref/book"; [ -e "$W/ref/styles" ] || ln -s "$R/ref/styles" "$W/ref/styles"
bash "$HERE/tools/dev/cft.sh" "$W" >/dev/null 2>&1
stop_server() { [ -f "$OUT/dev.pid" ] && { pkill -P "$(cat "$OUT/dev.pid")" 2>/dev/null; kill "$(cat "$OUT/dev.pid")" 2>/dev/null; lsof -ti tcp:$PORT | xargs kill 2>/dev/null; rm -f "$OUT/dev.pid"; }; }
drop_worktree() {
  stop_server
  if ! lsof -ti tcp:$PORT >/dev/null 2>&1; then
    rm -f "$W/node_modules" "$W/public/.cache" "$W/assets/models" "$W/ref/book" "$W/ref/styles"
    git worktree remove --force "$W" 2>/dev/null; git worktree prune
  fi
}
one() { # nn id vid wh
  local nn=$1 id=$2 vid=$3 wh=$4 f; f=$(out_of "$nn" "$id" "$wh")
  [ -s "$f" ] && [ -s "$f.patch.json" ] && return 0
  local dr=(); case "$DRIFT" in auto) dr=(--auto);; check) dr=(--drift);; esac
  log "start $nn $id $wh on $(base_of "$id" $wh | sed "s#$R/##")"
  if (cd "$HERE" && python3 tools/mvqa/patchfilm.py --video "$vid" --master "$(base_of "$id" $wh)" --w "${wh%x*}" --h "${wh#*x}" --base "http://127.0.0.1:$PORT" \
       --q "$(EXTRA_Q "$id")" --ranges-file "$OUT/ranges/$nn.txt" "${dr[@]}" --workers "$WORKERS" --audio "$W/public/audio/$id.m4a" --out "$f" < /dev/null > "$OUT/logs/$nn-$wh.log" 2>&1); then
    log "done  $nn $id $wh: $(python3 -c "import json;j=json.load(open('$f.patch.json'));print(f\"{j['patched_frames']} of {j['frames']} frames, packets {j['packets_identical_outside']} identical, unchanged ranges {len(j['unchanged_ranges'])}, {j['seconds']['total']} s\")")"
    python3 -c "
import json;j=json.load(open('$f.patch.json'))
for r in j['unchanged_ranges']: print(r)" | while read -r r; do log "CHECK $nn $id $wh: nothing changed in $r (is the range right?)"; done
  else
    log "FAIL  $nn $id $wh: $(grep -m1 FAIL "$OUT/logs/$nn-$wh.log" | cut -c10-200) (logs/$nn-$wh.log; rerun to retry)"
  fi
}
todo=0
while IFS=$'\t' read -r nn id vid aspect; do for wh in 1920x1080 1080x1920; do wants "$aspect" $wh && { f=$(out_of "$nn" "$id" $wh); [ -s "$f" ] || todo=$((todo + 1)); }; done; done < "$OUT/films.tsv"
if [ "$todo" -gt 0 ]; then
  if ! lsof -ti tcp:$PORT >/dev/null 2>&1; then
    (cd "$W" && nohup npx vite --port $PORT --strictPort --host 127.0.0.1 > "$OUT/logs/dev.log" 2>&1 & echo $! > "$OUT/dev.pid")
    sleep 5
  fi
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
dur() { ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$1" 2>/dev/null | head -1; }
frames() { ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$1" 2>/dev/null | head -1 | tr -d ','; }
while IFS=$'\t' read -r nn id vid aspect; do
  for wh in 1920x1080 1080x1920; do
    f=$(out_of "$nn" "$id" $wh); b=$(base_of "$id" $wh)
    if ! wants "$aspect" $wh; then
      # the untouched aspect: the base as it is
      [ -s "$f" ] || ln "$b" "$f" 2>/dev/null || cp -p "$b" "$f"
      continue
    fi
    [ -s "$f" ] || { log "FAIL $nn $id $wh: not patched"; bad=1; continue; }
    size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$f" | head -1 | sed "s/x$//")
    audio=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$f" | head -1 | tr -d ',')
    if [ "$size" = "$wh" ] && [ -n "$audio" ] && [ "$(frames "$f")" = "$(frames "$b")" ] && [ "$(dur "$f")" = "$(dur "$b")" ]; then :
    else log "FAIL $nn $id $wh: size $size audio ${audio:-none} frames $(frames "$f") vs $(frames "$b")"; bad=1; fi
  done
done < "$OUT/films.tsv"
[ $bad = 0 ] || { log "FAIL checks: nothing was packaged or deployed; fix and rerun"; exit 1; }
log "ok all patched masters checked"
IDS=$(awk -F'\t' '{print $2}' "$OUT/films.tsv")

# 4. Room, 5. Packaging
if [ -n "$LANG_CUT" ]; then SITE=$R/out/i18n/films; PROJECT=iabied-clean; else SITE=$R/out/films-site; PROJECT=iabied-films; fi
[ -n "$DRY" ] && SITE=$OUT/site
ROOM_NEED=$(( NF * 500 ))
if [ -n "$DRY" ]; then
  log "DRY room: $(python3 "$HERE/tools/mvqa/filmroom.py" --need $ROOM_NEED ${LANG_CUT:+--lang "$LANG_CUT"} --dry | tail -1)"
elif [ ! -f "$OUT/PACKAGED" ]; then
  python3 "$HERE/tools/mvqa/filmroom.py" --need $ROOM_NEED ${LANG_CUT:+--lang "$LANG_CUT"} --keep $( [ -s "$OUT/revs.tsv" ] && awk -F'\t' '{print $1"/"$3}' "$OUT/revs.tsv") >> "$OUT/release.log" 2>&1 \
    || { log "FAIL no room under the cap; see above"; exit 1; }
fi
STATE="$OUT" MASTERS="$OUT" BASES="$OUT/bases.tsv" SITE="$SITE" LANG_CUT="$LANG_CUT" JOBS="${PACKJOBS:-2}" DRY="$DRY" bash "$HERE/tools/mvqa/repack.sh" $IDS > "$OUT/logs/repack.out" 2>&1 \
  || { log "FAIL packaging: $(grep FAIL "$OUT/repack.log" | tail -1)"; exit 1; }
touch "$OUT/PACKAGED"
log "ok all $NF packaged: $(awk -F'\t' '{printf "%s %s, ", $1, $3}' "$OUT/revs.tsv" | sed 's/, $//')"
rel() { [ -n "$LANG_CUT" ] && echo "$1/$LANG_CUT/$2" || echo "$1/$2"; }  # a rev's folder under the site root

# 6. Deploy, then wait for the masters
HOST=https://$PROJECT.pages.dev
if [ -n "$DRY" ]; then
  mkdir -p "$OUT/dry"
  log "DRY would deploy $SITE: npx wrangler pages deploy <site> --project-name $PROJECT --branch main (then deploy-staged.py on failure)"
  DP=$((PORT + 100))
  (cd "$SITE" && nohup python3 -m http.server $DP --bind 127.0.0.1 > "$OUT/logs/dry-http.log" 2>&1 & echo $! > "$OUT/dry/http.pid")
  sleep 2
  HOST=http://127.0.0.1:$DP
elif [ ! -f "$OUT/FILMS_DEPLOYED" ]; then
  now=$(find -L "$SITE" -type f | wc -l | tr -d ' ')
  [ "$now" -lt 20000 ] || { log "FAIL $SITE holds $now files, over the 20,000 cap: NOT deploying"; exit 1; }
  if [ -z "$LANG_CUT" ]; then
    [ "$(ls "$SITE" | wc -l)" -ge 56 ] && [ -s "$SITE/book-01/r5/landscape/master.m3u8" ] || { log "FAIL $SITE is incomplete: NOT deploying"; exit 1; }
  fi
  ok=0
  for try in 1 2; do
    npx wrangler pages deploy "$SITE" --project-name $PROJECT --branch main --commit-dirty=true > "$OUT/logs/wrangler.log" 2>&1 \
      && grep -q "Deployment complete" "$OUT/logs/wrangler.log" && { ok=1; break; }
    log "deploy try $try failed: $(grep -m1 ERROR "$OUT/logs/wrangler.log")"; sleep 30
  done
  [ $ok = 1 ] || { log "deploy: staged (logs/staged.log)"
    python3 "$HERE/tools/mvqa/deploy-staged.py" "$SITE" $PROJECT "$OUT/logs/staged.log" 32 $(while IFS=$'\t' read -r id old rev; do rel "$id" "$rev"; done < "$OUT/revs.tsv") && ok=1; }
  [ $ok = 1 ] || { log "FAIL deploy; the site was NOT deployed"; exit 1; }
  touch "$OUT/FILMS_DEPLOYED"; log "ok films deployed to $PROJECT"
fi
miss=1
for t in $(seq 1 60); do
  miss=0
  while IFS=$'\t' read -r id old rev; do for a in landscape portrait; do
    [ "$(curl -s -o /dev/null -w '%{http_code}' "$HOST/$(rel "$id" "$rev")/$a/master.m3u8")" = 200 ] || miss=$((miss + 1))
  done; done < "$OUT/revs.tsv"
  [ $miss = 0 ] && break; sleep 20
done
[ $miss = 0 ] || { log "FAIL $miss masters still not 200 after 20 min; the site was NOT deployed (rerun to retry)"; exit 1; }
log "ok all $((NF * 2)) masters answer 200 at $HOST"

# 7. Fallbacks, catalog, commit, site deploy
CATEDIT="$HERE/tools/mvqa/catalog-revs.py"
if [ -n "$DRY" ]; then
  # the whole path to the local folder: read each new rev back over HTTP as a player would
  bad=0
  while IFS=$'\t' read -r id old rev; do for a in landscape portrait; do
    u="$HOST/$(rel "$id" "$rev")/$a/master.m3u8"
    [ "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$u" 2>/dev/null | cut -d. -f1)" -gt 0 ] || { log "FAIL $u does not read back"; bad=1; }
  done; done < "$OUT/revs.tsv"
  [ $bad = 0 ] && log "ok every new master reads back over HTTP" || exit 1
  [ -f "$OUT/dry/http.pid" ] && { kill "$(cat "$OUT/dry/http.pid")" 2>/dev/null; rm -f "$OUT/dry/http.pid"; }
  git -C "$R" show origin/main:src/content/catalog.ts > "$OUT/dry/catalog.ts"
  git -C "$R" show origin/main:src/i18n/films.ts > "$OUT/dry/films.ts"
  python3 "$CATEDIT" "$OUT/revs.tsv" ${LANG_CUT:+--lang "$LANG_CUT"} --catalog "$OUT/dry/catalog.ts" --table "$OUT/dry/films.ts" | while read -r l; do log "DRY $l"; done
  [ "${PIPESTATUS[0]}" = 0 ] || { log "FAIL catalog edit"; exit 1; }
  log "DRY would copy the fallbacks to public/films, run tsc, commit, push and run render/show-release.sh site"
  drop_worktree
  log "done: DRY path complete for $NF films (site folder $SITE, revs in $OUT/revs.tsv)"
  exit 0
fi
if [ ! -f "$OUT/SITE_DEPLOYED" ]; then
  if [ -z "$LANG_CUT" ]; then
    while IFS=$'\t' read -r id old rev; do for t in 720p 720x1280; do
      [ -f "$OUT/prev-films/$id-$t.mp4" ] || cp -p "public/films/$id-$t.mp4" "$OUT/prev-films/" 2>/dev/null
      cp "$OUT/fallback/$id-$t.mp4" "public/films/$id-$t.mp4"
    done; done < "$OUT/revs.tsv"
  fi
  git fetch -q origin && git rebase -q --autostash origin/main || { log "FAIL rebase onto origin/main (resolve, then rerun)"; exit 1; }
  python3 "$CATEDIT" "$OUT/revs.tsv" ${LANG_CUT:+--lang "$LANG_CUT"} --catalog src/content/catalog.ts --table src/i18n/films.ts >> "$OUT/release.log" 2>&1 || { log "FAIL catalog edit"; exit 1; }
  npx tsc --noEmit -p . > "$OUT/logs/tsc.log" 2>&1 || { log "FAIL tsc (logs/tsc.log)"; exit 1; }
  if ! git diff --quiet -- src/content/catalog.ts src/i18n/films.ts; then
    git commit -q -m "Patch release ${LANG_CUT:+($LANG_CUT) }of $NF music videos: the catalog points at the new HLS folders ($(awk '{printf "%s %s, ", $1, $3}' "$OUT/revs.tsv" | sed 's/, $//'))" -- src/content/catalog.ts src/i18n/films.ts
  fi
  for t in 1 2 3 4 5; do git fetch -q && git rebase -q --autostash origin/main && git push -q origin HEAD:main && break; sleep 5; done
  git fetch -q && git merge-base --is-ancestor HEAD origin/main || { log "FAIL push of the catalog commit; the site was NOT deployed"; exit 1; }
  log "ok catalog committed and pushed $(git log --oneline -1 | cut -c1-12)"
  bash render/show-release.sh site > "$OUT/logs/site.log" 2>&1 && grep -q "SITE DEPLOYED" "$OUT/logs/site.log" || { log "FAIL site deploy (logs/site.log); rerun to retry"; exit 1; }
  touch "$OUT/SITE_DEPLOYED"; log "ok site deployed: $(tail -1 "$OUT/logs/site.log")"
fi

# 8. Live check: the deployed bundle names every new folder
sleep 30; js=$(mktemp)
for a in $(curl -s https://iabied-musical.vercel.app/ | grep -o '/assets/[^"]*\.js' | sort -u); do curl -s "https://iabied-musical.vercel.app$a" >> "$js"; done
for a in $(grep -o 'assets/[A-Za-z0-9_.-]*\.js' "$js" | sort -u); do curl -s "https://iabied-musical.vercel.app/$a" >> "$js"; done
miss=""; while IFS=$'\t' read -r id old rev; do
  if [ -n "$LANG_CUT" ]; then grep -q "$rev" "$js" || miss="$miss $id/$rev"; else grep -q "pages.dev/$id/$rev/" "$js" || miss="$miss $id/$rev"; fi
done < "$OUT/revs.tsv"
rm -f "$js"
[ -z "$miss" ] && log "ok the live site points at all $NF new folders" || log "CHECK the live bundle did not show:$miss (check by hand)"
drop_worktree
log "done: all $NF released (revs in $OUT/revs.tsv). Next: update docs/13-handoff.md's song table"
