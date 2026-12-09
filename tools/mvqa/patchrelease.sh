#!/usr/bin/env bash
# Release patched films to the live site, unattended and resumable: releasesome.sh, but each film re-renders only the
# frames that changed (tools/mvqa/patchfilm.py) on top of its newest master, and re-encodes and re-uploads only the HLS
# segments those frames touch (tools/mvqa/hlspatch.py).
#   nohup bash tools/mvqa/patchrelease.sh <sha> <list> > /dev/null 2>&1 &
# <list> has one film a line: "NN ranges [aspect]".
#   ranges  a file of ranges (one per line or comma-separated, # comments), or inline seconds: 41.2-46.0,88-91.5
#           full means render the whole film, both aspects (for a language, after its gate: film-audit.mts)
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
#   NAME=<x>       the run's folder is patch-<sha8>-<x>;  STALE_MIN=90  PASSES=6  the watchdog's limits;  WT=<dir> its worktree
#   TAG=<x> ROLLING_LOG=<file>   tools/mvqa/rolling.sh: every step's line also goes there, tagged
#  1. Freezes each film-aspect's base master (the newest, tools/mvqa/masters.py) in <run>/bases.tsv.
#  2. A worktree at the sha with its own no-reload server. patchfilm.py on each film-aspect, with the drift check.
#  3. Checks every output (size, audio, frames and duration equal to its base).
#  4. Packages at a new rev with the fallbacks, in the run's own folder (tools/mvqa/repack.sh), so another deploy can't see it half made.
# Then, as many batches as the cap needs, each holding the deploy lock (out/queue/deploy.lock) from start to finish:
#  5. Moves superseded revs to the archive (tools/mvqa/filmroom.py: live revs and the book films stay) and takes as many films
#     as fit under the cap. All 19 at once don't fit while the old live revs are up: the first batch takes about 15, its
#     films' old revs become superseded when its catalog flips, and the next batch takes the rest.
#  6. Deploys the site's folder (wrangler, never --force; deploy-staged.py when the network drops uploads), waits for 200s.
#  7. Fallbacks into public/films, then from a clean worktree (out/wt-rolling-commit): the catalog, tsc, commit, push with
#     retries, site deploy (render/show-release.sh site).
# Render faults (tools/mvqa/faultscan.py: black frames, flicks, green blocks, freezes the render or encoder left behind):
#   - out/queue/faults/<slug>-<lang>-<WxH>.txt (lang en, ja, zh-Hans) lists the sure faults of that film's newest master as
#     padded ranges. A patch of that film, language and aspect adds them to its ranges (step 2), so a fault found by a
#     critic or the all-masters scan goes with the next release of the film. FAULTS_DIR=<folder> moves it.
#   - every master this run makes is scanned while the server is up; a sure fault is re-rendered once and scanned again
#     (tools/mvqa/faultfix.sh). One still there is a "FAIL ... faults" line in step 3 and goes back into the fault list;
#     the run stops there unless GATE=warn, which releases it anyway. NO_FAULTSCAN=1 skips all of this.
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
W=${WT:-$R/out/wt-patchrel${LANG_CUT:+-$LANG_CUT}}
if [ -n "$LANG_CUT" ]; then
  SITE=$R/out/i18n/sites/$LANG_CUT
  PROJECT=iabied-films-$(echo "$LANG_CUT" | tr 'A-Z' 'a-z')
  TABLE=src/i18n/film-revs.json
else
  SITE=$R/out/films-site; PROJECT=iabied-films; TABLE=src/content/catalog.ts
