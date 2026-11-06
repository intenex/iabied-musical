#!/usr/bin/env bash
# English must not change: render the same frames from this tree's server and from a server of the base commit, and
# compare the PNGs' pixels. Exits 1 if any frame differs.
#   bash tools/i18n/english-same.sh <this server> <base server> <video> <times> [<w>x<h>]
#   bash tools/i18n/english-same.sh http://127.0.0.1:5442 http://127.0.0.1:5444 hopes-3d 2,14,71,123 1920x1080
set -u
A=$1; B=$2; V=$3; AT=$4; WH=${5:-1920x1080}
cd "$(dirname "$0")/../.."
D=$(mktemp -d "${TMPDIR:-/tmp}/english-same.XXXXXX")
npx tsx render/frames.ts --video "$V" --at "$AT" --w "${WH%x*}" --h "${WH#*x}" --out "$D/a" --base "$A" 2>&1 | grep -E "FAILED|retrying"
npx tsx render/frames.ts --video "$V" --at "$AT" --w "${WH%x*}" --h "${WH#*x}" --out "$D/b" --base "$B" 2>&1 | grep -E "FAILED|retrying"
bad=0; n=0
for f in "$D"/a/*.png; do
  g="$D/b/$(basename "$f")"
  n=$((n+1))
  if [ ! -s "$f" ] || [ ! -s "$g" ]; then echo "MISSING $(basename "$f")"; bad=$((bad+1)); continue; fi
  # identical files, or at least identical decoded pixels (the encoder could differ, the pixels may not)
  if ! cmp -s "$f" "$g"; then
    ma=$(ffmpeg -nostdin -v error -i "$f" -f rawvideo -pix_fmt rgba - | md5 -q)
    mb=$(ffmpeg -nostdin -v error -i "$g" -f rawvideo -pix_fmt rgba - | md5 -q)
    if [ "$ma" != "$mb" ]; then
      psnr=$(ffmpeg -nostdin -i "$f" -i "$g" -lavfi psnr -f null - 2>&1 | grep -o 'average:[^ ]*')
      echo "DIFF $V $WH $(basename "$f") $psnr"; bad=$((bad+1))
    fi
  fi
done
rm -rf "$D"
[ $bad = 0 ] && echo "ok $V $WH: $n frames identical" || echo "FAIL $V $WH: $bad of $n differ"
[ $bad = 0 ]
