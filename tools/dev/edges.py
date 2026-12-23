"""The work of edges.sh: SHOW W H, with the stage program in $STAGE."""
import os, subprocess, sys
import numpy as np

show, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
stage, T = os.environ['STAGE'], 30
cuts = [round(float(x) * 30) for x in subprocess.run([stage, show, 'shots'], stdout=subprocess.PIPE, check=True).stdout.split()]
lo, hi = (float(x) * 30 for x in os.environ.get('RANGE', '0 1e6').split())
cuts = [c for c in cuts if c >= max(4, lo) and c <= hi]
frames = sorted({f for c in cuts for f in range(c - 4, c + 5)})
run = subprocess.Popen([stage, show, str(W), str(H), '4', ','.join(map(str, frames))], stdout=subprocess.PIPE)
pic, whole, rows = {}, {}, []
for f in frames:
    b = run.stdout.read(W * H * 4)
    if len(b) < W * H * 4:
        print(f'STOPPED at frame {f}: nothing after it was checked')
        break
    whole[f] = np.frombuffer(b, np.uint8).reshape(H, W, 4)[:, :, :3]
    pic[f] = whole[f].astype(np.float32).mean(2)


def moved(a, b):
    d = np.abs(pic[a] - pic[b])[:H // T * T, :W // T * T]
    return d.reshape(H // T, T, W // T, T).mean((1, 3))


print(f'{show} {W}x{H}: {len(cuts)} cuts')
for c in cuts:
    if c + 4 not in pic or c - 4 not in pic:
        continue
    near = [k for k in cuts if k != c and abs(k - c) < 5]
    if near:
        print(f'{c / 30:8.3f}s: another cut {min(abs(k - c) for k in near)} frames away, look yourself')
        continue
    seen = False
    a = [moved(c + k, c + k + 1) for k in range(3)]
    b = [moved(c - 2 - k, c - 1 - k) for k in range(2)]
    for what, x, y in (('first frame', a[0], np.maximum(a[1], a[2])), ('second frame', a[1], np.maximum(a[0], a[2])), ('last frame', b[0], b[1])):
        hit = (x > 5) & (x > 2.6 * (y + .8))
        if hit.any():
            print(f'{c / 30:8.3f}s frame {c}: {what}: {int(hit.sum())} tiles, {x[hit].max():.0f}')
            seen = True
    if seen:
        rows.append(np.concatenate([whole[c + k] for k in range(-3, 4)], 1))
if rows and os.environ.get('SHEET'):
    sheet = np.concatenate(rows, 0)
    subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{sheet.shape[1]}x{sheet.shape[0]}',
                    '-i', '-', '-vf', f'scale=iw*{280 / W if W > H else 170 / W}:-1', '-frames:v', '1', os.environ['SHEET']], input=sheet.tobytes(), check=True)