fi
[ -n "$DRY" ] && SITE=$OUT/site
FAULTS=${FAULTS_DIR:-$R/out/queue/faults}; LANGKEY=${LANG_CUT:-en}
mkdir -p "$OUT/logs" "$OUT/fallback" "$OUT/prev-films" "$OUT/ranges" "$SITE"
log() {
  echo "$(date -u +%H:%M:%S) $*" | tee -a "$OUT/release.log"
  [ -n "${ROLLING_LOG:-}" ] && echo "$(date -u +%H:%M:%S) [${TAG:-}] $*" >> "$ROLLING_LOG"
  return 0
}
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
    [ "$ranges" = full ] && aspect=full
    awk -v n="$nn" -v a="${aspect:-both}" 'BEGIN{FS=OFS="\t"} $1==n{print $1,$2,$3,a}' "$OUT/films-all.tsv" >> "$OUT/films.tsv"
    if [ "$ranges" = - ] || [ "$ranges" = full ]; then : > "$OUT/ranges/$nn.txt"
    elif [ -f "$ranges" ]; then cp "$ranges" "$OUT/ranges/$nn.txt"
    elif [ -f "$(dirname "$LIST")/$ranges" ]; then cp "$(dirname "$LIST")/$ranges" "$OUT/ranges/$nn.txt"
    else echo "$ranges" | tr ',' '\n' > "$OUT/ranges/$nn.txt"; fi
  done < "$OUT/list.txt"
fi
NF=$(wc -l < "$OUT/films.tsv" | tr -d ' '); [ "$NF" -ge 1 ] || { log "STOP no films in the list"; rm -f "$OUT/films.tsv"; exit 0; }
if [ ! -f "$OUT/bases.done" ]; then
  : > "$OUT/bases.tmp"
  while IFS=$'\t' read -r nn id vid aspect; do
    [ "$aspect" = full ] && continue  # a full render isn't built on anything
    for wh in 1920x1080 1080x1920; do
      b=$(python3 "$HERE/tools/mvqa/masters.py" "$id" $wh ${LANG_CUT:+--lang "$LANG_CUT"} --not-in "$OUT") || { log "FAIL no base master for $id $wh"; exit 1; }
      printf '%s\t%s\t%s\n' "$id" $wh "$b" >> "$OUT/bases.tmp"
    done
  done < "$OUT/films.tsv"
  mv "$OUT/bases.tmp" "$OUT/bases.tsv"; touch "$OUT/bases.done"
