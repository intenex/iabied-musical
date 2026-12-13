#!/usr/bin/env python3
"""
Audio analysis + lyric alignment for a real (Suno) take of a scored song.

  python3 tools/align/analyze.py --song grown-not-crafted --audio songs/03-grown-not-crafted/audio/take.wav

Writes songs/<dir>/timing.json (beat grid, downbeats, section times, per-word
lyric timing, 60 fps energy envelopes, drum onsets) and prints a report.
See tools/align/README.md.
"""
from __future__ import annotations

import argparse
import datetime as _dt
import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from common import ROOT, file_hash, load_audio, normalize_text, resolve_song_dir  # noqa: E402

LOG_LINES: list[str] = []
ASR_VERSION = 'v2'  # bump when ASR segmentation / decoding changes (invalidates work/asr-*.json caches)


def log(msg: str = '') -> None:
    print(msg, flush=True)
    LOG_LINES.append(msg)


def ensure_lyrics(song: str, song_dir: Path) -> dict:
    p = song_dir / 'work' / 'lyrics.json'
    score = ROOT / 'src' / 'videos' / song / 'score.ts'
    if not p.exists() or (score.exists() and score.stat().st_mtime > p.stat().st_mtime):
        log(f'exporting lyrics from {score.relative_to(ROOT)}')
        subprocess.run(['npx', 'tsx', 'tools/align/export-lyrics.ts', song], cwd=ROOT, check=True)
    return json.loads(p.read_text())


def build_lines(lyr: dict) -> list[dict]:
    lines = []
    for ln in lyr['lines']:
        words = []
        for w in ln['expectedWords']:
            words.append({'text': w['text'], 'norm': ''.join(normalize_text(w['text'])), 'beat': w['beat'],
                          'beats': w['beats'], 'syl': w['syllables'], 't0': None, 't1': None,
                          'confidence': 0.0, 'method': None, 'wt': None, 'ct': None, 'win': None})
        lines.append({'index': ln['index'], 'section': ln['section'], 'voice': ln['voice'], 'text': ln['text'],
                      'optional': ln['backing'] or ln['voice'] in ('chop', 'robot'), 'backing': ln['backing'],
                      'startBeat': ln['startBeat'], 'words': words})
    return lines


# ---------------------------------------------------------------------------
# lyric alignment


def whisper_anchor(lines: list[dict], asr_words: list[dict]) -> dict:
    import textalign as ta

    lyr_like = [{'index': l['index'], 'voice': l['voice'], 'backing': l['backing'],
                 'expectedWords': [{'index': i, 'text': w['text']} for i, w in enumerate(l['words'])]} for l in lines]
    E = ta.flatten_expected(lyr_like, normalize_text)
    A = ta.flatten_asr(asr_words)
    M = ta.align(E, A)
    anc = ta.anchors_from_matches(E, A, M)
    by_line = {l['index']: l for l in lines}
    for ei, a in anc.items():
        e = E[ei]
        by_line[e.line]['words'][e.idx]['wt'] = (a['t0'], a['t1'], a['sim'], a['early'])
    n_match = sum(1 for m in M if m.exp and m.asr)
    unreliable = sum(1 for a in A if not a.ok)
    return {'expected': len(E), 'asr': len(A), 'matched': n_match, 'anchors': len(anc), 'asr_unreliable': unreliable}


def _line_anchor_time(l: dict) -> float | None:
    ts = [w['wt'][0] for w in l['words'] if w['wt']]
    return float(np.median(ts)) if ts else None


def build_blocks(lines: list[dict], regions: list[tuple[float, float]] | None, spb: float) -> list[tuple[list[dict], float, float]]:
    """Group lines into CTC blocks.

    With a vocal stem: one block per vocal-activity region (silence-delimited),
    holding every lead line whose ASR anchors fall inside it, unanchored lead
    lines sandwiched between two lines of the same region, and ASR-heard
    optional lines (backing / chops) that do not overlap a lead line.
    Without a stem: one block per anchored line, padded by the nominal length
    of its unanchored edge words."""
    lead = [l for l in lines if not l['optional']]
    times = {l['index']: _line_anchor_time(l) for l in lines}
    blocks: list[tuple[list[dict], float, float]] = []
    used: set[int] = set()
    if regions:
        regs = [list(r) for r in regions]
        for l in lead:  # merge regions straddled by one line
            ts = [w['wt'][0] for w in l['words'] if w['wt']]
            if len(ts) < 2:
                continue
            ia = [i for i, (s, e) in enumerate(regs) if s - 0.3 <= min(ts) <= e + 0.3]
            ib = [i for i, (s, e) in enumerate(regs) if s - 0.3 <= max(ts) <= e + 0.3]
            if ia and ib and ib[0] > ia[0]:
                regs[ia[0]][1] = regs[ib[0]][1]
                del regs[ia[0] + 1: ib[0] + 1]

        def region_of(t):
            for i, (s, e) in enumerate(regs):
                if s - 0.3 <= t <= e + 0.3:
                    return i
            return None

        rid = {l['index']: (region_of(times[l['index']]) if times[l['index']] is not None else None) for l in lead}
        for k, l in enumerate(lead):
            if rid[l['index']] is not None:
                continue
            prev = next((rid[lead[j]['index']] for j in range(k - 1, -1, -1) if times[lead[j]['index']] is not None), None)
            nxt = next((rid[lead[j]['index']] for j in range(k + 1, len(lead)) if times[lead[j]['index']] is not None), None)
            if prev is not None and prev == nxt:
                rid[l['index']] = prev
            elif prev is not None and nxt is not None and nxt - prev == 2 and not any(v == prev + 1 for v in rid.values()):
                rid[l['index']] = prev + 1  # the one empty region in between is probably this line
        for l in lines:
            if not l['optional'] or times[l['index']] is None:
                continue
            ts = [w['wt'][0] for w in l['words'] if w['wt']]
            r = region_of(float(np.median(ts)))
            if r is None:
                continue
            clash = False
            for o in lead:
                ots = [w['wt'] for w in o['words'] if w['wt']]
                if ots and min(ts) < max(x[1] for x in ots) - 0.1 and max(ts) > min(x[0] for x in ots) + 0.1:
                    clash = True
                    break
            if not clash:
                rid[l['index']] = r
        assign: dict[int, list[dict]] = {}
        for l in lines:
            r = rid.get(l['index'])
            if r is not None:
                assign.setdefault(r, []).append(l)
        for r, bl in sorted(assign.items()):
            bl.sort(key=lambda l: l['index'])
            s, e = regs[r]
            blocks.append((bl, max(0.0, s - 0.1), e + 0.1))
            used.update(l['index'] for l in bl)
    else:
        for l in lead:
            ts = [w['wt'] for w in l['words'] if w['wt']]
            if not ts:
                continue
            first = next(i for i, w in enumerate(l['words']) if w['wt'])
            last = max(i for i, w in enumerate(l['words']) if w['wt'])
            pre = sum(w['beats'] for w in l['words'][:first]) * spb
            post = sum(w['beats'] for w in l['words'][last + 1:]) * spb
            blocks.append(([l], max(0.0, ts[0][0] - pre * 1.3 - 0.3), ts[-1][1] + post * 1.3 + 0.3))
            used.add(l['index'])
    # optional lines heard by ASR but in no block: tight window around their anchors
    for l in lines:
        if l['optional'] and l['index'] not in used:
            ts = [w['wt'] for w in l['words'] if w['wt']]
            if ts:
                blocks.append(([l], max(0.0, ts[0][0] - 0.4), ts[-1][1] + 0.4))
    return blocks


