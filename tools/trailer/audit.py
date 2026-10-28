"""Look at a trailer mix without ears: a loudness curve and spectrogram with every cut marked,
and a click check at each boundary.  python tools/trailer/audit.py <name>  (reads out/trailer/<name>-mix.wav + -timeline.json)"""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf, librosa
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
name = sys.argv[1] if len(sys.argv) > 1 else 'trailer'
y, sr = sf.read(ROOT / f'out/trailer/{name}-mix.wav', dtype='float32')
tl = json.loads((ROOT / f'out/trailer/{name}-timeline.json').read_text())
tl = tl['shots'] if isinstance(tl, dict) else tl  # build2 writes {segments, shots}
mono = y.mean(1)
hop = int(sr * 0.05)
rms = librosa.feature.rms(y=mono, frame_length=int(sr * 0.4), hop_length=hop)[0]
db = 20 * np.log10(rms + 1e-9)
S = librosa.amplitude_to_db(np.abs(librosa.stft(mono, n_fft=4096, hop_length=hop)), ref=np.max)
mel = librosa.feature.melspectrogram(S=librosa.db_to_amplitude(S) ** 2, sr=sr, n_mels=160)
mdb = librosa.power_to_db(mel, ref=np.max)
W, H1, H2 = 2400, 260, 320
img = Image.new('RGB', (W, H1 + H2 + 40), (8, 9, 12))
d = ImageDraw.Draw(img)
n = len(db)
xs = lambda i: int(i / n * W)
# loudness curve (-50..0 dBFS rms)
pts = [(xs(i), int(H1 - (max(-50, v) + 50) / 50 * H1)) for i, v in enumerate(db)]
for a, b in zip(pts, pts[1:]): d.line([a, b], fill=(120, 200, 255), width=2)
for lvl in (-10, -20, -30, -40):
    yy = int(H1 - (lvl + 50) / 50 * H1); d.line([(0, yy), (W, yy)], fill=(40, 40, 50))
# spectrogram
m = (np.clip((mdb + 80) / 80, 0, 1) * 255).astype(np.uint8)[::-1]
spec = Image.fromarray(m).resize((W, H2)).convert('L')
img.paste(Image.merge('RGB', (spec, spec.point(lambda v: int(v * 0.7)), spec.point(lambda v: int(v * 0.4)))), (0, H1 + 40))
dur = len(mono) / sr
for s in tl:
    x = int(s['start'] / dur * W)
    d.line([(x, 0), (x, H1 + H2 + 40)], fill=(255, 90, 60), width=1)
    d.text((x + 3, H1 + 4), s['id'][:10], fill=(230, 220, 200))
out = ROOT / f'out/trailer/look/{name}-audit.png'
img.save(out)
# clicks: big sample jumps at boundaries
print('boundary  jump(dB rel. local rms)')
for s in tl[1:]:
    i = int(round(s['start'] * sr))
    w = mono[max(0, i - 64):i + 64]
    if len(w) < 10: continue
    jump = np.abs(np.diff(w)).max(); local = np.sqrt(np.mean(mono[max(0, i - 4800):i + 4800] ** 2)) + 1e-6
    flag = ' <-- check' if jump / local > 1.5 else ''
    print(f"  {s['id']:12s} {s['start']:7.2f}  {20*np.log10(jump/local):6.1f}{flag}")
print('peak', 20 * np.log10(np.abs(y).max()), 'dBFS', out)