fi
log "ok $NF films from $SHA ($(git log -1 --format=%s $SHA | cut -c1-60))${DRY:+; DRY}${LANG_CUT:+; language $LANG_CUT}"
base_of() { awk -F'\t' -v i="$1" -v w="$2" '$1==i && $2==w{print $3}' "$OUT/bases.tsv"; }
out_of() { [ -n "$LANG_CUT" ] && echo "$OUT/$2-$3.mp4" || echo "$OUT/$1-$2-$3.mp4"; }
wants() { # aspect-column WxH
  case "$1:$2" in both:*|full:*|16:9:1920x1080|9:16:1080x1920) return 0;; esac; return 1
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
full_one() { # nn id vid wh: the whole film, as releasesome.sh renders it (and langrelease.sh, after its gate)
  local nn=$1 id=$2 vid=$3 wh=$4 f q; f=$(out_of "$nn" "$id" "$wh"); q=$(EXTRA_Q "$id")
  [ -s "$f" ] && return 0
  log "start $nn $id $wh (full render)"
  if (cd "$HERE" && npx tsx render/render.ts --video "$vid" --w "${wh%x*}" --h "${wh#*x}" --workers "$WORKERS" --base "http://127.0.0.1:$PORT" --crf 20 --maxrate 16M \
       ${q:+--q "$q"} --tmp "$OUT/tmp-$nn-$wh" --audio "$R/public/audio/$id.m4a" --out "$f.tmp.mp4" < /dev/null > "$OUT/logs/$nn-$wh.log" 2>&1); then
    mv "$f.tmp.mp4" "$f"; rm -rf "$OUT/tmp-$nn-$wh"; log "done  $nn $id $wh"
  else
    # keep the failed pass's log: the next pass writes logs/$nn-$wh.log again (job 445's first failure was lost that way)
    cp "$OUT/logs/$nn-$wh.log" "$OUT/logs/$nn-$wh.fail-$(date -u +%H%M%S).log" 2>/dev/null
    log "FAIL  $nn $id $wh: render failed (logs/$nn-$wh.fail-*.log; $(grep -iE 'error|fail|stall|timeout' "$OUT/logs/$nn-$wh.log" 2>/dev/null | tail -1 | cut -c1-120))"
  fi
}
gate() { # id vid: a language's film must have no English left (tools/i18n/film-audit.mts); once per run
  local id=$1 vid=$2
  [ -n "$LANG_CUT" ] && [ -z "${NO_AUDIT:-}" ] && [ ! -f "$OUT/audit-ok-$id" ] && [ -f "$W/tools/i18n/film-audit.mts" ] || return 0
  if (cd "$W" && npx tsx tools/i18n/film-audit.mts --lang "$LANG_CUT" --video "$vid" --step "${AUDIT_STEP:-1}" --base "http://127.0.0.1:$PORT" --out "$R/out/i18n/audit" < /dev/null > "$OUT/logs/$id-audit.log" 2>&1); then
    touch "$OUT/audit-ok-$id"; log "ok gate $id"
  elif [ "${GATE:-}" = warn ]; then log "note gate $id failed, released anyway (GATE=warn): $(tail -1 "$OUT/logs/$id-audit.log" | cut -c1-120)"; touch "$OUT/audit-ok-$id"
  else log "FAIL gate $id: $(tail -1 "$OUT/logs/$id-audit.log" | cut -c1-140)"; return 2; fi
}
one() { # nn id vid wh
  local nn=$1 id=$2 vid=$3 wh=$4 f; f=$(out_of "$nn" "$id" "$wh")
  [ -s "$f" ] && [ -s "$f.patch.json" ] && return 0
  local dr=(); case "$DRIFT" in auto) dr=(--auto);; check) dr=(--drift);; esac
  log "start $nn $id $wh on $(base_of "$id" $wh | sed "s#$R/##")"
  # the base's known render faults (out/queue/faults) ride along with this patch: this aspect's ranges = the film's + them
  local rf=$OUT/ranges/$nn.txt ff=$FAULTS/$id-$LANGKEY-$wh.txt
  if [ -z "${NO_FAULTSCAN:-}" ] && [ -s "$ff" ]; then
    rf=$OUT/ranges/$nn-$wh.txt; { cat "$OUT/ranges/$nn.txt"; echo; cat "$ff"; } > "$rf"  # (echo: a last line without its newline)
    log "note $nn $id $wh: re-renders the base's faults too ($(grep -cvE '^(#|$)' "$ff") ranges from ${ff#$R/})"
  fi
  # a window of its own for the drift check and the render; rerun = resume from its work folder
  if (cd "$HERE" && python3 tools/mvqa/patchfilm.py --video "$vid" --master "$(base_of "$id" $wh)" --w "${wh%x*}" --h "${wh#*x}" --base "http://127.0.0.1:$PORT" \
       --q "$(EXTRA_Q "$id")" --ranges-file "$rf" ${dr[@]+"${dr[@]}"} --workers "$WORKERS" --audio "$W/public/audio/$id.m4a" --out "$f" < /dev/null > "$OUT/logs/$nn-$wh.log" 2>&1); then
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
faultpass() { # nn id vid wh: scan the master just made; re-render its sure faults once (tools/mvqa/faultfix.sh)
  local nn=$1 id=$2 vid=$3 wh=$4 f; f=$(out_of "$nn" "$id" "$wh")
  [ -z "${NO_FAULTSCAN:-}" ] && [ -s "$f" ] && [ ! -f "$f.faults" ] || return 0
  # the base the patch was built on (a full render has none): faultfix.sh names it in the fix's patch json
  local fb=; [ "$(awk -F'\t' -v n="$nn" '$1==n{print $4}' "$OUT/films.tsv")" = full ] || fb=$(base_of "$id" "$wh")
  FAULT_BASE=$fb bash "$HERE/tools/mvqa/faultfix.sh" "$f" "$id" -- --video "$vid" --w "${wh%x*}" --h "${wh#*x}" --base "http://127.0.0.1:$PORT" \
    --q "$(EXTRA_Q "$id")" --workers "$WORKERS" --audio "$W/public/audio/$id.m4a" < /dev/null 2>> "$OUT/logs/$nn-$wh-faults.log" |
    while read -r line; do log "${line%% *} $nn $id $wh: ${line#* }"; done
}
made() { [ -s "$1" ] && { [ -n "${NO_FAULTSCAN:-}" ] || [ -f "$1.faults" ]; }; }  # rendered, and scanned for faults
todo=0
while IFS=$'\t' read -r nn id vid aspect; do for wh in 1920x1080 1080x1920; do wants "$aspect" $wh && { f=$(out_of "$nn" "$id" $wh); made "$f" || todo=$((todo + 1)); }; done; done < "$OUT/films.tsv"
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
  gate_bad=0
  while IFS=$'\t' read -r nn id vid aspect; do [ "$aspect" = full ] && { gate "$id" "$vid" < /dev/null || gate_bad=1; }; done < "$OUT/films.tsv"
  [ $gate_bad = 0 ] || { stop_server; exit 1; }
  for wh in 1920x1080 1080x1920; do
    while IFS=$'\t' read -r nn id vid aspect; do
      wants "$aspect" $wh || continue
      f=$(out_of "$nn" "$id" $wh); made "$f" && continue
      while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do sleep 3; done
      if [ "$aspect" = full ]; then { full_one "$nn" "$id" "$vid" $wh; faultpass "$nn" "$id" "$vid" $wh; } < /dev/null &
      else { one "$nn" "$id" "$vid" $wh; faultpass "$nn" "$id" "$vid" $wh; } < /dev/null &
      fi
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
    [ -s "$f" ] || { log "FAIL $nn $id $wh: not rendered"; bad=1; continue; }
    size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$f" | head -1 | sed "s/x$//")
    audio=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$f" | head -1 | tr -d ',')
    if [ "$aspect" = full ]; then
      # as releasesome.sh: the song's length, within half a second
      ad=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$R/public/audio/$id.m4a" 2>/dev/null)
      if [ "$size" = "$wh" ] && [ -n "$audio" ] && python3 -c "import sys; sys.exit(0 if abs(float('$(dur "$f")' or 0)-float('$ad' or 0))<0.5 else 1)"; then :
      else log "FAIL $nn $id $wh: size $size audio ${audio:-none} $(dur "$f") s vs the song's $ad s"; bad=1; fi
    elif [ "$size" = "$wh" ] && [ -n "$audio" ] && [ "$(frames "$f")" = "$(frames "$b")" ]; then :
    else log "FAIL $nn $id $wh: size $size audio ${audio:-none} frames $(frames "$f") vs $(frames "$b")"; bad=1; fi
    # no blank frame on the master, its own or inherited from the base it patched: patch those frames (ALLOW_BLANK=1 ships it anyway)
    if [ -z "${ALLOW_BLANK:-}" ]; then
      if ! hits=$(python3 "$HERE/tools/mvqa/blankscan.py" "$f" 2>>"$OUT/logs/blankscan.log"); then
        log "FAIL $nn $id $wh: blank frames at $(printf '%s\n' "$hits" | awk -F'\t' '$2=="BLANK"{printf "%s ", $4}')(add them to the ranges and rerun; a full render: remove the master to redo it)"; bad=1
      fi
    fi
    # render faults left after one re-render (faultpass): FAIL, and back into the fault list for the next patch
    if [ -z "${NO_FAULTSCAN:-}" ] && [ -f "$f.faults" ]; then
      left=$(awk -F'\t' '$5=="sure"{printf "%s-%s %s, ", $1, $2, $4}' "$f.faults" | sed 's/, $//')
      if [ -z "$DRY" ]; then
        mkdir -p "$FAULTS"
        if [ -n "$left" ]; then python3 "$HERE/tools/mvqa/faultscan.py" --ranges "$f.faults" > "$FAULTS/$id-$LANGKEY-$wh.txt"
        else rm -f "$FAULTS/$id-$LANGKEY-$wh.txt"; fi
      fi
      if [ -n "$left" ]; then
        if [ "${GATE:-}" = warn ]; then log "FAIL $nn $id $wh: faults left after a re-render: $left (GATE=warn: released anyway; listed for the next patch)"
        else log "FAIL $nn $id $wh: faults left after a re-render: $left (listed for the next patch; GATE=warn releases it)"; bad=1; fi
      fi
    fi
  done
