#!/usr/bin/env bash
# Queue 13 (2026-11-06, sweep 8's builder mv8-trailer): trailer r9, the hero and the programme tiles, after the films land,
# with nobody watching. Record: docs/progress/trailer.md. Tracked copy: tools/trailer/queue13-trailer.sh; it runs from
# out/queue/queue13-trailer.sh (out/ isn't tracked). It runs itself under tools/mvqa/watchdog.py: a failed pass is retried
# after 15 min (12 passes), a stalled one (nothing changing for 3 h) is killed and retried, and finished steps are skipped.
#   bash out/mv7dir/detach.sh out/queue/queue13-trailer.out bash out/queue/queue13-trailer.sh
# Log out/queue/queue13-trailer.log: lines "ok", "note", "FAIL" (a part stays at r8, the rest goes on), "STOP" (the pass ends; the
# watchdog retries), ending in "done". Stop it: kill the pid in out/locks/queue13-trailer/pid. Rerun the same command to resume.
#   touch out/queue/queue13-trailer.hold   keep waiting even if the English jobs are finished (more film jobs are coming)
#   touch out/queue/queue13-trailer.go     start now, whatever the rolling queue is doing
#  0. Waits (a look every 5 min) until every English job in out/queue/rolling.txt has .done or .failed in out/queue/rolling.state,
#     twice in a row. A dead rolling daemon with jobs left for 6 h, or 60 h in all, goes on with a note: nobody may be there to fix it.
#  1. The commit: origin/main right then (it has the films' code; a film newer than its release gets a note). Merges origin/mv8-trailer
#     first if main doesn't have it. Everything below runs from a worktree at that commit (out/wt-trailer9), with out/trailer linked in.
#  2. r8's plates and shot caches move to out/trailer/archive-r8 (build2.py caches by window, never by film code; they're also the
#     baseline for what's a new cut), once.
#  3. A no-reload server on the worktree; the cards when they changed since r8.
#  4. English plates; tools/trailer/windows.py moves any shot whose new cut leaves a sliver at its edge (recorded, committed later);
#     a frozen-frame scan (a flagged plate is re-rendered, twice at most, then kept with a note); the English masters.
#  5. ja and zh-Hans: plates with ?lang (the film's words on screen in the language), their frozen-frame scan, masters.
#  6. The hero: windows.py, hero.py. A new hard cut it can't move away from keeps the hero at r8 (FAIL). The tiles: windows.py, previews.py;
#     a tile with a cut left keeps r8's copy (FAIL).
#  7. QA, judged without a person: a new one-frame flash or a shot gone black re-renders that plate once and rebuilds; three or more
#     black shots after that is a STOP (r8 stays live); anything else is a note. Findings: out/queue/queue13-trailer/qa/.
#  8. Packages into out/trailer/site/r9 (en, ja, zh-Hans; the phone cuts are trailer-1280x720.mp4 and trailer-720x1280.mp4 in each).
#  9. Holding out/queue/deploy.lock (the rolling queue's: one deploy, flip and site deploy at a time): trailer revs other than r9 and
#     the rollback r8 go to the Dropbox archive (moved, never deleted), filmroom.py if the 19,900 limit still needs it, r9 into the
#     films site, the staged wrangler deploy (never --force), every key file checked live by GET md5.
# 10. From a clean worktree at origin/main: TRAILER_REV/HERO_REV/TRAILER_LENGTH, og:image, posters, hero.json, the moved windows, the
#     record; tsc; commit, push with retries; render/show-release.sh site; the live homepage checked; a playback check through hls.js.
# 11. Cleanup: the server, the worktrees, r8's archived caches and masters (r8's packages stay on the films site), r6/r7's local copies.
# env: TEST=1 rehearses everything without leaving the Mac, at origin/mv8-trailer now, in its own worktree and folders: a 12 s test edit with a
#      deliberate sliver, en + ja, --draft, 2 hero shots, one tile, 1 render page; a fake films site, deploy lock and archive; a local
#      server for the md5 and playback checks; the commit is made in a worktree, checked and thrown away. RELEASE=0 stops after packaging.
set -u
SELF=$(cd "$(dirname "$0")" && pwd)/$(basename "$0")
R=/Users/intenex/code/iabied-musical; cd $R || exit 1
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
export PLATE_FRAME_TIMEOUT=1200
PY=$HOME/.venvs/iabied-align/bin/python
DROPOUT=$R/out  # the main checkout's out/ (films-archive)
Q=$R/out/queue; ST=$Q/rolling.state
TEST=${TEST:-0}
if [ "$TEST" = 1 ]; then
  S=$Q/queue13-test; WT=$R/out/wt-q13test; WC=$R/out/wt-q13test-commit; LOCK=out/locks/queue13-test; L=$S/queue13-test.log
  REV=r9test; NAME=q13test; EDIT=$S/edit-test.json; LANGS="en ja"; DRAFT=--draft; MS=-draft; PAGES=1; NEED=20; PORT=${PORT:-5493}
  FS=$S/fake-films-site; ARCH=$S/fake-archive; LOCKD=$S/fake-deploy.lock; AR=$R/out/trailer/plates; ARP=$AR
else
  S=$Q/queue13-trailer; WT=$R/out/wt-trailer9; WC=$R/out/wt-trailer9-commit; LOCK=out/locks/queue13-trailer; L=$Q/queue13-trailer.log
  REV=r9; NAME=trailer9; EDIT=tools/trailer/edit5.json; LANGS="en ja zh-Hans"; DRAFT=; MS=; PAGES=3; NEED=70; PORT=${PORT:-5491}
  FS=$R/out/films-site; ARCH=$DROPOUT/films-archive; LOCKD=$Q/deploy.lock; AR=$R/out/trailer/archive-r8; ARP=$AR/plates
fi
BASEURL=http://127.0.0.1:$PORT; T=$WT/out/trailer; CAP=19900; OLD_NAME=trailer8; OLDQ=$Q/queue11
export PLATE_PAGES=$PAGES
HAVE_DEPLOY=
mkdir -p $S $R/out/locks
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a $L; }
stop() { log "STOP $*"; exit 1; }

# ---- once: the lock and the watchdog (a private copy runs: bash reads a script as it runs)
if [ -z "${Q13_INNER:-}" ]; then
  if ! mkdir $LOCK 2>/dev/null; then
    p=$(cat $LOCK/pid 2>/dev/null)
    if [ -n "$p" ] && kill -0 "$p" 2>/dev/null; then echo "queue13 already running (pid $p)"; exit 1; fi
  fi
  echo $$ > $LOCK/pid
  export Q13_INNER=1
  cp "$SELF" $S/queue13.run.sh
  exec python3 $R/tools/mvqa/watchdog.py --watch $S --watch $R/out/trailer --watch $WT/out --stale-min ${STALE_MIN:-180} --passes ${PASSES:-12} --sleep ${PASS_SLEEP:-900} --log $L -- bash $S/queue13.run.sh
fi
log "queue13 pass start$([ "$TEST" = 1 ] && echo ' (TEST: nothing leaves the Mac)')"

