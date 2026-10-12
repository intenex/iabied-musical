#!/bin/zsh
# stack.sh <dir> <tag>: before|after per aspect (landscape stacked, portrait side by side)
D=$1; tag=$2
for an in land port; do
  if [ $an = land ]; then st=vstack; else st=hstack; fi
  ffmpeg -loglevel error -y -i $D/$tag-before-$an.mp4 -i $D/$tag-after-$an.mp4 -filter_complex "[0:v][1:v]$st=inputs=2[v]" -map "[v]" -map "0:a?" -c:v libx264 -crf 20 -preset veryfast -c:a copy $D/$tag-$an-before-after.mp4
done
ls -la $D/$tag-*-before-after.mp4
