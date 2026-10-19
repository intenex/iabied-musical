#!/usr/bin/env bash
# The render loop of render/queue.sh against a build that is already served, without rebuilding it:
#   bash render/queue-served.sh <worktree> <port> <id:rev> [id:rev ...]      (WORKERS=<n>, default 3)
# Use it when the served build must not change under a queue: queue.sh rebuilds its worktree first, and a rebuild can
# emit a new bundle hash that a running `vite preview` doesn't pick up (2026-10-19). Serve the build first by its
# ABSOLUTE path, e.g. `./node_modules/.bin/vite preview --outDir "$PWD/out/wtshow/dist" --port 5182 --strictPort
# --host 127.0.0.1` (the preview tool's launch.json entries resolve out/wtshow/dist against the session's folder,
# which may be the stale Dropbox copy). Prints the same "===", "SKIP", "WORKTREE" and "FAIL" lines as queue.sh.
set -uo pipefail
cd "$(dirname "$0")/.."
WT=$1; PORT=$2; shift 2
a=$(curl -s "http://127.0.0.1:$PORT/" | grep -o 'assets/[^"]*\.js' | head -1)
b=$(grep -o 'assets/[^"]*\.js' "$WT/dist/index.html" | head -1)
[ -n "$a" ] && [ "$a" = "$b" ] || { echo "FAIL :$PORT serves '$a', $WT/dist has '$b'"; exit 1; }
echo "WORKTREE $WT at $(git -C "$WT" rev-parse --short=8 HEAD) served on :$PORT ($a)"
for p in "$@"; do
  id=${p%%:*}; rev=${p#*:}; d="out/films-site/$id/$rev"
  if [ -s "$d/landscape/master.m3u8" ] && [ -s "$d/portrait/master.m3u8" ]; then echo "SKIP $id $rev (packaged)"; continue; fi
  if [ -e "$d" ]; then mkdir -p out/held; mv "$d" "out/held/stale-${id}-${rev}-$(date +%s)"; echo "SKIP-NOTE moved the stopped package $d to out/held"; fi
  echo "=== START $id $rev $(date +%T)"
  bash render/scene.sh "$id" "$rev" "http://127.0.0.1:$PORT" "${WORKERS:-3}" > "out/logs/rel-$id-$rev.log" 2>&1
  echo "=== END $id $rev exit $? $(date +%T)"
done
echo "=== QUEUE DONE"
