#!/usr/bin/env bash
# Render show films one after another from a clean release worktree (docs/progress/show.md, "Release steps").
#   bash render/queue.sh <A|B> <commit> <id:rev> [id:rev ...]
#   WORKERS=<n> sets the render workers per queue (default 3).
#   A: out/wtshow, served on :5182 (the "show-release" preview). B: out/wtshow2 on :5183 ("show-release-2").
# Start the matching preview first. The worktree is rebuilt at <commit>, and the served build is checked
# against it. Each film is then rendered with render/scene.sh into out/films-site/<id>/<rev>.
# A film whose folder already has both masters is skipped. A folder without them is a stopped package:
# it was never deployed, so it is moved aside to out/held and rebuilt.
# Every line it prints starts "===", "SKIP", "WORKTREE" or "FAIL", for a monitor to follow.
set -uo pipefail
cd "$(dirname "$0")/.."
Q=$1; H=$2; shift 2
case $Q in
  A) WT=out/wtshow; PORT=5182 ;;
  B) WT=out/wtshow2; PORT=5183 ;;
  *) echo "FAIL queue must be A or B"; exit 1 ;;
esac
mkdir -p out/logs
if [ "$Q" = A ]; then
  bash render/show-release.sh worktree "$H" > "out/logs/wt-$Q-$H.log" 2>&1 || { echo "FAIL worktree $Q $H"; exit 1; }
else
  if [ ! -e "$WT/.git" ]; then git worktree add --detach "$WT" "$H" > "out/logs/wt-$Q-$H.log" 2>&1 || { echo "FAIL worktree $Q $H"; exit 1; }; fi
  ( git -C "$WT" checkout -q --detach "$H" && bash "$(git -C "$WT" rev-parse --path-format=absolute --git-common-dir)/../tools/dev/cft.sh" "$WT" && cd "$WT" && { [ -d node_modules ] || npm ci --silent; } && npx vite build --outDir "$PWD/dist" --emptyOutDir ) >> "out/logs/wt-$Q-$H.log" 2>&1 || { echo "FAIL worktree $Q $H"; exit 1; }
fi
a=$(curl -s "http://127.0.0.1:$PORT/" | grep -o 'assets/[^"]*\.js' | head -1)
b=$(grep -o 'assets/[^"]*\.js' "$WT/dist/index.html" | head -1)
[ -n "$a" ] && [ "$a" = "$b" ] || { echo "FAIL :$PORT serves '$a', $WT/dist has '$b' (start the preview)"; exit 1; }
echo "WORKTREE $Q at $(git -C "$WT" rev-parse --short=8 HEAD)"
for p in "$@"; do
  id=${p%%:*}; rev=${p#*:}; d="out/films-site/$id/$rev"
  if [ -s "$d/landscape/master.m3u8" ] && [ -s "$d/portrait/master.m3u8" ]; then echo "SKIP $id $rev (packaged)"; continue; fi
  if [ -e "$d" ]; then mkdir -p out/held; mv "$d" "out/held/stale-${id}-${rev}-$(date +%s)"; echo "SKIP-NOTE moved the stopped package $d to out/held"; fi
  echo "=== START $id $rev @$H $(date +%T)"
  bash render/scene.sh "$id" "$rev" "http://127.0.0.1:$PORT" "${WORKERS:-3}" > "out/logs/rel-$id-$rev.log" 2>&1
  echo "=== END $id $rev exit $? $(date +%T)"
done
echo "=== QUEUE $Q DONE"
