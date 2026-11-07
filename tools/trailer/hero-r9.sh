#!/usr/bin/env bash
# The homepage's hero loop at r9, after trailer r9 (2026-11-07). queue13-trailer.sh kept the hero at r8 ("new hard cuts
# windows.py can't clear in lightsout"): No. 01's lights-out take now starts at 126.29 (it was 126.02) and still ends at
# 129.78, so it lasts 3.49 s, and the hero's window at speed 0.67 needs 3.57 s. windows.py could only move it from one cut
# onto the other. Here the window plays at 0.62 from 126.367: 3.30 s of film, clear of both cuts.
#   bash out/mv7dir/detach.sh out/queue/queue13-hero.out bash tools/trailer/hero-r9.sh
# Logs to out/queue/queue13-trailer.log, so tools/mvqa/watch-queue.sh sees its FAIL and STOP lines. Finished steps are skipped
# on a rerun; a failed pass is retried by tools/mvqa/watchdog.py. A loop that fails its checks leaves the hero at r8 (FAIL).
#  1. Waits for the trailer's "done" line: its live check reads out/trailer/site/r9, which this job writes into.
#  2. A worktree at origin/main (out/wt-hero9), hero.json edited, the two new plates rendered and checked for cuts.
#  3. hero.py builds the loop; the same check as queue13-trailer.sh against r8's cut lists.
#  4. Holding out/queue/deploy.lock: the hero into the films site, a staged deploy (never --force), checked live by GET md5.
#  5. HERO_REV = 'r9', hero.json and the record committed and pushed; a site deploy; the live bundle and playback checked.
# Rollback: HERO_REV = 'r8' in src/site/home/media.ts and a site deploy (r8 stays on the films site as the trailer's rollback).
set -u
SELF=$(cd "$(dirname "$0")" && pwd)/$(basename "$0")
R=/Users/intenex/code/iabied-musical; cd $R || exit 1
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
export PLATE_FRAME_TIMEOUT=1200 PLATE_PAGES=2
PY=$HOME/.venvs/iabied-align/bin/python
Q=$R/out/queue; S=$Q/queue13-hero; L=$Q/queue13-trailer.log; LOCK=out/locks/queue13-hero; LOCKD=$Q/deploy.lock
WT=$R/out/wt-hero9; REV=r9; OLD=r8; OLDQ=$Q/queue11; PORT=${PORT:-5492}; BASEURL=http://127.0.0.1:$PORT
FS=$R/out/films-site; CAP=19900; T=$R/out/trailer; SITE=$T/site/$REV
HAVE_DEPLOY=
mkdir -p $S $R/out/locks
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a $L; }
stop() { log "STOP hero job: $*"; exit 1; }

# ---- once: the lock and the watchdog (a private copy runs: bash reads a script as it runs)
if [ -z "${HERO9_INNER:-}" ]; then
  if ! mkdir $LOCK 2>/dev/null; then
    p=$(cat $LOCK/pid 2>/dev/null)
    if [ -n "$p" ] && kill -0 "$p" 2>/dev/null; then echo "hero job already running (pid $p)"; exit 1; fi
  fi
  echo $$ > $LOCK/pid
  export HERO9_INNER=1
  cp "$SELF" $S/run.sh
  exec python3 $R/tools/mvqa/watchdog.py --watch $S --watch $T --stale-min 180 --passes 6 --sleep 900 --log $L -- bash $S/run.sh
fi

own_listener() { local p; for p in $(lsof -ti tcp:$PORT -sTCP:LISTEN 2>/dev/null); do lsof -a -p $p -d cwd -Fn 2>/dev/null | grep -x "n$WT" > /dev/null && echo $p; done; }
kill_server() { local p; p=$(own_listener); [ -n "$p" ] && kill $p 2>/dev/null; return 0; }
lock_drop() { if [ -n "$HAVE_DEPLOY" ]; then rm -f $LOCKD/pid; rmdir $LOCKD 2>/dev/null; HAVE_DEPLOY=; fi; return 0; }
trap 'kill_server; lock_drop' EXIT
trap 'exit 143' TERM INT
lock_take() {
  local said= h
  [ -n "$HAVE_DEPLOY" ] && return 0
  until mkdir $LOCKD 2>/dev/null; do
    h=$(cat $LOCKD/pid 2>/dev/null)
    if [ -n "$h" ] && ! kill -0 "$h" 2>/dev/null; then rm -f $LOCKD/pid; rmdir $LOCKD 2>/dev/null; continue; fi
    [ -n "$said" ] || { log "note hero job waiting for the deploy lock (pid ${h:-?})"; said=1; }
    sleep 30; touch $S/waiting
  done
  echo $$ > $LOCKD/pid; HAVE_DEPLOY=1
}
remove_tree() {
  [ -d "$WT" ] || return 0
  rm -f $WT/node_modules $WT/public/.cache $WT/public/films $WT/assets/models $WT/ref/book $WT/ref/styles $WT/out/trailer
  cd $R; git worktree remove --force $WT 2>/dev/null && git worktree prune || log "note couldn't remove $WT (left in place)"
}
finish() { kill_server; lock_drop; remove_tree; rm -rf $R/$LOCK; exit 0; }
give_up() { log "FAIL the hero stays $OLD: $*"; finish; }

