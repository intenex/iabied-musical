"""Per-frame energy envelopes and drum-hit onsets for visuals."""
from __future__ import annotations

import librosa
import numpy as np


def _norm01(x_db: np.ndarray, floor_db: float = 50.0) -> np.ndarray:
    hi = np.percentile(x_db, 99.5)
    lo = max(np.percentile(x_db, 5), hi - floor_db)
    return np.clip((x_db - lo) / max(1e-6, hi - lo), 0, 1)


def envelopes(mix: np.ndarray, sr: int, duration: float, fps: int = 60, vocal: np.ndarray | None = None) -> dict:
    """mix / vocal: mono float arrays at `sr` (44100 recommended so hop = sr/fps is exact)."""
    hop = int(round(sr / fps))
    n = int(np.floor(duration * fps)) + 1
    S = np.abs(librosa.stft(mix, n_fft=2048, hop_length=hop)) ** 2
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)

    def band(lo, hi):
        e = S[(freqs >= lo) & (freqs < hi)].sum(axis=0)
        return _norm01(10 * np.log10(e + 1e-10))

    rms = librosa.feature.rms(y=mix, frame_length=2048, hop_length=hop)[0]
    env = {
        'fps': fps,
        'rms': _norm01(20 * np.log10(rms + 1e-9)),
        'low': band(20, 150),
        'mid': band(150, 2000),
        'high': band(2000, 16000),
    }
    if vocal is not None:
        vr = librosa.feature.rms(y=vocal, frame_length=2048, hop_length=hop)[0]
        env['vocal'] = _norm01(20 * np.log10(vr + 1e-9), floor_db=40)
    else:
        env['vocal'] = band(300, 3400)
    for k in ('rms', 'low', 'mid', 'high', 'vocal'):
        v = env[k][:n]
        if len(v) < n:
            v = np.pad(v, (0, n - len(v)))
        env[k] = [round(float(x), 3) for x in v]
    return env


def _band_env(x: np.ndarray, sr: int, lo: float | None, hi: float | None, hop: int, win: int) -> np.ndarray:
    from scipy.signal import butter, sosfiltfilt

    if lo and hi:
        sos = butter(4, [lo, hi], btype='band', fs=sr, output='sos')
    elif lo:
        sos = butter(4, lo, btype='high', fs=sr, output='sos')
    else:
        sos = butter(4, hi, btype='low', fs=sr, output='sos')
    y = sosfiltfilt(sos, x)
    n = 1 + max(0, len(y) - win) // hop
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    return 10 * np.log10((y[idx] ** 2).mean(axis=1) + 1e-10)


def _refine(times: np.ndarray, env_db: np.ndarray, fr: float, before: float = 0.04, after: float = 0.03,
            win_center: float = 0.0) -> np.ndarray:
    """Move each onset to the steepest rise of a fine-resolution band envelope nearby."""
    e = np.convolve(env_db, np.ones(3) / 3, mode='same')
    d = np.diff(e, prepend=e[0])
    out = []
    for t in times:
        c = int(round((t - win_center) * fr))
        a, b = max(1, c - int(before * fr)), min(len(d) - 1, c + int(after * fr))
        if b - a < 3:
            out.append(t)
            continue
        out.append((a + int(np.argmax(d[a:b]))) / fr + win_center)
    return np.array(out)


def drum_onsets(perc: np.ndarray, sr: int, grid_period: float | None = None, raw: np.ndarray | None = None) -> dict:
    """Kick-like (20-150 Hz) and snare-like (150-400 Hz body + 1-5 kHz crack)
    onsets from a percussive / instrumental signal. Candidates come from
    band-limited spectral flux; each is then moved onto the attack using a
    ~1.5 ms-resolution band envelope. Snare candidates that coincide with a
    kick and are not clearly stronger in the crack band are dropped (kick click)."""
    hop = 256
    S = np.abs(librosa.stft(perc, n_fft=2048, hop_length=hop))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
    wait = int((grid_period or 0.45) * 0.4 * sr / hop)

    def flux(mask):
        e = np.log1p(100 * S[mask].sum(axis=0) / (S[mask].sum(axis=0).max() + 1e-9))
        f = np.maximum(0, np.diff(e, prepend=e[0]))
        return f / (np.percentile(f, 99.5) + 1e-9)

    low = flux((freqs >= 20) & (freqs < 150))
    body = flux((freqs >= 150) & (freqs < 400))
    crack = flux((freqs >= 1000) & (freqs < 5000))
    hat = flux(freqs >= 7000)
    snare = np.clip(0.3 * body + crack - 0.3 * hat, 0, None)
    snare = snare / (np.percentile(snare, 99.5) + 1e-9)

    def pick(env, delta):
        return librosa.onset.onset_detect(onset_envelope=env, sr=sr, hop_length=hop, backtrack=False, units='frames',
                                          pre_max=3, post_max=3, pre_avg=20, post_avg=20, delta=delta, wait=wait)

    kf, sfm = pick(low, 0.2), pick(snare, 0.2)
    # drop snare candidates that are only a kick's click: a snare's noise keeps
    # ringing in the crack band for tens of ms (decays < 12 dB by 30-90 ms),
    # a beater click does not. Needs the instrumental stem: vocals mask this.
    fine_hop, fine_win = 32, 256
    fr = sr / fine_hop
    c = fine_win / 2 / sr
    src = raw if raw is not None else perc
    crack_fine = _band_env(src, sr, 1000, 5000, fine_hop, fine_win)
    lin = 10 ** (crack_fine / 10)

    def decay_db(t):
        """crack-band energy 30-90 ms after the hit relative to its attack peak"""
        i = int(round((t - c) * fr))
        a0, a1 = max(0, i - int(0.03 * fr)), i + int(0.02 * fr)
        b0, b1 = i + int(0.03 * fr), i + int(0.09 * fr)
        if b1 >= len(lin) or a1 <= a0:
            return 0.0
        return 10 * np.log10(lin[b0:b1].mean() / (lin[a0:a1].max() + 1e-12) + 1e-12)

    # onset times refined on the unprocessed signal (HPSS masking smears attacks earlier)
    kt = _refine(librosa.frames_to_time(kf, sr=sr, hop_length=hop), _band_env(src, sr, 30, 150, fine_hop, fine_win),
                 fr, win_center=c)
    st_all = _refine(librosa.frames_to_time(np.asarray(sfm, dtype=int), sr=sr, hop_length=hop), crack_fine, fr,
                     win_center=c)
    st = [t for t in st_all if not (len(kt) and np.min(np.abs(kt - t)) <= 0.035 and decay_db(t) < -12.0)]
    return {'kick': [round(float(t), 3) for t in kt], 'snare': [round(float(t), 3) for t in st]}