def ctc_pass(lines: list[dict], ctc, em: np.ndarray, regions: list[tuple[float, float]] | None, spb: float,
             W: float = 0.3) -> dict:
    """Two passes over the blocks: unconstrained CTC to measure the ASR timing
    bias, then CTC with every ASR-anchored word confined to its anchor +- W."""
    blocks = build_blocks(lines, regions, spb)
    diffs = []
    for bl, t0, t1 in blocks:
        res = ctc.align(em, t0, t1, [[w['norm'] for w in l['words']] for l in bl])
        if res is None:
            continue
        for l, gr in zip(bl, res):
            for w, r in zip(l['words'], gr):
                if r is not None and w['wt'] and abs(r[0] - w['wt'][0]) < 0.5:
                    diffs.append(r[0] - w['wt'][0])
    bias = float(np.clip(np.median(diffs), -0.3, 0.3)) if len(diffs) >= 5 else 0.0
    n_ok = 0
    for bl, t0, t1 in blocks:
        wins = [[(w['wt'][0] + bias - W, max(w['wt'][1], w['wt'][0] + 0.25) + bias + W) if w['wt'] else None
                 for w in l['words']] for l in bl]
        res = ctc.align(em, t0, t1, [[w['norm'] for w in l['words']] for l in bl], wins)
        if res is None:
            continue
        n_ok += 1
        for l, gr, wl in zip(bl, res, wins):
            for w, r, win in zip(l['words'], gr, wl):
                if r is not None:
                    w['ct'] = r
                    w['win'] = win
    return {'blocks': len(blocks), 'blocks_ok': n_ok, 'lines': sum(len(b[0]) for b in blocks), 'bias': bias}


def _predict(ws: list[dict], i: int, ok: list[bool], spb: float) -> float | None:
    """Syllable-weighted prediction of word i's start from trusted neighbours in its line."""
    left = next((j for j in range(i - 1, -1, -1) if ok[j]), None)
    right = next((j for j in range(i + 1, len(ws)) if ok[j]), None)
    if left is not None and right is not None:
        tot = sum(ws[k]['syl'] for k in range(left, right))
        acc = sum(ws[k]['syl'] for k in range(left, i))
        return ws[left]['t0'] + (ws[right]['t0'] - ws[left]['t0']) * acc / max(1, tot)
    if left is not None:
        return ws[left]['t0'] + sum(ws[k]['beats'] for k in range(left, i)) * spb
    if right is not None:
        return ws[right]['t0'] - sum(ws[k]['beats'] for k in range(i, right)) * spb
    return None


def _predict_across(lines: list[dict], l: dict, i: int, trusted_all: dict[int, list[bool]], spb: float,
                    max_beats: float = 8.0) -> float | None:
    """Fallback prediction from the nearest trusted word in the neighbouring
    lead lines, using the score's beat distance at the real tempo."""
    w = l['words'][i]
    best = None
    for o in lines:
        if o is l or o['optional'] or o['index'] not in trusted_all:
            continue
        tr = trusted_all[o['index']]
        for j, ow in enumerate(o['words']):
            if tr[j]:
                d = w['beat'] - ow['beat']
                if abs(d) <= max_beats and (best is None or abs(d) < abs(best[0])):
                    best = (d, ow['t0'])
    return None if best is None else best[1] + best[0] * spb