# ---- 1. the trailer first
if [ ! -f $S/wait.done ]; then
  log "ok hero job: waiting for trailer $REV to finish"
  until grep -qE '^[0-9:]+ done \(trailer' $L; do touch $S/waiting; sleep 300; done
  touch $S/wait.done; log "ok hero job: the trailer has finished"
fi

# ---- 2. the worktree, the window, the plates
wt_ready() {
  git fetch -q origin || stop "git fetch"
  if [ ! -d $WT ]; then git worktree add -q --detach $WT origin/main || stop "worktree $WT"; fi
  [ -e $WT/node_modules ] || ln -s $R/node_modules $WT/node_modules
  [ -e $WT/public/.cache ] || ln -s $R/public/.cache $WT/public/.cache
  [ -e $WT/public/films ] || ln -s $R/public/films $WT/public/films
  [ -e $WT/assets/models ] || ln -s $R/assets/models $WT/assets/models
  mkdir -p $WT/ref $WT/out $WT/.vercel
  [ -e $WT/ref/book ] || ln -s $R/ref/book $WT/ref/book
  [ -e $WT/ref/styles ] || ln -s $R/ref/styles $WT/ref/styles
  [ -e $WT/out/trailer ] || ln -s $T $WT/out/trailer
  cp $R/.vercel/project.json $WT/.vercel/project.json
  bash $R/tools/dev/cft.sh $WT
}
start_server() {
  if [ -n "$(own_listener)" ] && [ "$(curl -s -o /dev/null -w '%{http_code}' $BASEURL/studio/)" = 200 ]; then return 0; fi
  kill_server; sleep 2
  [ -z "$(lsof -ti tcp:$PORT -sTCP:LISTEN 2>/dev/null)" ] || stop "port $PORT is held by a process that isn't this job's server"
  (cd $WT && nohup npx vite --config tools/i18n/vite.norld.config.ts --port $PORT --strictPort --host 127.0.0.1 > $S/server-$PORT.log 2>&1 &)
  for t in $(seq 1 150); do [ "$(curl -s -o /dev/null -w '%{http_code}' $BASEURL/studio/)" = 200 ] && break; sleep 2; done
  [ "$(curl -s -o /dev/null -w '%{http_code}' $BASEURL/studio/)" = 200 ] && [ -n "$(own_listener)" ] || stop "no server on :$PORT ($S/server-$PORT.log)"
  log "ok hero job: server :$PORT on $WT at $(git -C $WT rev-parse --short HEAD)"
}
wt_ready
if [ ! -f $S/plates.done ]; then
  python3 - $WT/tools/trailer/hero.json $REV <<'PY'
import json, sys
p, rev = sys.argv[1:]
raw = open(p).read(); d = json.loads(raw)
d['rev'] = rev
s = next(x for x in d['shots'] if x['id'] == 'lightsout')
s['in'], s['speed'] = 126.367, 0.62
open(p, 'w').write(json.dumps(d, indent=1, ensure_ascii=False) + ('\n' if raw.endswith('\n') else ''))
PY
  start_server
  (cd $WT && $PY - $BASEURL $S/plates.txt >> $S/hero.log 2>&1 <<'PY'
import json, sys
sys.path.insert(0, 'tools/trailer')
import hero
base, out = sys.argv[1:]
spec = json.load(open('tools/trailer/hero.json'))
s = next(x for x in spec['shots'] if x['id'] == 'lightsout')
song = json.load(open('tools/trailer/edit2.json'))['songs'][s['src']]
made = [hero.plate_job(f"{song['n']:02d}", song['video'], s['in'], s['dur'], s['speed'], w, h, False) for w, h in spec['sizes'].values()]
hero.render_jobs([j for _, j in made], base, 2)
open(out, 'w').write('\n'.join(str(p) for p, _ in made) + '\n')
PY
  ) || stop "rendering the lights-out plates ($S/hero.log)"
  for p in $(cat $S/plates.txt); do  # not a while-read loop: flash.py's ffmpeg reads stdin and eats the list
    [ -s "$p" ] || stop "no plate $p"
    c=$($PY $WT/tools/trailer/flash.py "$p" < /dev/null | grep -E 'cut|FLASH')
    [ -z "$c" ] || give_up "the lights-out window still has a cut in $(basename "$p"): $(echo $c | cut -c1-120)"
  done
  touch $S/plates.done; log "ok hero job: lights-out plates at speed 0.62, no cuts"
