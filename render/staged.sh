#!/bin/bash
# staged.sh SONG [LANG] : release files for a song played by our own company (docs/numbers.md), from its frames to the stream.
#   bash render/staged.sh hopes-and-copes        English; then ja, zh-Hans (they share every frame without words)
#   1. the frames (show/numbers/plates.sh, both shapes)        out/plates/SONG/
#   2. the films with the read-along over them                 out/masters/SONG-LANG-1920x1080.mp4, -1080x1920.mp4
#   3. checks: size, sound, length, faults (tools/mvqa/faultscan.py)
#   4. the stream (render/hls.sh)                              out/pages/iabied-SONG/SONG/REV/ (ja/SONG/REV, zh-hans/SONG/REV)
#      One Pages project per song, with its three languages: a deploy replaces the whole project, so this way it never
#      needs another song's files on this small disk, and it can't take another film down.
#   5. English only: the 720p files a browser without streaming plays   public/films/
# Every step is skipped if its result is there, so run it again after a stop. STEPS="1 2" does only those. Look at the film
# before you publish: docs/11-editing.md, "Publish a film from this Mac".
# BASE=http://127.0.0.1:5180 (vite preview of the commit being released, with PLATES_DIR)   STAGE=out/numbers/stage-rel   REV=r19
set -euo pipefail
cd "$(dirname "$0")/.."
song=$1 lang=${2:-en} steps=${STEPS:-1 2 3 4 5}
base=${BASE:-http://127.0.0.1:5180}; export STAGE=${STAGE:-out/numbers/stage-rel} LANES=2 SAMPLES=16
say(){ echo "$(date +%H:%M:%S) $song $lang: $*"; }
want(){ case " $steps " in *" $1 "*) return 0;; esac; return 1; }
read -r video now < <(npx tsx -e "
import { SONGS } from './src/content/catalog.ts'; import revs from './src/i18n/film-revs.json' with { type: 'json' };
const s = SONGS.find((s) => s.id === '$song')!;
console.log(s.film!.score, '$lang' === 'en' ? s.film!.landscape.match(/\/(r\d+)\//)![1] : (revs as any)['$lang'].revs[s.id]);")
rev=${REV:-r$((${now#r} + 1))}
site=out/pages/iabied-$song sub=; [ "$lang" = en ] || sub=$(echo "$lang" | tr 'A-Z' 'a-z')/
tail=; [ "$lang" = en ] || tail=-$lang
length=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "public/audio/$song.m4a")
mkdir -p out/masters
if want 1; then for look in wide tall; do bash tools/dev/go-first.sh bash show/numbers/plates.sh "$song" "$look$tail"; done; say "frames ready"; fi
for wh in 1920x1080 1080x1920; do
  f=out/masters/$song-$lang-$wh.mp4
  if want 2 && [ ! -s "$f" ]; then
    curl -sfo /dev/null "$base/studio/" || { say "no server at $base"; exit 1; }
    nice -n 10 npx tsx render/render.ts --video "$video" --w "${wh%x*}" --h "${wh#*x}" --workers "${WORKERS:-2}" --base "$base" --crf 18 --maxrate 16M \
      $([ "$lang" = en ] || echo "--q &lang=$lang") --audio "public/audio/$song.m4a" --out "${f%.mp4}.part.mp4" < /dev/null > "${f%.mp4}.log" 2>&1 || { say "FAILED $wh: ${f%.mp4}.log"; exit 1; }
    mv "${f%.mp4}.part.mp4" "$f"; say "film $wh"
  fi
  if want 3; then
    size=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$f" | head -1 | sed 's/x$//')
    sound=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$f" | head -1)
    took=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
    [ "$size" = "$wh" ] && [ -n "$sound" ] && awk "BEGIN{d=$took-$length;exit !(d<.5&&d>-.5)}" || { say "FAILED check $wh: $size, sound '$sound', $took s for $length s"; exit 1; }
    nice -n 10 python3 tools/mvqa/faultscan.py "$f" > "${f%.mp4}.faults.tsv" 2>> "${f%.mp4}.log" || true
    grep -w sure "${f%.mp4}.faults.tsv" && { say "FAILED $wh: faults (${f%.mp4}.faults.tsv)"; exit 1; }
    say "checked $wh: $took s, $(grep -cw maybe "${f%.mp4}.faults.tsv" || true) places to look at"
  fi
done
at=$site/$sub$song/$rev
if want 4 && [ ! -s "$at/portrait/v360/index.m3u8" ]; then
  tmp=out/pages/.part/$song/$rev; rm -rf "$tmp"; mkdir -p "$(dirname "$at")"
  nice -n 10 bash render/hls.sh "out/masters/$song-$lang-1920x1080.mp4" "out/masters/$song-$lang-1080x1920.mp4" "$tmp"
  mv out/pages/.part/_headers "$site/_headers"; mv "$tmp" "$at"; say "stream $at"
fi
if want 5 && [ "$lang" = en ]; then
  mkdir -p public/films
  for x in "1920x1080 1280:720 720p" "1080x1920 720:1280 720x1280"; do
    set -- $x; f=out/masters/$song-$lang-$1.mp4; o=public/films/$song-$3.mp4 log=out/masters/$song-$3-pass
    nice -n 10 ffmpeg -nostdin -v error -y -i "$f" -vf "scale=$2" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -pass 1 -passlogfile "$log" -an -f mp4 /dev/null
    nice -n 10 ffmpeg -nostdin -v error -y -i "$f" -vf "scale=$2" -sws_flags lanczos -c:v libx264 -preset slow -b:v 1250k -maxrate 2500k -bufsize 5000k -pass 2 -passlogfile "$log" -c:a aac -b:a 128k -movflags +faststart "$o"
    rm -f "$log"*
  done; say "720p files"
fi
