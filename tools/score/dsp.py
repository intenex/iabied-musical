"""Filters, the shared room (a synthetic impulse response), loudness and peaks. Deterministic."""
from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np
from scipy import signal

from .config import SR


def db(x: float) -> float:
    return 20 * np.log10(max(1e-12, float(x)))


def undb(d: float) -> float:
    return 10 ** (d / 20)


# ---------------------------------------------------------------- filters (RBJ cookbook biquads, as SOS)


def _biquad(kind: str, f: float, q: float = 0.7071, gain_db: float = 0.0) -> np.ndarray:
    A = 10 ** (gain_db / 40)
    w = 2 * np.pi * f / SR
    cw, sw = np.cos(w), np.sin(w)
    al = sw / (2 * q)
    if kind == 'lp':
        b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2]
        a = [1 + al, -2 * cw, 1 - al]
    elif kind == 'hp':
        b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]
        a = [1 + al, -2 * cw, 1 - al]
    elif kind == 'peak':
        b = [1 + al * A, -2 * cw, 1 - al * A]
        a = [1 + al / A, -2 * cw, 1 - al / A]
    elif kind == 'lowshelf':
        s = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) - (A - 1) * cw + s), 2 * A * ((A - 1) - (A + 1) * cw), A * ((A + 1) - (A - 1) * cw - s)]
        a = [(A + 1) + (A - 1) * cw + s, -2 * ((A - 1) + (A + 1) * cw), (A + 1) + (A - 1) * cw - s]
    elif kind == 'highshelf':
        s = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) + (A - 1) * cw + s), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - s)]
        a = [(A + 1) - (A - 1) * cw + s, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - s]
    else:
        raise ValueError(kind)
    b = np.array(b) / a[0]
    a = np.array(a) / a[0]
    return np.array([[b[0], b[1], b[2], 1.0, a[1], a[2]]])


def eq(x: np.ndarray, chain: list[tuple]) -> np.ndarray:
    """
    Apply a chain of filters along axis 0. Each entry: ('hp', f[, q]), ('lp', f[, q]),
    ('peak', f, gain_db[, q]), ('lowshelf', f, gain_db), ('highshelf', f, gain_db).
    """
    if not chain:
        return x
    sos = []
    for e in chain:
        k = e[0]
        if k in ('hp', 'lp'):
            sos.append(_biquad(k, e[1], e[2] if len(e) > 2 else 0.7071))
        elif k == 'peak':
            sos.append(_biquad('peak', e[1], e[3] if len(e) > 3 else 1.0, e[2]))
        else:
            sos.append(_biquad(k, e[1], 0.7071, e[2]))
    return signal.sosfilt(np.vstack(sos), x, axis=0).astype(np.float32)