fi

# ---- 3. the loop
if [ ! -f $S/hero.done ]; then
  start_server
  (cd $WT && nice -n 5 $PY -u tools/trailer/hero.py --base $BASEURL --pages 2) >> $S/hero.log 2>&1 || stop "hero.py ($S/hero.log)"
  ok=1
  for asp in landscape portrait; do
    [ $asp = landscape ] && wh=1920x1080 || wh=1080x1920
    M=$T/hero-$asp-$wh.mp4
    [ -s $M ] && [ -s $SITE/hero/$asp/master.m3u8 ] || { log "FAIL hero $asp: no mezzanine or HLS"; ok=0; continue; }
    $PY $WT/tools/trailer/flash.py $M | grep -E "cut|FLASH" > $S/hero-$asp-cuts.txt
    NEW=$(python3 - $S/hero-$asp-cuts.txt $OLDQ/hero-$asp-cuts.txt <<'PY'
import re, sys
t = lambda f: [float(m.group(1)) for m in (re.search(r'(?:cut|frame at)\s+([0-9.]+)', l) for l in open(f)) if m]
new = t(sys.argv[1])
try: old = t(sys.argv[2])
except OSError: old = []
print(' '.join(f'{x:.2f}' for x in new if not any(abs(x - o) < 0.25 for o in old)))
PY
)
    if [ -n "$NEW" ]; then log "FAIL hero $asp: hard cuts r8's loop doesn't have at $NEW s ($S/hero-$asp-cuts.txt)"; ok=0
    else log "ok hero $asp: no new hard cuts"; fi
  done
  if [ $ok != 1 ]; then
    mkdir -p $S/hero-rejected; rm -rf $S/hero-rejected/*; mv $SITE/hero $SITE/loop-*.mp4 $S/hero-rejected/ 2>/dev/null
    give_up "its new loop failed QA ($S/hero-rejected)"
  fi
  touch $S/hero.done; log "ok hero $REV built ($(find $SITE/hero -type f | wc -l | tr -d ' ') files + 2 loops)"
fi
kill_server

# ---- 4. the films site
if [ ! -f $S/films.done ]; then
  lock_take
  t=0; while pgrep -f "wrangler pages deploy" > /dev/null; do t=$((t + 1)); [ $t -gt 72 ] && { log "note a wrangler deploy has run for 6 h outside the lock: going on"; break; }; sleep 300; touch $S/waiting; done
  rsync -a $SITE/hero $SITE/loop-1280x720.mp4 $SITE/loop-720x1280.mp4 $FS/trailer/$REV/ || stop "copying the hero into $FS/trailer/$REV"
  NF=$(find -L $FS -type f | wc -l | tr -d ' ')
  [ "$NF" -le $CAP ] || stop "the films site holds $NF files (limit $CAP): tools/mvqa/filmroom.py first"
  (cd $R && python3 tools/mvqa/deploy-staged.py out/films-site iabied-films $S/films-staged.log 32 trailer/$REV/hero) || stop "films deploy ($S/films-staged.log)"
  log "ok hero job: films deployed ($NF files): $(tail -1 $S/films-staged.log | cut -c1-100)"
  python3 - https://iabied-films.pages.dev/trailer/$REV $SITE <<'PY' | tee -a $L
import hashlib, os, random, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
base, P = sys.argv[1:]
keys = ['hero/landscape/master.m3u8', 'hero/portrait/master.m3u8', 'hero/hero-landscape.jpg', 'hero/hero-portrait.jpg', 'loop-1280x720.mp4', 'loop-720x1280.mp4']
segs = [os.path.relpath(os.path.join(d, f), P) for d, _, fs in os.walk(P + '/hero') for f in fs if f.endswith(('.m4s', '.m3u8', '.mp4'))]
random.Random(9).shuffle(segs)
files = sorted(set(keys + segs[:30]))
def md5(path):
    with open(path, 'rb') as f: return hashlib.md5(f.read()).hexdigest()
def live(rel):
    try:
        with urllib.request.urlopen(urllib.request.Request(f'{base}/{rel}', headers={'User-Agent': 'q13-check'}), timeout=300) as r: return hashlib.md5(r.read()).hexdigest()
    except Exception as e: return type(e).__name__
left = files
for t in range(20):
    with ThreadPoolExecutor(4) as ex: got = list(ex.map(live, left))
    left = [f for f, g in zip(left, got) if g != md5(os.path.join(P, f))]
    if not left: break
    time.sleep(30)
print(f"{len(files) - len(left)} of {len(files)} hero files match byte for byte" + (f"; not: {' '.join(left[:6])}" if left else ''))
sys.exit(1 if left else 0)
PY
  [ ${PIPESTATUS[0]} = 0 ] || stop "the hero doesn't match live; the site still says $OLD"
  touch $S/films.done
fi

# ---- 5. the flip
if [ ! -f $S/commit.done ]; then
  lock_take
  sed -i '' -E "s/^export const HERO_REV = 'r[0-9a-z]+';/export const HERO_REV = '$REV';/" $WT/src/site/home/media.ts
  grep -q "HERO_REV = '$REV'" $WT/src/site/home/media.ts || stop "the HERO_REV edit didn't apply"
  python3 - $WT/docs/progress/trailer.md $REV "$OLD" "$(date -u '+%Y-%m-%d %H:%M UTC')" <<'PY'
import re, sys
p, rev, old, when = sys.argv[1:]
t = open(p).read()
t = re.sub(r" \(the hero stayed r\d+: its new loop failed QA\)", f" and hero {rev} (the hero since {when}, tools/trailer/hero-r9.sh: No. 01's lights-out take got shorter, so its window plays at speed 0.62 from 126.367)", t, count=1)
t = re.sub(r"Rollback: `TRAILER_REV = '(r\d+)'` in", lambda m: f"Rollback: `TRAILER_REV = '{m.group(1)}'`, `HERO_REV = '{old}'` in", t, count=1)
open(p, 'w').write(t)
PY
  git -C $WT commit -q -m "Hero loop $REV: No. 01's lights-out take got shorter (126.29-129.78), so the hero's window plays at speed 0.62 from 126.367 and clears both cuts" -- tools/trailer/hero.json src/site/home/media.ts docs/progress/trailer.md || stop "commit"
  git -C $WT checkout -q -- .  # cft.sh's edits, if it made any: a rebase refuses a dirty tree
  pushed=
  for t in 1 2 3 4 5 6 7 8; do
    git -C $WT push -q origin HEAD:main 2>/dev/null && { pushed=1; break; }
    sleep $((t * 15)); git -C $WT fetch -q origin; git -C $WT rebase -q origin/main || { git -C $WT rebase --abort 2>/dev/null; stop "rebasing the flip"; }
  done
  [ -n "$pushed" ] || stop "the push (the commit is in $WT)"
  log "ok hero job: pushed $(git -C $WT log --oneline -1 | cut -c1-90)"
  touch $S/commit.done
fi
if [ ! -f $S/site.done ]; then
  lock_take
  git -C $WT fetch -q origin; git -C $WT checkout -q --force --detach origin/main || stop "checkout in $WT"
  landed=
  for try in 1 2 3; do
    (cd $WT && bash render/show-release.sh site) > $S/site-$try.log 2>&1
    grep -q "SITE DEPLOYED" $S/site-$try.log && { landed=1; log "ok hero job: $(grep 'SITE DEPLOYED' $S/site-$try.log | tail -1)"; break; }
    log "note hero job: site deploy try $try didn't land ($S/site-$try.log)"; sleep 120
  done
  [ -n "$landed" ] || stop "the site deploy ($S/site-*.log); the flip is on main, a later site deploy also ships it"
  touch $S/site.done
fi
lock_drop
if [ ! -f $S/check.done ]; then
  js=$(mktemp)
  for a in $(curl -s https://iabied-musical.vercel.app/ | grep -oE '/assets/[^"]*\.js' | sort -u); do curl -s "https://iabied-musical.vercel.app$a" >> $js; done
  for a in $(grep -oE 'assets/[A-Za-z0-9_.-]*\.js' $js | sort -u); do curl -s "https://iabied-musical.vercel.app/$a" >> $js; done
  if grep -q "/$OLD\`" $js; then log "note the live bundle still names $OLD (check the hero by hand)"; else log "ok the live bundle no longer names $OLD"; fi  # the minifier writes `${t}/r8`
  rm -f $js
  if (cd $R && nice -n 5 npx tsx tools/mvqa/hlsplay.mts https://iabied-films.pages.dev/trailer/$REV/hero/landscape/master.m3u8 2,20,40 --secs 3) > $S/hlsplay.log 2>&1; then log "ok hero playback through hls.js: $(tail -1 $S/hlsplay.log | cut -c1-120)"
  else log "note the hero's hls.js check didn't pass ($S/hlsplay.log): look at the homepage"; fi
  touch $S/check.done
fi

# ---- cleanup: the windows windows.py tried and left behind, the worktree
for f in 126.130_5.33_0.67 126.133_5.33_0.67 126.367_5.33_0.67; do rm -f "$T/plates/hero_01_${f}_1920x1080_nohud.mp4" "$T/plates/hero_01_${f}_1080x1920_nohud.mp4"; done
git -C $R merge -q --ff-only origin/main 2>/dev/null || log "note the main checkout could not fast-forward to origin/main: the director's desk does that"
log "ok hero $REV live (rollback: HERO_REV = '$OLD' + a site deploy)"
finish
