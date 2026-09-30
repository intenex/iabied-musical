"""Timing evidence that does not come from speech recognition.

Suno chops, chants and post-choruses are often vocoded or heavily processed:
wav2vec2 (CTC) and Whisper both fail on them (token probabilities near zero).
But they repeat. A line that is sung clearly somewhere else in the song (a
"twin" with the same words) gives an audio template, and normalised
cross-correlation of the vocal stem's log-mel + chroma finds every repeat to
~10 ms. Word offsets transfer from the twin.

For weak lines with no twin, word starts are fitted to vocal onsets (spectral
flux on the stem) by a small monotonic DP around the CTC guess.
"""
from __future__ import annotations

import re

import numpy as np

HOP_S = 0.01


class VocalFeatures:
    def __init__(self, y: np.ndarray, sr: int):
        import librosa

        hop = int(sr * HOP_S)
        mel = librosa.power_to_db(librosa.feature.melspectrogram(y=y, sr=sr, hop_length=hop, n_mels=48, fmin=80,
                                                                 fmax=8000), ref=np.max)
        chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop)
        n = min(mel.shape[1], chroma.shape[1])
        self.mel, self.chroma = mel[:, :n], chroma[:, :n]
        env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop, n_mels=64, fmax=8000, aggregate=np.median)
        self.onset_env = env
        med = float(np.median(env[env > 0])) if np.any(env > 0) else 0.0
        fr = librosa.util.peak_pick(env, pre_max=4, post_max=4, pre_avg=15, post_avg=15,
                                    delta=0.3 * med + 0.05 * float(env.max()), wait=6)
        self.rms = librosa.feature.rms(y=y, hop_length=hop)[0]
        # entries out of silence (hums, soft vowels) barely register as spectral flux: add every
        # point where the stem rises from near-silence into sound, at full strength
        # vocal band only (80 Hz - 8 kHz): separation leaves low rumble in the stem that hides gaps
        db = 10 * np.log10(np.sum(10 ** (self.mel / 10), axis=0) + 1e-12)
        ref = float(np.percentile(db, 99))
        quiet = db < ref - 38
        loud = db > ref - 26
        rises = []
        k = 1
        while k < len(db) - 8:
            if quiet[k - 1] and not quiet[k]:
                ahead = np.where(loud[k:k + 8])[0]
                if len(ahead):
                    rises.append(k)
                    k += 10
                    continue
            k += 1
        on = list(zip(fr * HOP_S, env[fr] / (float(env.max()) + 1e-9)))
        on += [(r * HOP_S, 1.0) for r in rises]
        on.sort()
        merged = []
        for t, st in on:
            if merged and t - merged[-1][0] < 0.04:
                if st > merged[-1][1]:
                    merged[-1] = (min(t, merged[-1][0]), st)
                continue
            merged.append((t, st))
        self.onsets = np.array([t for t, _ in merged])
        self.onset_str = np.array([st for _, st in merged])

    def ncc(self, t0: float, t1: float, a: float, b: float) -> tuple[np.ndarray, float]:
        """Correlation of the template [t0, t1] against every offset in [a, b]; returns (scores, first_time)."""
        i0, i1 = int(t0 / HOP_S), int(t1 / HOP_S)
        n = i1 - i0
        ja, jb = max(0, int(a / HOP_S)), min(self.mel.shape[1] - n, int(b / HOP_S))
        if n < 10 or jb <= ja:
            return np.zeros(0), a
        out = np.zeros(jb - ja)
        for F, wgt in ((self.mel, 0.5), (self.chroma, 0.5)):
            T = F[:, i0:i1] - F[:, i0:i1].mean(axis=1, keepdims=True)
            T /= np.linalg.norm(T) + 1e-9
            for k in range(jb - ja):
                W = F[:, ja + k:ja + k + n]
                W = W - W.mean(axis=1, keepdims=True)
                out[k] += wgt * float((W * T).sum() / (np.linalg.norm(W) + 1e-9))
        return out, ja * HOP_S


def norm_text(s: str) -> str:
    return re.sub(r'[^a-z ]', '', s.lower().replace('-', ' ')).strip()


def _peaks(r: np.ndarray, base: float, k: int = 6, mind: int = 25) -> list[tuple[float, float]]:
    idx: list[int] = []
    for j in np.argsort(-r):
        if len(idx) >= k:
            break
        if all(abs(j - q) > mind for q in idx):
            idx.append(int(j))
    return [(base + j * HOP_S, float(r[j])) for j in idx]