done < "$OUT/films.tsv"
[ $bad = 0 ] || { log "FAIL checks: nothing was packaged or deployed; rerun to retry"; exit 1; }
log "ok all masters checked"

# 4. Packaging, in the run's own folder
HOST=https://$PROJECT.pages.dev
PACK=$OUT/pack
ALL_IDS=$(awk -F'\t' '{print $2}' "$OUT/films.tsv")
if [ ! -f "$OUT/PACKAGED" ]; then
  # (a private copy: bash reads a script as it runs, and a pull in the tools' tree could rewrite it)
  rm -f "$OUT/repack.run.sh"; cp "$HERE/tools/mvqa/repack.sh" "$OUT/repack.run.sh"
  STATE="$OUT" MASTERS="$OUT" BASES="$OUT/bases.tsv" SITE="$PACK" LANG_CUT="$LANG_CUT" JOBS="${PACKJOBS:-2}" DRY="$DRY" NO_CAP_CHECK=1 PATCHREL_HERE="$HERE" nice -n 10 bash "$OUT/repack.run.sh" $ALL_IDS > "$OUT/logs/repack.out" 2>&1 \
    || { log "FAIL packaging: $(grep FAIL "$OUT/repack.log" | tail -1 | cut -c10-)"; exit 1; }
  touch "$OUT/PACKAGED"
  log "ok packaged: $(awk -F'\t' '{printf "%s %s, ", $1, $3}' "$OUT/revs.tsv" | sed 's/, $//')"
