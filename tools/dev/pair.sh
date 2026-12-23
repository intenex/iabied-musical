#!/bin/bash
# pair.sh SHOW OUT.png t,t,... : quick stills of each moment, 9:16 on top and 16:9 below (env STAGE, COLS, TALL=1 for 9:16 only)
. "$(dirname "$0")/gpu-lane.sh"
S=${STAGE:-out/numbers/stage-rel}; F=$(python3 -c "print(','.join(str(round(float(t)*30)) for t in '$3'.split(',')))"); N=$(tr ',' '\n' <<< "$F" | wc -l | tr -d ' '); C=${COLS:-8}; R=$(((N+C-1)/C))
if [ -z "$TALL" ]; then $S $1 640 360 4 $F 2>/dev/null | ffmpeg -nostdin -v error -y -f rawvideo -pix_fmt rgba -s 640x360 -i - -vf "scale=300:-1,tile=${C}x$R" -frames:v 1 -update 1 $2.w.png; fi
$S $1 360 640 4 $F 2>/dev/null | ffmpeg -nostdin -v error -y -f rawvideo -pix_fmt rgba -s 360x640 -i - -vf "scale=300:-1,tile=${C}x$R" -frames:v 1 -update 1 $2.t.png
if [ -z "$TALL" ]; then ffmpeg -nostdin -v error -y -i $2.t.png -i $2.w.png -filter_complex vstack -frames:v 1 -update 1 $2; rm $2.t.png $2.w.png; else mv $2.t.png $2; fi
