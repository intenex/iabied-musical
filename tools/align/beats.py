"""Beat grid + downbeat phase from the full mix.

1. Onset strength of the percussive component (HPSS).
2. Global tempo with the score BPM as prior; half/double-tempo errors are
   folded back to the score's neighbourhood.
3. librosa DP beat tracker at that tempo, beats refined to sub-frame onset peaks.
4. Beat indices assigned from inter-beat intervals (robust to dropped/doubled
   beats), then a robust piecewise-linear fit time(k) regularised towards a
   constant tempo -> a clean, gap-free grid covering the whole track.
5. Downbeat phase candidates scored from audio (chroma change, low-band
   onsets, loudness change) at each beat position within the bar. Lyric line
   starts can add votes later (see choose_phase).
"""
from __future__ import annotations

from dataclasses import dataclass, field

import librosa
import numpy as np

SR = 22050
HOP = 256


@dataclass
class BeatGrid:
    times: np.ndarray  # regular beat grid covering [0, duration]
    tempo: float
    raw_beats: np.ndarray
    residual_ms: float
    phase_scores: np.ndarray = field(default_factory=lambda: np.zeros(4))
    phase: int = 0
    bpb: int = 4
    notes: list[str] = field(default_factory=list)

    @property
    def period(self) -> float:
        return float(np.median(np.diff(self.times)))

    def time_to_beat(self, t):
        t = np.asarray(t, dtype=float)
        bt = self.times
        k = np.interp(t, bt, np.arange(len(bt)))
        lo = t < bt[0]
        hi = t > bt[-1]
        k = np.where(lo, (t - bt[0]) / (bt[1] - bt[0]), k)
        k = np.where(hi, len(bt) - 1 + (t - bt[-1]) / (bt[-1] - bt[-2]), k)
        return k

    def beat_to_time(self, k):
        k = np.asarray(k, dtype=float)
        bt = self.times
        n = len(bt)
        t = np.interp(k, np.arange(n), bt)
        t = np.where(k < 0, bt[0] + k * (bt[1] - bt[0]), t)
        t = np.where(k > n - 1, bt[-1] + (k - (n - 1)) * (bt[-1] - bt[-2]), t)
        return t

    def downbeat_indices(self) -> np.ndarray:
        return np.arange(self.phase % self.bpb, len(self.times), self.bpb)

    def downbeats(self) -> np.ndarray:
        return self.times[self.downbeat_indices()]


def _refine_peaks(times: np.ndarray, env: np.ndarray, sr: int, hop: int, radius: int = 2) -> np.ndarray:
    out = []
    for t in times:
        f = int(round(t * sr / hop))
        a, b = max(1, f - radius), min(len(env) - 2, f + radius)
        if b <= a:
            out.append(t)
            continue
        i = a + int(np.argmax(env[a:b + 1]))
        y0, y1, y2 = env[i - 1], env[i], env[i + 1]
        den = y0 - 2 * y1 + y2
        d = 0.5 * (y0 - y2) / den if abs(den) > 1e-9 else 0.0
        out.append((i + float(np.clip(d, -0.5, 0.5))) * hop / sr)
    return np.array(out)


def _assign_indices(beats: np.ndarray, period: float) -> np.ndarray:
    k = [0]
    for i in range(1, len(beats)):
        k.append(k[-1] + max(1, int(round((beats[i] - beats[i - 1]) / period))))
    return np.array(k, dtype=float)


def _fit_grid(k: np.ndarray, t: np.ndarray, knot_every: int = 32, lam: float = 30.0, delta: float = 0.025,
              iters: int = 8) -> tuple[callable, np.ndarray]:
    """Robust piecewise-linear t(k) with a curvature penalty (-> constant tempo)."""
    k0, k1 = k.min(), k.max()
    nk = max(2, int(np.ceil((k1 - k0) / knot_every)) + 1)
    knots = np.linspace(k0, k1, nk)
    # hat-function basis
    pos = np.interp(k, knots, np.arange(nk))
    i0 = np.clip(np.floor(pos).astype(int), 0, nk - 2)
    fr = pos - i0
    A = np.zeros((len(k), nk))
    A[np.arange(len(k)), i0] = 1 - fr
    A[np.arange(len(k)), i0 + 1] = fr
    D = np.zeros((max(0, nk - 2), nk))
    for i in range(nk - 2):
        D[i, i:i + 3] = [1, -2, 1]
    w = np.ones(len(k))
    for _ in range(iters):
        W = A * w[:, None]
        M = A.T @ W + lam * D.T @ D
        v = np.linalg.solve(M + 1e-9 * np.eye(nk), W.T @ t)
        r = t - A @ v
        a = np.abs(r)
        w = np.where(a <= delta, 1.0, delta / np.maximum(a, 1e-9))
    slope0 = (v[1] - v[0]) / (knots[1] - knots[0])
    slope1 = (v[-1] - v[-2]) / (knots[-1] - knots[-2])

    def f(kq):
        kq = np.asarray(kq, dtype=float)
        y = np.interp(kq, knots, v)
        y = np.where(kq < k0, v[0] + (kq - k0) * slope0, y)
        y = np.where(kq > k1, v[-1] + (kq - k1) * slope1, y)
        return y

    return f, t - A @ v


