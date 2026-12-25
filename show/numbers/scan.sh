#!/bin/bash
# scan.sh faces|cropped|signs|pops SHOW... : a check of every frame of whole songs in both shapes (checks.hpp), no picture drawn -> out/numbers/scan.d/<check>-<show>.txt
# faces = an arm or a prop across a face that looks our way, or pushed into a head; cropped = the edge of the picture through a face, or only a sleeve in it;
# signs = the edge of the picture through a line of words; pops = something appears, vanishes or jumps without a cut.
# Two processes at a time, on the CPU only: about 15 minutes a song. Keeps the pieces it has; FRESH=1 starts again. STAGE=another build
set -euo pipefail
cd "$(dirname "$0")/../.."
d=out/numbers/scan.d; mkdir -p "$d"
if [ "${1:-}" = piece ]; then # one piece of a song: piece CHECK SHOW SHAPE FROM
  o=$d/$2-$3-$4-$(printf %05d "$5").txt; [ -e "$o" ] && exit 0
  w=; [ "$4" = tall ] && w=tall
  "$d/stage" "$3" "$2" $w "$5" 1000 > "$o.now" && mv "$o.now" "$o"; exit
fi
check=$1; shift
cp "${STAGE:-out/numbers/stage}" "$d/stage" # a build meanwhile doesn't touch the running scan
for show in "$@"; do
  [ -z "${FRESH:-}" ] || find "$d" -name "$check-$show-*" -delete
  last=$("$d/stage" "$show" shots | awk 'END{printf "%d",$1*30+900}')
  for shape in wide tall; do for ((f=0;f<last;f+=1000)); do echo "piece $check $show $shape $f"; done; done | nice -n 10 xargs -P 2 -L 1 bash "$0"
  cat "$d/$check-$show-"*.txt > "$d/$check-$show.txt"; echo "$d/$check-$show.txt: $(wc -l < "$d/$check-$show.txt" | tr -d ' ') findings"
done
