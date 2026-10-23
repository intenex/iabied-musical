#!/usr/bin/env bash
# Render all 19 music videos whole, in both aspects, with sound, from ONE commit, for the user's review site.
#   bash tools/mvqa/renderall.sh [sha] [jobs]      (default: origin/main, 3 films at a time, 4 browser workers each)
# Output: out/review/mv/current/NN-<id>-720p.mp4 and NN-<id>-720x1280.mp4, films.json, SHA, logs/.
# Every 16:9 film renders first (the user watches those first), then every 9:16.
# Resumable: rerun the same command; a finished film is skipped, a half-done one starts over (it writes to a .tmp file
# and renames it on success). Uses its own worktree out/wt-renderall (detached at the sha, assets linked like
# tools/dev/filmtree.sh) and its own dev server on :5290 (no edits happen there, so it never reloads).
# Watch: tail -f out/review/mv/current/logs/renderall.log ; stop: kill $(cat out/review/mv/current/renderall.pid)
set -u
R=/Users/intenex/code/iabied-musical
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
cd $R
git fetch -q origin
SHA=$(git rev-parse "${1:-origin/main}")
JOBS=${2:-3}
OUT=$R/out/review/mv/current; W=$R/out/wt-renderall; P=5290
mkdir -p $OUT/logs
echo $$ > $OUT/renderall.pid
log() { echo "$(date -u +%H:%M:%S) $*" | tee -a $OUT/logs/renderall.log; }
if [ -f $OUT/SHA ] && [ "$(cat $OUT/SHA)" != "$SHA" ]; then
  log "new sha $SHA (was $(cat $OUT/SHA)): the films already rendered from the old sha are kept in old-$(cut -c1-8 $OUT/SHA)/"
  O=$OUT/old-$(cut -c1-8 $OUT/SHA); mkdir -p $O; mv $OUT/*.mp4 $O/ 2>/dev/null
fi
echo $SHA > $OUT/SHA
python3 tools/mvqa/films.py > $OUT/films.json
python3 tools/mvqa/films.py --tsv > $OUT/films.tsv
if [ ! -d $W ]; then git worktree add --detach $W $SHA >/dev/null; else git -C $W checkout -q --detach $SHA; fi
[ -e $W/node_modules ] || ln -s $R/node_modules $W/node_modules
[ -e $W/public/.cache ] || ln -s $R/public/.cache $W/public/.cache
[ -e $W/assets/models ] || ln -s $R/assets/models $W/assets/models
mkdir -p $W/ref; [ -e $W/ref/book ] || ln -s $R/ref/book $W/ref/book; [ -e $W/ref/styles ] || ln -s $R/ref/styles $W/ref/styles
if ! lsof -ti tcp:$P >/dev/null 2>&1; then
  (cd $W && nohup npx vite --port $P --strictPort --host 127.0.0.1 > $OUT/logs/dev.log 2>&1 & echo $! > $OUT/dev.pid)
  sleep 5
fi
log "rendering from $SHA ($(git log -1 --format=%s $SHA | cut -c1-70)) with $JOBS jobs on :$P"

one() { # NN id video WxH tag
  local nn=$1 id=$2 vid=$3 wh=$4 tag=$5
  local f=$OUT/$nn-$id-$tag.mp4
  [ -s $f ] && return 0
  local w=${wh%x*} h=${wh#*x}
  log "start $nn $id $tag"
  (cd $W && npx tsx render/render.ts --video $vid --w $w --h $h --workers 4 --base http://127.0.0.1:$P --crf 20 \
     --audio $R/public/audio/$id.m4a --out $OUT/$nn-$id-$tag.tmp.mp4 < /dev/null > $OUT/logs/$nn-$tag.log 2>&1) \
    && mv $OUT/$nn-$id-$tag.tmp.mp4 $f && log "done  $nn $id $tag $(ffprobe -v error -show_entries format=duration -of csv=p=0 $f)s" \
    || log "FAIL  $nn $id $tag (see logs/$nn-$tag.log; rerun the script to retry)"
}
for pass in "1280x720 720p" "720x1280 720x1280"; do
  set -- $pass; wh=$1; tag=$2
  while IFS=$'\t' read -r nn id vid; do
    while [ $(jobs -rp | wc -l) -ge $JOBS ]; do sleep 5; done
    one $nn $id $vid $wh $tag &
    sleep 20
  done < $OUT/films.tsv
done
wait
log "all done: $(ls $OUT/*.mp4 2>/dev/null | grep -vc tmp) of 38 films"
