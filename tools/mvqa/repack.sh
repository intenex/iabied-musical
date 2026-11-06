#!/usr/bin/env bash
# Re-package existing masters into HLS at a new rev, without rendering (for when render/hls.sh changes), with the 720p
# fallbacks: releasesome.sh's step 3 on its own. Unattended and resumable: rerun the same command, finished work is skipped.
#   bash tools/mvqa/repack.sh <slug> [<slug> ...]
# Env:
#   STATE=<folder>   revs.tsv, fallback/ and logs/ live here (default out/release/mv/repack-<UTC date>). Keep it to resume.
#   MASTERS=<folder> take NN-<slug>-<WxH>.mp4 (or <slug>-<WxH>.mp4) from here (default: the newest master, masters.py)
#   JOBS=2           films packaged at once (each film's two aspects run in parallel inside render/hls.sh)
#   LANG_CUT=ja      a language's film: masters from out/i18n/masters/ja, HLS to out/i18n/sites/ja/<slug>/<rev> (that
#                    language's own Pages project), no fallbacks. (LANG itself is the shell's locale, so it is also read when
#                    it is a bare language code like ja or zh-Hans.)
#   SITE=<folder>    the deployable site root (default out/films-site or out/i18n/sites/<lang>); DRY=1: <STATE>/site
#   DRY=1            no change outside STATE: packages into <STATE>/site, reads the live rev from the catalog, reports
#   FALLBACKS=0      skip the fallbacks
#   FULL=1           always do a full pack, even for a patched master
#   BASES=<file>     for patchrelease.sh: the base master of each film-aspect
# A patched master (one with a <master>.patch.json from patchfilm.py) whose base was packaged as the live rev goes through
# tools/mvqa/hlspatch.py: only the segments it touches are re-encoded, so the rev costs seconds and a few MB of upload. Its
# fallbacks go through tools/mvqa/fallbackpatch.py. Anything those can't prove falls back to a full pack (render/hls.sh).
# Lines start "ok", "FAIL" or "done"; log: <STATE>/repack.log. It never deploys: patchrelease.sh and a plain wrangler
# deploy do that. The site's 20,000-file cap is counted and reported; a run that would cross it stops before encoding
# (tools/mvqa/filmroom.py moves superseded revs to the Dropbox archive). out/release/mv/packs.tsv records which master
# each rev was packaged from.
set -u
HERE=${PATCHREL_HERE:-$(cd "$(dirname "$0")/../.." && pwd)}
R=/Users/intenex/code/iabied-musical
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
[ $# -ge 1 ] || { echo "usage: bash tools/mvqa/repack.sh <slug> [<slug> ...]"; exit 2; }
case "${LANG:-}" in ja|ko|zh|zh-Hans|zh-Hant|es|fr|de|pt|ru|ar|hi) LANG_CUT=${LANG_CUT:-$LANG};; esac
LANG_CUT=${LANG_CUT:-}
DRY=${DRY:-}
JOBS=${JOBS:-2}
FALLBACKS=${FALLBACKS:-1}
STATE=${STATE:-$R/out/release/mv/repack-$(date -u +%Y%m%d)${LANG_CUT:+-$LANG_CUT}}
mkdir -p "$STATE/logs" "$STATE/fallback"
if [ -n "$DRY" ]; then SITE=${SITE:-$STATE/site}; elif [ -n "$LANG_CUT" ]; then SITE=${SITE:-$R/out/i18n/sites/$LANG_CUT}; else SITE=${SITE:-$R/out/films-site}; fi
mkdir -p "$SITE"
ARCH=/Users/intenex/Dropbox/code/iabied-musical/out/films-archive; [ -n "$LANG_CUT" ] && ARCH=/Users/intenex/Dropbox/code/iabied-musical/out/lang-archive/$LANG_CUT
REAL_SITE=$R/out/films-site; [ -n "$LANG_CUT" ] && REAL_SITE=$R/out/i18n/sites/$LANG_CUT
CAP=${CAP:-19900}
HLS_SH=${HLS_SH:-$HERE/render/hls.sh}  # the ladder (a test can pin another)
LEDGER=$R/out/release/mv/packs.tsv; [ -n "$DRY" ] && LEDGER=$STATE/packs.tsv
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a "$STATE/repack.log"; }
num() { python3 "$HERE/tools/mvqa/films.py" --tsv | awk -v i="$1" '$2==i{print $1}'; }
sub() { echo "$1"; }  # the song's folder under the site root (a language has its own site root)
master() { # slug WxH
  local nn=$(num "$1") f
  if [ -n "${MASTERS:-}" ]; then
    for f in "$MASTERS/$nn-$1-$2.mp4" "$MASTERS/$1-$2.mp4"; do [ -s "$f" ] && { echo "$f"; return 0; }; done
    return 1
  fi
  python3 "$HERE/tools/mvqa/masters.py" "$1" "$2" ${LANG_CUT:+--lang "$LANG_CUT"}
}

