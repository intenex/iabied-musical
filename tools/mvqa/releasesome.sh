#!/usr/bin/env bash
# Release SOME music videos (the films an edit touched) to the live site, unattended and resumable: releaseall.sh's steps
# for a subset. ONLY lists the films by number.
#   ONLY="01 16" nohup bash tools/mvqa/releasesome.sh <sha> [jobs] > /dev/null 2>&1 &
# Uses its own worktree (out/wt-release2) and server (:5292), so it can't collide with a releaseall.sh run.
# Watch: tail -f out/release/mv/<sha8>/release.log    stop: kill $(cat out/release/mv/<sha8>/release.pid)
# Rerun the same command to resume: every finished step is skipped.
#  1. Renders every film at 1920x1080 and 1080x1920 from ONE commit (own worktree out/wt-release, own server :5291),
#     the same command as tools/mvqa/renderall.sh at release size (--crf 20 --maxrate 16M).
#  2. Checks every render (size, aac audio, length within 0.5 s of the live 720p fallback). Any failure stops here.
#  3. Per film: the next version folder (picked once, saved in revs.tsv), HLS into out/films-site/<slug>/<rev>
#     (render/hls.sh, via a .tmp folder), and the 720p fallbacks (two-pass 1250k) into fallback/.
#  4. Films deploy (wrangler, never --force; out/films-site keeps every live folder), waits until every master answers 200.
#  5. Copies the fallbacks into public/films (the old ones are kept in prev-films/), points src/content/catalog.ts at the
#     new folders, tsc, commits that file, pushes, then deploys the site (render/show-release.sh site).
#  6. Checks the live site's bundle for every new folder. Lines start "ok", "FAIL" or "done".
set -u
R=/Users/intenex/code/iabied-musical
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
cd $R
SHA=$(git rev-parse "${1:-$(cat out/review/mv/current/SHA)}")
JOBS=${2:-3}
OUT=$R/out/release/mv/$(echo $SHA | cut -c1-8); W=$R/out/wt-release2; P=5292
ONLY=${ONLY:?ONLY="NN NN": the films to release}
mkdir -p $OUT/logs $OUT/fallback $OUT/prev-films
echo $$ > $OUT/release.pid
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a $OUT/release.log; }
python3 tools/mvqa/films.py --tsv | awk -v only=" $ONLY " 'index(only, " " $1 " ")' > $OUT/films.tsv
NF=$(wc -l < $OUT/films.tsv | tr -d ' '); [ $NF -ge 1 ] || { echo "no films match ONLY=$ONLY"; exit 1; }
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1" 2>/dev/null; }

# 1. Renders
if [ ! -d $W ]; then git worktree add --detach $W $SHA >/dev/null; else git -C $W checkout -q --detach $SHA; fi
[ -e $W/node_modules ] || ln -s $R/node_modules $W/node_modules
[ -e $W/public/.cache ] || ln -s $R/public/.cache $W/public/.cache
[ -e $W/assets/models ] || ln -s $R/assets/models $W/assets/models
mkdir -p $W/ref; [ -e $W/ref/book ] || ln -s $R/ref/book $W/ref/book; [ -e $W/ref/styles ] || ln -s $R/ref/styles $W/ref/styles
bash tools/dev/cft.sh $W >/dev/null 2>&1  # Chrome for Testing, never the user's Chrome
if ! lsof -ti tcp:$P >/dev/null 2>&1; then
  (cd $W && nohup npx vite --port $P --strictPort --host 127.0.0.1 > $OUT/logs/dev.log 2>&1 & echo $! > $OUT/dev.pid)
  sleep 5
fi
log "rendering from $SHA ($(git log -1 --format=%s $SHA | cut -c1-70)) with $JOBS jobs on :$P"
one() { # NN id video WxH
  local nn=$1 id=$2 vid=$3 wh=$4 f=$OUT/$1-$2-$4.mp4
  [ -s $f ] && return 0
  log "start $nn $id $wh"
  (cd $W && npx tsx render/render.ts --video $vid --w ${wh%x*} --h ${wh#*x} --workers 4 --base http://127.0.0.1:$P --crf 20 --maxrate 16M \
     --audio $R/public/audio/$id.m4a --out $OUT/$nn-$id-$wh.tmp.mp4 < /dev/null > $OUT/logs/$nn-$wh.log 2>&1) \
    && mv $OUT/$nn-$id-$wh.tmp.mp4 $f && log "done  $nn $id $wh $(dur $f)s" \
    || log "FAIL  $nn $id $wh (see logs/$nn-$wh.log; rerun to retry)"
}
for wh in 1920x1080 1080x1920; do
  while IFS=$'\t' read -r nn id vid; do
    [ -s $OUT/$nn-$id-$wh.mp4 ] && continue
    while [ $(jobs -rp | wc -l) -ge $JOBS ]; do sleep 5; done
    one $nn $id $vid $wh &
    sleep 20
  done < $OUT/films.tsv
done
wait
[ -f $OUT/dev.pid ] && { pkill -P $(cat $OUT/dev.pid) 2>/dev/null; kill $(cat $OUT/dev.pid) 2>/dev/null; lsof -ti tcp:$P | xargs kill 2>/dev/null; rm -f $OUT/dev.pid; }

# 2. Checks
bad=0
while IFS=$'\t' read -r nn id vid; do
  for wh in 1920x1080 1080x1920; do
    f=$OUT/$nn-$id-$wh.mp4; ref=$R/public/films/$id-$([ $wh = 1920x1080 ] && echo 720p || echo 720x1280).mp4
    [ -f $OUT/prev-films/$(basename $ref) ] && ref=$OUT/prev-films/$(basename $ref)
    [ -s $f ] || { log "FAIL $nn $id $wh: not rendered"; bad=1; continue; }
    size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x $f | head -1 | sed "s/x$//")
    audio=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 $f | head -1)
    d=$(dur $f); rd=$(dur $ref)
    if [ "$size" = "$wh" ] && [ -n "$audio" ] && python3 -c "import sys; sys.exit(0 if abs(float('$d' or 0)-float('$rd' or 0))<0.5 else 1)"; then :
    else log "FAIL $nn $id $wh: size $size audio ${audio:-none} ${d}s vs ${rd}s"; bad=1; fi
  done
