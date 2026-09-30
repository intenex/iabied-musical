"""Map score sections onto the real audio and build the score-beat -> seconds warp.

Sections with confidently aligned lyric lines are anchored: every aligned line
votes for the real downbeat where its section must start (line position in the
score counted back to the section start), votes are combined by weighted median
and snapped to a downbeat. Sections without usable lyrics (intros, drops,
instrumental breaks) are placed by bar counting between anchored neighbours and
then nudged (at most +-2 bars) to a strong energy / harmony change.

The result also gives `scoreBeatTimes[b]` = real time of score beat b, which is
what a TimeMap needs to drive scene code written in score bars: when a real
section has the same bar count as the score, beats map 1:1; otherwise its beats
are spread proportionally.
"""
from __future__ import annotations

import numpy as np

from beats import BeatGrid


def _wmedian(values: list[float], weights: list[float]) -> float:
    o = np.argsort(values)
    v, w = np.asarray(values)[o], np.asarray(weights)[o]
    c = np.cumsum(w)
    return float(v[np.searchsorted(c, c[-1] / 2)])


def _novelty_at_downbeats(grid: BeatGrid, y: np.ndarray, sr: int, span_bars: int = 2) -> dict[int, float]:
    import librosa

    hop = 512
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=hop)[0]
    rdb = 20 * np.log10(rms + 1e-6)
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=hop))
    cent = librosa.feature.spectral_centroid(S=S, sr=sr)[0]
    lcent = np.log(cent + 1)
    bpb = grid.bpb
    out = {}
    for d in grid.downbeat_indices():
        a = grid.beat_to_time(d - span_bars * bpb)
        m = grid.beat_to_time(d)
        b = grid.beat_to_time(d + span_bars * bpb)
        fa, fm, fb = (int(x * sr / hop) for x in (a, m, b))
        if fa < 0 or fb >= len(rdb) or fm - fa < 2 or fb - fm < 2:
            out[int(d)] = 0.0
            continue
        out[int(d)] = abs(rdb[fm:fb].mean() - rdb[fa:fm].mean()) / 3.0 + abs(lcent[fm:fb].mean() - lcent[fa:fm].mean()) * 2
    vals = np.array(list(out.values()))
    mu, sd = vals.mean(), vals.std() + 1e-9
    return {k: (v - mu) / sd for k, v in out.items()}


def _between(secs: list[dict], starts: dict[int, int], a: int, b: int, i: int, bpb: int,
             lyric_end: dict[int, float]) -> tuple[float, str]:
    """Start (real beat) of unanchored section i between anchored sections a < i < b.

    The anchored section a keeps its score length when the gap allows it (and at
    least covers its last located lyric); the remaining bars are shared by the
    unanchored sections in proportion to their score lengths. Suno mostly
    stretches or trims instrumental parts, so this beats a uniform stretch."""
    gap = int(round((starts[b] - starts[a]) / bpb))
    mids = list(range(a + 1, b))
    score_gap = secs[b]['bar'] - secs[a]['bar']
    need_a = 1
    if a in lyric_end:
        need_a = int(np.floor((lyric_end[a] - starts[a]) / bpb)) + 1
    len_a = max(need_a, min(secs[a]['bars'], gap - len(mids)))
    rest = gap - len_a
    how = f'bar count between {secs[a]["id"]} and {secs[b]["id"]}'
    if gap != score_gap:
        how += f' (real {gap} bars vs score {score_gap})'
    if rest < len(mids):  # not enough room: uniform squeeze
        r0, r1 = starts[a], starts[b]
        return r0 + (secs[i]['bar'] - secs[a]['bar']) * (r1 - r0) / max(1, score_gap), how
    w = np.array([secs[m]['bars'] for m in mids], dtype=float)
    raw = rest * w / w.sum()
    alloc = np.maximum(1, np.floor(raw)).astype(int)
    while alloc.sum() < rest:
        alloc[int(np.argmax(raw - alloc))] += 1
    while alloc.sum() > rest:
        alloc[int(np.argmax(alloc))] -= 1
    off = len_a + int(alloc[:mids.index(i)].sum())
    return starts[a] + off * bpb, how