fi
rev_of() { awk -F'\t' -v i="$1" '$1==i{print $3}' "$OUT/revs.tsv"; }

# The deploy lock: one deploy, catalog flip and site deploy at a time, across every run and language.
LOCK=$R/out/queue/deploy.lock
HAVE_LOCK=
lock_take() {
  [ -n "$DRY" ] && return 0
  mkdir -p "$R/out/queue"
  local said=
  until mkdir "$LOCK" 2>/dev/null; do
    local h; h=$(cat "$LOCK/pid" 2>/dev/null)
    if [ -n "$h" ] && ! kill -0 "$h" 2>/dev/null; then rm -f "$LOCK/pid"; rmdir "$LOCK" 2>/dev/null; continue; fi
    [ -n "$said" ] || { log "note waiting for the deploy lock (pid ${h:-?})"; said=1; }
    sleep 20; touch "$OUT/logs/waiting-for-lock"  # (not a stall)
  done
  echo $$ > "$LOCK/pid"; HAVE_LOCK=1
}
lock_drop() { [ -n "$HAVE_LOCK" ] && { rm -f "$LOCK/pid"; rmdir "$LOCK" 2>/dev/null; HAVE_LOCK=; }; return 0; }
trap lock_drop EXIT
trap 'exit 143' TERM INT

touch "$OUT/live.txt"
: > "$OUT/revs-live.tsv"
while IFS=$'\t' read -r id old rev; do grep -qx "$id" "$OUT/live.txt" && printf '%s\t%s\t%s\n' "$id" "$old" "$rev" >> "$OUT/revs-live.tsv"; done < <(cat "$OUT/revs.tsv" 2>/dev/null)