own_listener() { local p; for p in $(lsof -ti tcp:$PORT -sTCP:LISTEN 2>/dev/null); do lsof -a -p $p -d cwd -Fn 2>/dev/null | grep -x "n$WT" > /dev/null && echo $p; done; }
kill_server() { local p; p=$(own_listener); [ -n "$p" ] && kill $p 2>/dev/null; return 0; }
lock_drop() { if [ -n "$HAVE_DEPLOY" ]; then rm -f $LOCKD/pid; rmdir $LOCKD 2>/dev/null; HAVE_DEPLOY=; fi; return 0; }
trap 'kill_server; lock_drop' EXIT
trap 'exit 143' TERM INT
lang_sfx() { [ "$1" = en ] && echo "" || echo "-$1"; }
master() { echo $T/$NAME$(lang_sfx $1)-$2$MS.mp4; }  # $1 lang, $2 WxH

# ---- 0. wait for the English film jobs
en_left() {  # the English jobs in rolling.txt without a .done or .failed
  local n=0 nn sha rest langs
  while read -r nn sha rest; do
    n=$((n + 1))
    case "$nn" in ''|\#*) continue;; esac
    langs=${rest:-en}
    case " $langs " in *" en "*) [ -f $ST/$n-en.done ] || [ -f $ST/$n-en.failed ] || echo "$nn@$n";; esac
  done < ${ROLLING_TXT:-$Q/rolling.txt}
}
if [ "$TEST" = 1 ]; then
  log "note (test) English jobs still open now: $(en_left | wc -l | tr -d ' ') (the real run waits for 0)"
elif [ ! -f $S/wait.done ]; then
  log "ok waiting for the English film jobs in out/queue/rolling.txt ($(en_left | wc -l | tr -d ' ') open), a look every 5 min"
  quiet=0; down=0; t=0; said=
  while :; do
    touch $S/waiting
    [ -f $Q/queue13-trailer.go ] && { log "note queue13-trailer.go: starting now"; break; }
    left=$(en_left)
    if [ -z "$left" ]; then
      if [ -f $Q/queue13-trailer.hold ]; then [ -n "$said" ] || { log "note queue13-trailer.hold: the jobs are done but holding"; said=1; }
      else quiet=$((quiet + 1)); [ $quiet -ge 2 ] && break; fi
    else
      quiet=0
      if p=$(cat $Q/rolling.pid 2>/dev/null) && [ -n "$p" ] && kill -0 "$p" 2>/dev/null; then down=0; else
        down=$((down + 1))
        [ $down = 6 ] && log "note the rolling daemon has been down for 30 min with jobs left: $(echo $left | tr '\n' ' ')"
        [ $down -ge 72 ] && { log "note the rolling daemon has been down for 6 h with jobs left ($(echo $left | tr '\n' ' ')): going on from main"; break; }
      fi
    fi
    t=$((t + 1)); [ $t -ge 720 ] && { log "note 60 h waiting, jobs left: $(echo $left | tr '\n' ' '): going on from main"; break; }
    sleep 300
  done
  n=0; while read -r nn sha rest; do n=$((n + 1)); [ -f $ST/$n-en.failed ] && log "note English job $n (No. $nn at ${sha:0:8}) failed: its film stays at its previous release, the trailer shows main's code"; done < $Q/rolling.txt
  touch $S/wait.done; log "ok the English film jobs have ended"
fi

# ---- 1. the commit
wc_ready() {  # a clean worktree at origin/main, ready for a commit and a site deploy (as patchrelease.sh's flip)
  git fetch -q origin || return 1
  if [ ! -d $WC ]; then git worktree add -q --detach $WC origin/main || return 1; else git -C $WC checkout -q --force --detach origin/main || return 1; fi
  [ -e $WC/node_modules ] || ln -s $R/node_modules $WC/node_modules
  [ -e $WC/public/films ] || ln -s $R/public/films $WC/public/films
  mkdir -p $WC/.vercel; cp $R/.vercel/project.json $WC/.vercel/project.json
}
wc_push() {
  local t
  for t in 1 2 3 4 5 6 7 8; do
    git -C $WC push -q origin HEAD:main 2>/dev/null && break
    sleep $((t * 15)); git -C $WC fetch -q origin; git -C $WC rebase -q origin/main || { git -C $WC rebase --abort 2>/dev/null; return 1; }
  done
  git -C $WC fetch -q origin; git -C $WC merge-base --is-ancestor HEAD origin/main
}
if [ ! -s $S/sha.txt ]; then
  git fetch -q origin || stop "git fetch"
  if [ "$TEST" != 1 ] && git rev-parse -q --verify origin/mv8-trailer > /dev/null && ! git merge-base --is-ancestor origin/mv8-trailer origin/main; then
    log "note main doesn't have origin/mv8-trailer yet: merging it"
    wc_ready || stop "the commit worktree"
    git -C $WC merge -q --no-edit origin/mv8-trailer || { git -C $WC merge --abort; stop "merging origin/mv8-trailer into main has conflicts"; }
    wc_push || stop "pushing the merge of mv8-trailer"
    git fetch -q origin
  fi
  git rev-parse $([ "$TEST" = 1 ] && echo origin/mv8-trailer || echo origin/main) > $S/sha.tmp && mv $S/sha.tmp $S/sha.txt
fi
SHA=$(cat $S/sha.txt)
git cat-file -e "$SHA^{commit}" 2>/dev/null || stop "no commit $SHA"
FREE=$(df -g $R | awk 'NR==2 {print $4}')
[ "$FREE" -ge $NEED ] || stop "only $FREE GB free (needs $NEED GB: three languages of plates, shot caches, masters and packages)"
if [ "$TEST" != 1 ]; then
  [ -s $S/live-before.txt ] || git show $SHA:src/site/home/media.ts | sed -nE "s/^export const (TRAILER|HERO)_REV = '(r[0-9]+)';.*/\2/p" | tr '\n' ' ' > $S/live-before.txt
  read -r OLD_T OLD_H < $S/live-before.txt
  log "ok commit ${SHA:0:9}; live before: trailer $OLD_T, hero $OLD_H; building $REV in: $LANGS"
  lastjob=$(awk '$1 !~ /^#/ && NF >= 2 && (NF == 2 || / en( |$)/) {s=$2} END{print s}' $Q/rolling.txt)
  if [ -n "$lastjob" ] && ! git diff --quiet $lastjob $SHA -- src/cinema studio src/videos 2>/dev/null; then
    log "note main has film code newer than the last English job (${lastjob:0:9}): the trailer shows main's, $(git diff --name-only $lastjob $SHA -- src/cinema studio src/videos | wc -l | tr -d ' ') files"
  fi
else OLD_T=r8; OLD_H=r8; log "ok (test) commit ${SHA:0:9}; building $REV in: $LANGS"; fi

# ---- 2. r8's caches out of the way (moved; the baseline for new cuts)
if [ "$TEST" != 1 ] && [ ! -f $AR/.done ]; then
  mkdir -p $AR/plates $AR/shots
  np=$(find $R/out/trailer/plates -maxdepth 1 -name '*.mp4' | wc -l | tr -d ' '); ns=$(find $R/out/trailer/shots -maxdepth 1 -name '*.mov' | wc -l | tr -d ' ')
  find $R/out/trailer/plates -maxdepth 1 -name '*.mp4' -exec mv -n {} $AR/plates/ \;
  find $R/out/trailer/shots -maxdepth 1 -name '*.mov' -exec mv -n {} $AR/shots/ \;
  [ -z "$(find $R/out/trailer/plates -maxdepth 1 -name '*.mp4' -print -quit)" ] || stop "a plate could not be moved to $AR (a copy already there?)"
  touch $AR/.done; log "ok moved $np plates and $ns shot caches to $AR"