done < $OUT/films.tsv
[ $bad = 0 ] || { log "FAIL checks: nothing was packaged or deployed; fix and rerun"; exit 1; }
log "ok all $((NF * 2)) renders checked"

# 3. Version folders, HLS, fallbacks
if [ ! -s $OUT/revs.tsv ]; then
  while IFS=$'\t' read -r nn id vid; do
    n=$(ls $R/out/films-site/$id 2>/dev/null | sed -n 's/^r\([0-9]*\).*/\1/p' | sort -n | tail -1)
    old=$(grep -o "pages.dev/$id/[^/]*/landscape" src/content/catalog.ts | head -1 | cut -d/ -f3)
    echo -e "$id\t$old\tr$(( ${n:-0} + 1 ))"
  done < $OUT/films.tsv > $OUT/revs.tsv
fi
pk() { # NN id rev
  local nn=$1 id=$2 rev=$3 d=$R/out/films-site/$2/$3
  if [ ! -s $d/landscape/master.m3u8 ] || [ ! -s $d/portrait/master.m3u8 ]; then
    rm -rf $d.tmp; bash render/hls.sh $OUT/$nn-$id-1920x1080.mp4 $OUT/$nn-$id-1080x1920.mp4 $d.tmp > $OUT/logs/hls-$nn.log 2>&1 \
      && rm -rf $d && mv $d.tmp $d && log "ok HLS $id/$rev" || { log "FAIL HLS $id (logs/hls-$nn.log)"; return 1; }
  fi
  for a in "1920x1080 1280:720 720p" "1080x1920 720:1280 720x1280"; do
    set -- $a; local o=$OUT/fallback/$id-$3.mp4
    [ -s $o ] && continue
    (cd $OUT/logs && ffmpeg -nostdin -v error -y -i $OUT/$nn-$id-$1.mp4 -vf "scale=$2" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k \
       -pass 1 -passlogfile pass-$id-$3 -an -f mp4 /dev/null && \
     ffmpeg -nostdin -v error -y -i $OUT/$nn-$id-$1.mp4 -vf "scale=$2" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -maxrate 2500k \
       -bufsize 5000k -pass 2 -passlogfile pass-$id-$3 -c:a aac -b:a 128k -movflags +faststart $o.tmp.mp4) \
      && mv $o.tmp.mp4 $o && rm -f $OUT/logs/pass-$id-$3* && log "ok fallback $id-$3" || { log "FAIL fallback $id-$3"; return 1; }
  done
}
while IFS=$'\t' read -r nn id vid; do
  while [ $(jobs -rp | wc -l) -ge 4 ]; do sleep 3; done
  pk $nn $id $(awk -v i=$id '$1==i{print $3}' $OUT/revs.tsv) < /dev/null &  # ffmpeg reads stdin: without this it ate films.tsv after 5 films (2026-10-25)
done < $OUT/films.tsv
wait
n=0; while IFS=$'\t' read -r id old rev; do
  [ -s out/films-site/$id/$rev/landscape/master.m3u8 ] && [ -s out/films-site/$id/$rev/portrait/master.m3u8 ] && [ -s $OUT/fallback/$id-720p.mp4 ] && [ -s $OUT/fallback/$id-720x1280.mp4 ] && n=$((n+1))
done < $OUT/revs.tsv
[ $n = $NF ] || { log "FAIL packaging: $n of $NF films packaged; rerun to retry"; exit 1; }
log "ok all $NF packaged"

