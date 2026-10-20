#!/bin/bash
# usage: tools/toyqa/preflight.sh [<worktree> <port>]  -> checks a machine for the freeze tools (finalqa5.sh, finaldiff.sh,
# readback.sh, pinsweep.sh, regsweep.sh): node 22 and tsx, a python with numpy and Pillow (PY), ffmpeg, Playwright's
# Chrome for Testing (render/browser.ts launches the 'chromium' channel, never the user's Chrome: tools/dev/cft.sh), and,
# given a QA worktree and its vite port, the worktree's
# links, the server, and one tiny still rendered through it. One OK or FAIL line each; exit 1 on any FAIL.
T=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$T/../.." && pwd)
. "$T/env.sh"
bad=0
ok() { echo "OK    $*"; }
no() { echo "FAIL  $*"; bad=1; }
v=$(node -v 2>/dev/null); [[ $v =~ ^v(2[2-9]|[3-9][0-9]) ]] && ok "node $v ($(command -v node))" || no "node 22+ (got '${v:-none}'; set NODE_BIN or nvm install 22)"
(cd "$REPO" && npx --no-install tsx --version > /dev/null 2>&1) && ok "tsx in $REPO/node_modules" || no "tsx (run npm install in $REPO)"
$PY -c 'import numpy, PIL' > /dev/null 2>&1 && ok "PY=$PY has numpy and Pillow" || no "a python with numpy and Pillow (pip install numpy pillow; or set PY)"
command -v ffmpeg > /dev/null && ok "ffmpeg $(ffmpeg -version 2>/dev/null | head -1 | cut -d' ' -f3)" || no "ffmpeg (brew install ffmpeg)"
cft=$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac*/"Google Chrome for Testing.app" 2>/dev/null | tail -1)
[ -n "$cft" ] && ok "Chrome for Testing ($cft)" || no "Chrome for Testing (npx playwright-core install --no-shell chromium)"
if [ -n "$1" ]; then
  WT=$(cd "$1" && pwd); PORT=$2
  git -C "$WT" rev-parse --short HEAD > /dev/null 2>&1 && ok "worktree $WT at $(git -C "$WT" rev-parse --short HEAD)" || no "worktree $1 (git -C $REPO worktree add --detach $1 <commit>)"
  toyqa_wt "$REPO" "$WT"
  bash "$REPO/tools/dev/cft.sh" "$WT" > /dev/null
  grep -qE "channel: *'chromium'" "$WT/render/browser.ts" && ok "worktree launches Chrome for Testing" || no "worktree's render/browser.ts doesn't launch 'chromium' (bash tools/dev/cft.sh $WT)"
  [ -e "$WT/node_modules/.bin/vite" ] && ok "worktree node_modules" || no "worktree node_modules (ln -s $REPO/node_modules $WT/node_modules)"
  if curl -s -o /dev/null "http://127.0.0.1:$PORT/"; then ok "vite on :$PORT"; else no "vite on :$PORT (cd $WT && nohup ./node_modules/.bin/vite --port $PORT --strictPort --host 127.0.0.1 &)"; fi
  o=$(mktemp -d)
  (cd "$WT" && npx tsx render/frames.ts --video book-01 --at 1 --w 192 --h 108 --base "http://127.0.0.1:$PORT" --out "$o" > "$o/log.txt" 2>&1)
  ls "$o"/*.png > /dev/null 2>&1 && ok "a still through :$PORT ($o)" || no "a still through :$PORT (log: $o/log.txt)"
fi
exit $bad
