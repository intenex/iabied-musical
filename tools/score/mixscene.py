"""
Mix a rendered cue under a scene, the way tools/voice/assemble.ts mixes a scene: the
dialogue bus at DIALOGUE_LUFS, the effects and room tone, the next song's vamp, and now the
score, ducked under every line and carved out of the speech band.

    venv/bin/python -m tools.score.mixscene book-02 --cue <render dir> [--start 0] --out <dir>

It reads the scene's own buses from out/voice-mix/ (written by `voice.ts scene NN`):
<scene>-dialogue.wav (before its gain), <scene>-fx.wav and <scene>-vamp.wav (as mixed), and
the line times from public/show/timing/<scene>.json. It first rebuilds the scene's current
mix from them and reports how close that is to out/voice-mix/<scene>.wav, so the new mix
differs from the live one only by the score.

The score's level and movement (all named below):
  - in the pauses it sits SCORE_GAP_LU under the dialogue's integrated loudness; under the
    lines it ducks DUCK_DB more, so it sits about 24 LU under the voices;
  - the duck looks ahead: it is fully down when a line starts (DUCK_ATTACK before it) and comes
    back up over DUCK_RELEASE after the line; gaps shorter than DUCK_HOLD_GAP stay ducked, so
    it never pumps between quick lines and only swells in real pauses;
  - under speech its 1-4 kHz (where speech is understood) is cut CARVE_DB more;
  - under the vamp's fade-in it fades out over HANDOFF seconds.
Outputs: mix.wav, mix.m4a, score.wav (the score as mixed), dialogue.wav (as mixed),
mix.json, duck.json, cue.mid (for the QA's piano roll).
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

import numpy as np
from scipy import signal

from . import dsp
from .config import SR, TIMING, VOICE_MIX

# tools/voice/assemble.ts
DIALOGUE_LUFS = -18.0
CEILING_DB = -1.0

SCORE_GAP_LU = -18.0
DUCK_DB = -6.0
DUCK_ATTACK = 0.20
DUCK_RELEASE = 0.30
DUCK_HOLD_GAP = 0.70
CARVE_DB = -6.0
CARVE_BAND = (1000.0, 4000.0)
#: the score's fade under the vamp (the vamp's own fade-in is 2 s)
HANDOFF = 2.5
#: the score's first sound is a chord: only a click-safe fade in
FADE_IN = 0.04


def merged_spans(lines: list[tuple[float, float]], hold: float) -> list[list[float]]:
    out: list[list[float]] = []
    for a, b in sorted(lines):
        if out and a - out[-1][1] < hold:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out


def duck_curve(spans, total: float, hop: float = 0.01) -> np.ndarray:
    """0..1 'how ducked' at `hop` resolution: raised-cosine ramps down before each span and up after it"""
    n = int(np.ceil(total / hop)) + 1
    t = np.arange(n) * hop
    d = np.zeros(n)
    for a, b in spans:
        down = np.clip((t - (a - DUCK_ATTACK)) / DUCK_ATTACK, 0, 1)
        up = np.clip(1 - (t - b) / DUCK_RELEASE, 0, 1)
        k = np.minimum(down, up)
        k = np.where((t >= a) & (t <= b), 1.0, k)
        d = np.maximum(d, 0.5 - 0.5 * np.cos(np.pi * k))
    return d


def carve(x: np.ndarray, duck: np.ndarray, hop_s: float = 0.01) -> np.ndarray:
    """an extra CARVE_DB in CARVE_BAND wherever `duck` is up (STFT, Hann, perfect reconstruction)"""
    nper, nhop = 2048, 512
    out = np.zeros_like(x)
    f = np.fft.rfftfreq(nper, 1 / SR)
    lo, hi = CARVE_BAND
    # a smooth band: full depth inside, a third of an octave of cosine shoulder each side
    w = np.zeros_like(f)
    for i, fr in enumerate(f):
        if fr <= 0:
            continue
        o_lo = np.log2(fr / lo)
        o_hi = np.log2(hi / fr)
        e = min(o_lo, o_hi)
        w[i] = 0.0 if e < -1 / 3 else 1.0 if e > 0 else 0.5 + 0.5 * np.cos(np.pi * (-e) * 3)
    for c in range(x.shape[1]):
        ft, tt, Z = signal.stft(x[:, c], fs=SR, window='hann', nperseg=nper, noverlap=nper - nhop, boundary='even', padded=True)
        k = np.interp(tt, np.arange(len(duck)) * hop_s, duck)
        g = 10 ** (CARVE_DB * w[:, None] * k[None, :] / 20)
        _, y = signal.istft(Z * g, fs=SR, window='hann', nperseg=nper, noverlap=nper - nhop, boundary=True)
        out[:, c] = y[:len(x)]
    return out


def limit(mix: np.ndarray, ceiling_db: float, look: float = 0.005, release: float = 0.08) -> tuple[int, float]:
    """the look-ahead brickwall of assemble.ts, in place: gain ramps over `look` each side of a peak"""
    ceiling = dsp.undb(ceiling_db)
    pk = np.abs(mix).max(axis=1)
    req = np.where(pk > ceiling, ceiling / np.maximum(pk, 1e-12), 1.0)
    if req.min() >= 1.0:
        return 0, 0.0
    count = int(((req < 1) & np.concatenate([[True], req[:-1] >= 1])).sum())
    L = max(1, int(round(look * SR)))
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    env = minimum_filter1d(req, size=2 * L + 1, mode='nearest')
    g = uniform_filter1d(env, size=2 * L + 1, mode='nearest')
    g = np.minimum(g, req)
    rel = 1 / (release * SR)
    cur = 1.0
    out = np.empty_like(g)
    for i in range(len(g)):
        cur = min(g[i], cur + rel)
        out[i] = cur
    mix *= out[:, None]
    return count, -dsp.db(req.min())


def mix_scene(scene: str, cue_dir: Path, start: float, out: Path, gap_lu: float = SCORE_GAP_LU) -> dict:
    timing = json.loads((TIMING / f'{scene}.json').read_text())
    info = json.loads(next(p for p in cue_dir.glob('*.json')).read_text())
    total = int(round(timing['duration'] * SR))
    rep = []

    def bus(name: str) -> np.ndarray:
        p = VOICE_MIX / f'{scene}-{name}.wav'
        x = dsp.read_audio(p)
        return x

    dia_raw = bus('dialogue')[:total]
    g_dia = dsp.undb(DIALOGUE_LUFS - dsp.lufs(dia_raw))
    dia = dia_raw * g_dia
    fx = bus('fx')[:total] if (VOICE_MIX / f'{scene}-fx.wav').exists() else np.zeros((total, 2), np.float32)
    vamp = np.zeros((total, 2), np.float32)
    u = (timing.get('music') or {}).get('underscore')
    if u and (VOICE_MIX / f'{scene}-vamp.wav').exists():
        v = bus('vamp')
        # assemble.ts writes the vamp from its exact start sample to the scene's end (t0 in the JSON is rounded)
        i0 = max(0, total - len(v))
        n = min(len(v), total - i0)
        vamp[i0:i0 + n] = v[:n]
    base = dia + fx + vamp
    # how close is the rebuild to the live mix (before its limiter, which only touches a few peaks)
    live_p = VOICE_MIX / f'{scene}.wav'
    if live_p.exists():
        live = dsp.read_audio(live_p)[:total]
        b2 = base.copy()
        limit(b2, CEILING_DB)
        d = live[:len(b2)] - b2[:len(live)]
        rep.append(f'rebuilt the live mix from its buses: difference {dsp.db(np.sqrt((d ** 2).mean()) / np.sqrt((live ** 2).mean())):.1f} dB')
    # the score, placed so its bar 1 lands at `start`
    cue = dsp.read_audio(cue_dir / f'{info["cue"]}.wav')
    score = np.zeros((total, 2), np.float32)
    at = int(round((start - info['bar1']) * SR))
    a0 = max(0, -at)
    n = min(len(cue) - a0, total - max(0, at))
    score[max(0, at):max(0, at) + n] = cue[a0:a0 + n]
    lv = dsp.lufs(cue)
    fit_gain = (info.get('fit') or {}).get('gain_db', 0.0) if (info.get('fit') or {}).get('scene') == scene else 0.0
    g_score = DIALOGUE_LUFS + gap_lu - lv + fit_gain
    score *= dsp.undb(g_score)
    # duck and carve
    lines = [(ln['t0'], ln['t1']) for ln in timing['lines']]
    spans = merged_spans(lines, DUCK_HOLD_GAP)
    dk = duck_curve(spans, timing['duration'])
    score = carve(score, dk)
    gain_db = DUCK_DB * dk
    t = np.arange(total) / SR
    g = 10 ** (np.interp(t, np.arange(len(gain_db)) * 0.01, gain_db) / 20)
    g *= np.clip(t / FADE_IN, 0, 1)
    score_end = timing['duration']
    fit = info.get('fit') or {}
    if u or fit.get('handoff_at') is not None:
        h0 = fit.get('handoff_at') if fit.get('handoff_at') is not None else u['t0']
        hl = fit.get('handoff') or HANDOFF
        fade = np.where(t < h0, 1.0, np.where(t > h0 + hl, 0.0, np.cos(0.5 * np.pi * (t - h0) / hl)))
        g *= fade
        score_end = h0 + hl
    score = (score * g[:, None]).astype(np.float32)
    mix = base + score
    count, red = limit(mix, CEILING_DB)
    if count:
        rep.append(f'limiter: {count} peak(s) above {CEILING_DB} dBFS, at most {red:.1f} dB')
    out.mkdir(parents=True, exist_ok=True)
    dsp.write_wav(out / 'mix.wav', mix)
    dsp.write_wav(out / 'score.wav', score)
    dsp.write_wav(out / 'dialogue.wav', dia)
    dsp.encode_m4a(out / 'mix.wav', out / 'mix.m4a')
    shutil.copy(cue_dir / f'{info["cue"]}.mid', out / 'cue.mid')
    releases = sum(1 for k in range(1, len(dk)) if dk[k] < 0.999 and dk[k - 1] >= 0.999)
    (out / 'duck.json').write_text(json.dumps({'hop': 0.01, 'gain_db': [round(float(x), 3) for x in gain_db], 'min_db': DUCK_DB, 'attack': DUCK_ATTACK,
                                               'release': DUCK_RELEASE, 'hold_gap': DUCK_HOLD_GAP, 'releases': releases,
                                               'spans': [[round(a, 3), round(b, 3)] for a, b in spans]}) + '\n')
    meta = {
        'scene': scene, 'start': start, 'cue_dir': str(cue_dir), 'cue_info': info, 'score_end': score_end,
        'score_gain_db': round(g_score, 2), 'dialogue_gain_db': round(dsp.db(g_dia), 2),
        'note': f'score {gap_lu:+.0f} LU in the pauses, {DUCK_DB:+.0f} dB more under lines, {CARVE_DB:+.0f} dB at 1-4 kHz under speech',
        'report': rep,
    }
    (out / 'mix.json').write_text(json.dumps(meta, indent=1) + '\n')
    for r in rep:
        print('  ' + r)
    return meta


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('scene')
    ap.add_argument('--cue', type=Path, required=True, help='a render folder from tools.score.render')
    ap.add_argument('--start', type=float, help="the scene time (s) where the cue's bar 1 lands (default: the cue's own fit, else 0)")
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--gap-lu', type=float, default=SCORE_GAP_LU, help=f'the score in the pauses against the dialogue (default {SCORE_GAP_LU:g})')
    a = ap.parse_args(argv)
    start = a.start
    if start is None:
        info = json.loads(next(p for p in a.cue.glob('*.json')).read_text())
        fit = info.get('fit') or {}
        start = fit['start'] if fit.get('scene') == a.scene else 0.0
    mix_scene(a.scene, a.cue, start, a.out, a.gap_lu)


if __name__ == '__main__':
    sys.exit(main())