# 4. Films deploy, then wait for the masters
if [ ! -f $OUT/FILMS_DEPLOYED ]; then
  [ $(ls out/films-site | wc -l) -ge 56 ] && [ -s out/films-site/book-01/r5/landscape/master.m3u8 ] || { log "FAIL out/films-site is incomplete: NOT deploying"; exit 1; }
  ok=0
  for try in 1 2; do
    npx wrangler pages deploy out/films-site --project-name iabied-films --branch main > $OUT/logs/wrangler.log 2>&1 \
      && grep -q "Deployment complete" $OUT/logs/wrangler.log && { ok=1; break; }
    log "films deploy try $try failed: $(grep -m1 ERROR $OUT/logs/wrangler.log)"; sleep 30
  done
  # a network that drops uploads mid-way loses a whole try: deploy the new folders in stages that each land (2026-11-03)
  [ $ok = 1 ] || { log "films deploy: staged (logs/staged.log)"
    python3 tools/mvqa/deploy-staged.py out/films-site iabied-films $OUT/logs/staged.log 120 $(awk -F'\t' '{print $1"/"$3}' $OUT/revs.tsv) && ok=1; }
  [ $ok = 1 ] || { log "FAIL films deploy; the site was NOT deployed"; exit 1; }
  touch $OUT/FILMS_DEPLOYED; log "ok films deployed"
fi
for t in $(seq 1 60); do
  miss=0
  while IFS=$'\t' read -r id old rev; do for a in landscape portrait; do
    [ "$(curl -s -o /dev/null -w '%{http_code}' https://iabied-films.pages.dev/$id/$rev/$a/master.m3u8)" = 200 ] || miss=$((miss+1))
  done; done < $OUT/revs.tsv
  [ $miss = 0 ] && break; sleep 20
done
[ $miss = 0 ] || { log "FAIL $miss masters still not 200 after 20 min; the site was NOT deployed (rerun to retry)"; exit 1; }
log "ok all $((NF * 2)) masters answer 200"

# 5. Fallbacks, catalog, commit, site deploy
if [ ! -f $OUT/SITE_DEPLOYED ]; then
  while IFS=$'\t' read -r id old rev; do for t in 720p 720x1280; do
    [ -f $OUT/prev-films/$id-$t.mp4 ] || cp -p public/films/$id-$t.mp4 $OUT/prev-films/ 2>/dev/null
    cp $OUT/fallback/$id-$t.mp4 public/films/$id-$t.mp4
  done; done < $OUT/revs.tsv
  git fetch -q origin && git rebase -q --autostash origin/main || { log "FAIL rebase onto origin/main (resolve, then rerun)"; exit 1; }
  python3 - $OUT/revs.tsv <<'PY'
import re, sys
p = 'src/content/catalog.ts'; s = open(p).read()
for line in open(sys.argv[1]):
    id, old, rev = line.split()
    s, k = re.subn(r"(pages\.dev/" + re.escape(id) + r"/)[^/']+(/(landscape|portrait)/master\.m3u8)", r"\g<1>" + rev + r"\2", s)
    if k != 2: sys.exit(f"{id}: {k} URLs replaced, expected 2")
open(p, 'w').write(s)
PY
  [ $? = 0 ] || { log "FAIL catalog edit"; exit 1; }
  npx tsc --noEmit -p . > $OUT/logs/tsc.log 2>&1 || { log "FAIL tsc (logs/tsc.log)"; exit 1; }
  if ! git diff --quiet -- src/content/catalog.ts; then
    git commit -q -m "Release $NF music videos: catalog points at the new HLS folders ($(awk '{printf "%s %s, ", $1, $3}' $OUT/revs.tsv | sed 's/, $//'))" -- src/content/catalog.ts
  fi
  for t in 1 2 3 4 5; do git fetch -q && git rebase -q --autostash origin/main && git push -q origin HEAD:main && break; sleep 5; done
  git fetch -q && git merge-base --is-ancestor HEAD origin/main || { log "FAIL push of the catalog commit; the site was NOT deployed"; exit 1; }
  log "ok catalog committed and pushed $(git log --oneline -1 | cut -c1-12)"
  bash render/show-release.sh site > $OUT/logs/site.log 2>&1 && grep -q "SITE DEPLOYED" $OUT/logs/site.log || { log "FAIL site deploy (logs/site.log); rerun to retry"; exit 1; }
  touch $OUT/SITE_DEPLOYED; log "ok site deployed: $(tail -1 $OUT/logs/site.log)"
fi

# 6. Live check: the deployed bundle names every new folder
sleep 30; js=$(mktemp)
for a in $(curl -s https://iabied-musical.vercel.app/ | grep -o '/assets/[^"]*\.js' | sort -u); do curl -s https://iabied-musical.vercel.app$a >> $js; done
for a in $(grep -o 'assets/[A-Za-z0-9_.-]*\.js' $js | sort -u); do curl -s https://iabied-musical.vercel.app/$a >> $js; done
miss=""; while IFS=$'\t' read -r id old rev; do grep -q "pages.dev/$id/$rev/" $js || miss="$miss $id/$rev"; done < $OUT/revs.tsv
rm -f $js
[ -z "$miss" ] && log "ok the live site points at all $NF new folders" || log "CHECK the live bundle did not show:$miss (check by hand)"
lsof -ti tcp:$P >/dev/null 2>&1 || { rm -f $W/node_modules $W/public/.cache $W/assets/models $W/ref/book $W/ref/styles; git worktree remove --force $W 2>/dev/null; git worktree prune; }
log "done: all $NF released (revs in $OUT/revs.tsv). Next: update docs/13-handoff.md's song table and docs/progress/mv/README.md"