def template_fill(lines: list[dict], vf: VocalFeatures, score_map, spb: float, bpb: int, weak, strong,
                  log=print, min_score: float = 0.25) -> dict:
    """Place weak lines by matching a strongly aligned twin's audio.

    Runs of consecutive weak lines are solved together (a chant repeating
    every bar has a candidate in every bar): candidates are correlation peaks
    within +-1 bar of the grid position, and a DP picks an increasing sequence
    maximising correlation minus a small penalty for leaving the grid."""
    bar = spb * bpb
    order = sorted(lines, key=lambda l: l['index'])
    # a twin per (text, voice): a chop's twin should be the same chop, not the sung chorus line
    twins: dict[tuple[str, str], dict] = {}
    for l in order:
        if strong(l):
            for key in ((norm_text(l['text']), l['voice']), (norm_text(l['text']), '*')):
                best = twins.get(key)
                if best is None or np.mean([w['confidence'] for w in l['words']]) > np.mean([w['confidence'] for w in best['words']]):
                    twins[key] = l

    def twin(l: dict) -> dict | None:
        k = norm_text(l['text'])
        return twins.get((k, l['voice'])) or twins.get((k, '*'))

    placed = 0
    i = 0
    while i < len(order):
        if not (weak(order[i]) and twin(order[i]) is not None and twin(order[i]) is not order[i]):
            i += 1
            continue
        j = i
        while j + 1 < len(order) and weak(order[j + 1]) and twin(order[j + 1]) is not None:
            j += 1
        run = order[i:j + 1]
        prev = next((order[q] for q in range(i - 1, -1, -1) if not weak(order[q])
                     and order[q]['words'][0]['t0'] is not None), None)
        nxt = next((order[q] for q in range(j + 1, len(order)) if not weak(order[q])
                    and order[q]['words'][0]['t0'] is not None), None)
        # bound by where the neighbours start (a stretched tail on a neighbour must not block the run)
        lo = (prev['words'][0]['t0'] + 0.4 * (prev['words'][-1]['t0'] - prev['words'][0]['t0']) + 0.1) if prev else 0.0
        hi = (nxt['words'][0]['t0'] - 0.1) if nxt else 1e9
        cands = []
        curves = []
        for l in run:
            tw = twin(l)
            t0, t1 = tw['words'][0]['t0'], max(tw['words'][-1]['t1'] or 0, tw['words'][-1]['t0'] + 0.2)
            c = float(score_map(l['startBeat']))
            a, b = max(lo, c - bar), min(hi, c + bar)
            r, base = vf.ncc(t0 - 0.05, t1 + 0.05, a - 0.05, b - 0.05)
            ms = min_score if not any(w['method'] in ('ctc', 'asr') for w in l['words']) else 0.5
            pk = [(t + 0.05, s) for t, s in _peaks(r, base) if s >= ms] if len(r) else []
            cands.append([(t, s - 0.15 * abs(t - c) / bar) for t, s in pk])
            curves.append((r, base))
        # DP over the run: increasing starts, at least half a template apart; a line may stay unplaced.
        # state per candidate: (score, back-pointer, this time or None, last placed time)
        n = len(run)
        best: list[dict] = [dict() for _ in range(n)]
        for q in range(n):
            tw = twin(run[q])
            gap = max(0.4, 0.5 * (tw['words'][-1]['t0'] - tw['words'][0]['t0']))
            opts = list(enumerate(cands[q])) + [(-1, (None, 0.0))]
            for ci, (t, s) in opts:
                if q == 0:
                    best[q][ci] = (s, None, t, t)
                    continue
                top = None
                for pj, (ps, _, _, last) in best[q - 1].items():
                    if t is not None and last is not None and t < last + gap:
                        continue
                    if top is None or ps + s > top[0]:
                        top = (ps + s, pj, t, t if t is not None else last)
                if top is not None:
                    best[q][ci] = top
        if not best[-1]:
            i = j + 1
            continue
        ci = max(best[-1], key=lambda k: best[-1][k][0])
        picks: list = [None] * n
        for q in range(n - 1, -1, -1):
            picks[q] = best[q][ci][2]
            ci = best[q][ci][1]
        # a chant repeats at a steady period: unplaced members of a run are predicted from the
        # placed ones and snapped to the best correlation within +-0.15 s (weaker evidence accepted)
        placed_q = [q for q in range(n) if picks[q] is not None]
        if len(placed_q) >= 2:
            qs = np.array(placed_q, dtype=float)
            ts = np.array([picks[q] for q in placed_q])
            k_, b_ = np.polyfit(qs, ts, 1)
            for q in range(n):
                if picks[q] is not None:
                    continue
                pred = k_ * q + b_
                r, base = curves[q]
                if not len(r):
                    continue
                lo_i = max(0, int((pred - 0.2 - base) / HOP_S))
                hi_i = min(len(r), int((pred - 0.05 + 0.15 - base) / HOP_S) + 1)
                if hi_i <= lo_i:
                    continue
                jj = lo_i + int(np.argmax(r[lo_i:hi_i]))
                if r[jj] >= 0.15:
                    picks[q] = base + jj * HOP_S + 0.05
        # members a stricter pass left out: best correlation between their placed neighbours, at
        # the run's period (a chant can shift phase near its end, and its last repeats vary)
        placed_q = [q for q in range(n) if picks[q] is not None]
        weakpick: set[int] = set()
        if len(placed_q) >= 3:
            period = float(np.median(np.diff([picks[q] for q in placed_q]) / np.diff(placed_q)))
            for q in range(n):
                if picks[q] is not None:
                    continue
                pq = max([k for k in range(q) if picks[k] is not None], default=None)
                nq = min([k for k in range(q + 1, n) if picks[k] is not None], default=None)
                a = picks[pq] + 0.6 * period * (q - pq) if pq is not None else -1e9
                b = picks[nq] - 0.6 * period * (nq - q) if nq is not None else (picks[pq] + (q - pq) * period + 0.9 * period if pq is not None else 1e9)
                r, base = curves[q]
                if not len(r):
                    continue
                ia, ib = max(0, int((a - 0.05 - base) / HOP_S)), min(len(r), int((b - 0.05 - base) / HOP_S))
                if ib <= ia:
                    continue
                jj = ia + int(np.argmax(r[ia:ib]))
                if r[jj] >= 0.15:
                    picks[q] = base + jj * HOP_S + 0.05
                    weakpick.add(q)
        for q, (l, t) in enumerate(zip(run, picks)):
            if t is None:
                continue
            tw = twin(l)
            d = t - tw['words'][0]['t0']
            for w, tw_w in zip(l['words'], tw['words']):
                w.update(t0=tw_w['t0'] + d, t1=(tw_w['t1'] + d) if tw_w['t1'] is not None else None,
                         method='template', confidence=0.5 if q in weakpick else 0.7)
            placed += 1
        i = j + 1
    return {'placed': placed}


