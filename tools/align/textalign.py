"""Needleman-Wunsch alignment of ASR words to the known lyric words.

Moves: 1:1 match/substitution, expected-word gap (not heard), ASR-word gap
(extra / hallucinated), 1:2 (one lyric word heard as two ASR words, e.g.
"sailboat" -> "sail boat") and 2:1 (two lyric words merged by ASR).
Similarity is character edit distance with a phonetic second opinion.
"""
from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

import numpy as np

from common import syllables, word_similarity


@dataclass
class ExpWord:
    line: int
    idx: int
    text: str
    norm: str
    optional: bool  # backing vocals / chops / robot: cheap to skip
    syl: int


@dataclass
class AsrWord:
    norm: str
    t0: float
    t1: float
    src: int  # index into the raw ASR word list
    ok: bool = True  # timestamp looks trustworthy (text is used either way)
    early: bool = False  # start glued to the previous word's end and implausibly long: t0 likely too early


@dataclass
class Match:
    exp: list[int]
    asr: list[int]
    sim: float


@lru_cache(maxsize=None)
def _sim(a: str, b: str) -> float:
    return word_similarity(a, b)


def match_score(sim: float) -> float:
    return 2.2 * (sim - 0.5)


def align(exp: list[ExpWord], asr: list[AsrWord], gap_exp: float = 0.4, gap_exp_opt: float = 0.08,
          gap_asr: float = 0.35, merge_pen: float = 0.12) -> list[Match]:
    n, m = len(exp), len(asr)
    NEG = -1e18
    D = np.full((n + 1, m + 1), NEG)
    P = np.zeros((n + 1, m + 1), dtype=np.int8)  # 1 diag, 2 up(skip exp), 3 left(skip asr), 4 1:2, 5 2:1
    D[0, 0] = 0.0
    ge = np.array([gap_exp_opt if e.optional else gap_exp for e in exp])
    for i in range(1, n + 1):
        D[i, 0] = D[i - 1, 0] - ge[i - 1]
        P[i, 0] = 2
    for j in range(1, m + 1):
        D[0, j] = D[0, j - 1] - gap_asr
        P[0, j] = 3
    en = [e.norm for e in exp]
    an = [a.norm for a in asr]
    for i in range(1, n + 1):
        ei = en[i - 1]
        gi = ge[i - 1]
        Di, Dp = D[i], D[i - 1]
        Pi = P[i]
        for j in range(1, m + 1):
            best = Dp[j - 1] + match_score(_sim(ei, an[j - 1]))
            arg = 1
            v = Dp[j] - gi
            if v > best:
                best, arg = v, 2
            v = Di[j - 1] - gap_asr
            if v > best:
                best, arg = v, 3
            if j >= 2:
                v = Dp[j - 2] + match_score(_sim(ei, an[j - 2] + an[j - 1])) - merge_pen
                if v > best:
                    best, arg = v, 4
            if i >= 2:
                v = D[i - 2, j - 1] + match_score(_sim(en[i - 2] + ei, an[j - 1])) - merge_pen
                if v > best:
                    best, arg = v, 5
            Di[j] = best
            Pi[j] = arg
    # traceback
    out: list[Match] = []
    i, j = n, m
    while i > 0 or j > 0:
        p = P[i, j]
        if p == 1:
            out.append(Match([i - 1], [j - 1], _sim(en[i - 1], an[j - 1])))
            i, j = i - 1, j - 1
        elif p == 2:
            out.append(Match([i - 1], [], 0.0))
            i -= 1
        elif p == 3:
            out.append(Match([], [j - 1], 0.0))
            j -= 1
        elif p == 4:
            out.append(Match([i - 1], [j - 2, j - 1], _sim(en[i - 1], an[j - 2] + an[j - 1])))
            i, j = i - 1, j - 2
        elif p == 5:
            out.append(Match([i - 2, i - 1], [j - 1], _sim(en[i - 2] + en[i - 1], an[j - 1])))
            i, j = i - 2, j - 1
        else:
            break
    out.reverse()
    return out