def resolve_words(lines: list[dict], bias: float = 0.0, spb: float = 0.5, tol: float = 0.3) -> dict:
    """Combine ASR anchors and CTC timings into t0/t1/confidence/method.

    A CTC start is trusted when it falls inside the (bias-corrected) ASR word
    span and did not hit its window edge. Otherwise the candidates (CTC, ASR)
    are arbitrated by a syllable-rate prediction from trusted neighbours."""
    counts = {'ctc': 0, 'asr': 0, 'conflict': 0}
    trusted_all: dict[int, list[bool]] = {}
    for l in lines:
        ws = l['words']
        n = len(ws)
        trusted = [False] * n
        trusted_all[l['index']] = trusted
        for i, w in enumerate(ws):
            wt, ct = w['wt'], w['ct']
            if wt and ct:
                lo, hi = wt[0] + bias - tol, max(wt[0] + bias + tol, wt[1] + bias - 0.05)
                edge = w.get('win') is not None and (ct[0] <= w['win'][0] + 0.025 or ct[1] >= w['win'][1] - 0.025)
                if lo <= ct[0] <= hi and not edge:
                    w.update(t0=ct[0], t1=ct[1], method='ctc', confidence=round(0.55 + 0.45 * wt[2], 3))
                    trusted[i] = True
                    counts['ctc'] += 1
        line_has_asr = any(w['wt'] for w in ws)
        ct_conf = [w['ct'][2] for w in ws if w['ct']]
        for i, w in enumerate(ws):
            if trusted[i]:
                continue
            wt, ct = w['wt'], w['ct']
            asr_t0 = None
            if wt:
                asr_t0 = wt[0] + bias
                if wt[3]:  # start glued to the previous word: estimate it back from the end
                    asr_t0 = max(asr_t0, wt[1] + bias - (0.25 + 0.2 * w['syl']))
            pred = _predict(ws, i, trusted, spb)
            if pred is None:
                pred = _predict_across(lines, l, i, trusted_all, spb)
            if wt and ct:
                cands = [(ct[0], ct[1], 'ctc'), (asr_t0, wt[1] + bias, 'asr')]
                if pred is not None:
                    c = min(cands, key=lambda c: abs(c[0] - pred))
                else:
                    c = cands[1]
                w.update(t0=c[0], t1=c[1], method=c[2], confidence=round(0.3 * wt[2], 3))
                counts['conflict'] += 1
            elif ct:
                if line_has_asr:
                    ok = pred is not None and abs(ct[0] - pred) < 0.3
                else:
                    # nothing heard by ASR in this line: CTC alone derails easily, so it
                    # must land within ~a beat of where the neighbouring lines put it
                    ok = pred is not None and abs(ct[0] - pred) < max(0.5, spb) and bool(ct_conf) \
                        and float(np.mean(ct_conf)) >= 0.05
                if ok:
                    w.update(t0=ct[0], t1=ct[1], method='ctc', confidence=round(0.35 if line_has_asr else 0.25, 3))
                    counts['ctc'] += 1
            elif wt:
                w.update(t0=asr_t0, t1=wt[1] + bias, method='asr', confidence=round(0.6 * wt[2], 3))
                counts['asr'] += 1
        # monotonic starts within the line: drop the weaker of two out-of-order words
        changed = True
        while changed:
            changed = False
            res = [i for i, w in enumerate(ws) if w['method']]
            for a, b in zip(res, res[1:]):
                if ws[b]['t0'] <= ws[a]['t0'] + 0.02:
                    k = a if ws[a]['confidence'] < ws[b]['confidence'] else b
                    ws[k].update(t0=None, t1=None, method=None, confidence=0.0)
                    changed = True
                    break
    return {'whisper_bias_ms': round(bias * 1000, 1), **counts}


def interpolate_lines(lines: list[dict], spb: float) -> None:
    """Fill unresolved words in lines with at least one resolved word."""
    for l in lines:
        ws = l['words']
        res = [i for i, w in enumerate(ws) if w['method']]
        if not res:
            continue
        for a, b in zip(res, res[1:]):
            if b - a < 2:
                continue
            tot = sum(ws[k]['syl'] for k in range(a, b))
            acc = ws[a]['syl']
            span = ws[b]['t0'] - ws[a]['t0']
            for k in range(a + 1, b):
                ws[k].update(t0=ws[a]['t0'] + span * acc / tot, method='interp',
                             confidence=round(0.3 * min(ws[a]['confidence'], ws[b]['confidence']), 3))
                acc += ws[k]['syl']
        first, last = res[0], res[-1]
        t = ws[first]['t0']
        for k in range(first - 1, -1, -1):
            t -= ws[k]['beats'] * spb
            ws[k].update(t0=t, method='interp', confidence=round(0.2 * ws[first]['confidence'], 3))
        t = ws[last]['t0']
        for k in range(last + 1, len(ws)):
            t += ws[k - 1]['beats'] * spb
            ws[k].update(t0=t, method='interp', confidence=round(0.2 * ws[last]['confidence'], 3))


def reject_outlier_lines(lines: list[dict], score_map, spb: float, log=print) -> int:
    """A located line whose offset from the section warp differs from its
    section's typical offset by more than max(1 s, 2 beats) was aligned to the
    wrong place (a wrong ASR anchor dragging CTC along): un-resolve it so it is
    re-placed from the grid."""
    offs: dict[str, list[float]] = {}
    per_line = {}
    for l in lines:
        if l['optional']:
            continue
        good = [w for w in l['words'] if w['method'] in ('ctc', 'asr', 'interp')]
        if not good:
            continue
        d = float(np.median([w['t0'] - score_map(w['beat']) for w in good]))
        per_line[l['index']] = d
        offs.setdefault(l['section'], []).append(d)
    n = 0
    for l in lines:
        d = per_line.get(l['index'])
        if d is None or len(offs[l['section']]) < 3:
            continue
        med = float(np.median(offs[l['section']]))
        if abs(d - med) > max(1.0, 2 * spb):
            log(f'  line {l["index"]} ({l["text"][:30]}...) is {d - med:+.2f}s off its section: re-placed on the grid')
            for w in l['words']:
                w.update(t0=None, t1=None, method=None, confidence=0.0)
            n += 1
    return n


