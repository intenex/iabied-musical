"""Sync sheet: the vocal stem's spectrogram with every aligned word drawn on it.

One row per N bars; bar lines and beats from the score warp; each word start
is a tick coloured by how it was found (audio evidence vs guess), labelled
with the word. Any line placed without audio evidence is listed in red at the
top. This is the visual QA for every take: word ticks must sit on the left
edge of their syllable's energy.

    python3 tools/align/syncsheet.py --song grown-not-crafted [--bars 4] [--from 0 --to 30]
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

from common import ROOT, load_audio, resolve_song_dir

COL = {'ctc': '#3DDC84', 'asr': '#9BE15D', 'gapctc': '#35C9FF', 'template': '#C77DFF', 'onset': '#FFB35C', 'manual': '#F2F2F2',
       'interp': '#FF6B6B', 'grid': '#FF3B2F', None: '#FF3B2F'}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--song', required=True)
    ap.add_argument('--timing', default=None)
    ap.add_argument('--stem', default=None, help='vocal stem wav (default: newest in work/stems)')
    ap.add_argument('--bars', type=int, default=4, help='bars per row')
    ap.add_argument('--from', dest='t0', type=float, default=0.0)
    ap.add_argument('--to', dest='t1', type=float, default=None)
    ap.add_argument('--out', default=None)
    args = ap.parse_args()

    import librosa
    import matplotlib

    matplotlib.use('Agg')
    import matplotlib.pyplot as plt

    sd = resolve_song_dir(args.song)
    timing = json.loads(Path(args.timing or sd / 'timing.json').read_text())
    stems = sorted((sd / 'work' / 'stems').glob('*/vocals.wav'), key=lambda p: p.stat().st_mtime)
    stem = Path(args.stem) if args.stem else stems[-1]
    sr = 16000
    y = load_audio(stem, sr)
    hop = 160
    S = librosa.power_to_db(librosa.feature.melspectrogram(y=y, sr=sr, hop_length=hop, n_mels=80, fmin=60, fmax=7600),
                            ref=np.max)
    sbt = timing['scoreBeatTimes']
    bpb = timing['beatsPerBar']
    t_end = args.t1 or timing['duration']
    b_first = max(0, int(np.searchsorted(sbt, args.t0) // bpb - 0))
    rows = []
    b = b_first
    while b * bpb < len(sbt) - 1 and sbt[min(len(sbt) - 1, b * bpb)] < t_end:
        rows.append(b)
        b += args.bars
    words = [(w, l) for l in timing['lines'] for w in l['words']]
    fig, axes = plt.subplots(len(rows), 1, figsize=(22, 2.3 * len(rows) + 0.8), facecolor='#0b0d12')
    axes = np.atleast_1d(axes)
    bad = [l for l in timing['lines'] if not l.get('detected')]
    fig.suptitle(f"{timing['songId']} · {len(timing['lines'])} lines · "
                 f"{sum(1 for l in timing['lines'] if l.get('detected'))} with audio evidence · "
                 f"no evidence: {', '.join(str(l['index']) for l in bad) or 'none'}",
                 color='#ff6b6b' if bad else '#e6e1d6', fontsize=13, x=0.01, ha='left')
    for ax, rb in zip(axes, rows):
        ta = sbt[min(len(sbt) - 1, rb * bpb)]
        tb = sbt[min(len(sbt) - 1, (rb + args.bars) * bpb)] if (rb + args.bars) * bpb < len(sbt) else timing['duration']
        i0, i1 = int(ta * sr / hop), int(tb * sr / hop)
        ax.imshow(S[:, i0:i1], origin='lower', aspect='auto', extent=[ta, tb, 0, 80], cmap='magma', vmin=-70, vmax=0)
        for k in range(rb * bpb, min(len(sbt), (rb + args.bars) * bpb + 1)):
            ax.axvline(sbt[k], color='#ffffff', alpha=0.55 if k % bpb == 0 else 0.15, lw=1.2 if k % bpb == 0 else 0.6)
            if k % bpb == 0:
                ax.text(sbt[k] + 0.02, 76, f'bar {k // bpb}', color='#ffffff', fontsize=8, alpha=0.7, va='top')
        lane = 0
        for w, l in words:
            if ta <= w['t0'] < tb:
                c = COL.get(w['method'], '#FF3B2F')
                ax.axvline(w['t0'], ymin=0, ymax=0.62, color=c, lw=1.6)
                ax.text(w['t0'] + 0.01, 50 - (lane % 3) * 9, w['text'], color=c, fontsize=8.5, fontweight='bold')
                lane += 1
        ax.set_xlim(ta, tb)
        ax.set_yticks([])
        ax.tick_params(colors='#9aa3b2', labelsize=8)
        for sp in ax.spines.values():
            sp.set_color('#333a46')
    handles = [plt.Line2D([0], [0], color=v, lw=3, label=k or 'none') for k, v in COL.items() if k]
    fig.legend(handles=handles, loc='upper right', ncol=len(handles), facecolor='#0b0d12', labelcolor='#e6e1d6',
               fontsize=9, frameon=False)
    fig.tight_layout(rect=(0, 0, 1, 0.985))
    out = Path(args.out) if args.out else sd / 'work' / 'syncsheet.png'
    fig.savefig(out, dpi=80, facecolor=fig.get_facecolor())
    print(f'wrote {out.relative_to(ROOT) if out.is_relative_to(ROOT) else out}')


if __name__ == '__main__':
    main()
