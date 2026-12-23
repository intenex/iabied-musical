#!/bin/bash
# plates.sh SONG LOOK [FROM TO] : a staged song's frames as pictures, for the read-along to be laid over
#   LOOK  wide | tall (square for a shadow, CUT=1), or wide-ja etc. for the signs in another language (words/SONG.LANG.json)
#   FROM TO  seconds (default: the whole song)
#   out/plates/SONG/LOOK/00000.jpg ...   read by src/cinema/kit/plates.ts
# STAGE=out/numbers/stage (keep a copy of the build for a long run)   LANES=2 pieces at once   SAMPLES=16   SIZE=1080 (the shorter side)   STEP=1 (every nth frame)
# Render wide and tall first: they note which frames show words (lettered.txt), and a film in another language shares the
# rest with them (hard links, no rendering and no space).
# CUT=1  the performers alone, as .png pictures with a matte (and how near they are, near.txt), for src/cinema/kit/cutout.ts (a show of numbers/cutout.hpp; give FROM TO)
set -euo pipefail
cd "$(dirname "$0")/../.."
. tools/dev/gpu-lane.sh
song=$1 look=$2 from=${3:-0} to=${4:-}
size=${SIZE:-1080} s=${SAMPLES:-16} lanes=${LANES:-2} step=${STEP:-1}
long=$((size*16/9))
ext=jpg pack=(-c:v mjpeg -q:v 2 -pix_fmt yuvj444p); if [ -n "${CUT:-}" ]; then ext=png pack=(-c:v png -pix_fmt rgba -pred mixed -compression_level 6); export JF_CUTOUT=1; fi
case $look in tall*) w=$size h=$long;; square) w=$size h=$size;; *) w=$long h=$size;; esac
lang=en; case $look in *-*) lang=${look#*-};; esac
[ -n "$to" ] || to=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "public/audio/$song.m4a")
first=$(awk "BEGIN{printf \"%d\",$from*30+.5}") n=$(awk "BEGIN{x=($to-$from)*30/$step; printf \"%d\",x+.999}")
out=out/plates/$song/$look; mkdir -p "$out"
# Frames already there are kept, so a run that stopped picks up where it was. FRESH=1 makes them all again.
if [ -n "${FRESH:-}" ]; then for ((k=0;k<n;k++)); do rm -f "$out/$(printf %05d $((first+k*step))).$ext"; done; fi
if [ "$lang" != en ] && [ -z "${CUT:-}" ]; then
  mine=out/plates/$song/${look%%-*} notes=out/plates/$song/${look%%-*}/lettered.txt shared=0
  if [ -s "$notes" ]; then
    while read -r f; do
      a=$mine/$(printf %05d "$f").$ext b=$out/$(printf %05d "$f").$ext
      [ -s "$a" ] || continue
      [ "$a" -ef "$b" ] || ln -f "$a" "$b"
      shared=$((shared+1))
    done < <(awk -v a="$first" -v z="$((first+(n-1)*step))" -v s="$step" '{w[$1]=$2}END{for(f=a;f<=z;f+=s)if((f in w)&&w[f]==0)print f}' "$notes")
    echo "$out: $shared of $n pictures have no words and are shared with ${look%%-*}"
  fi
elif [ -z "${CUT:-}" ]; then export JF_LETTERED=$out/lettered.txt; else export JF_NEAR=$out/near.txt; fi
lane(){ # FIRST COUNT : one unbroken run of frames. All of it is played, only what is missing is drawn (JF_ONLY).
  local f=$1 c=$2 tmp=$out/.part-$1 ok=0 p k want
  rm -rf "$tmp"; mkdir -p "$tmp"
  echo "$todo" | awk -v a="$f" -v z="$((f+(c-1)*step))" '$1>=a&&$1<=z' > "$tmp/want"
  want=($(cat "$tmp/want")); export JF_ONLY=$tmp/want
  JF_LANG=$lang nice -n 10 "${STAGE:-out/numbers/stage}" "$song" "$w" "$h" "$s" "$f" "$c" "$step" |
    ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s "${w}x$h" -r 30 -i - "${pack[@]}" -start_number 0 "$tmp/%05d.$ext" || ok=1
  for p in "$tmp"/*.$ext; do
    [ -s "$p" ] || continue
    k=$out/$(printf %05d "${want[$((10#$(basename "$p" .$ext)))]}").$ext; [ -s "$k" ] || mv "$p" "$k"
  done
  rm -rf "$tmp"; return $ok
}
cuts=$([ -n "${CUT:-}" ] && echo "$first" || "${STAGE:-out/numbers/stage}" "$song" shots | awk '{printf "%d\n",$1*30+.5}')
missing(){ local k; for ((k=0;k<n;k++)); do [ -s "$out/$(printf %05d $((first+k*step))).$ext" ] || echo $((first+k*step)); done; }
for try in 1 2 3; do
  todo=$(missing); [ -n "$todo" ] || break
  # A run always starts at a cut, even if only a later frame of that shot is missing: clothes hang and swing by simulation,
  # so a run that started inside a shot would show a twitch at the join. Whole shots together, up to 600 frames.
  if [ "$step" = 1 ]; then
    runs=$( (echo "$cuts"; echo todo; echo "$todo") | awk 'BEGIN{i=0}$1=="todo"{q=1;next}!q{c[m++]=$1;next}
      {while(i+1<m&&c[i+1]<=$1){i++}if(!(i in z))o[k++]=i;z[i]=$1}
      END{for(j=0;j<k;j++){i=o[j];a=c[i];e=z[i];while(j+1<k&&o[j+1]==i+1&&e==c[i+1]-1&&z[i+1]-a<600){j++;i++;e=z[i]}print a,e-a+1}}')
  else runs="$first $n"; fi
  while read -r f c; do
    while [ "$(jobs -rp | wc -l)" -ge "$lanes" ]; do sleep .2; done
    lane "$f" "$c" || echo "stopped early at the run from frame $f; trying again" >&2 &
  done <<< "$runs"
  wait
done
left=$(missing | wc -l | tr -d ' ')
echo "$out: $((n-left)) of $n pictures, $(du -sh "$out" | cut -f1)"
[ "$left" = 0 ] || { echo "FAILED: $left pictures missing" >&2; exit 1; }
