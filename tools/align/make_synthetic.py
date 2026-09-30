#!/usr/bin/env python3
"""
Build a synthetic "Suno take" with exact ground truth, to test the alignment
pipeline end to end.

Every expected lyric word is rendered separately with macOS `say`, trimmed,
pitch-shifted to a simple melody note and time-stretched to fill ~90% of its
nominal duration (so delivery is legato and sung-ish), then placed at its
score position on a real timeline with a little humanised jitter. A drum /
bass / pad arrangement driven by the score sections is synthesised under it.
Because we place every word ourselves, per-word start/end times are known
exactly and written to truth.json.

  python3 tools/align/make_synthetic.py --song grown-not-crafted
  python3 tools/align/make_synthetic.py --song grown-not-crafted --variant restructured

Requires `npx tsx tools/align/export-lyrics.ts <song>` to have been run
(work/lyrics.json). Output goes to songs/<dir>/work/test/<variant>/.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt, fftconvolve

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from common import FFMPEG, resolve_song_dir  # noqa: E402

SR = 44100

VOICE_FOR = {
    'lead': 'Samantha',
    'backing': 'Shelley (English (US))',
    'spoken': 'Kathy',
    'whisper': 'Whisper',
    'robot': 'Zarvox',
    'chop': 'Trinoids',
    'choir': 'Samantha',
}
PITCHED = {'lead', 'backing', 'choir'}
GAIN = {'lead': 1.0, 'backing': 0.45, 'spoken': 0.9, 'whisper': 0.8, 'robot': 0.5, 'chop': 0.55, 'choir': 0.8}

NOTE = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}


def midi_hz(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


def chord_root(ch: str) -> tuple[int, bool]:
    name = ch[:2] if len(ch) > 1 and ch[1] == 'b' else ch[:1]
    minor = ch[len(name):].startswith('m')
    return NOTE[name], minor


def say_text(word: str) -> str:
    w = word.strip()
    w = w.replace('—', '').replace('(', '').replace(')', '').replace('"', '')
    if w.lower().strip('.,!?') == 'm':
        return 'mmm'
    if '-' in w and all(len(p.strip(',.')) == 1 for p in w.split('-')):
        return '. '.join(p.strip(',.') for p in w.split('-')) + '.'
    w = w.strip(',.;:!?')
    if w.lower() == 'ti':
        return 'tie'
    return w or 'mm'


def render_say(text: str, voice: str, cache: Path) -> np.ndarray:
    key = hashlib.sha1(f'{voice}|{text}'.encode()).hexdigest()[:16]
    out = cache / f'{key}.wav'
    if not out.exists():
        tmp = out.with_suffix('.tmp.wav')
        subprocess.run(['say', '-v', voice, '-o', str(tmp), '--data-format=LEF32@22050', text], check=True)
        tmp.rename(out)
    y, sr = sf.read(str(out), dtype='float32')
    if y.ndim > 1:
        y = y.mean(axis=1)
    return resample_poly(y, SR, sr).astype(np.float32)


def trim(y: np.ndarray, db: float = -38.0) -> np.ndarray:
    if len(y) == 0:
        return y
    hop = int(SR * 0.004)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(y, (0, hop)), hop)[::hop]
    e = 20 * np.log10(np.sqrt((frames ** 2).mean(axis=1)) + 1e-9)
    thr = e.max() + db
    on = np.where(e > thr)[0]
    if len(on) == 0:
        return y
    return y[on[0] * hop: min(len(y), (on[-1] + 1) * hop)]


def median_f0(y: np.ndarray) -> float | None:
    import librosa

    if len(y) < 2048:
        return None
    f0 = librosa.yin(y, fmin=70, fmax=500, sr=SR, frame_length=2048)
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=512)[0]
    n = min(len(f0), len(rms))
    f0, rms = f0[:n], rms[:n]
    voiced = f0[(rms > rms.max() * 0.3) & (f0 > 75) & (f0 < 480)]
    return float(np.median(voiced)) if len(voiced) else None


def shape_word(y: np.ndarray, target_len: float, target_midi: float | None, max_rate: float = 1.7) -> np.ndarray:
    import librosa

    y = trim(y)
    if target_midi is not None:
        f0 = median_f0(y)
        if f0:
            steps = float(np.clip(12 * math.log2(midi_hz(target_midi) / f0), -5, 5))
            if abs(steps) > 0.2:
                y = librosa.effects.pitch_shift(y, sr=SR, n_steps=steps)
    cur = len(y) / SR
    if cur > 0.05 and target_len > 0.05:
        rate = float(np.clip(cur / target_len, 0.5, max_rate))
        if abs(rate - 1) > 0.04:
            y = librosa.effects.time_stretch(y, rate=rate)
    y = trim(y, -45)
    fade = min(len(y) // 4, int(SR * 0.008))
    if fade > 0:
        y[:fade] *= np.linspace(0, 1, fade)
        y[-fade:] *= np.linspace(1, 0, fade)
    return y.astype(np.float32)


# ---------------------------------------------------------------------------
# instrumental


def env_exp(n: int, tau: float) -> np.ndarray:
    return np.exp(-np.arange(n) / (tau * SR)).astype(np.float32)


def kick(level: float) -> np.ndarray:
    n = int(SR * 0.35)
    t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t / 0.04)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * env_exp(n, 0.12)
    y[: int(SR * 0.003)] += np.random.randn(int(SR * 0.003)) * 0.3
    return (y * level).astype(np.float32)


_sos_snare = butter(2, [1200, 6000], btype='band', fs=SR, output='sos')
_sos_hat = butter(2, 7000, btype='high', fs=SR, output='sos')
_sos_bass = butter(2, 400, btype='low', fs=SR, output='sos')


def snare(level: float) -> np.ndarray:
    n = int(SR * 0.22)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * 190 * t) * env_exp(n, 0.05) * 0.6
    noise = sosfilt(_sos_snare, np.random.randn(n)) * env_exp(n, 0.07) * 1.4
    return ((body + noise) * level).astype(np.float32)


def hat(level: float, open_: bool = False) -> np.ndarray:
    n = int(SR * (0.25 if open_ else 0.05))
    y = sosfilt(_sos_hat, np.random.randn(n)) * env_exp(n, 0.08 if open_ else 0.015)
    return (y * level).astype(np.float32)


def crash(level: float) -> np.ndarray:
    n = int(SR * 1.6)
    y = sosfilt(butter(2, 4000, btype='high', fs=SR, output='sos'), np.random.randn(n)) * env_exp(n, 0.5)
    return (y * level).astype(np.float32)


def add(buf: np.ndarray, x: np.ndarray, t: float) -> None:
    i = int(round(t * SR))
    if i >= len(buf) or i + len(x) <= 0:
        return
    j0 = max(0, -i)
    i = max(0, i)
    n = min(len(buf) - i, len(x) - j0)
    buf[i: i + n] += x[j0: j0 + n]


def synth_instrumental(total: float, sections: list[dict], bar_t, bpb: int, spb: float, rng) -> tuple[np.ndarray, dict]:
    n = int(total * SR)
    drums = np.zeros(n, np.float32)
    bass = np.zeros(n, np.float32)
    pad = np.zeros(n, np.float32)
    kicks, snares = [], []
    for s in sections:
        kind, e = s['kind'], s['energy']
        half = s.get('halfTime', False)
        for b in range(s['realBars']):
            t_bar = bar_t(s['realBar'] + b)
            ch = s['chords'][b % len(s['chords'])]
            root, minor = chord_root(ch)
            beat_ts = [t_bar + k * spb for k in range(bpb)]
            if b == 0 and kind in ('chorus', 'drop', 'verse', 'bridge'):
                add(drums, crash(0.25 + 0.2 * e), t_bar)
            # kick pattern
            if kind in ('intro', 'outro'):
                kk = [0]
            elif half:
                kk = [0]
            else:
                kk = list(range(bpb))
            for k in kk:
                add(drums, kick(0.55 + 0.4 * e + (0.15 if k == 0 else 0)), beat_ts[k])
                kicks.append(beat_ts[k])
            # snare / clap
            if kind not in ('intro', 'outro'):
                sn = [2] if half else [1, 3]
                for k in sn:
                    add(drums, snare(0.25 + 0.35 * e), beat_ts[k])
                    snares.append(beat_ts[k])
                if kind == 'pre' and b == s['realBars'] - 1:
                    for k in range(8):
                        add(drums, snare(0.1 + 0.03 * k), t_bar + (2 + k * 0.25) * spb)
            # hats
            if not half:
                for k in range(bpb * 2):
                    add(drums, hat(0.08 + 0.1 * e, open_=(k % 2 == 1 and e > 0.8)), t_bar + k * spb / 2)
            # bass: root on 8ths (one note per 8th, retriggered)
            if kind not in ('intro',):
                f = midi_hz(29 + root + (12 if root < 5 else 0))  # F1..E2-ish
                step = spb / 2 if not half else spb * 2
                m = int(round(bpb * spb / step))
                for k in range(m):
                    ln = int(step * SR * 0.9)
                    t = np.arange(ln) / SR
                    saw = 2 * ((t * f) % 1) - 1
                    y = sosfilt(_sos_bass, saw) * env_exp(ln, 0.25) * (0.25 + 0.25 * e)
                    if kind == 'drop':
                        y = np.tanh(y * 3) * 0.5
                    add(bass, y.astype(np.float32), t_bar + k * step)
            # pad: triad, whole bar
            ln = int(bpb * spb * SR)
            t = np.arange(ln) / SR
            triad = [root, root + (3 if minor else 4), root + 7]
            y = np.zeros(ln, np.float32)
            for semi in triad:
                fr = midi_hz(60 + semi - (12 if semi > 7 else 0))
                y += (np.sin(2 * np.pi * fr * t) + 0.5 * np.sin(2 * np.pi * fr * 1.003 * t)).astype(np.float32)
            a = np.minimum(1, t / 0.08) * np.minimum(1, (t[-1] - t) / 0.1)
            add(pad, (y * a * 0.03 * (0.5 + e)).astype(np.float32), t_bar)
    inst = drums * 0.9 + bass * 0.8 + pad
    return inst, {'kick': sorted(kicks), 'snare': sorted(snares)}


# ---------------------------------------------------------------------------


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--song', default='grown-not-crafted')
    ap.add_argument('--variant', choices=['basic', 'restructured', 'sung'], default='basic',
                    help="basic: score structure at 128 BPM; restructured: 125.5 BPM, 6-bar intro, 12-bar drop2, "
                         "drop1 chops not sung; sung: basic structure but the lead is macOS's singing 'Good News' voice")
    ap.add_argument('--bpm', type=float, default=None, help='override tempo (default: score bpm for basic, 125.5 for restructured)')
    ap.add_argument('--offset', type=float, default=None, help='seconds before bar 0 (default 0.35 basic, 1.2 restructured)')
    ap.add_argument('--jitter', type=float, default=0.025, help='+- humanisation of word starts (s)')
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--out', default=None)
    args = ap.parse_args()

    song_dir = resolve_song_dir(args.song)
    lyr = json.loads((song_dir / 'work' / 'lyrics.json').read_text())
    bpb = lyr['beatsPerBar']
    restructured = args.variant == 'restructured'
    sung = args.variant == 'sung'
    if sung:
        VOICE_FOR['lead'] = 'Good News'  # sings every word to a melody
        PITCHED.discard('lead')
    bpm = args.bpm or (125.5 if restructured else lyr['bpm'])
    offset = args.offset if args.offset is not None else (1.2 if restructured else 0.35)
    spb = 60.0 / bpm
    rng = np.random.default_rng(args.seed)
    np.random.seed(args.seed)

    # real arrangement: bar counts per section (restructured variant changes some)
    real_bars = {s['id']: s['bars'] for s in lyr['sections']}
    silent_sections: set[str] = set()
    if restructured:
        real_bars['intro'] = 6   # shorter intro: robot "(m)" at local bar 6 falls off
        real_bars['drop2'] = 12  # longer post-chorus
        silent_sections = {'drop1'}  # chops not sung in the first post-chorus
    sections = []
    bar = 0
    for s in lyr['sections']:
        sections.append({**s, 'realBar': bar, 'realBars': real_bars[s['id']], 'chords': s.get('chords') or ['Fm']})
        bar += real_bars[s['id']]
    total_bars = bar
    bar_t = lambda b: offset + b * bpb * spb  # noqa: E731
    total = bar_t(total_bars) + 2.5
    sec_by_id = {s['id']: s for s in sections}

    def real_time_of_score_beat(beat: float, section_id: str) -> float:
        s = sec_by_id[section_id]
        local = beat - s['bar'] * bpb
        return offset + (s['realBar'] * bpb + local) * spb

    out_dir = Path(args.out) if args.out else song_dir / 'work' / 'test' / args.variant
    out_dir.mkdir(parents=True, exist_ok=True)
    cache = song_dir / 'work' / 'test' / 'say-cache'
    cache.mkdir(parents=True, exist_ok=True)

    # plan every word
    melody = [53, 56, 58, 60, 58, 56, 53, 51]
    plan = []
    for line in lyr['lines']:
        s = sec_by_id[line['section']]
        local_bar = line['bar'] - s['bar']
        sung = line['section'] not in silent_sections and local_bar < s['realBars']
        for w in line['expectedWords']:
            plan.append({
                'line': line['index'], 'word': w['index'], 'text': w['text'], 'voice': line['voice'],
                'sung': sung,
                't_nom': real_time_of_score_beat(w['beat'], line['section']),
                'dur_nom': w['beats'] * spb,
                'midi': melody[(line['index'] * 3 + w['index']) % len(melody)] if line['voice'] in PITCHED else None,
            })

    todo = sorted({(say_text(p['text']), VOICE_FOR.get(p['voice'], 'Samantha')) for p in plan if p['sung']})
    print(f'rendering {len(todo)} unique say clips ...', flush=True)
    with ThreadPoolExecutor(8) as ex:
        clips = dict(zip(todo, ex.map(lambda tv: render_say(tv[0], tv[1], cache), todo)))

    print('shaping + placing words ...', flush=True)
    vocal = np.zeros(int(total * SR), np.float32)
    backing = np.zeros_like(vocal)
    truth_words: dict[int, list] = {}
    for p in plan:
        rec = {'text': p['text'], 'sung': p['sung'], 't0': None, 't1': None}
        truth_words.setdefault(p['line'], []).append(rec)
        if not p['sung']:
            continue
        y = clips[(say_text(p['text']), VOICE_FOR.get(p['voice'], 'Samantha'))]
        y = shape_word(y.copy(), p['dur_nom'] * 0.9, p['midi'] if not (sung and p['voice'] == 'lead') else None,
                       max_rate=4.0 if (sung and p['voice'] == 'lead') else 1.7)
        t0 = p['t_nom'] + float(rng.uniform(-args.jitter, args.jitter))
        t0 = max(0.0, t0)
        target = backing if p['voice'] == 'backing' else vocal
        add(target, y * GAIN.get(p['voice'], 1.0), t0)
        rec['t0'] = round(t0, 4)
        rec['t1'] = round(t0 + len(y) / SR, 4)

    # light reverb on vocals
    ir_n = int(SR * 1.2)
    ir = (np.random.randn(ir_n) * env_exp(ir_n, 0.25)).astype(np.float32)
    ir /= np.sqrt((ir ** 2).sum())
    vox = vocal + backing
    vox_wet = fftconvolve(vox, ir)[: len(vox)].astype(np.float32)
    vox = vox + 0.18 * vox_wet
    vox /= max(1e-6, np.abs(vox).max())

    inst, hits = synth_instrumental(total, sections, bar_t, bpb, spb, rng)
    inst /= max(1e-6, np.abs(inst).max())
    mix = 0.55 * inst + 0.6 * vox
    stereo = np.stack([mix * 0.98, mix], axis=1)
    stereo /= np.abs(stereo).max() / 0.89
    sf.write(str(out_dir / 'mix.wav'), stereo, SR, subtype='PCM_16')
    sf.write(str(out_dir / 'vocals_dry.wav'), vocal + backing, SR, subtype='PCM_16')
    subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-i', str(out_dir / 'mix.wav'),
                    '-codec:a', 'libmp3lame', '-b:a', '256k', str(out_dir / 'mix.mp3')], check=True)

    beats = [offset + k * spb for k in range(total_bars * bpb + 1)]
    truth = {
        'variant': args.variant,
        'bpm': bpm,
        'offset': offset,
        'duration': total,
        'beatTimes': [round(b, 4) for b in beats],
        'downbeatTimes': [round(b, 4) for b in beats[::bpb]],
        'sections': [{'id': s['id'], 't0': round(bar_t(s['realBar']), 4),
                      't1': round(bar_t(s['realBar'] + s['realBars']), 4), 'bars': s['realBars']} for s in sections],
        'lines': [{'index': li, 'voice': lyr['lines'][li]['voice'], 'text': lyr['lines'][li]['text'],
                   'sung': any(w['sung'] for w in ws), 'words': ws} for li, ws in sorted(truth_words.items())],
        'onsets': hits,
    }
    (out_dir / 'truth.json').write_text(json.dumps(truth, indent=1))
    n_sung = sum(1 for p in plan if p['sung'])
    print(f'wrote {out_dir}/mix.wav ({total:.1f} s, {bpm} BPM, offset {offset}s), {n_sung}/{len(plan)} words sung, truth.json')


if __name__ == '__main__':
    main()
