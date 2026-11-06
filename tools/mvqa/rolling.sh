#!/usr/bin/env bash
# The rolling release: a detached daemon that releases films one job at a time, as jobs arrive, with nobody watching.
#   bash tools/mvqa/rolling.sh start     start it detached (a second start does nothing)
#   bash tools/mvqa/rolling.sh status    is it up, what's running, the last lines of the log
#   bash tools/mvqa/rolling.sh stop      start no new jobs and exit; running jobs finish on their own
#   bash tools/mvqa/rolling.sh kill      also kill the running jobs (rerun start to resume them)
# Queue a job: echo "<NN> <sha> [en] [ja] [zh-Hans]" >> out/queue/rolling.txt     (no language = en; append at any time)
# Patch instead of a full render: put the ranges in out/queue/ranges/<NN>-<sha8>.txt (<sha8> = the job's sha, first 8 characters,
# as tools/mvqa/patchrelease.sh takes them). It patches if a base master exists and is from an older commit, else renders in full.
# Log: out/queue/rolling.log. Lines start with the time and [NN lang], then "ok", "note", "CHECK", "FAIL" or "done".
# Env (given to start): LANES=2 (jobs at once, each language a job; each job renders its two aspects at once), WORKERS=3 (pages
#   per render), PASSES=3, STALE_MIN=90, GATE=warn (a language's text gate only warns), DRY=1, Q_DIR=<folder> (default out/queue).
# Each job runs tools/mvqa/patchrelease.sh, whose folder out/release/mv/patch-<sha8>-j<line>[-lang]/ holds every log, and which:
# renders or patches both aspects, checks them, packages (encoders niced), archives superseded revs under the file limit, deploys,
# commits from a clean worktree, pushes with retries and deploys the site, one deploy at a time across jobs.
# A job that fails its passes logs FAIL and the queue moves on. To retry it: delete its line's status,
#   rm out/queue/rolling.state/<line>-<lang>.failed
# Restarts: every step is resumable, so after a crash or reboot `start` picks up the jobs where they were. It doesn't start
# itself after a reboot.
set -u
SELF_DIR=$(cd "$(dirname "$0")" && pwd)
HERE=${ROLLING_HERE:-$(cd "$SELF_DIR/../.." && pwd)}
R=/Users/intenex/code/iabied-musical
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
Q=${Q_DIR:-$R/out/queue}
JOBS_FILE=$Q/rolling.txt
LOG=$Q/rolling.log
ST=$Q/rolling.state
LANES=${LANES:-2}
WORKERS=${WORKERS:-3}
PASSES=${PASSES:-3}
mkdir -p "$Q" "$ST" "$Q/ranges"
touch "$JOBS_FILE"
say() { echo "$(date -u +%H:%M:%S) $*" >> "$LOG"; }
alive() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }

job() { # line nn sha lang: one film in one language, start to finish
  local line=$1 nn sha=$3 lang=$4 key=$1-$4 tag="$2 $4" list=$ST/$1-$4.list sha8 id base rf= old
  nn=$(printf '%02d' "$((10#$2))")
  sha8=$(git -C "$R" rev-parse "$sha" 2>/dev/null | cut -c1-8)
  [ -n "$sha8" ] || { git -C "$R" fetch -q origin; sha8=$(git -C "$R" rev-parse "$sha" 2>/dev/null | cut -c1-8); }
  [ -n "$sha8" ] || { echo "$(date -u +%H:%M:%S) [$tag] FAIL no such commit: $sha" >> "$LOG"; touch "$ST/$key.failed"; return; }
  id=$(python3 "$HERE/tools/mvqa/films.py" --tsv | awk -v n="$nn" '$1==n{print $2}')
  [ -n "$id" ] || { echo "$(date -u +%H:%M:%S) [$tag] FAIL no film numbered $nn" >> "$LOG"; touch "$ST/$key.failed"; return; }
  if [ -f "$Q/ranges/$nn-$sha8.txt" ]; then
    # patch only on a master of the same film from an older commit
    base=$(python3 "$HERE/tools/mvqa/masters.py" "$id" 1920x1080 $([ "$lang" = en ] || echo --lang "$lang") 2>/dev/null)
    if [ -n "$base" ]; then
      old=$(basename "$(dirname "$base")" | sed -nE 's/^(patch-)?([0-9a-f]{8}).*/\2/p')
      if [ -z "$old" ] || git -C "$R" merge-base --is-ancestor "$old" "$sha" 2>/dev/null; then rf=$Q/ranges/$nn-$sha8.txt
      else echo "$(date -u +%H:%M:%S) [$tag] note the newest master ($old) isn't an ancestor of $sha8: a full render" >> "$LOG"; fi
    else
      echo "$(date -u +%H:%M:%S) [$tag] note no master to patch: a full render" >> "$LOG"
    fi
  fi
  if [ -n "$rf" ]; then echo "$nn $rf" > "$list"; else [ -s "$list" ] && grep -q '/ranges/' "$list" || echo "$nn full" > "$list"; fi
  echo "$(date -u +%H:%M:%S) [$tag] ok job $line: $(cut -d' ' -f2 "$list" | sed "s#$Q/##") from $sha8" >> "$LOG"
  local out=$R/out/release/mv/${DRY:+dry-}patch-$sha8-j$line$([ "$lang" = en ] || echo "-$lang")
  # after a restart its release may still be running in its own session: wait for it, then look at how it ended
  while alive "$out/release.pid"; do sleep 15; done
  ( [ "$lang" = en ] || export LANG_CUT=$lang
    # (a dry run never shares a port or a worktree with a real daemon: its cleanup would take them away)
    export NAME=j$line TAG="$tag" ROLLING_LOG="$LOG" PORT=$(($([ -n "${DRY:-}" ] && echo 5900 || echo 5600) + line % 100 * 3 + $([ "$lang" = en ] && echo 0 || ([ "$lang" = ja ] && echo 1 || echo 2)))) \
      WT=$R/out/wt-rolling-${DRY:+dry-}$line-$lang WORKERS PASSES JOBS=2
    exec bash "$HERE/tools/mvqa/patchrelease.sh" "$sha" "$list" ) > "$ST/$key.out" 2>&1 < /dev/null
  if [ -f "$out/release.log" ] && tail -3 "$out/release.log" | grep -q ' done:'; then
    echo "$(date -u +%H:%M:%S) [$tag] done job $line: $(cat "$out/revs.tsv" 2>/dev/null | awk '{print $1, $3}' | tr '\n' ' ')" >> "$LOG"
    touch "$ST/$key.done"
  else
    echo "$(date -u +%H:%M:%S) [$tag] FAIL job $line gave up after $PASSES passes: $(grep -E ' (FAIL|STOP) ' "$out/release.log" 2>/dev/null | tail -1 | cut -c10-180) (folder $out)" >> "$LOG"
    touch "$ST/$key.failed"
  fi
}

