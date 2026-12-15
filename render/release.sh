#!/usr/bin/env bash
# Release packaged show films (docs/progress/show.md, "Release steps").
#   bash render/release.sh "<why, for the commit>" <id:rev> [id:rev ...]
# 1. Sets each `'<id>': '<rev>'` in src/show/scene-films.ts (a first release: add its line by hand first,
#    in order). Then tsc, commit (that file only) and push.
# 2. One films deploy (wrangler, never --force), retried up to 3 times.
# 3. Waits until both masters of every film answer 200. Only then the site deploy (render/show-release.sh site),
#    so the site never points at a stream that isn't there.
# 4. Checks the live bundle for every entry and makes each phone cut: out/scenes/<id>_<rev>_540p.mp4.
# Every check prints a line starting "ok", "FAIL" or "PHONE".
set -uo pipefail
cd "$(dirname "$0")/.."
WHY=$1; shift
pairs=("$@")
for p in "${pairs[@]}"; do
  python3 - "${p%%:*}" "${p#*:}" <<'PY' || { echo "FAIL $p is not in scene-films.ts (add its line first)"; exit 1; }
import re, sys
id, rev = sys.argv[1], sys.argv[2]
p = 'src/show/scene-films.ts'; s = open(p).read()
pat = re.compile(r"(  '" + re.escape(id) + r"': ')(?:r\d+|jf-[0-9a-f]{12})(',)")
if not pat.search(s): sys.exit(1)
open(p, 'w').write(pat.sub(lambda m: m.group(1) + rev + m.group(2), s, count=1))
PY
done
npx tsc --noEmit -p . || { echo "FAIL tsc"; exit 1; }
# Push over SSH, or, when the SSH key isn't unlocked on this machine, over HTTPS with the GitHub CLI's login.
push() { git push -q origin main 2>/dev/null && return 0
  git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -q https://github.com/intenex/iabied-musical.git main &&
  git update-ref refs/remotes/origin/main HEAD; }
git commit -q -m "Show films: ${pairs[*]} ($WHY)" -- src/show/scene-films.ts && push || { echo "FAIL commit/push"; exit 1; }
echo "ok committed $(git log --oneline -1 | cut -c1-100)"
ok=0; log=$(mktemp)
for try in 1 2 3; do
  if npx wrangler pages deploy out/films-site --project-name iabied-films --branch main > "$log" 2>&1 && grep -q "Deployment complete" "$log"; then ok=1; break; fi
  echo "films deploy try $try failed: $(grep -m1 ERROR "$log")"; sleep 30
done
rm -f "$log"
[ $ok = 1 ] || { echo "FAIL films deploy; the site was NOT deployed"; exit 1; }
echo "ok films deployed"
for p in "${pairs[@]}"; do
  id=${p%%:*}; rev=${p#*:}; l=0; q=0
  for n in $(seq 1 20); do
    l=$(curl -s -o /dev/null -w '%{http_code}' "https://iabied-films.pages.dev/$id/$rev/landscape/master.m3u8")
    q=$(curl -s -o /dev/null -w '%{http_code}' "https://iabied-films.pages.dev/$id/$rev/portrait/master.m3u8")
    [ "$l$q" = 200200 ] && break; sleep 15
  done
  [ "$l$q" = 200200 ] || { echo "FAIL $id/$rev masters $l $q; the site was NOT deployed"; exit 1; }
  echo "ok $id/$rev masters 200 200"
done
bash render/show-release.sh site 2>&1 | tail -1
# (every script the page lists: since per-page code loading the scene-films map sits in a shared chunk, not main-*.js)
bundle=$(for js in $(curl -s https://iabied-musical.vercel.app/ | grep -o 'assets/[^"]*\.js' | sort -u); do curl -s "https://iabied-musical.vercel.app/$js"; done)
for p in "${pairs[@]}"; do
  id=${p%%:*}; rev=${p#*:}
  grep -qF "\"$id\":\`$rev\`" <<< "$bundle" && echo "ok bundle $id $rev" || echo "FAIL bundle lacks $id $rev"
done
for p in "${pairs[@]}"; do
  id=${p%%:*}; rev=${p#*:}
  bash render/phone.sh "out/scenes/${id}_1920x1080.mp4" 0 45 > /dev/null 2>&1
  mv "out/scenes/${id}_1920x1080_540p.mp4" "out/scenes/${id}_${rev}_540p.mp4" && echo "PHONE out/scenes/${id}_${rev}_540p.mp4 $(stat -f %z "out/scenes/${id}_${rev}_540p.mp4") bytes"
done
