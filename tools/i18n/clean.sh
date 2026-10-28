#!/usr/bin/env bash
# Render films' clean cuts (no burned-in read-along lyrics: ?lyrics=0) in both aspects and package them as
# HLS, for lyrics drawn live in any language (public/lyrics/README.md, docs/progress/i18n.md).
#   bash tools/i18n/clean.sh <song-id> [<song-id> ...]      (env: BASE=http://127.0.0.1:5260 WORKERS=2)
# Needs a dev server for this tree at $BASE. About 11 min per film-aspect at 1080p (spp=3), plus packaging.
# Writes out/i18n/masters/<id>-1920x1080.mp4 and <id>-1080x1920.mp4 (the masters: keep them),
# and out/i18n/films/<id>/{landscape,portrait}/master.m3u8 (1080/720/480 HLS, as the films site serves).
# Skips a master that already exists (delete it to re-render).
set -euo pipefail
cd "$(dirname "$0")/../.."
BASE=${BASE:-http://127.0.0.1:5260}
WORKERS=${WORKERS:-2}
mkdir -p out/i18n/masters out/i18n/films
for id in "$@"; do
  video=$(npx tsx -e "import { SONGS } from './src/content/catalog.ts'; console.log(SONGS.find((s) => s.id === '$id')?.film?.score ?? '')")
  [ -n "$video" ] || { echo "no film for $id"; exit 1; }
  for wh in 1920x1080 1080x1920; do
    out="out/i18n/masters/$id-$wh.mp4"
    [ -f "$out" ] && { echo "have $out"; continue; }
    echo "== $id ($video) $wh: $(date +%H:%M)"
    npx tsx render/render.ts --video "$video" --workers "$WORKERS" --w "${wh%x*}" --h "${wh#*x}" --base "$BASE" \
      --crf 20 --maxrate 16M --q '&lyrics=0&spp=3' --audio "public/audio/$id.m4a" --out "$out"
  done
  echo "== $id: HLS $(date +%H:%M)"
  rm -rf "out/i18n/films/$id"
  bash render/hls.sh "out/i18n/masters/$id-1920x1080.mp4" "out/i18n/masters/$id-1080x1920.mp4" "out/i18n/films/$id"
  echo "== $id: done $(date +%H:%M)"
done