daemon() {
  echo $$ > "$Q/rolling.pid"
  rm -f "$Q/rolling.stop"
  say "ok daemon up (pid $$, $LANES lanes, $WORKERS workers, tools from $HERE${DRY:+, DRY})"
  while :; do
    [ -f "$Q/rolling.stop" ] && { say "ok daemon stopping: no new jobs; running ones finish on their own"; rm -f "$Q/rolling.pid" "$Q/rolling.stop"; exit 0; }
    # what's running now
    running=0; busy=" "
    for p in "$ST"/*.pid; do
      [ -f "$p" ] || continue
      if alive "$p"; then running=$((running + 1)); busy="$busy$(cat "${p%.pid}.film" 2>/dev/null) "; else rm -f "$p"; fi
    done
    # jobs in order; a film-language already running waits for its turn, and jobs after it don't overtake it
    n=0
    while read -r nn sha rest; do
      n=$((n + 1))
      case "$nn" in ''|\#*) continue;; esac
      langs=${rest:-en}
      for lang in $langs; do
        key=$n-$lang
        [ -f "$ST/$key.done" ] || [ -f "$ST/$key.failed" ] && continue
        alive "$ST/$key.pid" && continue
        [ "$running" -lt "$LANES" ] || continue
        case "$busy" in *" $nn:$lang "*) continue;; esac
        echo "$nn:$lang" > "$ST/$key.film"
        job "$n" "$nn" "$sha" "$lang" < /dev/null &
        echo $! > "$ST/$key.pid"
        running=$((running + 1)); busy="$busy$nn:$lang "
      done
    done < "$JOBS_FILE"
    sleep 15
  done
}

case "${1:-}" in
  start)
    if alive "$Q/rolling.pid"; then echo "already running, pid $(cat "$Q/rolling.pid")"; exit 0; fi
    # a private copy of this script (bash reads a script as it runs), tools from this tree, detached in its own session
    cp "$0" "$Q/rolling.run.sh.new" && mv "$Q/rolling.run.sh.new" "$Q/rolling.run.sh"
    ROLLING_HERE=$HERE python3 -c "
import os,subprocess,sys
subprocess.Popen(['bash', sys.argv[1], 'daemon'], start_new_session=True, stdin=subprocess.DEVNULL, stdout=open(sys.argv[2],'a'), stderr=subprocess.STDOUT)
" "$Q/rolling.run.sh" "$Q/rolling.out"
    for t in 1 2 3 4 5 6 7 8 9 10; do alive "$Q/rolling.pid" && break; sleep 1; done
    alive "$Q/rolling.pid" && echo "rolling up, pid $(cat "$Q/rolling.pid"); queue $JOBS_FILE, log $LOG" || { echo "did not start: see $Q/rolling.out"; exit 1; }
    ;;
  daemon) daemon ;;
  status)
    if alive "$Q/rolling.pid"; then echo "up, pid $(cat "$Q/rolling.pid")"; else echo "down"; fi
    echo "queue: $(grep -cvE '^(#|$)' "$JOBS_FILE") lines; done $(ls "$ST"/*.done 2>/dev/null | wc -l | tr -d ' '), failed $(ls "$ST"/*.failed 2>/dev/null | wc -l | tr -d ' ')"
    for p in "$ST"/*.pid; do [ -f "$p" ] && alive "$p" && echo "running: $(basename "${p%.pid}") ($(cat "${p%.pid}.film" 2>/dev/null))"; done
    tail -${2:-12} "$LOG" 2>/dev/null
    ;;
  stop) touch "$Q/rolling.stop"; echo "no new jobs will start; the daemon exits on its next look" ;;
  kill)
    touch "$Q/rolling.stop"
    for p in "$ST"/*.pid; do
      [ -f "$p" ] && alive "$p" || continue
      # a job's patchrelease writes its watchdog's pid in its folder; killing that takes the job's whole process group
      k=$(basename "${p%.pid}"); out=$(ls -d "$R"/out/release/mv/*patch-*-j"${k%%-*}"* 2>/dev/null | tail -1)
      [ -f "$out/release.pid" ] && kill "$(cat "$out/release.pid")" 2>/dev/null
      kill "$(cat "$p")" 2>/dev/null; rm -f "$p"
    done
    echo "killed the running jobs; rerun start to resume them"
    ;;
  *) sed -n 2,6p "$0"; exit 2 ;;
esac
