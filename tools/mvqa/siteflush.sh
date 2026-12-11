#!/bin/bash
# The one site deployer while out/queue/site-defer exists. Start it with: bash tools/mvqa/siteflush.sh start
#
# Vercel's free plan allows 5000 file uploads a day (code api-upload-free) and a site deploy uploads a few hundred, so a
# deploy per film reaches the limit in a day of releases (18 deploys in 14 h did on 2026-11-07), and an --archive upload is
# refused as well once it has. While the flag exists, film jobs push their catalog commit and move on (patchrelease.sh flip);
# this loop deploys origin/main under the queue's deploy lock, at most once per GAP_MIN, and tries again every RETRY_MIN
# while Vercel refuses. A deploy carries every catalog commit before it, so nothing is lost by waiting.
#
# Log: out/queue/rolling.log, tagged [site]; a limit refusal is a "note", anything else a FAIL (the director's waiter wakes on
# those). It removes the flag and exits once every job in rolling.txt has ended and the live site has all of main.
# Stop: touch out/queue/siteflush.stop (jobs still defer while the flag exists; remove out/queue/site-defer to end that).
set -u
R=/Users/intenex/code/iabied-musical; Q=$R/out/queue; ST=$Q/rolling.state; LOG=$Q/rolling.log; LOCK=$Q/deploy.lock
WC=$R/out/wt-rolling-commit; OUTLOG=$Q/siteflush.log; LAST=$Q/site-deployed.sha; PID=$Q/siteflush.pid
GAP_MIN=${GAP_MIN:-180}; RETRY_MIN=${RETRY_MIN:-60}; GIVE_UP_H=${GIVE_UP_H:-36}

alive() { [ -f "$PID" ] && kill -0 "$(cat "$PID")" 2>/dev/null; }
if [ "${1:-}" = start ]; then
  alive && { echo "already running, pid $(cat "$PID")"; exit 0; }
  cp "$0" "$Q/siteflush.run.sh.new" && mv "$Q/siteflush.run.sh.new" "$Q/siteflush.run.sh"  # (bash reads a script as it runs)
  touch "$Q/site-defer"
  python3 -c "
import subprocess,sys
subprocess.Popen(['bash', sys.argv[1]], start_new_session=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
" "$Q/siteflush.run.sh"
  for t in 1 2 3 4 5 6 7 8 9 10; do alive && break; sleep 1; done
  alive && echo "started, pid $(cat "$PID")" || { echo "did not start"; exit 1; }
  exit 0
fi

say() { echo "$(date -u +%H:%M:%S) [site] $*" >> "$LOG"; }
HAVE=
lock_take() {
  until mkdir "$LOCK" 2>/dev/null; do
    local h; h=$(cat "$LOCK/pid" 2>/dev/null)
    if [ -n "$h" ] && ! kill -0 "$h" 2>/dev/null; then rm -f "$LOCK/pid"; rmdir "$LOCK" 2>/dev/null; continue; fi
    sleep 20
  done
  echo $$ > "$LOCK/pid"; HAVE=1
}
lock_drop() { [ -n "$HAVE" ] && { rm -f "$LOCK/pid"; rmdir "$LOCK" 2>/dev/null; HAVE=; }; return 0; }
trap 'lock_drop; rm -f "$PID"' EXIT
trap 'exit 143' TERM INT
echo $$ > "$PID"

# Jobs in rolling.txt that haven't ended (line n, language l: rolling.state/<n>-<l>.done or .failed).
jobs_open() {
  local n=0 nn sha rest l c=0
  while read -r nn sha rest; do
    n=$((n + 1)); case "$nn" in ''|\#*) continue;; esac   # comment lines aren't jobs (rolling.sh skips them the same way)
    for l in ${rest:-en}; do [ -f "$ST/$n-$l.done" ] || [ -f "$ST/$n-$l.failed" ] || c=$((c + 1)); done
  done < "$Q/rolling.txt"
  echo $c
}
# Does origin/main hold anything the live site hasn't got? (Docs and tools don't reach the site.)
behind() {
  git -C "$R" fetch -q origin || return 0
  [ -s "$LAST" ] || return 0
  ! git -C "$R" diff --quiet "$(cat "$LAST")" origin/main -- src public scripts index.html vite.config.ts
}
live_check() {  # every folder in the catalog named by the live bundle
  local js miss="" u; js=$(mktemp)
  for u in $(curl -s https://iabied-musical.vercel.app/ | grep -o '/assets/[^"]*\.js' | sort -u); do curl -s "https://iabied-musical.vercel.app$u" >> "$js"; done
  for u in $(grep -o 'assets/[A-Za-z0-9_.-]*\.js' "$js" | sort -u); do curl -s "https://iabied-musical.vercel.app/$u" >> "$js"; done
  for u in $(grep -oE "pages\.dev/[a-z0-9-]+/r[0-9]+/" "$WC/src/content/catalog.ts" | sort -u); do grep -q "$u" "$js" || miss="$miss $u"; done
  rm -f "$js"
  [ -z "$miss" ] && say "ok the live bundle names every folder in the catalog" || say "CHECK the live bundle did not show:$miss"
}
deploy() {  # 0 deployed, 1 Vercel's limit, 2 anything else
  lock_take
  git -C "$WC" fetch -q origin && git -C "$WC" checkout -q --force --detach origin/main || { lock_drop; say "FAIL checkout in $WC"; return 2; }
  [ -e "$WC/node_modules" ] || ln -s "$R/node_modules" "$WC/node_modules"
  [ -e "$WC/public/films" ] || ln -s "$R/public/films" "$WC/public/films"
  mkdir -p "$WC/.vercel"; cp "$R/.vercel/project.json" "$WC/.vercel/project.json"
  local sha rc=2; sha=$(git -C "$WC" rev-parse HEAD)
  (cd "$WC" && bash render/show-release.sh site) > "$OUTLOG" 2>&1
  if grep -q "SITE DEPLOYED" "$OUTLOG"; then echo "$sha" > "$LAST"; sleep 30; live_check; say "ok site deployed from ${sha:0:9}"; rc=0
  elif grep -q "api-upload-free\|Too many requests" "$OUTLOG"; then say "note Vercel's upload limit still refuses; next try in $RETRY_MIN min"; rc=1
  else say "FAIL site deploy ($OUTLOG); next try in $RETRY_MIN min"; fi
  lock_drop
  return $rc
}

say "ok up (pid $$): one deploy per $GAP_MIN min at most, $RETRY_MIN min between tries while refused"
blocked_since=$(date +%s); warned=
while :; do
  [ -f "$Q/siteflush.stop" ] && { rm -f "$Q/siteflush.stop"; say "ok stopping"; exit 0; }
  if behind; then
    deploy; rc=$?
    if [ $rc = 0 ]; then blocked_since=$(date +%s); warned=; wait_s=$((GAP_MIN * 60))
    else wait_s=$((RETRY_MIN * 60))
      if [ -z "$warned" ] && [ $(( $(date +%s) - blocked_since )) -gt $((GIVE_UP_H * 3600)) ]; then say "FAIL no site deploy for $GIVE_UP_H h: see $OUTLOG; still trying"; warned=1; fi
    fi
  else
    [ "$(jobs_open)" = 0 ] && { rm -f "$Q/site-defer"; say "ok every job has ended and the live site has all of main: jobs deploy the site themselves again"; exit 0; }
    wait_s=600
  fi
  # (a short sleep at a time, so a stop file is seen)
  end=$(( $(date +%s) + wait_s )); while [ "$(date +%s)" -lt "$end" ]; do [ -f "$Q/siteflush.stop" ] && break; sleep 60; done
done
