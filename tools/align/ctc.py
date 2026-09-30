"""CTC forced alignment of known words with wav2vec2 (torchaudio MMS_FA).

Emissions are computed once for the whole vocal stem (50 frames/s). Alignment
uses our own CTC Viterbi so that each word can be confined to a time window
(from the Whisper anchors) and a constant-cost "garbage" state can absorb
ad-libs, backing vocals and gaps between lines. Unconstrained CTC on sung
vocals tends to derail across whole phrases; windowed CTC keeps its frame
precision without the catastrophic failures.
"""
from __future__ import annotations

import time

import numpy as np

SR = 16000
FRAME = 320 / SR  # 20 ms
GARBAGE_LOGP = -2.0  # per-frame log-prob of the "anything else" state between lines


class CtcAligner:
    def __init__(self, device: str = 'auto', log=print):
        import torch
        from torchaudio.pipelines import MMS_FA

        from common import pick_device

        self.torch = torch
        self.dev = pick_device(device)
        self.model = MMS_FA.get_model(with_star=False).to(self.dev).eval()
        self.dict = MMS_FA.get_dict(star=None)
        self.log = log

    def emissions(self, y16: np.ndarray, chunk: float = 20.0, ctx: float = 1.5) -> np.ndarray:
        """(frames, labels) log-probs for the whole signal at 50 fps."""
        torch = self.torch
        t = time.time()
        n_frames = int(np.ceil(len(y16) / SR / FRAME))
        out = np.full((n_frames, len(self.dict)), -30.0, dtype=np.float32)
        out[:, 0] = 0.0  # blank where nothing is computed
        pos = 0.0
        dur = len(y16) / SR
        while pos < dur:
            a = max(0.0, pos - ctx)
            b = min(dur, pos + chunk + ctx)
            x = torch.from_numpy(y16[int(a * SR):int(b * SR)].astype(np.float32))[None]
            with torch.inference_mode():
                try:
                    em, _ = self.model(x.to(self.dev))
                except Exception as e:
                    if self.dev.type == 'cpu':
                        raise
                    self.log(f'  ctc on {self.dev} failed ({type(e).__name__}); using CPU')
                    self.dev = torch.device('cpu')
                    self.model = self.model.to(self.dev)
                    em, _ = self.model(x)
            em = em[0].float().cpu().numpy()
            g0 = int(round(a / FRAME))
            lo = int(round(pos / FRAME))
            hi = min(n_frames, int(round(min(dur, pos + chunk) / FRAME)))
            j0, j1 = lo - g0, hi - g0
            j1 = min(j1, len(em))
            if j1 > j0:
                out[lo:lo + (j1 - j0)] = em[j0:j1]
            pos += chunk
        self.log(f'  ctc: MMS_FA emissions {n_frames} frames on {self.dev} in {time.time() - t:.1f}s')
        return out

    def align(self, em: np.ndarray, t0: float, t1: float, groups_words: list[list[str]],
              windows_s: list[list[tuple[float, float] | None]] | None = None):
        """Align lines (lists of normalised words) inside [t0, t1] seconds.
        windows_s: optional per-word (lo, hi) absolute seconds.
        Returns per line, per word: (t0, t1, mean_token_prob) or None; None if impossible."""
        f0, f1 = max(0, int(np.floor(t0 / FRAME))), min(len(em), int(np.ceil(t1 / FRAME)))
        if f1 - f0 < 4:
            return None
        groups = [[[self.dict[c] for c in w if c in self.dict] for w in g] for g in groups_words]
        need = sum(len(tk) for g in groups for tk in g)
        if need == 0 or need * 1.2 > (f1 - f0):
            return None
        wins = None
        if windows_s is not None:
            wins = [[None if w is None else (int(np.floor(w[0] / FRAME)) - f0, int(np.ceil(w[1] / FRAME)) - f0)
                     for w in g] for g in windows_s]
        res = viterbi(em[f0:f1], [[tk for tk in g if tk] for g in groups],
                      [[w for w, tk in zip(gw, g) if tk] for gw, g in zip(wins, groups)] if wins else None)
        if res is None and wins is not None:
            # windows inconsistent with each other (bad anchor): retry unconstrained
            res = viterbi(em[f0:f1], [[tk for tk in g if tk] for g in groups], None)
        if res is None:
            return None
        out = []
        base = f0 * FRAME
        for g, r in zip(groups, res):
            it = iter(r)
            row = []
            for tk in g:
                if not tk:
                    row.append(None)
                    continue
                v = next(it)
                row.append(None if v is None else (base + v[0] * FRAME, base + v[1] * FRAME, v[2]))
            out.append(row)
        return out