def butter_band(x: np.ndarray, lo: float | None, hi: float | None, order: int = 4) -> np.ndarray:
    if lo and hi:
        sos = signal.butter(order, [lo, hi], btype='band', fs=SR, output='sos')
    elif lo:
        sos = signal.butter(order, lo, btype='high', fs=SR, output='sos')
    else:
        sos = signal.butter(order, hi, btype='low', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def pan(x: np.ndarray, p: float) -> np.ndarray:
    """balance a stereo (n, 2) signal: p in [-1, 1], constant power, centre unchanged"""
    if p == 0:
        return x
    th = (p + 1) * np.pi / 4
    gl, gr = np.cos(th) * np.sqrt(2), np.sin(th) * np.sqrt(2)
    out = x.copy()
    out[:, 0] *= gl
    out[:, 1] *= gr
    return out


# ---------------------------------------------------------------- the room


def room_ir(rt60: dict[float, float], length: float = 2.4, predelay: float = 0.008, early: int = 14, seed: int = 7,
            early_span: float = 0.032, early_level: float = 0.55) -> np.ndarray:
    """
    A small warm room's stereo impulse response: `early` discrete reflections over the first
    `early_span` s (independent left and right, a little darker each bounce), then a dense
    tail of decaying noise whose decay time depends on frequency (`rt60`: {band edge Hz: RT60 s},
    each band from its edge to the next), fading in over the early span. Energy-normalized.
    """
    rng = np.random.default_rng(seed)
    n = int(length * SR)
    ir = np.zeros((n, 2))
    d0 = int(predelay * SR)
    ir[d0, :] = 1.0
    for ch in range(2):
        ts = np.sort(rng.uniform(0.002, early_span, early))
        for k, t in enumerate(ts):
            i = d0 + int(t * SR)
            ir[i, ch] += early_level * (0.88 ** k) * rng.choice([-1, 1])
    ir = eq(ir, [('lp', 7000)])
    t = np.arange(n) / SR
    edges = sorted(rt60)
    tail = np.zeros((n, 2))
    for j, lo in enumerate(edges):
        hi = edges[j + 1] if j + 1 < len(edges) else None
        noise = rng.standard_normal((n, 2))
        band = butter_band(noise, lo if lo > 0 else None, hi, order=3)
        env = np.exp(-6.91 * t / rt60[lo])
        tail += band * env[:, None]
    fade = np.clip((t - predelay) / early_span, 0, 1) ** 1.5
    tail *= fade[:, None]
    e_early = np.sum(ir ** 2)
    e_tail = np.sum(tail ** 2)
    ir = ir + tail * np.sqrt(2.2 * e_early / e_tail)
    ir /= np.sqrt(np.sum(ir ** 2) / 2)
    return ir.astype(np.float32)


#: the house room every cue shares: about 0.9 s at mid frequencies, longer low, short high (warm)
HOUSE_ROOM = {0: 1.25, 250: 1.0, 1000: 0.85, 4000: 0.55, 8000: 0.32}


def reverb(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """convolve a stereo signal with a stereo IR (L->L, R->R), output trimmed to the input's length plus the tail"""
    out = np.zeros((len(x) + len(ir) - 1, 2), np.float32)
    for c in range(2):
        out[:, c] = signal.oaconvolve(x[:, c], ir[:, c])
    return out


# ---------------------------------------------------------------- loudness, peaks


def lufs(x: np.ndarray) -> float:
    """EBU R128 integrated loudness (ffmpeg's ebur128, the meter tools/voice uses)"""
    return ebur128(x)['I']


def ebur128(x: np.ndarray, peak: bool = True) -> dict:
    """ffmpeg ebur128 on an in-memory stereo float signal: I (LUFS), LRA, true peak (dBTP)"""
    x = np.ascontiguousarray(x, dtype=np.float32)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    args = ['ffmpeg', '-v', 'info', '-nostdin', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0', '-af',
            'ebur128=peak=true' if peak else 'ebur128', '-f', 'null', '-']
    r = subprocess.run(args, input=x.tobytes(), capture_output=True)
    s = r.stderr.decode()
    s = s[s.rfind('Summary:'):]

    def num(key: str) -> float:
        import re
        m = re.search(key + r':\s+(-?[\d.]+|-inf)', s)
        return float(m.group(1)) if m and m.group(1) != '-inf' else float('-inf')

    return {'I': num('I'), 'LRA': num('LRA'), 'TP': num('Peak')}


def short_term(x: np.ndarray, win: float = 3.0, hop: float = 0.1) -> tuple[np.ndarray, np.ndarray]:
    """K-weighted loudness over sliding windows (LUFS), as (times, values), for level curves"""
    k = k_weight(x)
    p = (k ** 2).sum(axis=1) if k.ndim == 2 else k ** 2
    w = int(win * SR)
    h = int(hop * SR)
    c = np.concatenate([[0], np.cumsum(p)])
    ts, vs = [], []
    for a in range(0, max(1, len(p) - w + 1), h):
        e = (c[a + w] - c[a]) / w
        ts.append((a + w / 2) / SR)
        vs.append(-0.691 + 10 * np.log10(e + 1e-20))
    return np.array(ts), np.array(vs)


def k_weight(x: np.ndarray) -> np.ndarray:
    """the BS.1770 K-weighting (high shelf +4 dB at 1.5 kHz, high-pass at 38 Hz)"""
    return eq(np.asarray(x, np.float64), [('highshelf', 1681.97, 4.0), ('hp', 38.13, 0.5003)])


def span_loudness(x: np.ndarray, spans: list[tuple[float, float]]) -> float:
    """K-weighted mean-square loudness (LUFS-like, ungated) over a set of time spans"""
    k = k_weight(x)
    p = (k ** 2).sum(axis=1)
    e, n = 0.0, 0
    for a, b in spans:
        i, j = int(a * SR), int(b * SR)
        if j > i:
            e += p[i:j].sum()
            n += j - i
    return -0.691 + 10 * np.log10(e / max(1, n) + 1e-20)


def true_peak(x: np.ndarray) -> float:
    """dBTP by 4x oversampling"""
    y = signal.resample_poly(np.asarray(x, np.float64), 4, 1, axis=0)
    return db(np.abs(y).max())


def band_share(x: np.ndarray, bands: list[tuple[float, float]]) -> list[float]:
    """each band's share of the signal's energy (0..1), from one long FFT of the mono sum"""
    m = np.asarray(x, np.float64)
    if m.ndim == 2:
        m = m.mean(axis=1)
    f, pxx = signal.welch(m, fs=SR, nperseg=8192)
    tot = pxx.sum() + 1e-30
    return [float(pxx[(f >= lo) & (f < hi)].sum() / tot) for lo, hi in bands]


# ---------------------------------------------------------------- files


def write_wav(path: Path, x: np.ndarray):
    import soundfile as sf
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), np.asarray(x, np.float32), SR, subtype='FLOAT')


def read_audio(path: Path, channels: int = 2) -> np.ndarray:
    """decode any audio (wav, m4a, mp4) to float32 (n, channels) at SR via ffmpeg"""
    r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(path), '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', str(channels), '-ar', str(SR), 'pipe:1'],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, channels).copy()


def encode_m4a(wav: Path, out: Path, kbps: int = 192):
    """AAC in an .m4a, 44.1 kHz, web-streamable (ffmpeg's aac, as tools/voice encodes the scenes)"""
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-i', str(wav), '-c:a', 'aac', '-b:a', f'{kbps}k', '-ar', str(SR), '-movflags', '+faststart', str(out)],
                   check=True)