def anchors_from_matches(exp: list[ExpWord], asr: list[AsrWord], matches: list[Match],
                         min_sim: float = 0.62) -> dict[int, dict]:
    """expected-word index -> {t0, t1, sim}. Weak / isolated / non-monotonic
    anchors are dropped."""
    anchors: dict[int, dict] = {}
    for mt in matches:
        if not mt.exp or not mt.asr or mt.sim < min_sim:
            continue
        a0, a1 = asr[mt.asr[0]], asr[mt.asr[-1]]
        if not (a0.ok and a1.ok):
            continue
        if len(mt.exp) == 1:
            anchors[mt.exp[0]] = {'t0': a0.t0, 't1': a1.t1, 'sim': mt.sim, 'early': a0.early}
        else:  # 2 lyric words in one ASR word: split by syllables
            e1, e2 = exp[mt.exp[0]], exp[mt.exp[1]]
            f = e1.syl / (e1.syl + e2.syl)
            tm = a0.t0 + f * (a0.t1 - a0.t0)
            anchors[mt.exp[0]] = {'t0': a0.t0, 't1': tm, 'sim': mt.sim * 0.9, 'early': a0.early}
            anchors[mt.exp[1]] = {'t0': tm, 't1': a0.t1, 'sim': mt.sim * 0.9, 'early': False}
    # drop short, isolated anchors (e.g. a lone "the" matched out of context)
    for i in list(anchors):
        e = exp[i]
        if len(e.norm) <= 3 and anchors[i]['sim'] < 0.999:
            del anchors[i]
            continue
        if len(e.norm) <= 3:
            nb = [k for k in (i - 1, i + 1) if 0 <= k < len(exp) and exp[k].line == e.line and k in anchors]
            if not nb and len([k for k in range(len(exp)) if exp[k].line == e.line]) > 1:
                del anchors[i]
    # enforce monotonic time with a weighted longest-increasing-subsequence
    idx = sorted(anchors)
    if not idx:
        return anchors
    t = [anchors[i]['t0'] for i in idx]
    w = [anchors[i]['sim'] for i in idx]
    best = list(w)
    prev = [-1] * len(idx)
    for a in range(len(idx)):
        for b in range(a):
            if t[b] <= t[a] + 0.02 and best[b] + w[a] > best[a]:
                best[a] = best[b] + w[a]
                prev[a] = b
    a = int(np.argmax(best))
    keep = set()
    while a >= 0:
        keep.add(idx[a])
        a = prev[a]
    return {i: anchors[i] for i in idx if i in keep}


def flatten_expected(lines: list[dict], normalize) -> list[ExpWord]:
    out = []
    for ln in lines:
        opt = ln['backing'] or ln['voice'] in ('chop', 'robot')
        for w in ln['expectedWords']:
            norm = ''.join(normalize(w['text']))
            if not norm:
                continue
            out.append(ExpWord(ln['index'], w['index'], w['text'], norm, opt, syllables(w['text'])))
    return out


def flatten_asr(words: list[dict]) -> list[AsrWord]:
    """Split ASR chunks into normalised words and flag unreliable timestamps:
    runs of words sharing one timestamp (Whisper's DTW collapsing at a segment
    end) and implausibly long words (usually a start pulled back into silence)."""
    ok = [True] * len(words)
    i = 0
    while i < len(words):
        j = i
        while j + 1 < len(words) and abs(words[j + 1]['t0'] - words[i]['t0']) < 0.015:
            j += 1
        if j > i:
            for k in range(i, j + 1):
                ok[k] = False
            if i > 0 and abs(words[i - 1]['t1'] - words[i]['t0']) < 0.015:
                ok[i - 1] = False  # the DTW path is already compressed just before a collapse
        i = j + 1
    for k, w in enumerate(words):
        if w['t1'] - w['t0'] > 1.5 or w['t1'] - w['t0'] < 0.03:
            ok[k] = False
    early = [False] * len(words)
    for k, w in enumerate(words):
        syl = sum(syllables(p) for p in w['norm']) or 1
        glued = k > 0 and abs(words[k - 1]['t1'] - w['t0']) < 0.02
        if glued and (w['t1'] - w['t0']) > 0.3 + 0.22 * syl:
            early[k] = True
    out = []
    for si, w in enumerate(words):
        parts = [p for p in w['norm'] if p]
        if not parts:
            continue
        span = (w['t1'] - w['t0']) / len(parts)
        for k, p in enumerate(parts):
            out.append(AsrWord(p, w['t0'] + k * span, w['t0'] + (k + 1) * span, si, ok[si], early[si] and k == 0))
    return out
