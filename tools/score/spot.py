"""
The spotting sheet: a scene's dialogue laid against a cue's bar grid, so a composer (or an
editor moving a phrase) can see what is said in every bar and where the pauses are.

    venv/bin/python -m tools.score.spot book-02 --bpm 82 [--start 0] [--bars 20] [--fit]

Each bar line shows its time, the words spoken in it (a word starting on a beat is placed
there), and every pause of 0.25 s or more (from the dialogue's own audio, not the word
timings: the aligner's word ends run early). --fit searches tempo and start for the grid
that puts the most 4-bar phrase starts inside pauses.
"""
from __future__ import annotations

import argparse
import json
import math
import sys

import numpy as np

from .config import TIMING, VOICE_MIX
from .dsp import read_audio

#: frames this far under the dialogue's loudest 10 ms are silence; pauses shorter than MIN_PAUSE are inside a sound
SILENCE_DB = 40
MIN_PAUSE = 0.25


def pauses(scene: str) -> list[tuple[float, float]]:
    """the dialogue's silences of MIN_PAUSE s or more (start, end), from out/voice-mix/<scene>-dialogue.wav"""
    x = read_audio(VOICE_MIX / f'{scene}-dialogue.wav', channels=1)[:, 0]
    hop = 441
    n = len(x) // hop
    r = np.sqrt(np.mean(x[:n * hop].reshape(n, hop) ** 2, 1))
    d = 20 * np.log10(r + 1e-9)
    act = d > d.max() - SILENCE_DB
    out = []
    i = 0
    while i < n:
        if not act[i]:
            j = i
            while j < n and not act[j]:
                j += 1
            if (j - i) * 0.01 >= MIN_PAUSE:
                out.append((round(i * 0.01, 2), round(j * 0.01, 2)))
            i = j
        else:
            i += 1
    return out


def words(scene: str) -> list[tuple[float, float, str, str]]:
    t = json.loads((TIMING / f'{scene}.json').read_text())
    out = []
    for ln in t['lines']:
        for w in ln['words']:
            out.append((w['t0'], w['t1'], w['text'], ln['speaker']))
    return out


def in_pause(t: float, ps, before: float = 0.02, after: float = 0.12) -> tuple[float, float] | None:
    for a, b in ps:
        if a - before <= t <= b - after:
            return (a, b)
    return None


def sheet(scene: str, bpm: float, start: float = 0.0, bars: int | None = None, meter: int = 4) -> str:
    ps = pauses(scene)
    ws = words(scene)
    beat = 60 / bpm
    end = max(w[1] for w in ws) + 1
    nb = bars or math.ceil((end - start) / (beat * meter))
    lines = [f'{scene} at {bpm:g} BPM, bar 1 at {start:.2f} s ({beat * meter:.3f} s a bar)', '']
    spk = None
    for b in range(nb):
        t0 = start + b * meter * beat
        t1 = t0 + meter * beat
        cells = []
        for w0, w1, text, s in ws:
            if t0 <= w0 < t1:
                pos = (w0 - t0) / beat + 1
                tag = '' if s == spk else f'{s}: '
                spk = s
                cells.append(f'{tag}{text}@{pos:.1f}')
        for a, z in ps:
            if t0 <= a < t1 or (a < t0 < z):
                cells.append(f'[pause {a:.2f}-{z:.2f}, beat {(max(a, t0) - t0) / beat + 1:.1f}]')
        lines.append(f'bar {b + 1:2d}  {t0:6.2f}  ' + ' '.join(cells))
    return '\n'.join(lines)


def fit(scene: str, lo: float = 78, hi: float = 90, starts=(0.0, 0.6)) -> list[tuple]:
    ps = pauses(scene)
    res = []
    for bpm in np.arange(lo, hi + 0.01, 0.25):
        beat = 60 / bpm
        for off in np.arange(starts[0], starts[1] + 1e-6, 0.02):
            s = 0.0
            hits = []
            for bar in (5, 9, 13, 17, 21):
                x = off + (bar - 1) * 4 * beat
                p = in_pause(x, ps)
                hits.append(round(x, 2) if p else None)
                s += (1 + (p[1] - p[0])) if p else 0
            res.append((round(s, 2), float(bpm), round(float(off), 2), hits))
    res.sort(key=lambda r: -r[0])
    return res


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('scene')
    ap.add_argument('--bpm', type=float, default=84)
    ap.add_argument('--start', type=float, default=0.0)
    ap.add_argument('--bars', type=int)
    ap.add_argument('--fit', action='store_true')
    a = ap.parse_args(argv)
    if a.fit:
        for r in fit(a.scene)[:12]:
            print(f'score {r[0]:5.2f}  {r[1]:6.2f} BPM  bar 1 at {r[2]:.2f} s  phrase starts (bars 5 9 13 17 21) in pauses: {r[3]}')
        return
    print(sheet(a.scene, a.bpm, a.start, a.bars))


if __name__ == '__main__':
    sys.exit(main())
