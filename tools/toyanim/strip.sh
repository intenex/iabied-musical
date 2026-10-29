#!/bin/bash
# Frame strips of a moment for judging motion by eye (anim-r1, 2026-10-30): renders <video> from <t0> to <t1> every <step> s at
# full size with render/frames.ts (Chrome for Testing), then tiles them <cols> across, each scaled to <tile> px wide, optionally
# cropped first (a box in 0..1 of the frame: x0,y0,x1,y1), into <out>.jpg; the PNGs stay in <out>/ unless KEEP=0.
#   bash tools/toyanim/strip.sh <video> <t0> <t1> <step> <out> [land|port] [query] [crop] [cols] [tile] [base]
#   e.g. bash tools/toyanim/strip.sh book-16 33.4 34.4 0.0667 /tmp/s16 land '&toyoff=holdlife' 0.25,0,0.75,0.6 4 480
set -uo pipefail
V=$1; T0=$2; T1=$3; ST=$4; O=$5; ASP=${6:-land}; Q=${7:-}; CROP=${8:-}; COLS=${9:-4}; TILE=${10:-480}; BASE=${11:-http://127.0.0.1:5300}
T=$(cd "$(dirname "$0")/../.." && pwd)
N=$(ls -d $HOME/.nvm/versions/node/v22.* 2>/dev/null | sort -V | tail -1); [ -n "$N" ] && export PATH=$N/bin:$PATH
if [ "$ASP" = port ]; then W=${W:-720}; H=${H:-1280}; else W=${W:-1280}; H=${H:-720}; fi
AT=$(python3 -c "
t0,t1,st=$T0,$T1,$ST
n=int(round((t1-t0)/st))
print(','.join('%.4f'%(t0+i*st) for i in range(n+1)))")
mkdir -p "$O"
cd "$T" && npx tsx render/frames.ts --video "$V" --at "$AT" --w $W --h $H --base "$BASE" --out "$O" ${Q:+--q "$Q"} > "$O/frames.log" 2>&1 || { echo "frames failed: $O/frames.log"; exit 1; }
python3.11 -I - "$O" "$CROP" "$COLS" "$TILE" <<'EOF'
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
o, crop, cols, tile = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
fs = sorted(glob.glob(os.path.join(o, '*.png')))
if not fs:
    sys.exit('no frames')
try:
    font = ImageFont.truetype('/System/Library/Fonts/SFNS.ttf', 16)
except OSError:
    font = ImageFont.load_default()
tiles = []
for f in fs:
    im = Image.open(f).convert('RGB')
    if crop:
        x0, y0, x1, y1 = map(float, crop.split(','))
        im = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
    im = im.resize((tile, max(1, round(im.height * tile / im.width))), Image.LANCZOS)
    t = os.path.basename(f).rsplit('_', 1)[1][:-4]
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 64, 20), fill=(0, 0, 0))
    d.text((4, 2), f'{float(t):.3f}', fill=(255, 255, 255), font=font)
    tiles.append(im)
w, h = tiles[0].size
rows = (len(tiles) + cols - 1) // cols
sheet = Image.new('RGB', (w * min(cols, len(tiles)), h * rows))
for i, im in enumerate(tiles):
    sheet.paste(im, ((i % cols) * w, (i // cols) * h))
sheet.save(o + '.jpg', quality=88)
print(o + '.jpg', len(tiles), 'frames')
EOF
[ "${KEEP:-1}" = 0 ] && rm -f "${O:?}"/*.png
exit 0