# timing methods backed by the audio (anything else is a guess)
EVIDENCE = ('ctc', 'asr', 'gapctc', 'template', 'onset', 'manual')


def _anchored_lines(lines: list[dict], song_dir: Path, log=print) -> list[tuple[dict, dict]]:
    """(anchor, line) for every row of songs/<dir>/anchors.json that matches a line."""
    p = song_dir / 'anchors.json'
    if not p.exists():
        return []
    out = []
    for a in json.loads(p.read_text()).get('lines', []):
        same = [x for x in sorted(lines, key=lambda x: x['index']) if x['section'] == a['section'] and x['text'] == a['text']]
        l = same[a.get('nth', 0)] if a.get('nth', 0) < len(same) else None
        if l is None or len(a['words']) != len(l['words']):
            log(f'  anchors: no match for {a["section"]} "{a["text"]}" ({len(a["words"])} words)')
            continue
        out.append((a, l))
    return out


def apply_anchors(lines: list[dict], song_dir: Path, log=print) -> int:
    """Word starts read off the sync sheet by eye, for the rare line neither
    model can hear (dense gang vocals). songs/<dir>/anchors.json:
      {"lines": [{"section": "ch3", "text": "...", "words": [t0 | null, ...], "why": "..."}]}
    (null keeps the model's time for that word; "nth": k picks the k-th repeat of that text in the section;
    "end": t1 pins the line's last word's end, applied by apply_anchor_ends after finish_word_ends)
    Every anchor must be checked against the spectrogram (and should agree with
    Whisper's and the forced aligner's low-confidence guesses); it is tagged M."""
    n = 0
    for a, l in _anchored_lines(lines, song_dir, log):
        # null keeps a word's own timing (already heard by a model)
        ts = [t if t is not None else w['t0'] for t, w in zip(a['words'], l['words'])]
        for k, w in enumerate(l['words']):
            if a['words'][k] is None:
                continue
            t1 = ts[k + 1] - 0.02 if k + 1 < len(ts) and ts[k + 1] is not None else ts[k] + 0.35
            w.update(t0=float(ts[k]), t1=float(t1), method='manual', confidence=0.8)
            # a kept word just before an anchored one ends where the anchor starts
            if k > 0 and l['words'][k - 1]['t1'] is not None and l['words'][k - 1]['t1'] > ts[k] - 0.02:
                l['words'][k - 1]['t1'] = float(ts[k]) - 0.02
        n += 1
    log(f'  anchors: {n} line(s) placed from songs/{song_dir.name}/anchors.json')
    return n


def _located(l: dict) -> bool:
    """A line counts as located when most of its words were heard (CTC or ASR)."""
    ws = l['words']
    det = [w for w in ws if w['method'] in EVIDENCE and w['confidence'] >= 0.25]
    return len(det) * 2 >= len(ws)


def gap_fill(lines: list[dict], ctc, em: np.ndarray, score_map, spb: float, bpb: int, log=print) -> dict:
    """Forced-align every stretch of lines that ASR could not anchor.

    Whisper often hallucinates on fast or heavily processed singing, and
    blocks are built from its anchors, so whole verses can end up on the
    score grid. Forced alignment does not need ASR: it only needs the text and
    a window. Each run of unlocated lines is aligned jointly between the
    nearest located neighbours, every line confined to +-3 bars of where the
    section warp puts it. Short optional lines (the sampled "m", spoken
    asides) are aligned on their own in a +-1 bar window."""
    order = sorted(lines, key=lambda l: l['index'])
    loc = {l['index']: _located(l) for l in order}
    bar = spb * bpb
    n_lines = n_words = 0
    low = []

    def bounds(i0: int, i1: int) -> tuple[float, float]:
        prev = next((order[j] for j in range(i0 - 1, -1, -1) if loc[order[j]['index']] and not order[j]['optional']), None)
        nxt = next((order[j] for j in range(i1 + 1, len(order)) if loc[order[j]['index']] and not order[j]['optional']), None)
        lo = max(w['t1'] or w['t0'] for w in prev['words'] if w['t0'] is not None) + 0.05 if prev else 0.0
        hi = min(w['t0'] for w in nxt['words'] if w['t0'] is not None) - 0.05 if nxt else len(em) * 0.02
        return lo, hi

    def solo(l: dict) -> bool:
        return l['optional'] and len(l['words']) <= 2

    def apply(run: list[dict], res) -> None:
        nonlocal n_lines, n_words
        for l, row in zip(run, res):
            probs = [r[2] for r in row if r is not None]
            if not probs or len(probs) < len(row):
                continue
            mp = float(np.mean(probs))
            if mp < 0.12:
                # the model did not recognise these words: keep the placement only as a guess
                for w, r in zip(l['words'], row):
                    w.update(t0=r[0], t1=r[1], method='gapweak', confidence=0.1)
                low.append((l['index'], round(mp, 3), l['text'][:40]))
                continue
            for w, r in zip(l['words'], row):
                w.update(t0=r[0], t1=r[1], method='gapctc', confidence=round(float(np.clip(0.3 + mp, 0.3, 0.9)), 3))
            n_lines += 1
            n_words += len(row)

    i = 0
    while i < len(order):
        l = order[i]
        if loc[l['index']] or solo(l):
            i += 1
            continue
        j = i
        while j + 1 < len(order) and not loc[order[j + 1]['index']]:
            j += 1
        run = [x for x in order[i:j + 1] if not solo(x)]
        lo, hi = bounds(i, j)
        wins = []
        for x in run:
            c = float(score_map(x['startBeat']))
            wins.append([(max(lo, c - 3 * bar), min(hi, c + 3 * bar + sum(w['beats'] for w in x['words']) * spb))] + [None] * (len(x['words']) - 1))
        res = ctc.align(em, lo, hi, [[w['norm'] for w in x['words']] for x in run], wins)
        if res is None:
            res = ctc.align(em, lo, hi, [[w['norm'] for w in x['words']] for x in run])
        if res is not None:
            apply(run, res)
            for x in run:
                loc[x['index']] = _located(x)
        else:
            log(f'  gap-fill: could not align lines {run[0]["index"]}..{run[-1]["index"]} in {lo:.2f}-{hi:.2f}s')
        i = j + 1
    # short optional lines on their own
    for k, l in enumerate(order):
        if not solo(l) or loc[l['index']]:
            continue
        lo, hi = bounds(k, k)
        c = float(score_map(l['startBeat']))
        a, b = max(lo, c - bar), min(hi, c + bar + sum(w['beats'] for w in l['words']) * spb)
        if b - a < 0.3:
            continue
        res = ctc.align(em, a, b, [[w['norm'] for w in l['words']]])
        if res is not None:
            apply([l], res)
            loc[l['index']] = _located(l)
    for idx, mp, txt in low:
        log(f'  gap-fill: line {idx} not recognised (mean token p {mp}), left for repeats/onsets: {txt}')
    return {'lines': n_lines, 'words': n_words, 'weak': len(low)}