# The next version folder: past every rev on the site and in the archive. A reused rev name would be served from the
# files' year-long immutable cache.
touch "$STATE/revs.tsv"
for id in "$@"; do
  [ -n "$(num "$id")" ] || { log "FAIL no film called $id"; exit 1; }
  grep -q "^$id	" "$STATE/revs.tsv" && continue
  n=$(ls "$REAL_SITE/$id" "$SITE/$id" "$ARCH/$id" 2>/dev/null | sed -n 's/^r\([0-9]*\).*/\1/p' | sort -n | tail -1)
  # the live rev, from main: this tree may be behind it
  if [ -n "$LANG_CUT" ]; then
    old=$(git -C "$R" show origin/main:src/i18n/film-revs.json 2>/dev/null | python3 -c "import json,sys
try: print(json.load(sys.stdin)['$LANG_CUT']['revs'].get('$id','-'))
except Exception: print('-')")
  else
    old=$(git -C "$R" show origin/main:src/content/catalog.ts | grep -o "pages.dev/$id/[^/]*/landscape" | head -1 | cut -d/ -f3)
  fi
  printf '%s\t%s\tr%s\n' "$id" "${old:--}" "$(( ${n:-0} + 1 ))" >> "$STATE/revs.tsv"
done

# The cap
now=$(find -L "$SITE" -type f | wc -l | tr -d ' ')
adds=$(( $# * 500 ))
if [ -z "$DRY" ] && [ -z "${NO_CAP_CHECK:-}" ] && [ $(( now + adds )) -gt "$CAP" ]; then
  log "FAIL $SITE holds $now files and these $# revs add about $adds: over the $CAP limit. Make room first: python3 tools/mvqa/filmroom.py --need $adds"
  exit 1
fi
log "ok $SITE holds $now files; about $adds more coming"

base_of() { # master: the master it was patched from; slug and WxH find an untouched aspect's base in BASES
  if [ -s "$1.patch.json" ]; then python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['master'])" "$1.patch.json"
  else
    local got=""
    [ -n "${BASES:-}" ] && [ -s "$BASES" ] && got=$(awk -F'\t' -v i="$2" -v w="$3" '$1==i && $2==w{print $3}' "$BASES")
    echo "${got:-$1}"
  fi
}
rev_of_master() { # master slug: the rev packaged from it (the ledger, else the release's revs.tsv beside it)
  local r=""
  for f in "$R/out/release/mv/packs.tsv" "$LEDGER"; do
    [ -s "$f" ] && r=$(awk -F'\t' -v i="$2" -v c="${LANG_CUT:-en}" -v m="$1" '$1==i && $2==c && ($4==m || $5==m){r=$3} END{print r}' "$f")
    [ -n "$r" ] && break
  done
  [ -n "$r" ] || r=$(awk -F'\t' -v i="$2" '$1==i{print $3}' "$(dirname "$1")/revs.tsv" 2>/dev/null)
  echo "$r"
}
master_was_rev() { # master slug rev: was this rev packaged from this master?
  local f
  for f in "$R/out/release/mv/packs.tsv" "$LEDGER"; do
    [ -s "$f" ] && awk -F'\t' -v i="$2" -v c="${LANG_CUT:-en}" -v m="$1" -v r="$3" '$1==i && $2==c && $3==r && ($4==m || $5==m){f=1} END{exit !f}' "$f" && return 0
  done
  [ -z "$LANG_CUT" ] && awk -F'\t' -v i="$2" -v r="$3" '$1==i && $3==r{f=1} END{exit !f}' "$(dirname "$1")/revs.tsv" 2>/dev/null
}
try_patch() { # slug rev landscape portrait: 0 = the rev is made by re-encoding only the touched segments
  local id=$1 rev=$2 l=$3 p=$4 bl bp ol op live d="$SITE/$(sub $1)/$2"
  [ -z "${FULL:-}" ] || return 1
  [ -s "$l.patch.json" ] || [ -s "$p.patch.json" ] || return 1
  bl=$(base_of "$l" "$id" 1920x1080); bp=$(base_of "$p" "$id" 1080x1920)
  ol=$(rev_of_master "$bl" "$id"); op=$(rev_of_master "$bp" "$id")
  live=$(awk -v i="$id" '$1==i{print $2}' "$STATE/revs.tsv")
  if [ -z "$ol" ] || [ "$ol" != "$op" ]; then log "note $id: no one rev from its bases ($ol, $op): a full pack"; return 1; fi
  if [ "$ol" != "$live" ]; then log "note $id: its base was packaged as $ol, the live rev is $live: a full pack"; return 1; fi
  [ -s "$REAL_SITE/$id/$ol/landscape/master.m3u8" ] || { log "note $id: $ol is not on the site: a full pack"; return 1; }
  if python3 "$HERE/tools/mvqa/hlspatch.py" --old "$REAL_SITE/$id/$ol" --new "$d" --l "$l" --p "$p" --hls "$HLS_SH" --report "$STATE/logs/hlspatch-$id.json" > "$STATE/logs/hlspatch-$id.log" 2>&1; then
    log "ok HLS patch $id/$rev from $ol: $(tail -1 "$STATE/logs/hlspatch-$id.log" | cut -d' ' -f4-)"
    return 0
  fi
  log "note $id: HLS patch fell back to a full pack: $(grep -m1 -E 'FALLBACK|Traceback' "$STATE/logs/hlspatch-$id.log" | cut -c1-200)"
  return 1
}
fallback_one() { # slug master scale tag WxH
  local id=$1 m=$2 sc=$3 tag=$4 wh=$5 o="$STATE/fallback/$1-$4.mp4" live="$R/public/films/$1-$4.mp4"
  [ -s "$o" ] && return 0
  # the live fallback fits only if this master, or the master it was patched from, is the live rev's
  if [ -z "${FULL:-}" ] && [ -s "$live" ] && master_was_rev "$(base_of "$m" "$id" "$wh")" "$id" "$(awk -v i="$id" '$1==i{print $2}' "$STATE/revs.tsv")"; then
    # an untouched aspect keeps its live fallback; a patched one is spliced
    if [ ! -s "$m.patch.json" ]; then
      cp -c "$live" "$o" 2>/dev/null || cp "$live" "$o"; log "ok fallback $id-$tag unchanged"; return 0
    fi
    if python3 "$HERE/tools/mvqa/fallbackpatch.py" --old "$live" --master "$m" --scale "$sc" --out "$o" > "$STATE/logs/fbpatch-$id-$tag.log" 2>&1; then
      log "$(tail -1 "$STATE/logs/fbpatch-$id-$tag.log" | cut -d' ' -f2-)"; return 0
    fi
    log "note fallback $id-$tag: a full encode: $(grep -m1 FALLBACK "$STATE/logs/fbpatch-$id-$tag.log" | cut -c10-200)"
  fi
  # (two-pass x264 picks each file's own pic_init_qp; stitchable fixes it, so the next patch can splice this fallback)
  (cd "$STATE/logs" && ffmpeg -nostdin -v error -y -i "$m" -vf "scale=$sc" -sws_flags lanczos -c:v libx264 -preset slow -x264-params stitchable=1 -b:v 1250k \
      -pass 1 -passlogfile "pass-$id-$tag" -an -f mp4 /dev/null && \
    ffmpeg -nostdin -v error -y -i "$m" -vf "scale=$sc" -sws_flags lanczos -c:v libx264 -preset slow -x264-params stitchable=1 -b:v 1250k -maxrate 2500k \
      -bufsize 5000k -pass 2 -passlogfile "pass-$id-$tag" -c:a aac -b:a 128k -movflags +faststart "$o.tmp.mp4") \
    && mv "$o.tmp.mp4" "$o" && rm -f "$STATE/logs/pass-$id-$tag"* && log "ok fallback $id-$tag" || { log "FAIL fallback $id-$tag"; return 1; }
}
pack_film() { # slug rev
  local id=$1 rev=$2 d="$SITE/$(sub $1)/$2" l p t0=$(date +%s)
  l=$(master "$id" 1920x1080) && p=$(master "$id" 1080x1920) || { log "FAIL $id: no master"; return 1; }
  if [ ! -s "$d/landscape/master.m3u8" ] || [ ! -s "$d/portrait/master.m3u8" ]; then
    mkdir -p "$(dirname "$d")"
    rm -rf "$d.tmp"
    if try_patch "$id" "$rev" "$l" "$p"; then
      printf '%s\t%s\t%s\t%s\t%s\n' "$id" "${LANG_CUT:-en}" "$rev" "$l" "$p" >> "$LEDGER"
    else
    log "start HLS $id/$rev"
    if bash "$HLS_SH" "$l" "$p" "$d.tmp" > "$STATE/logs/hls-$id.log" 2>&1; then
      printf '%s\t%s\t%s\t%s\t%s\n' "$id" "${LANG_CUT:-en}" "$rev" "$l" "$p" >> "$LEDGER"
      rm -rf "$d"; mv "$d.tmp" "$d"
      log "ok HLS $id/$rev $(find "$d" -type f | wc -l | tr -d ' ') files, $(du -sh "$d" | cut -f1) in $(( $(date +%s) - t0 )) s"
    else
      log "FAIL HLS $id (logs/hls-$id.log)"; return 1
    fi
    fi
  fi
  # whichever way it was made, and even on a resume: the rev covers the whole film
  local chk
  chk=$(python3 "$HERE/tools/mvqa/checkpack.py" "$d" "$l" "$p" 2>&1) || { log "FAIL $id/$rev: $chk (moved aside to $d.bad; rerun to redo)"; rm -rf "$d.bad"; mv "$d" "$d.bad"; return 1; }
  log "ok checked $id/$rev: $chk"
  [ -s "$SITE/_headers" ] || cp "$REAL_SITE/_headers" "$SITE/_headers" 2>/dev/null
  [ "$FALLBACKS" = 1 ] && [ -z "$LANG_CUT" ] || return 0
  # the two aspects at once
  fallback_one "$id" "$l" 1280:720 720p 1920x1080 &
  local f1=$!
  fallback_one "$id" "$p" 720:1280 720x1280 1080x1920 &
  local f2=$!
  wait $f1 || return 1
  wait $f2 || return 1
}

for id in "$@"; do
  while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do sleep 3; done
  rev=$(awk -v i="$id" '$1==i{print $3}' "$STATE/revs.tsv")
  pack_film "$id" "$rev" < /dev/null &
done
wait

n=0
for id in "$@"; do
  rev=$(awk -v i="$id" '$1==i{print $3}' "$STATE/revs.tsv"); d="$SITE/$(sub $id)/$rev"
  [ -s "$d/landscape/master.m3u8" ] && [ -s "$d/portrait/master.m3u8" ] || { log "FAIL $id/$rev not packaged"; continue; }
  if [ "$FALLBACKS" = 1 ] && [ -z "$LANG_CUT" ]; then [ -s "$STATE/fallback/$id-720p.mp4" ] && [ -s "$STATE/fallback/$id-720x1280.mp4" ] || { log "FAIL $id fallbacks"; continue; }; fi
  n=$((n + 1))
done
[ "$n" = "$#" ] || { log "FAIL packaging: $n of $# films packaged; rerun to retry"; exit 1; }
log "done: all $# packaged (revs in $STATE/revs.tsv)"
