"""Check generated scores against the plan: length, tempo, key (D minor), and loudness per section.
    ~/.venvs/iabied-align/bin/python -I tools/trailer/score_check.py a b c"""
import sys
from pathlib import Path
import numpy as np, librosa

ROOT = Path(__file__).resolve().parents[2]
SECTIONS = [('cold open', 16), ('the race', 16), ('the machine', 16), ('the evidence', 24), ('the revelation', 12), ('the build', 12)]
MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
NOTES = 'C C# D D# E F F# G G# A A# B'.split()
for name in sys.argv[1:]:
    y, sr = librosa.load(ROOT / f'out/trailer/score/{name}.mp3', sr=22050, mono=True)
    tempo, beats = librosa.beat.beat_track(y=y, sr=sr)
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr).mean(1)
    scores = [(np.corrcoef(np.roll(MAJ, k), chroma)[0, 1], f'{NOTES[k]} major') for k in range(12)] + \
             [(np.corrcoef(np.roll(MIN, k), chroma)[0, 1], f'{NOTES[k]} minor') for k in range(12)]
    scores.sort(reverse=True)
    t, out = 0, []
    for sec, d in SECTIONS:
        seg = y[int(t * sr):int((t + d) * sr)]
        out.append(f'{sec[:10]} {20 * np.log10(np.sqrt(np.mean(seg ** 2)) + 1e-9):5.1f}dB')
        t += d
    print(f'{name}: {len(y) / sr:.1f}s tempo {float(np.atleast_1d(tempo)[0]):.1f} key {scores[0][1]} ({scores[0][0]:.2f}), {scores[1][1]} | ' + ' | '.join(out))