def untangle(lines: list[dict], spb: float, log=print) -> int:
    """No lead line may run into the next one: words that start at or after the
    next lead line's first word (a stretched CTC tail) are re-spread between the
    line's last good word and that start, by syllables."""
    lead = sorted([l for l in lines if not l['optional'] and l['words'][0]['t0'] is not None], key=lambda l: l['index'])
    fixed = 0
    for a, b in zip(lead, lead[1:]):
        limit = b['words'][0]['t0'] - 0.05
        ws = a['words']
        bad = [k for k, w in enumerate(ws) if w['t0'] is not None and w['t0'] >= limit]
        if not bad or bad[0] == 0:
            continue
        k0 = bad[0]
        start = ws[k0 - 1]['t0']
        span = max(0.1, limit - start)
        tot = sum(w['syl'] for w in ws[k0 - 1:]) or 1
        acc = ws[k0 - 1]['syl']
        for w in ws[k0:]:
            w.update(t0=start + span * acc / tot, t1=None, method='interp', confidence=0.2)
            acc += w['syl']
        fixed += 1
        log(f'  untangle: line {a["index"]} ran into line {b["index"]}: re-spread {len(ws) - k0} word(s)')
    return fixed



def place_undetected(lines: list[dict], score_map, lyr: dict, spb: float) -> None:
    """Lines with nothing resolved: musical position through the score->real
    warp, corrected by the median offset of located lines within 4 bars in the section."""
    bpb = lyr['beatsPerBar']
    for l in lines:
        if any(w['method'] for w in l['words']):
            continue
        cands = []
        for o in lines:
            if o is l or o['section'] != l['section'] or o['optional']:
                continue
            good = [w for w in o['words'] if w['method'] in ('ctc', 'asr') and w['confidence'] >= 0.5]
            if not good or abs(o['startBeat'] - l['startBeat']) > 4 * bpb:
                continue
            off = float(np.median([w['t0'] - score_map(w['beat']) for w in good]))
            cands.append((abs(o['startBeat'] - l['startBeat']), off))
        # median offset of nearby located lines, shrunk towards the score position when evidence is thin
        off = float(np.median([c[1] for c in cands])) * len(cands) / (len(cands) + 1) if cands else 0.0
        off = float(np.clip(off, -spb, spb))
        for w in l['words']:
            w.update(t0=float(score_map(w['beat'])) + off, method='grid', confidence=0.05 if cands else 0.0)


def _next_line_start(order: list[dict], l: dict, t: float) -> float | None:
    """Start of the next line after l (by index) that starts after t; backing
    lines only yield to backing lines, everything else to everything else."""
    back = l.get('voice') == 'backing'
    for m in order:
        if m['index'] <= l['index'] or (m.get('voice') == 'backing') != back:
            continue
        t0 = next((w['t0'] for w in m['words'] if w['t0'] is not None), None)
        if t0 is not None and t0 > t:
            return t0
    return None


def finish_word_ends(lines: list[dict], vocal_db: np.ndarray | None, fps: float, spb: float, duration: float) -> None:
    """t1: extend to where the vocal energy decays (or the next word starts).
    A line's last word also stops before the next line starts (backing lines
    only yield to the next backing line: echoes overlap the lead by design)."""
    order = sorted(lines, key=lambda l: l['index'])

    for l in lines:
        ws = l['words']
        for i, w in enumerate(ws):
            if w['t0'] is None:
                continue
            nxt = ws[i + 1]['t0'] if i + 1 < len(ws) and ws[i + 1]['t0'] is not None else None
            limit = nxt - 0.01 if nxt is not None else min(duration, w['t0'] + max(0.3, w['beats'] * spb * 1.5))
            if nxt is None and i == len(ws) - 1:
                nl = _next_line_start(order, l, w['t0'] + 0.06)
                limit = min(limit, nl - 0.01) if nl is not None else limit
            lo = w['t0'] + 0.06
            if w.get('t1') is not None and w['method'] in ('ctc', 'asr', 'gapctc', 'template'):
                lo = max(lo, min(w['t1'], limit))
            end = limit
            if vocal_db is not None and limit > lo:
                a, b = int(w['t0'] * fps), int(limit * fps)
                seg = vocal_db[a:b + 1]
                if len(seg) > 2:
                    # look for the decay after the word's peak: a word placed on its
                    # onset (anchors, onsets) is still quiet at t0 and would end at once
                    # and for a drop that lasts (0.08 s), not a consonant's closure
                    p = int(np.argmax(seg))
                    s = max(int((lo - w['t0']) * fps), p)
                    quiet = seg[s:] < seg[p] - 15
                    k = max(1, int(0.08 * fps))
                    run = np.convolve(quiet.astype(int), np.ones(k, dtype=int), 'valid')
                    below = np.where(run == k)[0]
                    if len(below):
                        end = min(limit, w['t0'] + (s + below[0]) / fps)
            w['t1'] = float(max(w['t0'] + 0.05, min(end, limit if nxt is not None else end)))