# A clean worktree at origin/main for the catalog commit and the site deploy, so nothing in the main checkout moves.
WC=$R/out/wt-rolling-commit
flip() { # batch file of revs
  local revs=$1 N t
  N=$(wc -l < "$revs" | tr -d ' ')
  git fetch -q origin || return 1
  if [ ! -d "$WC" ]; then git worktree add --detach "$WC" origin/main > /dev/null || return 1; else git -C "$WC" checkout -q --force --detach origin/main || return 1; fi
  [ -e "$WC/node_modules" ] || ln -s "$R/node_modules" "$WC/node_modules"
  [ -e "$WC/public/films" ] || ln -s "$R/public/films" "$WC/public/films"
  mkdir -p "$WC/.vercel"; cp "$R/.vercel/project.json" "$WC/.vercel/project.json"
  if [ -n "$LANG_CUT" ]; then
    [ -f "$WC/$TABLE" ] || { log "FAIL main has no $TABLE: merge i18n-films first"; return 1; }
    python3 "$HERE/tools/mvqa/catalog-revs.py" "$revs" --lang "$LANG_CUT" --table "$WC/$TABLE" >> "$OUT/release.log" 2>&1 || { log "FAIL table edit"; return 1; }
  else python3 "$HERE/tools/mvqa/catalog-revs.py" "$revs" --catalog "$WC/$TABLE" >> "$OUT/release.log" 2>&1 || { log "FAIL catalog edit"; return 1; }; fi
  (cd "$WC" && npx tsc --noEmit -p . > "$OUT/logs/tsc.log" 2>&1) || log "note tsc complains on main (logs/tsc.log): going on, the edit is one string"
  if ! git -C "$WC" diff --quiet -- "$TABLE"; then
    git -C "$WC" commit -q -m "Release ${LANG_CUT:+($LANG_CUT) }of $N music videos: the site points at the new HLS folders ($(awk '{printf "%s %s, ", $1, $3}' "$revs" | sed 's/, $//'))" -- "$TABLE" || return 1
  fi
  for t in 1 2 3 4 5 6 7 8; do
    git -C "$WC" push -q origin HEAD:main 2>/dev/null && break
    sleep $((t * 5)); git -C "$WC" fetch -q origin; git -C "$WC" rebase -q origin/main || { git -C "$WC" rebase --abort 2>/dev/null; log "FAIL rebasing the catalog commit"; return 1; }
  done
  git -C "$WC" fetch -q origin; git -C "$WC" merge-base --is-ancestor HEAD origin/main || { log "FAIL push of the catalog commit; the site was NOT deployed"; return 1; }
  log "ok catalog committed and pushed $(git -C "$WC" log --oneline -1 | cut -c1-12)"
  # out/queue/site-defer: one loop deploys the site for the whole queue (tools/mvqa/siteflush.sh; Vercel's upload limit)
  if [ -f "$R/out/queue/site-defer" ]; then log "note the site deploy is left to siteflush.sh: the catalog is on main"; return 0; fi
  for t in 1 2; do
    (cd "$WC" && bash render/show-release.sh site) > "$OUT/logs/site.log" 2>&1 && grep -q "SITE DEPLOYED" "$OUT/logs/site.log" && { log "ok site deployed: $(tail -1 "$OUT/logs/site.log")"; return 0; }
    sleep 30
  done
  log "FAIL site deploy (logs/site.log)"; return 1
}

