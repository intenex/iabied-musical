#!/usr/bin/env bash
# Wakes a session when the unattended release needs someone. It only reads. A session arms it as a background
# command, since a background shell re-invokes the session when it exits. It belongs to the session that started
# it, so each new session has to start its own:
#   bash tools/mvqa/watch-queue.sh [max hours, default 30]
# It exits with one line saying why, then the state:
#   NEW FAIL        a FAIL in out/queue/rolling.log since it started (not the gate notes: GATE=warn releases those)
#   A JOB FAILED    a job left <line>-<lang>.failed in out/queue/rolling.state
#   TRAILER FAIL    a FAIL or STOP in out/queue/queue13-trailer.log since it started
#   TRAILER GONE    the trailer stopped without logging that it finished
#   HERO JOB GONE   tools/trailer/hero-r9.sh died without finishing (it logs to the trailer's log too)
#   DAEMON DOWN     the queue's daemon is gone with jobs still open
#   SITE LOOP DOWN  tools/mvqa/siteflush.sh is gone with out/queue/site-defer still there
#   ALL FINISHED    the jobs, the trailer and the site loop have all ended
#   TIMEOUT         still running after the max hours
# After dealing with a wake-up, start it again: lines already in the logs don't wake it twice.
set -u
cd "$(dirname "$0")/../.."
Q=out/queue
L=$Q/rolling.log
T=$Q/queue13-trailer.log
ST=$Q/rolling.state

bad() { grep ' FAIL ' "$L" | grep -v ' note gate '; }
trailer_bad() { grep -E '^[0-9:]+ (FAIL|STOP) ' "$T" 2>/dev/null; }
alive() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }
# by its lock's pid, not pgrep -f: a keep-awake whose command line names the trailer matched that for as long as it lived
trailer_up() { alive out/locks/queue13-trailer/pid || alive out/locks/queue13-hero/pid; }
open_jobs() {
  awk '!/^#/ && NF >= 3 { for (i = 3; i <= NF; i++) print NR "-" $i }' "$Q/rolling.txt" | while read -r k; do
    [ -f "$ST/$k.done" ] || [ -f "$ST/$k.failed" ] || echo "$k"
  done | wc -l | tr -d ' '
}

seen=$(bad | wc -l)
seen_t=$(trailer_bad | wc -l)
t_was_up=0; trailer_up && t_was_up=1
end=$(( $(date +%s) + $(python3 -c "print(int(float('${1:-30}') * 3600))") ))
why=TIMEOUT
while [ "$(date +%s)" -lt "$end" ]; do
  open=$(open_jobs)
  if [ "$(bad | wc -l)" -gt "$seen" ]; then why="NEW FAIL"; break; fi
  if ls "$ST" | grep -q '\.failed$'; then why="A JOB FAILED"; break; fi
  if [ "$(trailer_bad | wc -l)" -gt "$seen_t" ]; then why="TRAILER FAIL"; break; fi
  if [ "$t_was_up" = 1 ] && ! trailer_up && ! grep -qE '^[0-9:]+ done ' "$T"; then why="TRAILER GONE"; break; fi
  if [ -f out/locks/queue13-hero/pid ] && ! alive out/locks/queue13-hero/pid; then why="HERO JOB GONE"; break; fi
  if [ "$open" -gt 0 ] && ! alive "$Q/rolling.pid"; then why="DAEMON DOWN"; break; fi
  if [ -f "$Q/site-defer" ] && ! alive "$Q/siteflush.pid"; then why="SITE LOOP DOWN"; break; fi
  if [ "$open" = 0 ] && [ ! -f "$Q/site-defer" ] && ! trailer_up; then why="ALL FINISHED"; break; fi
  sleep 60
done

echo "$why $(date -u '+%Y-%m-%d %H:%M UTC')"
echo "jobs: $(ls "$ST" | grep -c '\.done$') done, $(ls "$ST" | grep -c '\.failed$') failed, $(open_jobs) open"
ls "$ST" | grep '\.failed$'
echo "--- queue failures"; bad | tail -4 | cut -c1-240
echo "--- language gates to read"; grep ' note gate ' "$L" | cut -c1-200
echo "--- site"; grep '\[site\]' "$L" | tail -2 | cut -c1-160
echo "--- trailer"; trailer_bad | tail -3 | cut -c1-200; tail -2 "$T" | cut -c1-200
echo "--- queue"; tail -3 "$L" | cut -c1-160