fi

# ---- 3. the worktree and its server
wt_ready() {
  if [ ! -d $WT ]; then git worktree add -q --detach $WT $SHA || stop "worktree $WT"
  elif [ "$(git -C $WT rev-parse HEAD)" != "$SHA" ]; then git -C $WT checkout -q -f --detach $SHA || stop "checkout in $WT"; fi
  [ -e $WT/node_modules ] || ln -s $R/node_modules $WT/node_modules
  [ -e $WT/public/.cache ] || ln -s $R/public/.cache $WT/public/.cache
  [ -e $WT/assets/models ] || ln -s $R/assets/models $WT/assets/models
  mkdir -p $WT/ref $WT/out; [ -e $WT/ref/book ] || ln -s $R/ref/book $WT/ref/book; [ -e $WT/ref/styles ] || ln -s $R/ref/styles $WT/ref/styles
  if [ "$TEST" = 1 ]; then  # the test's output stays in its own tree
    mkdir -p $T; for d in score sfx vo-iso; do [ -e $T/$d ] || ln -s $R/out/trailer/$d $T/$d; done
  else [ -e $T ] || ln -s $R/out/trailer $T; fi
  [ -s $S/fixes.json ] && (cd $WT && $PY tools/trailer/windows.py apply $S/fixes.json $WT > /dev/null)
  bash tools/dev/cft.sh $WT
}
start_server() {
  if [ -n "$(own_listener)" ] && [ "$(curl -s -o /dev/null -w '%{http_code}' $BASEURL/studio/)" = 200 ]; then return 0; fi
  kill_server; sleep 2
  [ -z "$(lsof -ti tcp:$PORT -sTCP:LISTEN 2>/dev/null)" ] || stop "port $PORT is held by a process that isn't this queue's server"
  (cd $WT && nohup npx vite --config tools/i18n/vite.norld.config.ts --port $PORT --strictPort --host 127.0.0.1 > $S/norld-$PORT.log 2>&1 &)
  for t in $(seq 1 150); do [ "$(curl -s -o /dev/null -w '%{http_code}' $BASEURL/studio/)" = 200 ] && break; sleep 2; done
  [ "$(curl -s -o /dev/null -w '%{http_code}' $BASEURL/studio/)" = 200 ] && [ -n "$(own_listener)" ] || stop "no server on :$PORT ($S/norld-$PORT.log)"
  log "ok server :$PORT on $WT at $(git -C $WT rev-parse --short HEAD)"
}
wt_ready
cd $WT || stop "cd $WT"

if [ "$TEST" = 1 ] && [ ! -s $EDIT ]; then  # c-yes, a deliberate sliver (the film cuts 0.1 s into c-sliver), a sync shot, the title card, the end card
  python3 - $EDIT <<'PY'
import json, sys
e = json.load(open('tools/trailer/edit5.json'))
seg = next(s for s in e['spine'] if s['id'] == 'song')
e['spine'] = [{**seg, 'from': 206.001, 'to': 218.0}]
by = {s['id']: s for s in e['shots']}
e['shots'] = [by['c-yes'], {'id': 'c-sliver', 'src': 'quiz', 'in': 13.5, 'beats': 2}, {'id': 'n-call', 'sync': True, 'untilSrc': 209.994},
              {'id': 'n-title', 'card': 'q13-c-title'}, by['n-end']]
e['vo'] = []
e['sfx'] = [x for x in e['sfx'] if x['at'].get('shot') in ('n-title',)]
e['overlays'] = [{**o, 'card': 'q13-' + o['card']} for o in e['overlays'] if o['at'].get('shot') == 'n-end']
e['cards'] = [{**c, 'id': 'q13-' + c['id']} for c in e['cards'] if c['id'] in ('c-title', 'c-end')]
json.dump(e, open(sys.argv[1], 'w'), indent=1, ensure_ascii=False)
PY
fi

cards_need() {  # $1 lang: exit 0 when the edit's cards must be rendered (one is missing, or they changed since r8)
  python3 - $EDIT "$(lang_sfx $1)" $T/cards "$TEST" <<'PY'
import json, os, subprocess, sys
e = json.load(open(sys.argv[1])); sfx = sys.argv[2]; d = sys.argv[3]
for c in e['cards']:
    for a in ('landscape', 'portrait'):
        if not os.path.exists(f"{d}/{c['id']}-{a}{sfx}.mov"): sys.exit(0)
if sys.argv[4] == '1': sys.exit(1)
R8 = '7e3bce6c4'  # main when r8 went live
if subprocess.run(['git', 'diff', '--quiet', R8, 'HEAD', '--', 'tools/trailer/cards.html', 'tools/trailer/cards.ts']).returncode: sys.exit(0)
old = json.loads(subprocess.run(['git', 'show', f'{R8}:tools/trailer/edit5.json'], capture_output=True, text=True).stdout)
sys.exit(0 if old['cards'] != e['cards'] else 1)
PY
}
for Lg in $LANGS; do
  [ -f $S/cards-$Lg.done ] && continue
  if cards_need $Lg; then
    nice -n 5 npx tsx tools/trailer/cards.ts --edit $EDIT $([ $Lg = en ] || echo "--lang $Lg") > $S/cards-$Lg.log 2>&1 || stop "cards $Lg ($S/cards-$Lg.log)"
    log "ok cards $Lg rendered"
  else log "ok cards $Lg unchanged since r8"; fi
  touch $S/cards-$Lg.done
done

