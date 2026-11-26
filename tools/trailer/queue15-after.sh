#!/usr/bin/env bash
# Queue 15, after the rolling queue (sweep 10 round 5): wait until out/queue/rolling.txt has no pending and no running job, in any
# language (lines 423 and 442 for No. 17 included, and any line appended later), then in order:
#   1. trailer r11, the hero r11 and the tiles (out/queue/queue15-trailer.sh, a copy of queue14 with r10 as the baseline and the
#      rollback; seeded with r10's window moves, so the same cut as r10): first RELEASE=0 (render, QA, package), then a check of
#      this run's FAIL lines, then the release (films site, commit, site via siteflush.sh while out/queue/site-defer exists);
#   2. python3 tools/offline/review-kit.py.
# It never runs beside the queue. It exits on success ("done" line), on any failed step ("FAIL" line, r10 left live unless the
# release itself had started) and after 72 hours of waiting. r11 doesn't go live when a trailer check fails: a STOP in the
# RELEASE=0 pass, or any FAIL line in it other than the hero's and the tiles' own (those keep r10's loop or tile by design).
# Tracked copy: tools/trailer/queue15-after.sh; runs from out/queue/queue15-after.sh. Log out/queue/queue15-after.log.
#   bash out/mv7dir/detach.sh out/queue/queue15-after.out bash out/queue/queue15-after.sh
#   tail out/queue/queue15-after.log; tail out/queue/queue15-trailer.log
# Stop it: kill the pid in out/locks/queue15-after/pid (a running trailer pass: also the pid in out/locks/queue15-trailer/pid).
# Hold it at the start: touch out/queue/queue15-after.hold (it keeps waiting while the file exists).
set -u
R=/Users/intenex/code/iabied-musical; cd $R || exit 1
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
Q=$R/out/queue; ST=$Q/rolling.state; L=$Q/queue15-after.log; LOCK=$R/out/locks/queue15-after
TL=$Q/queue15-trailer.log; TS=$Q/queue15-trailer
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a $L; }
fail() { log "FAIL $*"; log "rollback (if r11 went live anyway): TRAILER_REV = 'r10', HERO_REV = 'r10' in src/site/home/media.ts plus a site deploy"; rm -rf $LOCK; exit 1; }
mkdir -p $R/out/locks
if ! mkdir $LOCK 2>/dev/null; then
  p=$(cat $LOCK/pid 2>/dev/null)
  if [ -n "$p" ] && kill -0 "$p" 2>/dev/null; then echo "queue15-after already running (pid $p)"; exit 1; fi
fi
echo $$ > $LOCK/pid
trap 'rm -rf $LOCK' EXIT
trap 'exit 143' TERM INT

