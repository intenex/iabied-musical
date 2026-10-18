#!/bin/bash
# usage: tools/gauntlet/fetch-ref.sh [--cut-only]
#
# Rebuilds the Pixar bar (docs/17-pixar-bar.md) on a new machine: ref/ is gitignored and copyrighted, so it never travels
# with the repo.
#   1. Downloads the six official Pixar trailers the bar was cut from into ref/pixar/trailers/<film>.mp4 (1080p video only,
#      about 205 MB). The user approved this download on 2026-10-17; a new session on a new machine asks the user again
#      before running it. Needs yt-dlp (brew install yt-dlp).
#   2. Re-cuts every moment in tools/gauntlet/bar-index.md (the committed copy of ref/pixar/bar/INDEX.md) with refcut.sh
#      into ref/pixar/bar/<category>/<film>_<still>.jpg and _strip.jpg, and copies the index to ref/pixar/bar/INDEX.md.
#      Needs ffmpeg and ImageMagick 7.
# The bar's times are seconds into these exact uploads; another upload of the same trailer may be offset.
# --cut-only skips the download (the trailers are already there).
set -euo pipefail
cd "$(dirname "$0")/../.."
T=ref/pixar/trailers; B=${REF_BAR:-ref/pixar/bar}  # REF_BAR: cut somewhere else (a test)
# film name used in the bar → the YouTube id of the official upload (Pixar's channel)
IDS="toystory4:wmiIUN-7qhE insideout2:LEjhY15eCx0 luca:mYfJxlgR2jw elemental:hXzcyx9V0xw turningred:XdKzUbAiswE soul:xOsLIiBStEs"
mkdir -p "$T" "$B"
if [ "${1:-}" != "--cut-only" ]; then
  for spec in $IDS; do f=${spec%%:*}; id=${spec#*:}
    [ -s "$T/$f.mp4" ] && { echo "have $T/$f.mp4"; continue; }
    yt-dlp -f "bestvideo[height<=1080][ext=mp4]/bestvideo[height<=1080]" --no-playlist -o "$T/$f.%(ext)s" "https://www.youtube.com/watch?v=$id"
  done
fi
# every table row of the index: | film | t0–t1 (still ts) | … under "## <category>: …"
cat=""; n=0
while IFS= read -r line; do
  case "$line" in
    "## "*) cat=$(echo "$line" | sed -E 's/^## ([a-z0-9]+).*/\1/') ;;
    "| "[a-z]*)
      film=$(echo "$line" | cut -d'|' -f2 | tr -d ' ')
      tm=$(echo "$line" | cut -d'|' -f3)
      [ "$film" = film ] && continue
      t0=$(echo "$tm" | sed -E 's/^ *([0-9.]+)[^0-9].*/\1/')
      t1=$(echo "$tm" | sed -E 's/^ *[0-9.]+[^0-9]+([0-9.]+).*/\1/')
      st=$(echo "$tm" | sed -E 's/.*still ([0-9.]+).*/\1/')
      dur=$(awk -v a="$t0" -v b="$t1" 'BEGIN{printf "%.2f", b - a}')
      bash tools/gauntlet/refcut.sh "$T/$film.mp4" "$t0" "$dur" "$B/$cat/${film}_$st" "$st" < /dev/null  # (ffmpeg reads stdin)
      n=$((n + 1)) ;;
  esac
done < tools/gauntlet/bar-index.md
cp tools/gauntlet/bar-index.md "$B/INDEX.md"
echo "fetch-ref: $n moments cut into $B"
