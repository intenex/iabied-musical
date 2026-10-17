#!/bin/bash
# usage: tools/gauntlet/refcut.sh <video> <t0> <dur> <outprefix> [still_t]
#
# Cuts one reference moment for the Pixar bar (docs/17-pixar-bar.md, ref/pixar/bar/INDEX.md):
#   <outprefix>.jpg        one full-resolution still at still_t (default: the middle of the strip), at most 1920 px wide
#   <outprefix>_strip.jpg  a 12 fps strip from t0 for dur seconds: 6 columns, each tile 480 px wide, with the source time
#                          (seconds into the clip) burned into the top-left corner of every tile
# Times are seconds (decimals fine). Pick t0 so the action (a word, a laugh, a head turn, a step) sits inside the strip;
# 2-3 s is the usual dur. Name the files <film>_<still_t> so the still's time is in the name, e.g.
#   tools/gauntlet/refcut.sh ref/pixar/trailers/luca.mp4 111.0 2.5 ref/pixar/bar/gesture/luca_112.0 112.0
# Needs ffmpeg and ImageMagick 7 (magick); the time is drawn by magick, so ffmpeg needs no drawtext.
set -euo pipefail
if [ $# -lt 4 ]; then sed -n '2,12p' "$0"; exit 1; fi
V=$1; T0=$2; DUR=$3; OUT=$4
ST=${5:-$(awk -v a="$T0" -v d="$DUR" 'BEGIN{printf "%.2f", a + d / 2}')}
FPS=12; COLS=6; TILE=480
FONT=${REFCUT_FONT:-Menlo-Bold}
# a monospace bold if this machine has one, else magick's default font (grep reads all of the list: no SIGPIPE under pipefail)
for f in "$FONT" DejaVu-Sans-Mono-Bold Courier-Bold ''; do
  FONT=$f; [ -z "$f" ] && break
  magick -list font 2>/dev/null | grep "Font: $f\$" > /dev/null && break
done
FONTARG=(); [ -n "$FONT" ] && FONTARG=(-font "$FONT")
mkdir -p "$(dirname "$OUT")"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/refcut.XXXXXX"); trap 'rm -rf "$TMP"' EXIT

# the still: accurate input seek, one frame, scaled down to 1920 wide only if larger
ffmpeg -v error -y -ss "$ST" -i "$V" -frames:v 1 -vf "scale='min(1920,iw)':-2" -q:v 2 "$OUT.jpg"

# the strip frames: 12 fps from t0 (frame k is at t0 + k/12), 480 px wide
ffmpeg -v error -y -ss "$T0" -i "$V" -t "$DUR" -vf "fps=$FPS,scale=$TILE:-2" -q:v 2 "$TMP/f_%04d.jpg"
n=0
for f in "$TMP"/f_*.jpg; do
  label=$(awk -v a="$T0" -v k="$n" -v r="$FPS" 'BEGIN{printf "%.2f", a + k / r}')
  magick "$f" -gravity NorthWest ${FONTARG[@]+"${FONTARG[@]}"} -pointsize 26 -fill white -undercolor '#000000c0' \
    -annotate +6+6 " $label " "$TMP/a_$(printf %04d "$n").jpg"
  n=$((n + 1))
done
[ "$n" -gt 0 ] || { echo "refcut: no frames cut from $V at $T0" >&2; exit 1; }
magick montage "$TMP"/a_*.jpg -tile "${COLS}x" -geometry +2+2 -background '#111111' -quality 90 "${OUT}_strip.jpg"
echo "$OUT.jpg (still at ${ST}s) + ${OUT}_strip.jpg ($n frames, ${T0}s + ${DUR}s)"