b=0
while :; do
  b=$((b + 1)); B=$OUT/batch-$b
  [ -f "$B.LIVE" ] && continue
  left=""
  for id in $ALL_IDS; do grep -qx "$id" "$OUT/live.txt" || left="$left $id"; done
  [ -n "$left" ] || break
  lock_take
  # 5. Room, then as many of the remaining films as fit
  if [ ! -s "$B.ids" ]; then
    keep=$(awk -F'\t' '{print $1"/"$3}' "$OUT/revs.tsv")
    if [ -n "$DRY" ]; then
      room=$(python3 "$HERE/tools/mvqa/filmroom.py" --cap "$CAP" --dry --flipped "$OUT/revs-live.tsv" ${LANG_CUT:+--lang "$LANG_CUT"} --keep $keep 2>&1)
      inplay=$(find -L "$SITE" -type f 2>/dev/null | wc -l | tr -d ' ')
    else
      room=$(python3 "$HERE/tools/mvqa/filmroom.py" --cap "$CAP" ${LANG_CUT:+--lang "$LANG_CUT"} --keep $keep 2>&1); inplay=0
    fi
    echo "$room" >> "$OUT/logs/room.log"
    now=$(echo "$room" | tail -1 | grep -o '^[0-9]*'); now=$(( ${now:-0} + inplay ))
    sum=0; ids=""
    for id in $left; do
      e=$(find "$PACK/$id/$(rev_of "$id")" -type f 2>/dev/null | wc -l | tr -d ' ')
      [ $(( now + sum + e )) -le "$CAP" ] || break
      sum=$((sum + e)); ids="$ids $id"
    done
    [ -n "$ids" ] || { log "FAIL no room: $now files on the site, the next film needs $e, the limit is $CAP"; exit 1; }
    echo $ids > "$B.ids"
    log "ok batch $b: $(echo $ids | wc -w | tr -d ' ') films fit ($now files on the site + $sum new, limit $CAP)"
  fi
  IDS=$(cat "$B.ids"); N=$(echo $IDS | wc -w | tr -d ' ')
  : > "$B.revs"; for id in $IDS; do awk -F'\t' -v i="$id" '$1==i' "$OUT/revs.tsv" >> "$B.revs"; done
  # into the site, whole
  mkdir -p "$SITE"
  for id in $IDS; do
    rev=$(rev_of "$id")
    if [ ! -d "$SITE/$id/$rev" ]; then mkdir -p "$SITE/$id"; mv "$PACK/$id/$rev" "$SITE/$id/$rev" || { log "FAIL moving $id/$rev into the site"; exit 1; }; fi
    [ -s "$SITE/_headers" ] || cp "$PACK/_headers" "$SITE/_headers" 2>/dev/null || cp "$R/out/films-site/_headers" "$SITE/_headers"
  done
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
      npx wrangler pages project list 2>/dev/null | grep -q "$PROJECT" || { npx wrangler pages project create "$PROJECT" --production-branch main > "$OUT/logs/project.log" 2>&1 && log "ok created Pages project $PROJECT" || log "note could not create $PROJECT (it may exist); trying the deploy anyway"; }
    fi
    ok=0
    for try in 1 2; do
      npx wrangler pages deploy "$SITE" --project-name $PROJECT --branch main --commit-dirty=true > "$OUT/logs/wrangler.log" 2>&1 \
        && grep -q "Deployment complete" "$OUT/logs/wrangler.log" && { ok=1; break; }
      log "note deploy try $try failed: $(grep -m1 ERROR "$OUT/logs/wrangler.log" | cut -c1-160)"; sleep 30
    done
    [ $ok = 1 ] || { log "note deploy: staged (logs/staged.log)"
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
    log "DRY would $([ -z "$LANG_CUT" ] && echo "copy the fallbacks to public/films, ")commit from a clean worktree, push and run render/show-release.sh site"
  elif [ ! -f "$B.SITE" ]; then
    if [ -z "$LANG_CUT" ]; then
      while IFS=$'\t' read -r id old rev; do for t in 720p 720x1280; do
        [ -f "$OUT/prev-films/$id-$t.mp4" ] || cp -p "$R/public/films/$id-$t.mp4" "$OUT/prev-films/" 2>/dev/null
        cp "$OUT/fallback/$id-$t.mp4" "$R/public/films/$id-$t.mp4"
      done; done < "$B.revs"
    fi
    flip "$B.revs" || exit 1
    touch "$B.SITE"
  fi

  # 8. Live check: the deployed bundle names every new folder (siteflush.sh checks them all when it's the one deploying)
  if [ -z "$DRY" ] && [ ! -f "$R/out/queue/site-defer" ]; then
    sleep 30; js=$(mktemp)
    for a in $(curl -s https://iabied-musical.vercel.app/ | grep -o '/assets/[^"]*\.js' | sort -u); do curl -s "https://iabied-musical.vercel.app$a" >> "$js"; done
    for a in $(grep -o 'assets/[A-Za-z0-9_.-]*\.js' "$js" | sort -u); do curl -s "https://iabied-musical.vercel.app/$a" >> "$js"; done
    miss=""; while IFS=$'\t' read -r id old rev; do
      if [ -n "$LANG_CUT" ]; then grep -qE "[\"']?$id[\"']?: ?[\\\\]?[\"']$rev" "$js" || miss="$miss $id/$rev"
      else grep -q "pages.dev/$id/$rev/" "$js" || miss="$miss $id/$rev"; fi
    done < "$B.revs"
    rm -f "$js"
    [ -z "$miss" ] && log "ok the live site points at batch $b's folders" || log "CHECK the live bundle did not show:$miss (check by hand)"
  fi
  for id in $IDS; do grep -qx "$id" "$OUT/live.txt" || echo "$id" >> "$OUT/live.txt"; done
  cat "$B.revs" >> "$OUT/revs-live.tsv"
  touch "$B.LIVE"
  lock_drop
done
drop_worktree
rm -rf "$PACK"
if [ -n "$DRY" ]; then log "done: DRY path complete for $NF films in $((b - 1)) batches (site folder $SITE, revs in $OUT/revs.tsv)"
else log "done: all $NF released in $((b - 1)) batches (revs in $OUT/revs.tsv)"; fi
