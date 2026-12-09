#!/usr/bin/env bash
# book-05: reframed copies of two takes, used by edit.json (stitch.py has no crop field).
# w08-a cuts by itself at 4.375 s to a wide in which June's chair is empty; w08-b is a wide in
# which Felix's chair is empty. Each crop keeps only the person speaking. Run from the repo root
# after the takes are filed; it writes next to the takes in out/seedance/05/takes/.
#   bash show/seedance/05/crops.sh
set -euo pipefail
T=out/seedance/05/takes
crop() {  # <take> <crop filter> : writes <take>-crop.mp4, same frames and sound
  ffmpeg -v error -nostdin -y -i "$T/$1.mp4" -vf "$2,setsar=1" -c:v libx264 -crf 12 -preset slow \
    -pix_fmt yuv420p -c:a copy "$T/$1-crop.mp4"
  echo "$T/$1-crop.mp4"
}
crop w08-a-t01 "crop=iw*0.55:ih*0.55:iw*0.45:ih*0.08"   # Felix at the table with the offer letter (from 4.375 s)
crop w08-b-t01 "crop=iw*0.55:ih*0.55:0:ih*0.08"         # June at the table, the empty chair and pint cropped out