def _transient_offset(grid: np.ndarray, y_p: np.ndarray, sr: int, radius: float = 0.06) -> float:
    """Median offset between grid beats and the steepest energy rise nearby.
    Spectral-flux onset envelopes peak a little after the physical attack;
    this pulls the whole grid onto the attacks (clipped to +-radius)."""
    hop, win = 32, 128
    n = 1 + (len(y_p) - win) // hop
    if n < 10:
        return 0.0
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    e = 10 * np.log10((y_p[idx] ** 2).mean(axis=1) + 1e-10)
    e = np.convolve(e, np.ones(3) / 3, mode='same')
    de = np.diff(e, prepend=e[0])
    offs, strength = [], []
    r = int(radius * sr / hop)
    for t in grid:
        c = int(round((t * sr - win / 2) / hop))
        a, b = max(1, c - r), min(len(de) - 1, c + r)
        if b - a < 4:
            continue
        i = a + int(np.argmax(de[a:b]))
        offs.append((i * hop + win / 2) / sr - t)
        strength.append(de[i])
    if len(offs) < 8:
        return 0.0
    offs, strength = np.array(offs), np.array(strength)
    strong = strength >= np.percentile(strength, 50)
    return float(np.clip(np.median(offs[strong]), -radius, radius))


def fold_tempo(est: float, prior: float) -> float:
    cands = np.array([est / 2, est, est * 2])
    return float(cands[np.argmin(np.abs(np.log(cands / prior)))])


def track(y: np.ndarray, sr: int, prior_bpm: float, bpb: int, duration: float, log=print,
          force_bpm: float | None = None) -> tuple[BeatGrid, dict]:
    """y: mono full mix at `sr` (22050 recommended)."""
    notes = []
    y_h, y_p = librosa.effects.hpss(y, margin=1.0)
    S = np.abs(librosa.stft(y_p, n_fft=2048, hop_length=HOP))
    mel = librosa.feature.melspectrogram(S=S ** 2, sr=sr, n_mels=96)
    oenv = librosa.onset.onset_strength(S=librosa.power_to_db(mel), sr=sr, hop_length=HOP)

    if force_bpm:
        tempo = float(force_bpm)
        notes.append(f'tempo forced to {tempo:.2f}')
    else:
        est = float(librosa.feature.tempo(onset_envelope=oenv, sr=sr, hop_length=HOP, start_bpm=prior_bpm,
                                          std_bpm=1.0, max_tempo=320)[0])
        tempo = fold_tempo(est, prior_bpm)
        if abs(tempo - est) > 1:
            notes.append(f'tempo estimate {est:.1f} folded to {tempo:.1f} (score {prior_bpm})')
        if abs(np.log(tempo / prior_bpm)) > np.log(1.12):
            notes.append(f'WARNING tempo {tempo:.1f} is far from score bpm {prior_bpm}; check the take')

    _, bt = librosa.beat.beat_track(onset_envelope=oenv, sr=sr, hop_length=HOP, bpm=tempo, tightness=400,
                                    trim=False, units='time')
    bt = np.asarray(bt, dtype=float)
    bt = _refine_peaks(bt, oenv, sr, HOP)
    period = 60.0 / tempo
    k = _assign_indices(bt, period)
    f, resid = _fit_grid(k, bt)
    # refit tempo from the grid, then extend it over the whole track
    kk = np.arange(int(np.floor(k.min() - (f(k.min()) / period) - 2)), int(np.ceil(k.max() + (duration - f(k.max())) / period + 2)))
    grid = f(kk)
    keep = (grid >= -1e-6) & (grid <= duration + 1e-6)
    grid = grid[keep]
    shift = _transient_offset(grid, y_p, sr)
    if abs(shift) > 0.002:
        notes.append(f'grid shifted {shift * 1000:+.1f} ms to transient attacks')
        grid = grid + shift
        bt = bt + shift
        keep = (grid >= -1e-6) & (grid <= duration + 1e-6)
        grid = grid[keep]
    fitted_bpm = 60.0 / float(np.median(np.diff(grid)))
    res_ms = float(np.median(np.abs(resid)) * 1000)
    log(f'  beats: tracker {len(bt)} beats, grid {len(grid)} beats, tempo {fitted_bpm:.2f} BPM '
        f'(prior {prior_bpm}), median |tracker-grid| {res_ms:.1f} ms')
    feats = {'oenv': oenv, 'y_h': y_h, 'y_p': y_p, 'S_p': S}
    g = BeatGrid(times=grid, tempo=fitted_bpm, raw_beats=bt, residual_ms=res_ms, bpb=bpb, notes=notes)
    g.phase_scores = audio_phase_scores(g, y, y_h, S, sr)
    g.phase = int(np.argmax(g.phase_scores))
    return g, feats