def onset_fit(l: dict, vf: VocalFeatures, lo: float, hi: float, spb: float) -> bool:
    """Fit a weak line's word starts to vocal onsets around its current guess."""
    ws = l['words']
    if any(w['t0'] is None for w in ws):
        return False
    sel = [(t, s) for t, s in zip(vf.onsets, vf.onset_str) if lo <= t <= hi]
    if len(sel) < max(1, len(ws) // 2):
        return False
    guess = [w['t0'] for w in ws]
    n, m = len(ws), len(sel)
    NEG = -1e9
    # D[i][k]: best score with word i on onset k
    D = np.full((n, m), NEG)
    B = np.zeros((n, m), dtype=int)
    for k, (t, s) in enumerate(sel):
        D[0, k] = s - abs(t - guess[0]) / spb
    for i in range(1, n):
        for k, (t, s) in enumerate(sel):
            gap = [D[i - 1, q] if sel[q][0] < t - 0.08 else NEG for q in range(k)]
            if not gap:
                continue
            q = int(np.argmax(gap))
            if gap[q] <= NEG / 2:
                continue
            D[i, k] = gap[q] + s - abs(t - guess[i]) / spb
            B[i, k] = q
    k = int(np.argmax(D[-1]))
    if D[-1, k] <= NEG / 2:
        return False
    picks = [0] * n
    for i in range(n - 1, -1, -1):
        picks[i] = k
        k = B[i, k]
    for w, k in zip(ws, picks):
        w.update(t0=float(sel[k][0]), t1=None, method='onset', confidence=0.45)
    return True
