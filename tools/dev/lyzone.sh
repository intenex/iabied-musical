#!/bin/bash
# lyzone.sh SONG VIDEO [tall] [FROM TO] : the read-along over a quick still from late in every shot of a staged song, before its final
# frames exist: does a card cover a face, a sign, a hand? Two or three minutes a song; contact sheets out/numbers/lyzone/SONG-LOOK-N.png,
# with each picture's time on the terminal in the same order.
#   bash tools/dev/lyzone.sh and-yet andyet-3d          LATE=.72 looks that far into each shot   STAGE=out/numbers/stage-rel
#   AT="140.9 176.6" bash tools/dev/lyzone.sh ...      only these moments, on a sheet of three columns
# The folds of the clothes are rough here (JF_DRAFT); everything else stands where the film has it.
set -euo pipefail
cd "$(dirname "$0")/../.."; root=$PWD
song=$1 video=$2 look=${3:-wide} from=${4:-0} to=${5:-99999} S=${STAGE:-out/numbers/stage-rel} port=${PORT:-5182}
w=960 h=540 cols=6 rows=6 tile=420; if [ "$look" = tall ]; then w=540 h=960 cols=12 rows=4 tile=210; fi
dir=$root/out/numbers/lyzone; if [ -n "${AT:-}" ]; then cols=3 rows=4 tile=800; [ "$look" = wide ] || { cols=6 rows=2 tile=400; }; dir=$dir/at; fi
mkdir -p "$dir/plates/$song/$look" "$dir/$song-$look"; find "$dir/plates/$song/$look" "$dir/$song-$look" -type f -delete
list=$($S "$song" shots | awk -v l="${LATE:-.72}" -v a="$from" -v b="$to" '{t[n++]=$1}END{for(i=0;i<n;i++){e=(i+1<n?t[i+1]:t[i]+3);m=t[i]+(e-t[i])*l;if(m>=a&&m<b)printf "%s%d",(k++?",":""),m*30}}')
[ -z "${AT:-}" ] || list=$(printf '%s\n' $AT | awk '{printf "%s%d",(NR>1?",":""),$1*30+.5}')
( . tools/dev/gpu-lane.sh; JF_DRAFT=1 $S "$song" $w $h 3 "$list" 2>/dev/null ) | ffmpeg -nostdin -v error -y -f rawvideo -pix_fmt rgba -s ${w}x$h -i - -q:v 3 "$dir/plates/p%05d.jpg"
i=0; for f in ${list//,/ }; do i=$((i+1)); mv "$dir/plates/$(printf p%05d $i).jpg" "$dir/plates/$song/$look/$(printf %05d "$f").jpg"; done
PLATES_DIR=$dir/plates npx vite --port "$port" --strictPort --host 127.0.0.1 > "$dir/server.log" 2>&1 & server=$!
trap 'kill $server 2>/dev/null; pkill -P $server 2>/dev/null; true' EXIT
for _ in $(seq 40); do curl -sfo /dev/null "http://127.0.0.1:$port/studio/" && break; sleep .5; done
nice -n 10 npx tsx render/frames.ts --video "$video" --w $w --h $h --at "$(tr , '\n' <<< "$list" | awk '{printf "%s%.4f",(NR>1?",":""),$1/30+.004}')" --out "$dir/$song-$look" --base "http://127.0.0.1:$port" > "$dir/frames.log" 2>&1
n=$(ls "$dir/$song-$look" | wc -l | tr -d ' '); rm -f "$dir/$song-$look-"*.png
ffmpeg -nostdin -v error -y -pattern_type glob -i "$dir/$song-$look/*.png" -vf "scale=$tile:-2,tile=${cols}x$rows" "$dir/$song-$look-%d.png"
echo "$n stills of $song $look, $cols to a row:"; tr , '\n' <<< "$list" | awk -v c=$cols '{printf "%.1f%s",$1/30,(NR%c?" ":"\n")}END{print ""}'