def apply_anchor_ends(lines: list[dict], song_dir: Path, log=print) -> int:
    """Hand-set line ends from anchors.json ("end": the last word's t1, read off
    the vocal stem: a held note the energy rule cuts short). Runs after
    finish_word_ends, which recomputes every end; never passes the next line's
    start (same rule as finish_word_ends) - 0.01."""
    order = sorted(lines, key=lambda l: l['index'])
    n = 0
    for a, l in _anchored_lines(lines, song_dir, log=lambda *_: None):
        w = l['words'][-1] if l['words'] else None
        if a.get('end') is None or w is None or w['t0'] is None:
            continue
        end = float(a['end'])
        nl = _next_line_start(order, l, w['t0'] + 0.06)
        if nl is not None and end > nl - 0.01:
            log(f'  anchors: end {end:.2f} of {a["section"]} "{a["text"]}" clamped to the next line ({nl:.2f})')
            end = nl - 0.01
        w['t1'] = max(w['t0'] + 0.05, end)
        n += 1
    if n:
        log(f'  anchors: {n} line end(s) pinned from songs/{song_dir.name}/anchors.json')
    return n


# ---------------------------------------------------------------------------


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--song', required=True, help='song id, e.g. grown-not-crafted')
    ap.add_argument('--audio', required=True, help='path to the take (wav/mp3/flac/...)')
    ap.add_argument('--out', default=None, help='output timing.json (default songs/<dir>/timing.json)')
    ap.add_argument('--no-separate', action='store_true', help='skip demucs; run ASR/CTC on the full mix')
    ap.add_argument('--stems', default=None, help='use an existing vocal stem (wav) instead of running demucs')
    ap.add_argument('--demucs-model', default='htdemucs')
    ap.add_argument('--asr-model', default='openai/whisper-large-v3-turbo')
    ap.add_argument('--asr-prompt', action='store_true', help='bias Whisper with the lyric vocabulary')
    ap.add_argument('--no-ctc', action='store_true', help='skip the wav2vec2 CTC refinement (ASR anchors only)')
    ap.add_argument('--device', default='auto', help='auto | mps | cpu | cuda')
    ap.add_argument('--bpm', type=float, default=None, help='force the tempo instead of estimating it')
    ap.add_argument('--downbeat-phase', type=int, default=None, help='force which beat (0..3) of the grid is "1"')
    ap.add_argument('--fps', type=int, default=60)
    ap.add_argument('--no-cache', action='store_true', help='ignore cached ASR results')
    args = ap.parse_args()

    t_start = time.time()
    song_dir = resolve_song_dir(args.song)
    work = song_dir / 'work'
    work.mkdir(parents=True, exist_ok=True)
    audio = Path(args.audio).expanduser().resolve()
    if not audio.exists():
        sys.exit(f'audio not found: {audio}')
    lyr = ensure_lyrics(args.song, song_dir)
    bpb = lyr['beatsPerBar']
    lines = build_lines(lyr)
    log(f'== {lyr["title"]} :: {audio.name}')

    mix22 = load_audio(audio, 22050)
    duration = len(mix22) / 22050
    log(f'duration {duration:.2f}s (score nominal {lyr["duration"]:.1f}s)')

    # a. separation
    t = time.time()
    vocal_path = None
    no_vocals_path = None
    if args.stems:
        vocal_path = Path(args.stems).resolve()
        log(f'[1/6] using vocal stem {vocal_path}')
    elif not args.no_separate:
        from separate import separate

        log('[1/6] vocal separation')
        paths = separate(audio, work / 'stems', args.demucs_model, args.device, log=log)
        vocal_path, no_vocals_path = paths['vocals'], paths['no_vocals']
    else:
        log('[1/6] separation skipped (ASR on full mix)')
    timings = {'separation': time.time() - t}

    # b. beats
    import beats as beatmod

    t = time.time()
    log('[2/6] beat tracking')
    grid, bfeat = beatmod.track(mix22, 22050, lyr['bpm'], bpb, duration, log=log, force_bpm=args.bpm)
    for n in grid.notes:
        log(f'  note: {n}')
    spb = grid.period
    timings['beats'] = time.time() - t

    # c. ASR + text alignment + CTC
    from asr import activity_segments, transcribe_words

    t = time.time()
    log('[3/6] ASR word timestamps')
    src16 = load_audio(vocal_path if vocal_path else audio, 16000)
    src_hash = file_hash(vocal_path if vocal_path else audio, f'{args.asr_model}|{args.asr_prompt}|{ASR_VERSION}')
    cache = None if args.no_cache else work / f'asr-{src_hash}.json'
    prompt = None
    if args.asr_prompt:
        vocab = []
        for l in lyr['lines']:
            for w in l['text'].replace('(', '').replace(')', '').split():
                if w.lower().strip(',.!?"') not in {v.lower().strip(',.!?"') for v in vocab}:
                    vocab.append(w)
        prompt = ' '.join(vocab)[:600]
    asr_words = transcribe_words(src16, args.asr_model, args.device, is_stem=vocal_path is not None, cache=cache,
                                 prompt=prompt, log=log)
    ast = whisper_anchor(lines, asr_words)
    log(f'  text alignment: {ast["anchors"]}/{ast["expected"]} lyric words anchored '
        f'({ast["asr"]} ASR words, {ast["asr_unreliable"]} with unreliable timestamps)')
    timings['asr'] = time.time() - t

    t = time.time()
    ctc_name = None
    if not args.no_ctc:
        from ctc import CtcAligner

        log('[4/6] CTC forced alignment (MMS_FA)')
        ctc = CtcAligner(args.device, log=log)
        em = ctc.emissions(src16)
        regions = activity_segments(src16, 16000, is_stem=True, max_len=1e9, min_gap=0.6, pad=0.15) if vocal_path else None
        cst = ctc_pass(lines, ctc, em, regions, spb)
        bias = cst['bias']
        log(f'  ctc: {cst["blocks_ok"]}/{cst["blocks"]} blocks aligned, {cst["lines"]} lines; ASR timing bias '
            f'{bias * 1000:+.0f} ms')
        ctc_name = 'MMS_FA'
    else:
        ctc = em = None
        bias = 0.0
        log('[4/6] CTC skipped (word starts are raw Whisper timestamps, typically ~0.1 s early)')
    rst = resolve_words(lines, bias, spb)
    log(f'  resolved: {rst["ctc"]} by CTC, {rst["asr"]} ASR-only, {rst["conflict"]} conflicts arbitrated;'
        f' ASR bias {rst["whisper_bias_ms"]} ms')
    interpolate_lines(lines, spb)
    timings['ctc'] = time.time() - t

    # d. downbeats + sections
    t = time.time()
    log('[5/6] downbeats + sections')
    starts = []
    for l in lines:
        if l['optional']:
            continue
        w0 = l['words'][0]
        if w0['method'] in ('ctc', 'asr') and w0['confidence'] >= 0.4:
            starts.append((w0['t0'], w0['beat'] % bpb, w0['confidence']))
    beatmod.choose_phase(grid, starts, args.downbeat_phase, log=log)
    sections, score_beat_times = map_sections_wrapper(lyr, grid, lines, mix22, duration)
    sbt = np.asarray(score_beat_times)

    def score_map(beat: float) -> float:
        b = float(beat)
        n = len(sbt)
        if b <= 0:
            return float(sbt[0] + b * (sbt[1] - sbt[0]))
        if b >= n - 1:
            return float(sbt[-1] + (b - (n - 1)) * (sbt[-1] - sbt[-2]))
        i = int(b)
        return float(sbt[i] + (b - i) * (sbt[i + 1] - sbt[i]))

    reject_outlier_lines(lines, score_map, spb, log=log)
    if ctc is not None:
        gst = gap_fill(lines, ctc, em, score_map, spb, bpb, log=log)
        log(f'  gap-fill: forced-aligned {gst["lines"]} unanchored lines ({gst["words"]} words), '
            f'{gst["weak"]} not recognised')
        del ctc
    if vocal_path:
        from repeats import VocalFeatures, onset_fit, template_fill

        vf = VocalFeatures(load_audio(vocal_path, 22050), 22050)

        def mean_conf(l):
            return float(np.mean([w['confidence'] for w in l['words']]))

        def strong(l):
            return all(w['method'] in ('ctc', 'asr', 'gapctc') for w in l['words']) and mean_conf(l) >= 0.75

        def weak(l):
            return mean_conf(l) < 0.6 or not _located(l)

        tst = template_fill(lines, vf, score_map, spb, bpb, weak, strong, log=log)
        log(f'  repeats: {tst["placed"]} weak lines placed from a clearly sung twin')
        n_on = 0
        order = sorted(lines, key=lambda l: l['index'])
        for k, l in enumerate(order):
            if not any(w['method'] in ('gapweak', 'grid', None) for w in l['words']):
                continue
            if l['optional'] and len(l['words']) > 2:
                continue  # a chop with no recognisable twin match may simply not be sung: no evidence
            if any(w['t0'] is None for w in l['words']):
                continue
            prev = next((o for o in reversed(order[:k]) if _located(o)), None)
            nxt = next((o for o in order[k + 1:] if _located(o)), None)
            lo = prev['words'][-1]['t0'] + 0.08 if prev else 0.0
            hi = nxt['words'][0]['t0'] - 0.08 if nxt else duration
            n_on += onset_fit(l, vf, lo, hi, spb)
        log(f'  onsets: {n_on} lines fitted to vocal onsets')
        untangle(lines, spb, log=log)
        for l in lines:
            for w in l['words']:
                if w['method'] == 'gapweak':
                    w.update(t0=None, t1=None, method=None, confidence=0.0)
    apply_anchors(lines, song_dir, log=log)
    place_undetected(lines, score_map, lyr, spb)
    timings['sections'] = time.time() - t

    # e. envelopes + onsets
    from features import drum_onsets, envelopes

    t = time.time()
    log('[6/6] envelopes + onsets')
    mix44 = load_audio(audio, 44100)
    voc44 = load_audio(vocal_path, 44100) if vocal_path else None
    env = envelopes(mix44, 44100, duration, fps=args.fps, vocal=voc44)
    import librosa

    if no_vocals_path:
        inst = load_audio(no_vocals_path, 22050)
        perc = librosa.effects.percussive(inst, margin=2.0)
    else:
        inst = mix22
        perc = bfeat['y_p']  # percussive part of the full mix from beat tracking
    onsets = drum_onsets(perc, 22050, spb, raw=inst)
    vdb = None
    if voc44 is not None:
        vr = librosa.feature.rms(y=voc44, frame_length=2048, hop_length=441)[0]
        vdb = 20 * np.log10(vr + 1e-9)
    finish_word_ends(lines, vdb, 100.0, spb, duration)
    apply_anchor_ends(lines, song_dir, log=log)
    timings['features'] = time.time() - t

    # f. write
    out_lines = []
    for l in lines:
        ws = [{'text': w['text'], 't0': round(float(w['t0']), 3), 't1': round(float(w['t1']), 3),
               'confidence': round(float(w['confidence']), 3), 'method': w['method']} for w in l['words']]
        det = [w for w in l['words'] if w['method'] in EVIDENCE]
        out_lines.append({'index': l['index'], 'section': l['section'], 'text': l['text'], 'voice': l['voice'],
                          't0': ws[0]['t0'] if ws else None, 't1': ws[-1]['t1'] if ws else None,
                          'detected': len(det) > 0,
                          'confidence': round(float(np.mean([w['confidence'] for w in l['words']])), 3) if ws else 0.0,
                          'words': ws})
    timing = {
        'version': 1,
        'songId': lyr['songId'],
        'source': {
            'audio': str(audio.relative_to(ROOT)) if audio.is_relative_to(ROOT) else str(audio),
            'hash': file_hash(audio),
            'analyzedAt': _dt.datetime.now().isoformat(timespec='seconds'),
            'separation': None if vocal_path is None else (args.demucs_model if not args.stems else 'external'),
            'asrModel': args.asr_model,
            'ctcModel': ctc_name,
        },
        'duration': round(duration, 3),
        'bpm': round(grid.tempo, 3),
        'scoreBpm': lyr['bpm'],
        'beatsPerBar': bpb,
        'downbeatPhase': grid.phase,
        'beatTimes': [round(float(x), 4) for x in grid.times],
        'downbeatTimes': [round(float(x), 4) for x in grid.downbeats()],
        'scoreBeatTimes': [round(float(x), 4) for x in sbt],
        'sections': sections,
        'lines': out_lines,
        'env': env,
        'onsets': onsets,
        'stats': {'lyricWords': ast['expected'], 'asrWords': ast['asr'], 'asrMatched': ast['matched'],
                  'asrAnchors': ast['anchors'], 'asrUnreliable': ast['asr_unreliable'],
                  'resolvedCtc': rst['ctc'], 'resolvedAsrOnly': rst['asr'], 'conflicts': rst['conflict'],
                  'asrBiasMs': rst['whisper_bias_ms'], 'beatResidualMs': round(grid.residual_ms, 1),
                  'seconds': {k: round(v, 1) for k, v in timings.items()}},
    }
    out = Path(args.out) if args.out else song_dir / 'timing.json'
    out.write_text(json.dumps(timing, separators=(',', ':')) + '\n')
    report(timing, lines, lyr)
    log(f'\nwrote {out.relative_to(ROOT) if out.is_relative_to(ROOT) else out} '
        f'({out.stat().st_size / 1024:.0f} KB) in {time.time() - t_start:.1f}s total')
    (work / 'report.txt').write_text('\n'.join(LOG_LINES) + '\n')
    # visual QA: every word on the vocal spectrogram (work/syncsheet.png)
    if vocal_path:
        import subprocess

        subprocess.run([sys.executable, str(Path(__file__).with_name('syncsheet.py')), '--song', args.song,
                        '--timing', str(out), '--stem', str(vocal_path)], check=False)
    lead_missing = [l for l in out_lines if not l['detected'] and l['voice'] in ('lead', 'spoken', 'whisper')]
    if lead_missing:
        log(f'\n!! {len(lead_missing)} sung line(s) have no audio evidence and sit on the score grid: '
            + ', '.join(str(l['index']) for l in lead_missing) + ' -- fix the score or check the take')


