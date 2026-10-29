#!/usr/bin/env python3
"""A before/after lip-sync review clip (pixar-lips, 2026-10-29).

    ~/.venvs/iabied-align/bin/python tools/toyface/lipsclip.py --a before.mp4 --b after.mp4 --track track.json \
        --t0 50.2 --timing public/show/timing/book-19.json --out out/review/10-lips-<step>-<film>-<t0>-<t1>-<aspect>.mp4 \
        [--labels "before,after"] [--crop 0.55] [--who JUNE]

Two renders of the same span (render/render.ts --from t0 --to t1, same size, same aspect) side by side: the full frames on
top, under them each frame's mouth cropped round the speaking character's mouth (tools/toyface/mouthtrack.mts's track,
eased within a shot) at `crop` x the face's height, as big in a wide as in a close, and under those the audio's wave over the whole span with every word
of the timing at its start, a playhead and the speaker's name. The sound is clip a's. Streams frame by frame (two ffmpeg
decoders into one encoder), so any length fits in memory.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('--a', required=True)
ap.add_argument('--b', required=True)
ap.add_argument('--track', required=True)
ap.add_argument('--t0', type=float, required=True)
ap.add_argument('--timing', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--labels', default='before,after')
ap.add_argument('--crop', type=float, default=0.55, help='the mouth crop height, x the face height')
ap.add_argument('--who', default='', help='always crop this character (default: whoever speaks, else the last one)')
ap.add_argument('--fps', type=float, default=30.0)
A = ap.parse_args()

FONT = '/System/Library/Fonts/SFNS.ttf'
font = ImageFont.truetype(FONT, 18)
small = ImageFont.truetype(FONT, 13)


def probe(path: str) -> tuple[int, int, int]:
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries',
                        'stream=width,height,nb_read_packets', '-of', 'json', path], capture_output=True, text=True, check=True)
    s = json.loads(r.stdout)['streams'][0]
    return int(s['width']), int(s['height']), int(s['nb_read_packets'])


W, H, NA = probe(A.a)
W2, H2, NB = probe(A.b)
if (W, H) != (W2, H2):
    sys.exit(f'the clips differ in size: {W}x{H} and {W2}x{H2}')
N = min(NA, NB)
port = H > W
track = json.load(open(A.track))
tr = {round(f['t'] * A.fps): f for f in track['frames']}
timing = json.load(open(A.timing))
lines = timing.get('lines', [])
t0 = A.t0
dur = N / A.fps

# who speaks at t (a line's span, eased 0.3 s either side), for the crop's subject and the label
def speaker(t: float) -> str:
    best, bd = '', 9.0
    for l in lines:
        d = 0.0 if l['t0'] <= t <= l['t1'] else min(abs(t - l['t0']), abs(t - l['t1']))
        if d < bd:
            best, bd = l['speaker'], d
    return best if bd < 0.6 else ''


# the crop centre and size per frame: the mouth (u, v) and the face's height, eased within a shot (a cut jumps)
cent: list[tuple[float, float, float] | None] = []
prev = None
last = ''
for i in range(N):
    t = t0 + i / A.fps
    f = tr.get(round(t * A.fps))
    who = A.who or speaker(t) or last
    if f is None or who.upper() not in {k.upper() for k in f['actors']}:
        # the subject off screen: the other one on screen, if any
        act = f['actors'] if f else {}
        on = [k for k, v in act.items() if 0 <= v['u'] <= 1 and 0 <= v['v'] <= 1]
        who = on[0] if on else who
    last = who
    a = None
    if f:
        for k, v in f['actors'].items():
            if k.upper() == who.upper() and -0.1 <= v['u'] <= 1.1 and -0.1 <= v['v'] <= 1.1:
                a = (v['u'], v['v'], v['faceH'], f['shot'])
    if a is None:
        cent.append(None)
        prev = None
        continue
    u, v, fh, shot = a
    if prev and prev[3] == shot and abs(u - prev[0]) < 0.08 and abs(v - prev[1]) < 0.08:
        k = 0.35
        u, v, fh = prev[0] + (u - prev[0]) * k, prev[1] + (v - prev[1]) * k, prev[2] + (fh - prev[2]) * k
    prev = (u, v, fh, shot)
    cent.append((u, v, fh))

# the layout: [a | b] full frames, [a | b] mouths, the wave strip
if port:
    tw, th = 360, 640
    cw, ch = 360, 360
else:
    tw, th = 640, 360
    cw, ch = 640, 360
WS = 130
OW, OH = 2 * tw, th + ch + WS
OW += OW % 2
OH += OH % 2

# the wave: clip a's audio over the span, as the peak per output column
pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', A.a, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True, check=True).stdout
y = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
cols = OW
per = max(1, int(len(y) / cols))
env = np.array([np.abs(y[i * per:(i + 1) * per]).max() if (i + 1) * per <= len(y) else 0.0 for i in range(cols)])
env = env / (env.max() + 1e-6)
wave = Image.new('RGB', (OW, WS), (16, 18, 22))
dw = ImageDraw.Draw(wave)
mid = 70
for x in range(cols):
    hh = int(env[x] * 50)
    dw.line([(x, mid - hh), (x, mid + hh)], fill=(90, 140, 190))
# the words at their starts (their speaker's initial), in the span
for l in lines:
    for w in l.get('words', []):
        if t0 - 0.05 <= w['t0'] <= t0 + dur:
            x = int((w['t0'] - t0) / dur * OW)
            dw.line([(x, 14), (x, WS - 4)], fill=(70, 70, 70))
            dw.text((x + 2, 2), w['text'], font=small, fill=(230, 230, 230))

def label(img: Image.Image, text: str, at=(8, 6)):
    d = ImageDraw.Draw(img)
    d.rectangle([at[0] - 4, at[1] - 2, at[0] + 9 * len(text) + 8, at[1] + 22], fill=(0, 0, 0))
    d.text(at, text, font=font, fill=(255, 255, 255))


def dec(path: str):
    return subprocess.Popen(['ffmpeg', '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)


pa, pb = dec(A.a), dec(A.b)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(A.fps), '-i', '-',
                        '-ss', '0', '-i', A.a, '-map', '0:v', '-map', '1:a?', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
                        '-c:a', 'aac', '-b:a', '160k', '-shortest', A.out], stdin=subprocess.PIPE)
labs = A.labels.split(',')
fsz = W * H * 3
for i in range(N):
    ra, rb = pa.stdout.read(fsz), pb.stdout.read(fsz)
    if len(ra) < fsz or len(rb) < fsz:
        break
    fa = Image.frombytes('RGB', (W, H), ra)
    fb = Image.frombytes('RGB', (W, H), rb)
    out = Image.new('RGB', (OW, OH), (0, 0, 0))
    t = t0 + i / A.fps
    for k, fr in enumerate((fa, fb)):
        top = fr.resize((tw, th), Image.LANCZOS)
        label(top, f'{labs[k]}  {t:.2f}s')
        out.paste(top, (k * tw, 0))
        c = cent[i]
        if c is None:
            m = Image.new('RGB', (cw, ch), (40, 40, 40))
            label(m, 'mouth off screen')
        else:
            u, v, fh = c
            # the crop: the lower face, `crop` x the face's height, whatever the shot (a wide shot's mouth as big as a close's);
            # at least H/12, at most H/2
            bh = min(H / 2, max(H / 12, fh * H * A.crop))
            bw = bh * cw / ch
            # (qa.ts's mouth point sits a little over the lips' line: the crop's centre a touch lower)
            cx, cy = u * W, v * H + 0.05 * fh * H
            box = (int(cx - bw / 2), int(cy - bh / 2), int(cx + bw / 2), int(cy + bh / 2))
            m = fr.crop(box).resize((cw, ch), Image.LANCZOS)
            label(m, f'{labs[k]} mouth x{cw / bw / (tw / W):.1f}')
        out.paste(m, (k * cw, th))
    wv = wave.copy()
    d = ImageDraw.Draw(wv)
    x = int(i / max(1, N - 1) * (OW - 1))
    d.line([(x, 14), (x, WS)], fill=(255, 210, 80), width=2)
    sp = speaker(t)
    if sp:
        d.text((OW - 90, WS - 22), sp.lower(), font=small, fill=(255, 210, 80))
    out.paste(wv, (0, th + ch))
    enc.stdin.write(out.tobytes())
enc.stdin.close()
enc.wait()
pa.kill()
pb.kill()
print(f'wrote {A.out} ({N} frames, {OW}x{OH})')