# ---- 4 + 5. plates, windows, the frozen-frame scan, masters
refs() {  # $1 lang: "<plate path>\t<shot id>\t<aspect>" for every film plate of the edit
  $PY - "$EDIT" "$1" <<'PY'
import sys
from pathlib import Path
sys.path.insert(0, 'tools/trailer')
import build2
ed = build2.Edit2(Path(sys.argv[1]), sys.argv[2])
for s in ed.shots:
    if 'src' not in s or 'card' in s or 'black' in s: continue
    for asp in ('landscape', 'portrait'):
        p, _ = ed.plate_path(ed.view(s, asp), asp)
        print(f"{p}\t{s['id']}\t{asp}")
PY
}
plates() {  # $1 lang: every missing plate
  start_server
  nice -n 5 $PY -u tools/trailer/build2.py --edit $EDIT --name $NAME --aspect both --base $BASEURL --lang $1 --plates-only >> $S/build-$1.log 2>&1 || stop "plates $1 ($S/build-$1.log)"
}
stale_pass() {  # $1 lang: frozen frames (a grab that read the previous frame). The same frames in both aspects are the film's own hold.
  local Lg=$1 M=$S/stale-$Lg.done round
  [ -f $M ] && return 0
  mkdir -p $S/stale-$Lg
  for round in 1 2 3; do
    refs $Lg > $S/refs-$Lg.tsv || stop "listing the plates ($Lg)"
    cut -f1 $S/refs-$Lg.tsv | sort -u | xargs nice -n 10 $PY tools/dev/stale-scan.py > $S/stale-$Lg-$round.jsonl || stop "the frozen-frame scan ($Lg)"
    $PY - $S/stale-$Lg-$round.jsonl $S/refs-$Lg.tsv > $S/stale-$Lg-redo.txt <<'PY'
import collections, json, sys
st = {d['file']: d['stale'] for d in map(json.loads, open(sys.argv[1]))}
by = collections.defaultdict(dict)
for l in open(sys.argv[2]):
    p, sid, asp = l.rstrip('\n').split('\t'); by[sid][asp] = p.split('/')[-1]
redo = set()
for sid, d in by.items():
    for asp, f in d.items():
        if st.get(f) and not any(st.get(g) == st[f] for a, g in d.items() if a != asp): redo.add(f)
print(' '.join(sorted(redo)))
PY
    FL=$(cat $S/stale-$Lg-redo.txt)
    if [ -z "$FL" ]; then log "ok frozen-frame scan $Lg, round $round: clean ($(wc -l < $S/stale-$Lg-$round.jsonl | tr -d ' ') plates)"; break; fi
    if [ $round = 3 ]; then log "note frozen frames $Lg: still flagged after two re-renders, so the film's own holds or a one-frame pause, kept: $FL"; break; fi
    log "note frozen frames $Lg, round $round: re-rendering $(echo $FL | wc -w | tr -d ' ') plates ($FL)"
    for f in $FL; do mv -f $T/plates/$f $S/stale-$Lg/; done
    plates $Lg
  done
  touch $M
}
expected() { python3 -c "import json,sys; d=json.load(open(sys.argv[1])); print(max(s['start'] + s['dur'] for s in d['shots']))" $T/$NAME-timeline.json 2>/dev/null || echo 0; }
dur_ok() { local d; [ -s "$1" ] || return 1; d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$1" 2>/dev/null)
  python3 -c "import sys; sys.exit(0 if abs(float('${d:-0}') - float('$(expected)')) < 0.1 else 1)"; }
built() { dur_ok $(master $1 1920x1080) && dur_ok $(master $1 1080x1920); }
build() {
  if built $1; then log "ok built $1 (already)"; return 0; fi
  start_server
  local v=$(ls $T/vo-iso 2>/dev/null | wc -l | tr -d ' ')
  nice -n 5 $PY -u tools/trailer/build2.py --edit $EDIT --name $NAME --aspect both --base $BASEURL --lang $1 $DRAFT >> $S/build-$1.log 2>&1 || stop "build $1 ($S/build-$1.log)"
  built $1 || stop "build $1: a master doesn't run the timeline's $(expected) s"
  [ "$(ls $T/vo-iso 2>/dev/null | wc -l | tr -d ' ')" = "$v" ] || log "note build $1 made new voice-isolation clips (ElevenLabs): a narration line's timing changed"
  log "ok built $1 ($(expected) s)"
}
if [ ! -f $S/windows-edit.done ]; then
  start_server
  nice -n 5 $PY -u tools/trailer/windows.py edit --edit $EDIT --base $BASEURL --baseline $ARP --fixes $S/fixes.json --log $L >> $S/build-en.log 2>&1 || stop "windows edit ($S/build-en.log)"
  touch $S/windows-edit.done
fi
for Lg in $LANGS; do
  [ $Lg = en ] || plates $Lg
  stale_pass $Lg
  build $Lg
  if [ $Lg != en ] && [ ! -f $S/lang-check-$Lg.done ]; then  # the point of ?lang: the plates hold the language's words
    $PY - $Lg <<PY | tee -a $L
import subprocess, sys
import numpy as np
from pathlib import Path
lg = sys.argv[1]
def frame(p):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '1', '-i', str(p), '-frames:v', '1', '-vf', 'scale=192:108,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    return np.frombuffer(r, np.uint8).astype(np.float32)
rows = [l.rstrip('\n').split('\t') for l in open('$S/refs-' + lg + '.tsv')]
n = same = 0; words = []
for p, sid, asp in rows:
    if asp != 'landscape': continue
    a, b = frame(p), frame(p.replace(f'_{lg}.mp4', '.mp4'))
    if a.size == 0 or a.size != b.size: continue
    n += 1
    if np.abs(a - b).max() > 40: words.append(sid)
print(f"{'ok' if words else 'FAIL'} {lg} plates: {len(words)} of {n} landscape shots differ from English at +1 s ({' '.join(words[:12])}{' ...' if len(words) > 12 else ''})")
PY
    touch $S/lang-check-$Lg.done
  fi
done

# ---- 6. the hero and the tiles
SITE=$T/site/$REV
mkdir -p $SITE/previews
sed -i '' -E "s/\"rev\": *\"r[0-9a-z]+\"/\"rev\": \"$REV\"/" $WT/tools/trailer/hero.json
if [ "$TEST" = 1 ] && ! grep -q '"dur": 2.0' $WT/tools/trailer/hero.json; then
  python3 - $WT/tools/trailer/hero.json <<'PY'
