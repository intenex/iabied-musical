#!/usr/bin/env python3
"""summary.py <rel dir> <out dir> <film:rev>...: per film, the white-eye stretches (iris under 15% of a face-on disc), per eye and
aspect, from the eye pass's records; and the worst one's crop from the release's HLS (largest eye x most hidden)"""
import json, re, sys, os, subprocess
from PIL import Image, ImageDraw
REPO = os.environ.get('REPO', os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')))
D, OUT = sys.argv[1], sys.argv[2]
OLDY = {'book-01', 'book-01~why-quit', 'book-02', 'book-07', 'book-11', 'book-11~balance'}  # notes gave y from the bottom
os.makedirs(OUT, exist_ok=True)
lines = []
for spec in sys.argv[3:]:
    v, rev = spec.split(':')
    f = f'{D}/{v}/{v}-qa.json'
    if not os.path.exists(f):
        lines.append(f'{v}: MISSING'); continue
    recs = [r for r in json.load(open(f))['records'] if r['kind'] == 'iris-hidden' and r['depth'] > 0.85]
    if not recs:
        lines.append(f'{v} ({rev}): none'); continue
    groups = {}
    for r in sorted(recs, key=lambda r: r['t']):
        key = (r['a'], r['b'])
        g = groups.setdefault(key, [])
        if g and r['t'] - g[-1][-1]['t'] <= 0.25: g[-1].append(r)
        else: g.append([r])
    out = []
    best = None
    for (eye, asp), gs in groups.items():
        for g in gs:
            turns = [float(re.search(r'turned (-?\d+)° across', r['note']).group(1)) for r in g]
            shares = [1 - r['depth'] for r in g]
            out.append((g[0]['t'], f"{eye} {asp} {g[0]['t']:.1f}-{g[-1]['t']:.1f} s ({len(g)}), {min(shares)*100:.0f}-{max(shares)*100:.0f}% of the iris, turned {min(turns, key=abs):.0f} to {max(turns, key=abs):.0f}° across"))
            for r in g:
                px = float(re.search(r'of (\d+) px at', r['note']).group(1))
                sc = px * r['depth']
                if best is None or sc > best[0]: best = (sc, r, asp)
    out.sort()
    lines.append(f'{v} ({rev}):')
    lines += ['  ' + o[1] for o in out]
    # the worst one's crop
    _, r, asp = best
    m = re.search(r"frame's x ([\d.]+), y ([\d.]+) from the top", r['note'])
    x, y = float(m.group(1)), float(m.group(2))
    if v in OLDY: y = 1 - y
    A = 'portrait' if asp == 'port' else 'landscape'
    png = f'{OUT}/{v}-{asp}-{r["t"]:.2f}.png'
    n = round(r['t'] * 30)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{REPO}/out/films-site/{v}/{rev}/{A}/v1080/index.m3u8', '-vf', f"select='eq(n\\,{n})'", '-vsync', '0', '-frames:v', '1', png], check=False)
    if os.path.exists(png):
        im = Image.open(png).convert('RGB'); W, H = im.size
        cx, cy = x * W, y * H; rr = 120
        crop = im.crop((int(cx - rr), int(cy - rr), int(cx + rr), int(cy + rr))).resize((360, 360))
        small = im.resize((W // 3, H // 3)); d = ImageDraw.Draw(small)
        d.rectangle([cx / 3 - 40, cy / 3 - 40, cx / 3 + 40, cy / 3 + 40], outline=(255, 0, 220), width=3)
        sheet = Image.new('RGB', (small.width + 360, max(small.height, 360)), (0, 0, 0))
        sheet.paste(small, (0, 0)); sheet.paste(crop, (small.width, 0))
        dd = ImageDraw.Draw(sheet); dd.text((8, 8), f"{v} {rev} {asp} {r['t']:.2f}s {r['a']} {(1-r['depth'])*100:.0f}% iris", fill=(255, 255, 255))
        sheet.save(f'{OUT}/{v}-worst.jpg', quality=86)
        os.remove(png)
        lines.append(f'  worst: {OUT}/{v}-worst.jpg')
print('\n'.join(lines))
