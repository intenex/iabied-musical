#!/bin/bash
# [CARD_AT=seconds] tile.sh SONG IN DUR POSTER_AT [REV] : a staged song's homepage tile and poster, straight from its frames (docs/numbers.md).
#   IN DUR      seconds; the loop is one shot, and its last 0.6 s cross-fades into its first
#   POSTER_AT   the film time of the still (inside the loop, so the picture doesn't jump when the loop starts)
#   out/pages/iabied-SONG/tile/REV/SONG.mp4 .jpg (1280x720), SONG-sm.mp4 .jpg (640x360)
# Then list the song in PREVIEWS_MOVED (src/site/home/media.ts) and make its share card:
#   npx tsx scripts/og-cards.ts --only SONG --posters out/site/cards     (CARD_AT's picture; framed by FRAME in og-cards.ts)
# The songs still drawn by the page use tools/trailer/previews.py; same sizes, same settings.
set -euo pipefail
cd "$(dirname "$0")/../.."
song=$1 from=$2 dur=$3 still=$4 rev=${5:-r1} x=0.6
frames=out/plates/$song/wide dir=out/pages/iabied-$song/tile/$rev; mkdir -p "$dir"
read -r first n pick length fade < <(awk -v a="$from" -v d="$dur" -v s="$still" -v x="$x" 'BEGIN{printf "%d %d %05d %.4f %.4f\n",a*30+.5,(d+x)*30+.5,s*30+.5,int((d+x)*30+.5)/30,d-x}')
for size in "1280 720 25" "640 360 27"; do
  set -- $size; name=$song; [ "$1" = 640 ] && name=$song-sm
  nice -n 10 ffmpeg -nostdin -v error -y -framerate 30 -start_number "$first" -t "$length" -i "$frames/%05d.jpg" -filter_complex \
    "[0:v]scale=$1:$2:flags=lanczos,setsar=1,split[a][b];[a]trim=start=$x,setpts=PTS-STARTPTS[A];[b]trim=end=$x,setpts=PTS-STARTPTS[B];[A][B]xfade=transition=fade:duration=$x:offset=$fade,format=yuv420p[v]" \
    -map "[v]" -an -c:v libx264 -preset slow -crf "$3" -profile:v high -movflags +faststart -x264-params keyint=60 "$dir/$name.mp4"
  ffmpeg -nostdin -v error -y -i "$frames/$pick.jpg" -vf "scale=$1:$2:flags=lanczos" -frames:v 1 -update 1 -q:v 3 "$dir/$name.jpg"
done
mkdir -p out/site/cards; card=$(awk -v s="${CARD_AT:-$still}" 'BEGIN{printf "%05d",s*30+.5}'); cp "$frames/$card.jpg" "out/site/cards/$song.jpg"
ls -la "$dir" | awk 'NR>3{print $5,$9}'
