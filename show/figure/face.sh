#!/bin/bash
# face.sh NAME "FILM:SECOND ..." [WIDTH] : 1920x1080 stills cropped to the middle, for faces; out/figure/NAME.png
set -euo pipefail
cd "$(dirname "$0")/../.."
l=(); for p in $2; do l+=("$p:${X:-480}:${Y:-60}:960:672"); done; show/figure/crop.sh "$1" "${l[*]}"
