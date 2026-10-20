#!/usr/bin/env bash
# Keep every render, QA and probe browser off the user's own Chrome (the user's rule, 2026-10-21).
# The tools launch Playwright's separate Chrome for Testing (render/browser.ts: channel 'chromium'). A headless copy of the
# user's Chrome app takes macOS's Dock/Finder opens and leaves their normal Chrome without a window, so never launch it.
# A tree checked out at a commit from before that change still says channel 'chrome'. Run this after any checkout of an
# older commit (the QA/pin/pack scripts call it themselves):
#   bash tools/dev/cft.sh <tree> [<tree>...]
# It rewrites only the channel in the tree's working copy (render/browser.ts, pageshot.ts, siteshots.ts); on newer commits
# it does nothing. Once per machine (and after a Playwright update): npx playwright-core install --no-shell chromium
for t in "$@"; do
  for f in render/browser.ts render/pageshot.ts render/siteshots.ts; do
    if [ -f "$t/$f" ] && grep -qE "channel: *['\"]chrome['\"]" "$t/$f"; then
      sed -i '' -E "s/channel: *['\"]chrome['\"]/channel: 'chromium'/g" "$t/$f" && echo "cft: $t/$f now launches Chrome for Testing"
    fi
  done
done
exit 0