def map_sections(lyr: dict, grid: BeatGrid, lines: list[dict], y: np.ndarray, sr: int, duration: float,
                 log=print) -> tuple[list[dict], np.ndarray]:
    bpb = lyr['beatsPerBar']
    secs = lyr['sections']
    n_beats = len(grid.times)
    db = grid.downbeat_indices()
    first_db = int(db[0]) if len(db) else 0
    last_db = int(db[-1]) if len(db) else n_beats - 1

    def snap(beat: float) -> int:
        return int(grid.phase + bpb * round((beat - grid.phase) / bpb))

    # --- votes from aligned lines
    votes: dict[str, list[tuple[float, float]]] = {s['id']: [] for s in secs}
    sec_by_id = {s['id']: s for s in secs}
    lyric_end: dict[int, float] = {}  # section index -> real beat of its last located lyric word
    sec_index = {s['id']: i for i, s in enumerate(secs)}
    for ln in lines:
        if not ln['words']:
            continue
        good = [w for w in ln['words'] if w['method'] in ('ctc', 'asr')]
        if ln.get('optional'):
            # backing vocals / chops only vote when clearly heard, and weigh half
            good = [w for w in good if w['confidence'] >= 0.5]
            if len(good) < 2:
                continue
        if len(good) < max(1, int(0.5 * len(ln['words']))):
            continue
        si = sec_index[ln['section']]
        if not ln.get('optional'):
            lyric_end[si] = max(lyric_end.get(si, -1e9), float(grid.time_to_beat(max(w['t0'] for w in good))))
        s = sec_by_id[ln['section']]
        s_beat0 = s['bar'] * bpb
        ests = [float(grid.time_to_beat(w['t0'])) - (w['beat'] - s_beat0) for w in good]
        first = ln['words'][0]
        if first['method'] in ('ctc', 'asr'):
            est = float(grid.time_to_beat(first['t0'])) - (first['beat'] - s_beat0)
            est = 0.6 * est + 0.4 * float(np.median(ests))
        else:
            est = float(np.median(ests))
        conf = float(np.mean([w['confidence'] for w in good])) * len(good) * (0.5 if ln.get('optional') else 1.0)
        votes[s['id']].append((est, conf))

    starts: dict[int, int] = {}  # section index -> real beat index (downbeat)
    info: dict[int, str] = {}
    for i, s in enumerate(secs):
        v = votes[s['id']]
        if not v:
            continue
        est = _wmedian([a for a, _ in v], [b for _, b in v])
        spread = float(np.median([abs(a - est) for a, _ in v]))
        if spread > 2.5 and len(v) < 3:
            log(f'  section {s["id"]}: inconsistent line votes (spread {spread:.1f} beats), not anchored')
            continue
        starts[i] = snap(est)
        info[i] = f'anchored by {len(v)} line(s), spread {spread:.2f} beats'

    # --- monotonic: weighted LIS over anchored sections
    idx = sorted(starts)
    if idx:
        w = [sum(c for _, c in votes[secs[i]['id']]) for i in idx]
        best = list(w)
        prev = [-1] * len(idx)
        for a in range(len(idx)):
            for b in range(a):
                need = (secs[idx[a]]['bar'] - secs[idx[b]]['bar']) > 0
                if need and starts[idx[b]] < starts[idx[a]] and best[b] + w[a] > best[a]:
                    best[a] = best[b] + w[a]
                    prev[a] = b
        a = int(np.argmax(best))
        keep = set()
        while a >= 0:
            keep.add(idx[a])
            a = prev[a]
        for i in idx:
            if i not in keep:
                log(f'  section {secs[i]["id"]}: anchor out of order, re-placed by bar counting')
                starts.pop(i)
                info.pop(i)

    # --- weak anchors (a single line, or scattered votes) must agree with bar
    # counting from the nearest strong anchor; otherwise one misaligned line
    # would shift a whole section by a bar
    def strength(i):
        v = votes[secs[i]['id']]
        n_lines = len(v)
        est = _wmedian([a for a, _ in v], [b for _, b in v])
        agree = sum(1 for a, _ in v if abs(a - est) <= 1.5)
        return agree >= 2 and n_lines >= 2

    strong = {i for i in starts if strength(i)}
    for i in sorted(starts):
        if i in strong:
            continue
        preds = []
        j = max([k for k in strong if k < i], default=None)
        k = min([k for k in strong if k > i], default=None)
        if j is not None:
            preds.append(starts[j] + (secs[i]['bar'] - secs[j]['bar']) * bpb)
        if k is not None:
            preds.append(starts[k] - (secs[k]['bar'] - secs[i]['bar']) * bpb)
        if preds and all(p != starts[i] for p in preds) and not (i == 0 and all(p < first_db for p in preds)):
            log(f'  section {secs[i]["id"]}: weak anchor disagrees with bar counting from strong neighbours, '
                f're-placed by bar counting')
            starts.pop(i)
            info.pop(i)

    # --- place unanchored sections by bar counting
    anchored = sorted(starts)
    nov = _novelty_at_downbeats(grid, y, sr) if len(anchored) < len(secs) else {}
    if not anchored:
        # nothing aligned: assume the score starts on the first downbeat
        starts[0] = first_db
        info[0] = 'no lyric anchors: first downbeat'
        anchored = [0]
    placed = dict(starts)
    for i, s in enumerate(secs):
        if i in placed:
            continue
        prev_a = max([a for a in anchored if a < i], default=None)
        next_a = min([a for a in anchored if a > i], default=None)
        if prev_a is not None and next_a is not None:
            est, how = _between(secs, starts, prev_a, next_a, i, bpb, lyric_end)
        elif prev_a is not None:
            est = starts[prev_a] + (s['bar'] - secs[prev_a]['bar']) * bpb
            how = f'bar count after {secs[prev_a]["id"]}'
        else:
            est = starts[next_a] - (secs[next_a]['bar'] - s['bar']) * bpb
            how = f'bar count before {secs[next_a]["id"]}'
        placed[i] = snap(est)
        info[i] = how

    # --- order / bounds, then novelty nudge for unanchored ones
    order = list(range(len(secs)))
    for i in order:
        lo = placed[i - 1] + bpb if i > 0 else first_db
        if placed[i] < lo:
            placed[i] = lo
            info[i] += ' [clamped]'
    for i in reversed(order):
        hi = placed[i + 1] - bpb if i + 1 < len(secs) else last_db
        if placed[i] > hi and i not in starts:
            placed[i] = max(hi, placed[i - 1] + bpb if i > 0 else first_db)
            info[i] += ' [clamped]'
    for i in order:
        if i in starts or not nov:
            continue
        lo = placed[i - 1] + bpb if i > 0 else first_db
        hi = placed[i + 1] - bpb if i + 1 < len(secs) else last_db
        base = placed[i]
        best, best_score = base, nov.get(base, 0.0)
        for sh in (-2, -1, 1, 2):
            c = base + sh * bpb
            if c < lo or c > hi:
                continue
            sc = nov.get(c, -9) - 0.75 * abs(sh)
            if sc > best_score + 1.0:
                best, best_score = c, sc
        if best != base:
            info[i] += f' [moved {int((best - base) / bpb):+d} bar(s) to energy change]'
            placed[i] = best

    # --- real end of the song section list
    last = len(secs) - 1
    score_len = secs[last]['bars'] * bpb
    end_beat = min(placed[last] + score_len, n_beats - 1 + (duration - grid.times[-1]) / grid.period)

    out = []
    for i, s in enumerate(secs):
        r0 = placed[i]
        r1 = placed[i + 1] if i + 1 < len(secs) else end_beat
        out.append({
            'id': s['id'],
            't0': round(float(grid.beat_to_time(r0)), 3),
            't1': round(float(min(duration, grid.beat_to_time(r1))), 3),
            'bars': round((r1 - r0) / bpb, 2),
            'scoreBars': s['bars'],
            'anchored': i in starts,
            'how': info[i],
            '_r0': float(r0),
            '_r1': float(r1),
        })

    # --- score beat -> real time warp
    # Knots: section starts, plus the bar of every located lyric line (so a
    # section whose real length differs from the score still keeps its lines
    # on the right bars). Between knots beats map 1:1 when the counts match;
    # surplus real beats after the last knot become a hold on the section's
    # final score beat (keeps every score beat on a real beat); a deficit is
    # absorbed by a uniform squeeze.
    total = lyr['bars'] * bpb
    line_knots: dict[int, list[tuple[float, float]]] = {}
    for ln in lines:
        if ln.get('optional') or not ln['words']:
            continue
        good = [w for w in ln['words'] if w['method'] in ('ctc', 'asr') and w['confidence'] >= 0.5]
        if len(good) < max(1, int(0.5 * len(ln['words']))):
            continue
        si = sec_index[ln['section']]
        sbar = np.floor(ln['startBeat'] / bpb) * bpb
        est = float(np.median([float(grid.time_to_beat(w['t0'])) - (w['beat'] - sbar) for w in good]))
        line_knots.setdefault(si, []).append((float(sbar), float(snap(est))))

    def seg_map(sa, ra, sb_, rb, b):
        """1:1 when the beat counts match, else a uniform stretch/squeeze."""
        ds, dr = sb_ - sa, rb - ra
        if ds <= 0:
            return ra
        return ra + (b - sa) * dr / ds

    sbeats = np.arange(total + 1, dtype=float)
    real = np.zeros_like(sbeats)
    for i, s in enumerate(secs):
        b0 = s['bar'] * bpb
        b1 = secs[i + 1]['bar'] * bpb if i + 1 < len(secs) else total
        r0, r1 = out[i]['_r0'], out[i]['_r1']
        knots = [(float(b0), float(r0))]
        for kb, kr in sorted(line_knots.get(i, [])):
            if kb > knots[-1][0] and kr > knots[-1][1] and kb < b1 and kr < r1 and \
                    abs((kr - knots[-1][1]) - (kb - knots[-1][0])) <= 2 * bpb:
                knots.append((kb, kr))
        knots.append((float(b1), float(r1)))
        for (sa, ra), (sb_, rb) in zip(knots, knots[1:]):
            last = (sb_ == b1)
            for b in range(int(np.ceil(sa)), int(np.floor(sb_)) + 1):
                if b == sb_ and not last:
                    continue
                if last and b == sb_:
                    real[b] = rb
                elif last and rb - ra > sb_ - sa:
                    real[b] = ra + (b - sa)  # 1:1, surplus held on the final beat
                else:
                    real[b] = seg_map(sa, ra, sb_, rb, b)
    real[total] = out[-1]['_r1']
    score_beat_times = grid.beat_to_time(real)
    # strictly increasing (TimeMap requirement)
    for k in range(1, len(score_beat_times)):
        if score_beat_times[k] <= score_beat_times[k - 1]:
            score_beat_times[k] = score_beat_times[k - 1] + 1e-3
    for o in out:
        o.pop('_r0')
        o.pop('_r1')
    return out, score_beat_times
