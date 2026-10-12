# speedplot.py <out.png> <title> <a.json> [<b.json>]: speed per frame of the head and both hands (before grey, after colour)
import sys, json, math
from PIL import Image, ImageDraw
out, title, files = sys.argv[1], sys.argv[2], sys.argv[3:]
series = []
for f in files:
    rows = json.load(open(f))
    s = {}
    for k in ['head', 'handL', 'handR', 'hips']:
        v = []
        for i in range(1, len(rows)):
            p, q = rows[i-1]['j'][k], rows[i]['j'][k]
            dt = rows[i]['t'] - rows[i-1]['t']
            v.append((rows[i]['t'], math.dist(p, q) / dt))
        s[k] = v
    series.append(s)
W, H = 1600, 900
im = Image.new('RGB', (W, H), (250, 250, 250)); d = ImageDraw.Draw(im)
keys = ['head', 'handL', 'handR', 'hips']
cols = {'head': (200, 40, 40), 'handL': (40, 120, 200), 'handR': (40, 160, 60), 'hips': (150, 90, 20)}
t0 = series[0]['head'][0][0]; t1 = series[0]['head'][-1][0]
ph = (H - 60) // len(keys)
for ki, k in enumerate(keys):
    top = 40 + ki * ph
    vmax = max(max(v for _, v in s[k]) for s in series) * 1.05 + 1e-6
    d.rectangle([60, top, W - 20, top + ph - 20], outline=(180, 180, 180))
    d.text((64, top + 2), f'{k} m/s (max {vmax/1.05:.2f})', fill=cols[k])
    for si, s in enumerate(series):
        pts = [(60 + (t - t0) / (t1 - t0) * (W - 80), top + ph - 20 - v / vmax * (ph - 30)) for t, v in s[k]]
        c = (170, 170, 170) if (si == 0 and len(series) > 1) else cols[k]
        d.line(pts, fill=c, width=2 if si else 1)
    for tt in range(int(math.ceil(t0)), int(t1) + 1):
        x = 60 + (tt - t0) / (t1 - t0) * (W - 80)
        d.line([(x, top + ph - 20), (x, top + ph - 15)], fill=(0, 0, 0)); d.text((x - 4, top + ph - 14), str(tt), fill=(0, 0, 0))
d.text((60, 10), title + ('   grey: before, colour: after' if len(series) > 1 else ''), fill=(0, 0, 0))
im.save(out)
print(out)