import json, sys
h = json.load(open(sys.argv[1]))
h['shots'] = [dict(s, dur=2.0) for s in h['shots'] if s['id'] in ('marquee', 'moon')]
json.dump(h, open(sys.argv[1], 'w'), indent=1)
PY
fi
left_in() { python3 - $S/fixes.json $1 <<'PY'
import json, os, sys
d = json.load(open(sys.argv[1])) if os.path.exists(sys.argv[1]) else {'left': []}
print(' '.join(sorted({x['id'] for x in d['left'] if x['kind'] == sys.argv[2]})))
PY
}
if [ ! -f $S/hero.done ]; then
  start_server
  : > $S/hero-ship.txt
  nice -n 5 $PY -u tools/trailer/windows.py hero --base $BASEURL --baseline $ARP --fixes $S/fixes.json --log $L --pages $PAGES >> $S/hero.log 2>&1 || stop "windows hero ($S/hero.log)"
  HL=$(left_in hero)
  if [ -n "$HL" ]; then log "FAIL the hero stays $OLD_H: new hard cuts windows.py can't clear in $HL"
  else
    nice -n 5 $PY -u tools/trailer/hero.py --base $BASEURL --pages $PAGES >> $S/hero.log 2>&1 || stop "hero.py ($S/hero.log)"
    ok=1
    for asp in landscape portrait; do
      [ $asp = landscape ] && wh=1920x1080 || wh=1080x1920
      M=$T/hero-$asp-$wh.mp4
      [ -s $M ] && [ -s $SITE/hero/$asp/master.m3u8 ] || { log "FAIL hero $asp: no mezzanine or HLS"; ok=0; continue; }
      $PY tools/trailer/flash.py $M | grep -E "cut|FLASH" > $S/hero-$asp-cuts.txt
      NEW=$(python3 - $S/hero-$asp-cuts.txt $OLDQ/hero-$asp-cuts.txt <<'PY'
import re, sys
t = lambda f: [float(m.group(1)) for m in (re.search(r'(?:cut|frame at)\s+([0-9.]+)', l) for l in open(f)) if m]
new = t(sys.argv[1])
try: old = t(sys.argv[2])
except OSError: old = []
print(' '.join(f'{x:.2f}' for x in new if not any(abs(x - o) < 0.25 for o in old)))
PY
)
      if [ "$TEST" = 1 ]; then log "ok (test) hero $asp: $(wc -l < $S/hero-$asp-cuts.txt | tr -d ' ') cut lines (a test loop has no baseline)"
      elif [ -n "$NEW" ]; then log "FAIL hero $asp: hard cuts r8's loop doesn't have at $NEW s ($S/hero-$asp-cuts.txt)"; ok=0
      else log "ok hero $asp: no new hard cuts"; fi
    done
    if [ $ok = 1 ]; then echo hero > $S/hero-ship.txt; log "ok hero $REV ($(find $SITE/hero -type f | wc -l | tr -d ' ') files + 2 loops)"
    else
      log "FAIL the hero stays $OLD_H (its new loop failed QA)"
      mkdir -p $S/hero-rejected; rm -rf $S/hero-rejected/*; mv $SITE/hero $SITE/loop-*.mp4 $S/hero-rejected/ 2>/dev/null
    fi
  fi
  touch $S/hero.done
fi
if [ ! -f $S/tiles.done ]; then
  start_server
  [ "$TEST" = 1 ] && ONLY="could-a-superintelligence-do-that" || ONLY=
  nice -n 5 $PY -u tools/trailer/windows.py tiles --base $BASEURL --baseline $ARP --fixes $S/fixes.json --log $L --pages $PAGES $([ -n "$ONLY" ] && echo "--only $ONLY") >> $S/tiles.log 2>&1 || stop "windows tiles ($S/tiles.log)"
  TL=$(left_in tiles)
  IDS=$([ -n "$ONLY" ] && echo $ONLY || python3 -c "import json; print(' '.join(json.load(open('tools/trailer/previews.json'))))")
  nice -n 5 $PY -u tools/trailer/previews.py $IDS --base $BASEURL >> $S/tiles.log 2>&1 || stop "previews.py ($S/tiles.log)"
  nt=0; nk=0; OLDP=$R/out/films-site/trailer/$OLD_T/previews
  for i in $IDS; do
    if ! echo " $TL " | grep -q " $i " && [ -s $SITE/previews/$i.mp4 ] && [ -s $SITE/previews/$i-sm.mp4 ] && [ -z "$($PY tools/trailer/flash.py $SITE/previews/$i.mp4 | grep -E 'cut|FLASH')" ]; then nt=$((nt + 1))
    else
      log "FAIL tile $i: a hard cut (or no file); $OLD_T's tile kept"
      for f in $i.mp4 $i.jpg $i-sm.mp4 $i-sm.jpg; do cp -p $OLDP/$f $SITE/previews/$f || stop "copying $OLD_T's tile $i"; done
      nk=$((nk + 1))
    fi
  done
  log "ok tiles: $nt new, $nk from $OLD_T ($(ls $SITE/previews | wc -l | tr -d ' ') files)"
  touch $S/tiles.done
fi
HERO_NEW=$(grep -qx hero $S/hero-ship.txt 2>/dev/null && echo 1 || echo 0)

# ---- 7. QA, judged without a person
qa_measure() {
  mkdir -p $S/qa
  local Lg sfx a
  for Lg in $LANGS; do
    sfx=$(lang_sfx $Lg)
    for a in 1920x1080 1080x1920; do
      nice -n 10 $PY tools/trailer/flash.py $(master $Lg $a) $T/$NAME-timeline.json | grep -E "INSIDE|FLASH" | grep -v "after 0.03s" > $S/qa/$NAME$sfx-$a-cuts.txt
      nice -n 10 ffmpeg -v info -i $(master $Lg $a) -vf "blackdetect=d=0.06:pix_th=0.06" -an -f null - 2>&1 | grep -o "black_start:[0-9.]* black_end:[0-9.]*" > $S/qa/$NAME$sfx-$a-black.txt
    done
  done
  nice -n 10 $PY -I tools/trailer/audit.py $NAME > $S/qa/$NAME-audit.txt 2>&1 || log "note audit.py failed ($S/qa/$NAME-audit.txt)"
}
qa_judge() {  # prints findings; writes $S/qa/heal.tsv (lang, aspect, shot) and $S/qa/black.txt; exit 1 on the blocking count
  $PY - $S/qa $NAME $OLD_NAME "$LANGS" $OLDQ/qa $T/$NAME-timeline.json <<'PY'
import json, re, sys
Q, N, OB, langs, OQ, TL = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4].split(), sys.argv[5], sys.argv[6]
shots = json.load(open(TL))['shots']
dur = {s['id']: s['dur'] for s in shots}
def cuts(f):
    out, fl = {}, {}
    try:
        for l in open(f):
            m = re.search(r'INSIDE\s+(\S+)\+([0-9.]+)', l)
            if m: out.setdefault(m.group(1), []).append(float(m.group(2)))
            m = re.search(r'FLASH frame at\s+([0-9.]+)\s+\((\S+)\+([0-9.]+)\)', l)
            if m: fl.setdefault(m.group(2), []).append(float(m.group(3)))
    except OSError: pass
    return out, fl
def blacks(f, tl):
    runs = []
    try:
        for l in open(f):
            m = re.search(r'black_start:([0-9.]+) black_end:([0-9.]+)', l)
            if m: runs.append((float(m.group(1)), float(m.group(2))))
    except OSError: pass
    out = set()
    for s in tl:
        cover = sum(max(0, min(b, s['start'] + s['dur']) - max(a, s['start'])) for a, b in runs)
        if cover >= 0.5 * s['dur']: out.add(s['id'])
    return out, len(runs)
heal, blk = set(), set()
for lg in langs:
    sfx = '' if lg == 'en' else f'-{lg}'
    for a, asp in (('1920x1080', 'landscape'), ('1080x1920', 'portrait')):
        new, fl = cuts(f'{Q}/{N}{sfx}-{a}-cuts.txt')
        old, ofl = cuts(f'{OQ}/{OB}{sfx}-{a}-cuts.txt')
        nn = 0
        for sid, offs in new.items():
            for o in offs:
                if any(abs(o - p) < 0.1 for p in old.get(sid, [])): continue
                nn += 1
                edge = min(o, dur[sid] - o)
                if edge < 0.25: print(f'note {lg} {a}: a cut {o:.2f} s into {sid}, {edge:.2f} s from its edge')
        for sid, offs in fl.items():
            for o in offs:
                if any(abs(o - p) < 0.1 for p in ofl.get(sid, [])): continue
                print(f'note {lg} {a}: a one-frame flash {o:.2f} s into {sid}')
                heal.add((lg, asp, sid))
        bn, nb = blacks(f'{Q}/{N}{sfx}-{a}-black.txt', shots)
        bo, _ = blacks(f'{OQ}/{OB}{sfx}-{a}-black.txt', shots)
        for sid in sorted(bn - bo):
            print(f'note {lg} {a}: {sid} is mostly black, r8 was not')
            heal.add((lg, asp, sid)); blk.add(sid)
        print(f'ok qa {lg} {a}: {sum(map(len, new.values()))} inside-shot cuts ({nn} not in {OB}), {nb} black runs')
def audit(f):
    try: t = open(f).read()
    except OSError: return 0, None
    pk = re.search(r'^peak (\S+) dBFS', t, re.M)
    return t.count('<-- check'), float(pk.group(1)) if pk else None
c9, p9 = audit(f'{Q}/{N}-audit.txt'); c8, p8 = audit(f'{OQ}/{OB}-audit.txt')
print(f'{"ok" if p9 is not None and p9 <= -0.5 else "note"} qa audit: peak {p9} dBFS ({OB} {p8}), {c9} click flags ({OB} {c8})')
open(f'{Q}/heal.tsv', 'w').write(''.join('\t'.join(x) + '\n' for x in sorted(heal)))
open(f'{Q}/black.txt', 'w').write(' '.join(sorted(blk)))
PY
}
if [ ! -f $S/qa.done ]; then
  qa_measure
  qa_judge | tee -a $L
  if [ -s $S/qa/heal.tsv ] && [ ! -f $S/healed ]; then
    log "note QA: re-rendering $(wc -l < $S/qa/heal.tsv | tr -d ' ') plates once ($(cut -f3 $S/qa/heal.tsv | sort -u | tr '\n' ' '))"
    mkdir -p $S/heal
    while IFS=$'\t' read -r Lg asp sid; do
      refs $Lg | awk -F'\t' -v s="$sid" -v a="$asp" '$2==s && $3==a {print $1}' | while read -r p; do [ -f "$p" ] && mv -f "$p" $S/heal/; done
      rm -f $T/shots/$sid-$asp-*.mov
      [ $asp = landscape ] && a=1920x1080 || a=1080x1920
      rm -f $(master $Lg $a)
    done < $S/qa/heal.tsv
    touch $S/healed
    for Lg in $LANGS; do build $Lg; done
    qa_measure
    qa_judge | tee -a $L
    if [ -s $S/qa/heal.tsv ]; then log "note QA: what's still flagged reproduces on a fresh render, so it's the film's own; shipping it ($(cut -f3 $S/qa/heal.tsv | sort -u | tr '\n' ' '))"; fi
  fi
  NB=$(wc -w < $S/qa/black.txt | tr -d ' ')
  [ "${NB:-0}" -lt 3 ] || stop "QA: $NB shots are mostly black ($(cat $S/qa/black.txt)): something is wrong with the plates; r8 stays live. After a look: touch $S/qa.done and rerun"
  touch $S/qa.done; log "ok QA"
fi

# ---- 8. packages
for Lg in $LANGS; do
  sfx=$(lang_sfx $Lg); M=$S/package-$Lg.done
  if [ -f $M ] && [ $M -nt $(master $Lg 1920x1080) ] && [ $M -nt $(master $Lg 1080x1920) ]; then log "ok packaged $Lg (already)"; continue; fi
  if [ -n "$MS" ]; then for a in 1920x1080 1080x1920; do ln -f $(master $Lg $a) $T/$NAME$sfx-$a.mp4; done; fi  # draft masters under the names the packager reads
  nice -n 10 bash tools/trailer/package_trailer.sh $NAME $REV $Lg > $S/package-$Lg.log 2>&1 || stop "package $Lg ($S/package-$Lg.log)"
  touch $M; log "ok packaged $Lg"
done
P=$T/site/$REV
for Lg in $LANGS; do sfx=$([ $Lg = en ] && echo "" || echo "/$Lg")
  for f in landscape/master.m3u8 portrait/master.m3u8 trailer-1280x720.mp4 trailer-720x1280.mp4 trailer-1920x1080.jpg trailer-1080x1920.jpg; do
    [ -s $P$sfx/$f ] || stop "$P$sfx/$f is missing"; done
  for f in trailer-1280x720.mp4 trailer-720x1280.mp4; do [ "$(stat -f %z $P$sfx/$f)" -lt 30000000 ] || log "note $P$sfx/$f is over 30 MB (a phone cut)"; done
done
[ -s $P/og-1200x630.jpg ] || stop "$P/og-1200x630.jpg is missing"
[ -s $P/previews/easy-call.mp4 ] || [ "$TEST" = 1 ] || stop "$P/previews is incomplete"
[ -z "$(find $P -type f -size +24M)" ] || stop "a file in $P is over 24 MB (Cloudflare caps 25 MiB): $(find $P -type f -size +24M | head -3)"
NP=$(find $P -type f | wc -l | tr -d ' ')
log "ok ALL PACKAGED $P: $NP files ($(du -sh $P/ | cut -f1)); hero $([ $HERO_NEW = 1 ] && echo $REV || echo "stays $OLD_H")"
[ "${RELEASE:-1}" = 1 ] || { kill_server; log "RELEASE=0: stopped after packaging"; rm -rf $R/$LOCK; exit 0; }
kill_server  # the films are done with

# ---- 9. the films site, holding the rolling queue's deploy lock
lock_take() {
  local said= h
  until mkdir $LOCKD 2>/dev/null; do
    h=$(cat $LOCKD/pid 2>/dev/null)
    if [ -n "$h" ] && ! kill -0 "$h" 2>/dev/null; then rm -f $LOCKD/pid; rmdir $LOCKD 2>/dev/null; continue; fi
    [ -n "$said" ] || { log "note waiting for the deploy lock (pid ${h:-?})"; said=1; }
    sleep 30; touch $S/waiting
  done
  echo $$ > $LOCKD/pid; HAVE_DEPLOY=1
}
archive_trailers() {  # trailer revs that are neither new nor the rollback -> the Dropbox archive (moved)
  local keep="$1" r
  for r in $(ls $FS/trailer); do
    echo " $keep " | grep -q " $r " && continue
    if [ -d $ARCH/trailer/$r ]; then log "note $ARCH/trailer/$r exists: $r left in place"; continue; fi
    mkdir -p $ARCH/trailer && mv $FS/trailer/$r $ARCH/trailer/$r && log "ok archived trailer/$r" || stop "archiving trailer/$r"
  done
}
live_check() {  # $1 base URL: every key file, and a sample of segments, byte-compared by GET md5 (a HEAD over HTTP/2 has no length on Pages)
  $PY - "$1" "$P" "$LANGS" $HERO_NEW <<'PY'
import hashlib, os, random, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
base, P, langs, hero = sys.argv[1], sys.argv[2], sys.argv[3].split(), sys.argv[4] == '1'
files = ['og-1200x630.jpg']
for lg in langs:
    d = '' if lg == 'en' else lg + '/'
    files += [d + f for f in ('landscape/master.m3u8', 'portrait/master.m3u8', 'trailer-1280x720.mp4', 'trailer-720x1280.mp4', 'trailer-1920x1080.jpg', 'trailer-1080x1920.jpg')]
files += ['previews/' + f for f in sorted(os.listdir(P + '/previews'))]
if hero: files += ['hero/landscape/master.m3u8', 'hero/portrait/master.m3u8', 'loop-1280x720.mp4', 'loop-720x1280.mp4']
segs = [os.path.relpath(os.path.join(d, f), P) for d, _, fs in os.walk(P) for f in fs if f.endswith(('.m4s', '.m3u8', '.mp4')) and os.sep in os.path.relpath(d, P)]
random.Random(9).shuffle(segs)
files = sorted(set(files + [s for s in segs if s not in files][:40]))
def md5(path):
    with open(path, 'rb') as f: return hashlib.md5(f.read()).hexdigest()
def live(rel):
    try:
        with urllib.request.urlopen(urllib.request.Request(f'{base}/{rel}', headers={'User-Agent': 'q13-check'}), timeout=300) as r: return hashlib.md5(r.read()).hexdigest()
    except Exception as e: return f'{type(e).__name__}'
left = files
for t in range(20):
    with ThreadPoolExecutor(4) as ex: got = list(ex.map(live, left))
    left = [f for f, g in zip(left, got) if g != md5(os.path.join(P, f))]
    if not left: break
    time.sleep(30)
print(f"{len(files) - len(left)} of {len(files)} files match byte for byte" + (f"; not: {' '.join(left[:6])}" if left else ''))
sys.exit(1 if left else 0)
PY
}
if [ "$TEST" = 1 ] && [ ! -d $FS ]; then  # a fake films site: a few files per rev
  for r in r6 r7 r8; do mkdir -p $FS/trailer/$r; echo $r > $FS/trailer/$r/x.txt; done
fi
if [ ! -f $S/films.done ]; then
  lock_take
  log "ok holding the deploy lock"
  if [ "$TEST" != 1 ]; then
    t=0; while pgrep -f "wrangler pages deploy" > /dev/null; do t=$((t + 1)); [ $t -gt 72 ] && { log "note a wrangler deploy has run for 6 h outside the lock: going on"; break; }; sleep 300; touch $S/waiting; done
  fi
  archive_trailers "$REV $OLD_T $OLD_H"
  mkdir -p $FS/trailer/$REV && rsync -a $P/ $FS/trailer/$REV/ || stop "copying $P into $FS/trailer"
  [ "$(find $FS/trailer/$REV -type f | wc -l | tr -d ' ')" = "$NP" ] || stop "$FS/trailer/$REV doesn't match $P"
  NF=$(find -L $FS -type f | wc -l | tr -d ' ')
  if [ "$NF" -gt $CAP ]; then
    log "note the films site holds $NF files: filmroom.py"
    [ "$TEST" = 1 ] || (cd $R && python3 tools/mvqa/filmroom.py --cap $CAP) >> $S/room.log 2>&1 || stop "no room under $CAP ($S/room.log)"
    NF=$(find -L $FS -type f | wc -l | tr -d ' ')
    [ "$NF" -le $CAP ] || stop "the films site still holds $NF files (limit $CAP)"
  fi
  log "ok films site $NF files with trailer/$REV (limit $CAP)"
  if [ "$TEST" = 1 ]; then
    log "note (test) would deploy $FS with deploy-staged.py; instead a local server checks the md5 path"
    (cd $T/site/$REV && nohup python3 -m http.server 5494 --bind 127.0.0.1 > $S/http.log 2>&1 & echo $! > $S/http.pid); sleep 2
    live_check http://127.0.0.1:5494 | tee -a $L
    [ ${PIPESTATUS[0]} = 0 ] || { kill $(cat $S/http.pid) 2>/dev/null; stop "the md5 check against the local server"; }
    B=http://127.0.0.1:5494
  else
    (cd $R && python3 tools/mvqa/deploy-staged.py out/films-site iabied-films $S/films-staged.log 32 trailer/$REV) || stop "films deploy ($S/films-staged.log)"
    log "ok films deployed: $(tail -1 $S/films-staged.log)"
    B=https://iabied-films.pages.dev/trailer/$REV
    live_check $B | tee -a $L
    [ ${PIPESTATUS[0]} = 0 ] || stop "trailer/$REV doesn't match live; the site still says $OLD_T"
  fi
  touch $S/films.done
fi

# ---- 10. the site
edit_site() {  # the rev edits in $WC
  local SECS LEN
  SECS=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $(master en 1920x1080))
  LEN=$(python3 -c "d = round(float('$SECS')); print(f'{d // 60}:{d % 60:02d}')")
  sed -i '' -E -e "s/^export const TRAILER_REV = 'r[0-9a-z]+';/export const TRAILER_REV = '$REV';/" \
    -e "s/^export const TRAILER_LENGTH = '[0-9:]+';/export const TRAILER_LENGTH = '$LEN';/" \
    -e "s/r5 to r[0-9a-z]+ have/r5 to $REV have/" $WC/src/site/home/media.ts
  FILES="src/site/home/media.ts index.html scripts/og-cards.ts docs/progress/trailer.md"
  if [ $HERO_NEW = 1 ]; then
    sed -i '' -E "s/^export const HERO_REV = 'r[0-9a-z]+';/export const HERO_REV = '$REV';/" $WC/src/site/home/media.ts
    sed -i '' -E "s/\"rev\": *\"r[0-9a-z]+\"/\"rev\": \"$REV\"/" $WC/tools/trailer/hero.json
  fi
  sed -i '' -E "s#iabied-films\.pages\.dev/trailer/r[0-9a-z]+/og-1200x630\.jpg#iabied-films.pages.dev/trailer/$REV/og-1200x630.jpg#g" $WC/index.html
  sed -i '' -E "s#iabied-films\.pages\.dev/trailer/r[0-9a-z]+/previews#iabied-films.pages.dev/trailer/$REV/previews#" $WC/scripts/og-cards.ts
  if [ -s $S/fixes.json ] && [ "$TEST" != 1 ]; then $PY $WT/tools/trailer/windows.py apply $S/fixes.json $WC | tee -a $L; fi
  grep -q "TRAILER_REV = '$REV'" $WC/src/site/home/media.ts && [ "$(grep -c "trailer/$REV/og-1200x630.jpg" $WC/index.html)" = 2 ] && grep -q "trailer/$REV/previews" $WC/scripts/og-cards.ts \
    && { [ $HERO_NEW = 0 ] || grep -q "HERO_REV = '$REV'" $WC/src/site/home/media.ts; } || stop "the $REV edits didn't apply"
  python3 - $WC/docs/progress/trailer.md "$REV" "$OLD_T" "$OLD_H" "$HERO_NEW" "${SHA:0:9}" "$(date -u '+%Y-%m-%d %H:%M UTC')" "$S/fixes.json" <<'PY'
import json, os, re, sys
p, rev, ot, oh, hn, sha, when, fx = sys.argv[1:]
t = open(p).read()
moves = json.load(open(fx))['moves'] if os.path.exists(fx) else []
mv = '; '.join(f"{m['kind']} {m['id']}{' ' + m['aspect'] if m.get('aspect') else ''} {m['was']} -> {m['in']}" for m in moves) or 'none'
b = (f"<!-- q13 -->\n**Live: trailer {rev}{' and hero ' + rev if hn == '1' else f' (the hero stayed {oh}: its new loop failed QA)'}, since {when}** (queue13, from {sha}; "
     f"log `out/queue/queue13-trailer.log`, findings `out/queue/queue13-trailer/qa/`). Rollback: `TRAILER_REV = '{ot}'`{', `HERO_REV = ' + repr(oh) + '`' if hn == '1' else ''} in `src/site/home/media.ts` and a site deploy. "
     f"Windows moved by `tools/trailer/windows.py`: {mv}. Phone cuts: `out/trailer/site/{rev}/trailer-1280x720.mp4` and `-720x1280.mp4`, the same under `ja/` and `zh-Hans/`.\n<!-- /q13 -->")
new, n = re.subn(r'<!-- q13 -->.*?<!-- /q13 -->', lambda m: b, t, flags=re.S)
if not n: new = re.sub(r'(## RESUME HERE[^\n]*\n)', lambda m: m.group(1) + '\n' + b + '\n', t, count=1)
open(p, 'w').write(new)
PY
}
if [ ! -f $S/commit.done ]; then
  [ -n "$HAVE_DEPLOY" ] || lock_take
  wc_ready || stop "the commit worktree"
  edit_site
  (cd $WC && nice -n 5 npx tsc --noEmit -p . > $S/tsc.log 2>&1) || log "note tsc complains ($S/tsc.log): going on, the edits are strings"
  F=$(git -C $WC status --porcelain | awk '{print $2}' | grep -E '^(src/site/home/media.ts|index.html|scripts/og-cards.ts|docs/progress/trailer.md|tools/trailer/(hero|previews|edit5)\.json)$')
  [ -z "$F" ] || git -C $WC commit -q -m "Site: trailer $REV from the films as released at ${SHA:0:9} (en, ja, zh-Hans; c-yes now lands the sign's YES)$([ $HERO_NEW = 1 ] && echo "; the hero loop and tiles at $REV") (queue13)" -- $F || stop "commit"
  if [ "$TEST" = 1 ]; then
    log "ok (test) commit made and thrown away: $(git -C $WC log --oneline -1 | cut -c1-90); files: $(echo $F | tr '\n' ' ')"
    git -C $WC show --stat --format= HEAD | tail -8 | tee -a $L
    git -C $WC show HEAD -- docs/progress/trailer.md src/site/home/media.ts | grep -E '^[-+]' | cut -c1-200 | tee -a $L
    log "note (test) would push, then render/show-release.sh site"
  else
    wc_push || stop "the push (the commit is in $WC: $(git -C $WC log --oneline -1 | cut -c1-80))"
    log "ok committed and pushed $(git -C $WC log --oneline -1 | cut -c1-100)"
  fi
  touch $S/commit.done
fi
live_ok() { curl -s https://iabied-musical.vercel.app/ | grep "trailer/$REV/og-1200x630.jpg" > /dev/null; }
if [ "$TEST" != 1 ] && [ ! -f $S/site.done ]; then
  [ -n "$HAVE_DEPLOY" ] || lock_take
  git -C $WC fetch -q origin; git -C $WC checkout -q --force --detach origin/main || stop "checkout in $WC"
  [ -e $WC/node_modules ] || ln -s $R/node_modules $WC/node_modules
  [ -e $WC/public/films ] || ln -s $R/public/films $WC/public/films
  for try in 1 2 3; do
    (cd $WC && bash render/show-release.sh site) > $S/site-$try.log 2>&1
    grep -q "SITE DEPLOYED" $S/site-$try.log || { log "FAIL site deploy try $try ($S/site-$try.log)"; sleep 120; continue; }
    log "ok $(grep 'SITE DEPLOYED' $S/site-$try.log | tail -1)"
    for n in 1 2 3 4 5 6; do live_ok && break; sleep 30; done
    live_ok && break
    log "FAIL the live homepage's og:image isn't $REV after try $try"
  done
  live_ok || stop "the site doesn't serve $REV (site logs $S/site-*.log)"
  touch $S/site.done; log "ok the live homepage's og:image is $REV"
  # the bundle: the rev the player asks for
  js=$(mktemp)
  for a in $(curl -s https://iabied-musical.vercel.app/ | grep -oE '/assets/[^"]*\.js' | sort -u); do curl -s "https://iabied-musical.vercel.app$a" >> $js; done
  for a in $(grep -oE 'assets/[A-Za-z0-9_.-]*\.js' $js | sort -u); do curl -s "https://iabied-musical.vercel.app/$a" >> $js; done
  grep -q "\"$REV\"" $js && log "ok the live bundle names \"$REV\"" || log "note the live bundle didn't show \"$REV\" (check by hand)"
  rm -f $js
fi
lock_drop
if [ ! -f $S/play.done ]; then  # a player's view: hls.js in Chrome for Testing across moments on every rung
  [ "$TEST" = 1 ] && U=http://127.0.0.1:5494/landscape/master.m3u8 || U=https://iabied-films.pages.dev/trailer/$REV/landscape/master.m3u8
  [ "$TEST" = 1 ] && W="1,6" || W="2,110,140"
  if nice -n 5 npx tsx tools/mvqa/hlsplay.mts $U $W --secs 3 > $S/hlsplay.log 2>&1; then log "ok playback through hls.js at $W s: $(tail -1 $S/hlsplay.log | cut -c1-140)"
  else log "FAIL playback check ($S/hlsplay.log); $REV is live: look at it"; fi
  touch $S/play.done
fi
[ "$TEST" = 1 ] && [ -f $S/http.pid ] && { kill $(cat $S/http.pid) 2>/dev/null; rm -f $S/http.pid; }

# ---- 11. cleanup
remove_tree() {  # $1 worktree: links by exact path first
  [ -d "$1" ] || return 0
  rm -f $1/node_modules $1/public/.cache $1/public/films $1/assets/models $1/ref/book $1/ref/styles
  [ "$TEST" = 1 ] || rm -f $1/out/trailer
  git -C $1 checkout -q -- . 2>/dev/null
  cd $R; git worktree remove --force $1 2>/dev/null && git worktree prune || log "note couldn't remove $1 (left in place)"
}
if [ ! -f $S/cleanup.done ]; then
  kill_server
  if [ "$TEST" != 1 ]; then
    BEFORE=$(du -sk $R/out/trailer | cut -f1)
    rm -rf $R/out/trailer/archive-r8
    rm -f $R/out/trailer/$OLD_NAME-*.mp4 $R/out/trailer/$OLD_NAME-*.mov $R/out/trailer/$OLD_NAME-mix.wav
    for r in r6 r7; do
      [ -d $R/out/trailer/site/$r ] && [ "$(find $ARCH/trailer/$r -type f 2>/dev/null | wc -l)" = "$(find $R/out/trailer/site/$r -type f | wc -l)" ] && rm -rf $R/out/trailer/site/$r
    done
    log "ok cleanup: out/trailer $((BEFORE / 1024)) MB -> $(($(du -sk $R/out/trailer | cut -f1) / 1024)) MB (r8's plates, shots and masters; r6/r7's local copies, archived in Dropbox; r8 stays on the films site as the rollback)"
  fi
  touch $S/cleanup.done
fi
if [ "${KEEP:-0}" != 1 ]; then rm -rf $S/stale-en $S/stale-ja $S/stale-zh-Hans $S/heal $S/hero-rejected; remove_tree $WT; remove_tree $WC; fi
[ "$TEST" = 1 ] || git -C $R merge -q --ff-only origin/main 2>/dev/null || log "note the main checkout could not fast-forward to origin/main (its local edits): the director's desk does that"
if [ "$TEST" = 1 ]; then log "TEST done: nothing left the Mac"; else log "done (trailer $REV live$([ $HERO_NEW = 1 ] && echo ", hero $REV" || echo ", hero still $OLD_H"); rollback: TRAILER_REV = '$OLD_T'$([ $HERO_NEW = 1 ] && echo ", HERO_REV = '$OLD_H'") + a site deploy)"; fi
rm -rf $R/$LOCK
