#!/usr/bin/env python3
"""
Prove that hand-set line ends in songs/<dir>/anchors.json ("end") survive a
re-run of the aligner, without running any model (no demucs, Whisper or CTC).

For each song: rebuild the aligner's lines from the existing timing.json
(starts as written; apply_anchors must leave them all where they are), throw
every end away, recompute them with analyze.py's
own finish_word_ends on the cached vocal stem, then apply_anchor_ends. Every
"end" anchor must come back to within 1 ms of the timing file.

  nice -n 10 env OMP_NUM_THREADS=2 ~/.venvs/iabied-align/bin/python tools/align/check-anchor-ends.py and-yet shut-it-down
  ... --lines 36,41,47     also print what a re-run gives those lines' ends (no "end" needed)

Exit 1 when any "end" anchor misses by more than 1 ms.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from analyze import _anchored_lines, apply_anchor_ends, apply_anchors, ensure_lyrics, finish_word_ends  # noqa: E402
from common import ROOT, load_audio, resolve_song_dir  # noqa: E402


def find_stem(song_dir: Path) -> Path | None:
    """The vocal stem report.txt names, here or in the main checkout (worktrees share no work/)."""
    common = Path(subprocess.run(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], cwd=ROOT,
                                 capture_output=True, text=True).stdout.strip()).parent
    for base in dict.fromkeys([ROOT, common]):
        d = base / 'songs' / song_dir.name / 'work'
        rep = d / 'report.txt'
        m = re.search(r'stems/([0-9a-f]{16})', rep.read_text()) if rep.exists() else None
        if m and (d / 'stems' / m.group(1) / 'vocals.wav').exists():
            return d / 'stems' / m.group(1) / 'vocals.wav'
    return None


def check(song: str, extra: list[int]) -> bool:
    song_dir = resolve_song_dir(song)
    timing = json.loads((song_dir / 'timing.json').read_text())
    lyr = ensure_lyrics(song, song_dir)
    beats = {ln['index']: [w['beats'] for w in ln['expectedWords']] for ln in lyr['lines']}
    lines = [{'index': l['index'], 'section': l['section'], 'text': l['text'], 'voice': l['voice'],
              'words': [{'text': w['text'], 't0': w['t0'], 't1': None, 'method': w['method'],
                         'confidence': w['confidence'], 'beats': b} for w, b in zip(l['words'], beats[l['index']])]}
             for l in timing['lines']]
    stem = find_stem(song_dir)
    vdb = None
    if stem:
        import librosa

        vr = librosa.feature.rms(y=load_audio(stem, 44100), frame_length=2048, hop_length=441)[0]
        vdb = 20 * np.log10(vr + 1e-9)
    print(f'== {song}  (stem: {stem.relative_to(stem.parents[4]) if stem else "none"})')
    apply_anchors(lines, song_dir, log=print)  # the anchored starts must already be the file's
    moved = sum(abs(w['t0'] - v['t0']) > 0.001 for l, m in zip(lines, timing['lines']) for w, v in zip(l['words'], m['words']))
    print(f'  starts: {moved} word(s) moved by the anchors (want 0)')
    finish_word_ends(lines, vdb, 100.0, 60.0 / timing['bpm'], timing['duration'])
    default = {l['index']: l['words'][-1]['t1'] for l in lines if l['words']}
    apply_anchor_ends(lines, song_dir, log=print)
    stored = {l['index']: l['words'][-1]['t1'] for l in timing['lines'] if l['words']}
    got = {l['index']: l['words'][-1]['t1'] for l in lines if l['words']}
    ok = moved == 0
    pinned = [l['index'] for a, l in _anchored_lines(lines, song_dir) if a.get('end') is not None]
    for i in pinned:
        err = abs(got[i] - stored[i]) * 1000
        ok &= err <= 1.0
        print(f'  line {i:3d} end: file {stored[i]:8.3f}  ends reset {default[i]:8.3f}  with anchor {got[i]:8.3f}'
              f'  {err:5.1f} ms  {"ok" if err <= 1.0 else "MISS"}')
    for i in extra:
        print(f'  line {i:3d} end: file {stored[i]:8.3f}  re-run {got[i]:8.3f}  ({(got[i] - stored[i]) * 1000:+.0f} ms)'
              f'{"  pinned" if i in pinned else ""}')
    return ok


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('songs', nargs='+', help='song ids')
    ap.add_argument('--lines', default='', help='comma-separated line indexes to report too (one song)')
    args = ap.parse_args()
    extra = [int(x) for x in args.lines.split(',') if x]
    ok = all([check(s, extra) for s in args.songs])
    print('all "end" anchors within 1 ms' if ok else '!! some "end" anchors missed')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