def map_sections_wrapper(lyr, grid, lines, mix22, duration):
    from sections import map_sections

    sections, sbt = map_sections(lyr, grid, lines, mix22, 22050, duration, log=log)
    return sections, sbt


def report(timing: dict, lines: list[dict], lyr: dict) -> None:
    log('\n-- sections')
    for s in timing['sections']:
        log(f'  {s["id"]:8s} {s["t0"]:7.2f} - {s["t1"]:7.2f}  {s["bars"]:5.1f} bars (score {s["scoreBars"]})  '
            f'{"ANCHORED" if s["anchored"] else "        "}  {s["how"]}')
    log('\n-- lines  (t0, mean confidence, methods: C=ctc A=asr F=forced gap-fill T=template repeat O=onset M=manual anchor i=interp g=grid)')
    missing = []
    for l, ol in zip(lines, timing['lines']):
        code = ''.join({'ctc': 'C', 'asr': 'A', 'gapctc': 'F', 'template': 'T', 'onset': 'O', 'manual': 'M', 'interp': 'i', 'grid': 'g'}.get(w['method'], '?') for w in l['words'])
        flag = ' ' if ol['detected'] else '!'
        log(f' {flag}{l["index"]:3d} {l["section"]:7s} {l["voice"][:5]:5s} {ol["t0"]:7.2f}  c={ol["confidence"]:.2f}  '
            f'{code:12s} {l["text"]}')
        um = [w['text'] for w in l['words'] if w['method'] not in EVIDENCE]
        if um:
            missing.append((l['index'], um))
    n_words = sum(len(l['words']) for l in lines)
    n_det = sum(1 for l in lines for w in l['words'] if w['method'] in EVIDENCE)
    log(f'\n-- {n_det}/{n_words} words located from audio; {n_words - n_det} interpolated/placed on the grid')
    if missing:
        log('   unmatched words (line: words):')
        for i, um in missing:
            log(f'     {i:3d}: {" ".join(um)}')
    st = timing['stats']
    log(f'-- tempo {timing["bpm"]:.2f} BPM (score {timing["scoreBpm"]}), downbeat phase {timing["downbeatPhase"]}, '
        f'{len(timing["beatTimes"])} beats, {len(timing["onsets"]["kick"])} kicks, {len(timing["onsets"]["snare"])} snares')
    log(f'-- stage seconds: {st["seconds"]}')


if __name__ == '__main__':
    main()