# ---- 0. wait for the whole rolling queue
held() { [ -f "$1" ] && head -c 9 "$1" | grep -q '^held by'; }  # a .done note a director wrote to hold a line is not a finished job
left() {  # "line-lang" for every job without a .done (not a hold note) or a .failed, and every live .pid
  local n=0 nn sha rest lg p
  while read -r nn sha rest; do
    n=$((n + 1))
    case "$nn" in ''|\#*) continue;; esac
    for lg in ${rest:-en}; do
      if [ -f $ST/$n-$lg.failed ]; then continue; fi
      if [ -f $ST/$n-$lg.done ] && ! held $ST/$n-$lg.done; then continue; fi
      echo "$n-$lg"
    done
  done < $Q/rolling.txt
  for p in $ST/*.pid; do [ -f "$p" ] && kill -0 "$(cat "$p" 2>/dev/null)" 2>/dev/null && echo "$(basename "${p%.pid}")(running)"; done
  return 0
}
if [ ! -f $Q/queue15-after.wait.done ]; then
  log "ok queue15-after start (pid $$): waiting for the rolling queue ($(left | wc -l | tr -d ' ') jobs open), a look every 5 min, at most 72 h"
  t=0; quiet=0; down=0; said=
  while :; do
    l=$(left)
    if [ -z "$l" ]; then
      if [ -f $Q/queue15-after.hold ]; then [ -n "$said" ] || { log "note queue15-after.hold: the queue is empty but holding"; said=1; }; quiet=0
      else quiet=$((quiet + 1)); [ $quiet -ge 3 ] && break; fi   # empty for three looks (10 min): no line was just appended
    else
      quiet=0
      if p=$(cat $Q/rolling.pid 2>/dev/null) && [ -n "$p" ] && kill -0 "$p" 2>/dev/null; then down=0; else
        down=$((down + 1)); [ $down = 6 ] && log "note the rolling daemon has been down for 30 min with jobs open: $(echo $l | tr '\n' ' ')"
      fi
      [ $((t % 72)) = 0 ] && [ $t -gt 0 ] && log "note still waiting ($((t / 12)) h): $(echo $l | tr '\n' ' ' | cut -c1-300)"
    fi
    t=$((t + 1)); [ $t -ge 864 ] && fail "72 h waiting and the queue still has jobs: $(echo $l | tr '\n' ' ' | cut -c1-300); nothing was built, r10 stays live"
    sleep 300
  done
  n=0; bad=
  while read -r nn sha rest; do n=$((n + 1)); for lg in ${rest:-en}; do [ -f $ST/$n-$lg.failed ] && bad="$bad $n-$lg(No.$nn@${sha:0:8})"; done; done < $Q/rolling.txt
  [ -n "$bad" ] && log "note queue jobs that ended .failed (their films stay at their previous release; the trailer is cut from main's code):$bad"
  touch $Q/queue15-after.wait.done; log "ok the rolling queue is empty"
fi

# ---- 1. trailer r11, hero r11, tiles
mkdir -p $TS
[ -s $TS/fixes.json ] || cp $Q/queue14-trailer/fixes.json $TS/fixes.json || fail "seeding r10's window moves into $TS/fixes.json"
touch $Q/queue15-trailer.go   # the trailer's own wait (English jobs) is already settled here
if [ ! -f $TS/built.ok ]; then
  start=$( [ -f $TL ] && wc -l < $TL | tr -d ' ' || echo 0)
  log "ok trailer r11: render, QA and package (RELEASE=0), log $TL"
  RELEASE=0 bash $Q/queue15-trailer.sh >> $Q/queue15-trailer.out 2>&1; rc=$?
  run=$(tail -n +$((start + 1)) $TL 2>/dev/null)
  echo "$run" | grep -q "RELEASE=0: stopped after packaging" || fail "trailer r11 build (exit $rc; last line: $(echo "$run" | tail -1 | cut -c1-200)); r10 stays live"
  bad=$(echo "$run" | grep -E '^[0-9:]+ FAIL ' | grep -vE ' FAIL (hero |the hero stays |tile )')
  [ -z "$bad" ] && touch $TS/built.ok || fail "trailer r11 checks: $(echo "$bad" | tr '\n' ';' | cut -c1-400); r10 stays live (after a look: touch $TS/built.ok and rerun)"
  echo "$run" | grep -E ' FAIL (hero |the hero stays |tile )' | while read -r x; do log "note from the build: ${x#* }"; done
  log "ok trailer r11 built and packaged: $(echo "$run" | grep 'ALL PACKAGED' | tail -1 | cut -c10-200)"
fi
if [ ! -f $TS/released.ok ]; then
  start=$(wc -l < $TL | tr -d ' ')
  log "ok trailer r11: release (films site, commit, site)"
  bash $Q/queue15-trailer.sh >> $Q/queue15-trailer.out 2>&1; rc=$?
  run=$(tail -n +$((start + 1)) $TL 2>/dev/null)
  echo "$run" | grep -q " done (trailer r11 live" || fail "trailer r11 release (exit $rc; last line: $(echo "$run" | tail -1 | cut -c1-200)); look at $TL: r11 may be partly out"
  touch $TS/released.ok
  log "ok $(echo "$run" | grep ' done (trailer r11 live' | tail -1 | cut -c10-300)"
  [ -f $TS/tiles.done ] && log "ok tiles at r11 ($(grep -E 'ok tiles:' $TL | tail -1 | cut -c10-200))" || log "note no tiles.done in $TS"
  echo "$run" | grep -E ' FAIL ' | while read -r x; do log "note from the release: ${x#* }"; done
fi
log "rollback: TRAILER_REV = 'r10', HERO_REV = 'r10' in src/site/home/media.ts plus a site deploy (r10 stays on the films site)"

# ---- 2. the offline review kit
if [ ! -f $Q/queue15-after.kit.done ]; then
  log "ok review kit: python3 tools/offline/review-kit.py"
  nice -n 5 python3 tools/offline/review-kit.py > $Q/queue15-after.kit.log 2>&1 || fail "review-kit.py ($Q/queue15-after.kit.log); r11 is live"
  touch $Q/queue15-after.kit.done; log "ok review kit: $(tail -1 $Q/queue15-after.kit.log | cut -c1-200)"
fi
log "done (trailer, hero and tiles at r11 per the lines above; review kit refreshed)"
