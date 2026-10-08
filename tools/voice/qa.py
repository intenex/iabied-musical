"""Listen-check the voiced scenes with Whisper: does each line say its text, all of it, and nothing else?

    ~/.venvs/iabied-align/bin/python tools/voice/qa.py [book-01 …]     (default: every non-scratch clip)

For each spoken line it transcribes exactly what the audience hears (the line's span of the
scene's dialogue bus, out/voice-mix/<clip>-dialogue.wav) and compares it with the line's text.
It flags: an [audio tag] read aloud ("tag?"), words missing at the end ("clipped?" — then it
also transcribes the untrimmed clip, to tell the voice model's slip from the tool's trim),
and any other wording difference. Numbers, "okay"/"ok" and contractions are not differences.
Report: out/voice-logs/qa.txt (and stdout).
"""
from __future__ import annotations

import difflib
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
TIMING = ROOT / 'public' / 'show' / 'timing'
MIX = ROOT / 'out' / 'voice-mix'
SR = 16000
MODEL = 'openai/whisper-large-v3-turbo'

NUM = {'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7',
       'eight': '8', 'nine': '9', 'ten': '10', 'eleven': '11', 'twelve': '12', 'twenty': '20', 'thirty': '30',
       'forty': '40', 'fifty': '50', 'hundred': '100', 'thousand': '1000', 'million': '1000000', 'billion': '1000000000',
       'first': '1st', 'second': '2nd', 'third': '3rd', 'percent': '%'}


NUMBER_WORDS = set('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen '
                   'seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand '
                   'million billion trillion and a percent first second third fourth fifth'.split())


def numberish(ws: list[str]) -> bool:
    return bool(ws) and all(w in NUMBER_WORDS or re.fullmatch(r'[0-9,.%]+(st|nd|rd|th|s)?', w) for w in ws)


def norm(text: str) -> list[str]:
    t = text.lower().replace('’', "'").replace('—', ' ').replace('–', ' ').replace('-', ' ')
    t = re.sub(r"[^a-z0-9' %]", ' ', t)
    out = []
    for w in t.split():
        w = w.strip("'")
        if not w:
            continue
        w = {'ok': 'okay', 'mr': 'mister', 'mrs': 'missus', 'towards': 'toward', 'alright': 'allright'}.get(w, w)
        w = NUM.get(w, w)
        w = w.replace("'", '')
        out.append(w)
    return out


def load(path: Path, start: float | None = None, dur: float | None = None) -> np.ndarray:
    cmd = ['ffmpeg', '-v', 'error', '-nostdin']
    if start is not None:
        cmd += ['-ss', f'{max(0.0, start):.3f}']
    cmd += ['-i', str(path)]
    if dur is not None:
        cmd += ['-t', f'{dur:.3f}']
    cmd += ['-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, dtype=np.float32)


def main():
    import os

    os.environ.setdefault('TRANSFORMERS_VERBOSITY', 'error')
    import torch
    import transformers
    from transformers import AutoModelForSpeechSeq2Seq, AutoProcessor, pipeline

    transformers.logging.set_verbosity_error()

    want = sys.argv[1:]
    dev = torch.device('mps' if torch.backends.mps.is_available() else 'cpu')
    dtype = torch.float16 if dev.type == 'mps' else torch.float32
    model = AutoModelForSpeechSeq2Seq.from_pretrained(MODEL, dtype=dtype, low_cpu_mem_usage=True).to(dev)
    proc = AutoProcessor.from_pretrained(MODEL)
    pipe = pipeline('automatic-speech-recognition', model=model, tokenizer=proc.tokenizer,
                    feature_extractor=proc.feature_extractor, dtype=dtype, device=dev)

    def asr(y: np.ndarray) -> str:
        r = pipe({'raw': y.astype(np.float32), 'sampling_rate': SR},
                 generate_kwargs={'language': 'en', 'task': 'transcribe', 'max_new_tokens': 200})
        return r['text'].strip()

    report: list[str] = []
    lines_n = flagged = 0
    for f in sorted(TIMING.glob('*.json')):
        name = f.stem
        if want and not any(name == w or name.startswith(w + '~') for w in want):
            continue
        try:
            t = json.loads(f.read_text())
        except FileNotFoundError:  # removed by a concurrent `scene` run
            continue
        if t.get('scratch'):
            continue
        bus = MIX / f'{name}-dialogue.wav'
        if not bus.exists():
            report.append(f'{name}: no dialogue bus at {bus.relative_to(ROOT)} (run `scene` again)')
            continue
        for ln in t['lines']:
            lines_n += 1
            heard = asr(load(bus, ln['t0'] - 0.05, ln['t1'] - ln['t0'] + 0.1))
            a, b = norm(ln['text']), norm(heard)
            if a == b or ''.join(a) == ''.join(b):  # "superintelligence" vs "super intelligence"
                continue
            problems = []
            tagwords = {w for tag in ln.get('tags', []) for w in norm(tag)}
            sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
            for op, i1, i2, j1, j2 in sm.get_opcodes():
                if op == 'equal':
                    continue
                said, want_ = b[j1:j2], a[i1:i2]
                if op == 'replace' and numberish(said) and numberish(want_):
                    continue  # "seventy" / "70"
                if op in ('insert', 'replace') and set(said) & tagwords:
                    problems.append(f'tag? heard "{" ".join(said)}"')
                elif op == 'delete' and i2 == len(a):
                    problems.append(f'clipped? missing "{" ".join(want_)}" at the end')
                else:
                    problems.append(f'{op}: "{" ".join(want_)}" → "{" ".join(said)}"')
            if any(p.startswith(('clipped?', 'delete')) for p in problems):
                raw = asr(load(ROOT / ln['clip']))
                problems.append(f'(untrimmed clip says: "{raw}")')
            if not problems:
                continue
            flagged += 1
            report.append(f'{name} line {ln["i"]} (src {ln["src"]}) {ln["speaker"]}: {"; ".join(problems)}\n'
                          f'    text:  {ln["text"]}\n    heard: {heard}')
    report.append(f'\n{lines_n} lines checked, {flagged} with differences')
    out = ROOT / 'out' / 'voice-logs' / 'qa.txt'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text('\n'.join(report) + '\n')
    print('\n'.join(report))


if __name__ == '__main__':
    main()