def viterbi(logp: np.ndarray, groups: list[list[list[int]]], windows: list[list[tuple[int, int] | None]] | None,
            garbage: float = GARBAGE_LOGP):
    """CTC Viterbi forced alignment with optional per-word frame windows.

    logp: (T, C) log-probs, blank = 0. groups: lines -> words -> token ids.
    windows: same shape as groups, (first_frame, last_frame) or None per word.
    A garbage state sits before, between and after lines.
    Returns per line, per word: (start_frame, end_frame, mean_token_prob) or None.
    """
    T = logp.shape[0]
    kind: list[int] = []  # 0 blank, 1 token, 2 garbage
    lab: list[int] = []
    wid: list[tuple[int, int]] = []

    def push(k, l, w=(-1, -1)):
        kind.append(k)
        lab.append(l)
        wid.append(w)

    push(2, -2)
    for li, g in enumerate(groups):
        for wi, toks in enumerate(g):
            for tk in toks:
                push(0, 0)
                push(1, tk, (li, wi))
        push(0, 0)
        push(2, -2)
    S = len(kind)
    kind_a = np.array(kind)
    lab_a = np.array(lab)
    E = np.empty((T, S), dtype=np.float32)
    E[:, kind_a == 0] = logp[:, [0]]
    tok_idx = np.where(kind_a == 1)[0]
    E[:, tok_idx] = logp[:, lab_a[tok_idx]]
    E[:, kind_a == 2] = garbage
    if windows:
        for s in tok_idx:
            li, wi = wid[s]
            w = windows[li][wi]
            if w is not None:
                a, b = max(0, w[0]), min(T - 1, w[1])
                if a > 0:
                    E[:a, s] = -np.inf
                if b < T - 1:
                    E[b + 1:, s] = -np.inf
    skip_ok = np.zeros(S, dtype=bool)
    for s in range(2, S):
        if kind[s - 1] == 0 and kind[s] != 0 and kind[s - 2] != 0 and lab[s] != lab[s - 2]:
            skip_ok[s] = True
    NEG = -1e30
    D = np.full(S, NEG, dtype=np.float64)
    for s in range(min(3, S)):
        D[s] = E[0, s] if np.isfinite(E[0, s]) else NEG
    BP = np.zeros((T, S), dtype=np.int8)
    ar = np.arange(S)
    for t in range(1, T):
        adv = np.empty(S)
        adv[0] = NEG
        adv[1:] = D[:-1]
        skp = np.full(S, NEG)
        skp[2:] = D[:-2]
        skp[~skip_ok] = NEG
        stack = np.stack([D, adv, skp])
        arg = np.argmax(stack, axis=0)
        D = stack[arg, ar] + E[t]
        D[~np.isfinite(D)] = NEG
        BP[t] = arg
    ends = [S - 1, S - 2, S - 3] if S >= 3 else [S - 1]
    s = max(ends, key=lambda k: D[k])
    if D[s] <= NEG / 2:
        return None
    path = np.empty(T, dtype=np.int64)
    for t in range(T - 1, -1, -1):
        path[t] = s
        s -= int(BP[t, s])
    res: list[list] = [[None] * len(g) for g in groups]
    spans: dict[tuple[int, int], list[int]] = {}
    for t in range(T):
        st = path[t]
        if kind[st] == 1:
            spans.setdefault(wid[st], []).append(t)
    for (li, wi), frames in spans.items():
        pr = float(np.mean(np.exp(E[frames, path[frames]])))
        res[li][wi] = (frames[0], frames[-1] + 1, pr)
    return res