def _z(x: np.ndarray) -> np.ndarray:
    s = x.std()
    return (x - x.mean()) / s if s > 1e-9 else x * 0


def audio_phase_scores(g: BeatGrid, y: np.ndarray, y_h: np.ndarray, S_p: np.ndarray, sr: int) -> np.ndarray:
    """Score each of the bpb possible downbeat phases from audio evidence."""
    bpb = g.bpb
    frames = librosa.time_to_frames(g.times, sr=sr, hop_length=HOP)
    n = len(g.times)
    # chroma change at each beat (harmonic component)
    chroma = librosa.feature.chroma_cqt(y=y_h, sr=sr, hop_length=HOP)
    csync = librosa.util.sync(chroma, np.clip(frames, 0, chroma.shape[1] - 1), aggregate=np.median)
    csync = csync[:, 1:n + 1] if csync.shape[1] > n else csync[:, :n]
    cn = csync / (np.linalg.norm(csync, axis=0, keepdims=True) + 1e-9)
    chroma_nov = np.zeros(n)
    m = min(n, cn.shape[1])
    chroma_nov[1:m] = 1 - (cn[:, 1:m] * cn[:, :m - 1]).sum(axis=0)
    # low-band onset energy at the beat (kick + bass note changes)
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
    low = S_p[freqs < 150].sum(axis=0)
    low_flux = np.maximum(0, np.diff(np.log1p(low * 10), prepend=0))
    lowb = np.array([low_flux[max(0, f - 2): f + 3].max() if f < len(low_flux) else 0 for f in frames])
    # loudness change: rms of the half beat after vs. half beat before
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=HOP)[0]
    rdb = 20 * np.log10(rms + 1e-6)
    half = max(1, int(0.5 * g.period * sr / HOP))
    rch = np.array([rdb[f: f + half].mean() - rdb[max(0, f - half): f].mean() if half <= f < len(rdb) - half else 0
                    for f in frames])
    feats = 0.5 * _z(chroma_nov) + 0.25 * _z(lowb) + 0.25 * _z(rch)
    scores = np.array([feats[p::bpb].mean() if len(feats[p::bpb]) else 0 for p in range(bpb)])
    return scores


def choose_phase(g: BeatGrid, line_starts: list[tuple[float, float, float]], override: int | None = None,
                 log=print) -> int:
    """Combine audio phase scores with lyric votes.
    line_starts: (time, beat-within-bar in the score, weight) of confidently aligned lead lines."""
    bpb = g.bpb
    audio = g.phase_scores
    a = (audio - audio.mean()) / (audio.std() + 1e-9)
    votes = np.zeros(bpb)
    for t, beat_in_bar, w in line_starts:
        kb = float(g.time_to_beat(t))
        n = int(np.floor(kb + 0.35))  # small pickups snap forward to the beat
        votes[int(round(n - beat_in_bar)) % bpb] += w
    v = votes / votes.sum() if votes.sum() > 0 else votes
    vz = (v - v.mean()) / (v.std() + 1e-9) if votes.sum() > 0 else v
    combined = a + 1.0 * vz
    phase = int(np.argmax(combined)) if override is None else int(override) % bpb
    log(f'  downbeat phase: audio z={np.round(a, 2).tolist()} lyric votes={np.round(v, 2).tolist()} '
        f'-> phase {phase}' + (' (override)' if override is not None else ''))
    g.phase = phase
    return phase
