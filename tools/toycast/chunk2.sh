#!/bin/zsh
# chunk.sh <video> <from> <to> <outdir> <tag>: before and after (SPECS="before:<port> after:<port>", default before:5194 after:5189) chunks, landscape 1280x720 and
# portrait 720x1280, one job at a time with 2 workers, then side-by-side before|after per aspect
cd ${0:A:h}/../..
v=$1; a=$2; b=$3; D=$4; tag=$5
mkdir -p $D
for spec in ${=SPECS:-before:5194 after:5189}; do n=${spec%%:*}; p=${spec##*:}
  for asp in land:1280:720 port:720:1280; do an=${asp%%:*}; r=${asp#*:}; w=${r%%:*}; h=${r##*:}
    npx tsx render/render.ts --video $v --base http://127.0.0.1:$p --w $w --h $h --fps 30 --workers 2 --from $a --to $b --audio public/show/audio/$v.m4a --out $D/$tag-$n-$an.mp4 > $D/$tag-$n-$an.log 2>&1
    echo "$tag $n $an: $(tail -1 $D/$tag-$n-$an.log)"
  done
done
for an in land port; do
  if [ $an = land ]; then st=vstack; else st=hstack; fi
  ffmpeg -loglevel error -y -i $D/$tag-before-$an.mp4 -i $D/$tag-after-$an.mp4 -filter_complex "[0:v][1:v]$st=inputs=2[v]" -map "[v]" -map "0:a?" -c:v libx264 -crf 20 -preset veryfast -c:a copy $D/$tag-$an-before-after.mp4
done
ls -la $D/$tag-*-before-after.mp4
