#!/usr/bin/env python3
"""Every letter of every line's clean voice clip, force-aligned to the voice (pixar-lips L7, 2026-10-29).

    ~/.venvs/iabied-align/bin/python -I tools/toyface/phonealign.py [films...]     (default: every book film)

For each line of public/show/timing/book-*.json with a clean clip (show/voice/<key>.mp3 + .json, ElevenLabs), the
clip's spoken text (its alignment's characters without the [tags]) is force-aligned letter by letter to the clip with
the wav2vec2 LV60K-960h English character CTC (tools/toyface/refmouth.py's emissions and Viterbi; 20 ms frames), and
each letter's first and last frame on its own CTC state written as clip seconds, by the letter's index in the clip's
alignment characters:
    out/cache/phonealign/ctc.json   { "<clip key>": { "<char index>": [t0, t1], ... }, ... }
tools/toyface/speechalign.mts reads it (PHONETIME's consonant anchors: lipsync.ts fitWord's codes 6000 + letter). The
file is a cache (regenerable, gitignored); the generated src/show/speech-align.ts carries what the films use. A clip
with digits (numbers said as words) or that the CTC can't fit is left out (its words keep the energy fit alone).
Runs on Apple-silicon MPS where it works, else the CPU; one model load for every clip.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'toyface'))
import refmouth as RM  # noqa: E402  (its CTC emissions, Viterbi and labels; it puts tools/align on the path)

OUT = (ROOT / 'out' / 'cache' / 'phonealign')
if not OUT.parent.exists() and (ROOT.parent / 'cache').exists():
    OUT = ROOT.parent / 'cache' / 'phonealign'


def clip16(mp3: Path) -> np.ndarray:
    raw = subprocess.run([RM.FFMPEG, '-v', 'error', '-i', str(mp3), '-ac', '1', '-ar', str(RM.SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def plain_chars(chars: list[str]) -> list[tuple[int, str]]:
    """The clip's spoken characters (no [tags]) with their indices, whitespace runs as one space."""
    out: list[tuple[int, str]] = []
    depth = 0
    for i, x in enumerate(chars):
        if x == '[':
            depth += 1
            continue
        if x == ']':
            depth -= 1
            continue
        if depth > 0:
            continue
        if x.isspace():
            if out and out[-1][1] != ' ':
                out.append((i, ' '))
            continue
        out.append((i, x))
    return out


def main():
    films = sys.argv[1:] or sorted(p.stem for p in (ROOT / 'public/show/timing').glob('book-*.json'))
    keys: dict[str, Path] = {}
    for film in films:
        t = json.loads((ROOT / 'public/show/timing' / f'{film}.json').read_text())
        for l in t.get('lines', []):
            if l.get('clip'):
                keys[Path(l['clip']).stem] = ROOT / l['clip']
    OUT.mkdir(parents=True, exist_ok=True)
    dest = OUT / 'ctc.json'
    have = json.loads(dest.read_text()) if dest.exists() else {}
    todo = [k for k in keys if k not in have and keys[k].exists() and keys[k].with_suffix('.json').exists()]
    RM.log(f'{len(keys)} clips, {len(todo)} to align')
    import torch
    from torchaudio.pipelines import WAV2VEC2_ASR_LARGE_LV60K_960H as BUNDLE
    from common import pick_device
    dev = pick_device('auto')
    model = BUNDLE.get_model().to(dev).eval()
    skipped = 0
    for n, key in enumerate(todo):
        al = json.loads(keys[key].with_suffix('.json').read_text()).get('alignment')
        if not al:
            skipped += 1
            continue
        pc = plain_chars(al['characters'])
        # (letters and apostrophes; punctuation dropped; a word boundary '|' at each space; digits: skip the clip)
        toks: list[int] = []
        idx: list[int] = []
        bad = False
        for i, x in pc:
            if x == ' ':
                if toks and toks[-1] != RM.LV_ID['|']:
                    toks.append(RM.LV_ID['|'])
                    idx.append(-1)
                continue
            u = x.upper()
            if u.isdigit():
                bad = True
                break
            if u in RM.LV_ID and u not in '|-':
                toks.append(RM.LV_ID[u])
                idx.append(i)
        while toks and toks[-1] == RM.LV_ID['|']:
            toks.pop()
            idx.pop()
        if bad or not toks:
            skipped += 1
            continue
        y = clip16(keys[key])
        x = torch.from_numpy(y)[None]
        with torch.inference_mode():
            try:
                em, _ = model(x.to(dev))
            except Exception:
                dev = torch.device('cpu')
                model = model.to(dev)
                em, _ = model(x)
            lp = torch.log_softmax(em.float(), dim=-1)[0].cpu().numpy()
        spans = RM.ctc_viterbi(lp, toks)
        if spans is None:
            skipped += 1
            continue
        rec: dict[str, list[float]] = {}
        for (sp, ci) in zip(spans, idx):
            if ci < 0 or sp is None:
                continue
            rec[str(ci)] = [round(sp[0] * RM.EMF, 3), round((sp[1] + 1) * RM.EMF, 3)]
        have[key] = rec
        if n % 50 == 0:
            RM.log(f'  {n}/{len(todo)}')
            dest.write_text(json.dumps(have))
    dest.write_text(json.dumps(have))
    RM.log(f'wrote {dest}: {len(have)} clips ({skipped} left out)')


if __name__ == '__main__':
    main()
