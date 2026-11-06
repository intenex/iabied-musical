"""Onset audit: words whose start disagrees with the vocal stem.

The aligner's ticks can be confidently wrong: a CTC start on a word's second
syllable, a repeat template that lands 0.3 s late, words bunched together. This
tool checks every word of a timing file against the vocal stem, without any
model of the words, and lists what a person should read on the spectrogram
(tools/align/syncsheet.py, or --sheet here). Only --apply changes files.

Six kinds of evidence, each independent of the aligner:

- word   nothing at the word's start looks like one (no energy rise tuned to its
         first phoneme: high band for /s/ and /f/, low band for vowels and
         sonorants; no spectral turn; no pitch step), and a clear rise lies
         between its neighbours' ticks.
- edge   a line's first word isn't where the voice comes up out of quiet.
- orphan a clear attack sits between two ticks with no syllable to account for it
         and the second word is squeezed: a word ticked on its second syllable
         ("fourteen" on its /t/).
- shift  moving the whole line by one amount puts many more ticks on rises.
- rhythm the line's words are spaced unlike the same line elsewhere in the song.
- twin   the audio of a repeated line says it sits somewhere else than its ticks
         say (log-mel cross-correlation against the song's other repeats).

    ~/.venvs/iabied-align/bin/python tools/align/onset-audit.py --song first-try
    ... --song first-try --from 20 --to 60 --sheet /tmp/x.png   # the flagged lines, zoomed
    ... --song grown-not-crafted --key corrected-timing.json    # score it against an answer key
    ... --song first-try --hiss --repeats --twins --quiet
    ... --song first-try --apply fixes.json --record docs/progress/mv/sweep8/sync/13.md   # anchors.json + both timing copies

Two more lists, for reading rather than scoring, found about half the corrections
of sweep 8: --hiss (fricative-initial words ticked on the vowel) and --repeats
(a repeated line's words off the group's spacing; takes repeat one vocal at a fixed
offset, so an outlier is an error on one side or the other). Read false alarms on
the sheet: a twin between two deliveries of one lyric, a rise that is the last
word's tail or a later syllable, a hiss shared with the word before.

Output: one row per flagged word, then the flagged lines, ranked; `--json` writes
the same. The stem is `songs/<dir>/work/stems/*/vocals.wav` of this checkout, the
main checkout or the Dropbox one; failing that it is separated with separate.py
into the gitignored `out/onset-audit/stems`. Features are cached in
`out/onset-audit/features` (gitignored).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import ROOT, load_audio, resolve_song_dir  # noqa: E402

# --- tunables, all in seconds unless noted ---------------------------------
SR = 22050
HOP = 110  # 5 ms
N_FFT = 512
FLOOR_DB = -58.0  # energy below this (re the stem's peak) counts as silence
RISE_LAG = 4  # frames: a rise is measured over 20 ms
MIN_DEV = 0.06  # a word's start must be further than this from the onset to count
NEAR = 0.035  # an onset this near the tick confirms the tick
CLEAR_RISE = 7.0  # dB per RISE_LAG: below this a rise isn't a clear onset
REACH = 0.42  # how far from the tick an onset can be proposed
STRONGER = 1.6  # a proposed onset must be this much stronger than what's at the tick
SHIFT_MAX = 0.6  # the line test's range
SHIFT_GAIN = 1.35  # the line's score must grow by this to call it shifted
RHYTHM_DEV = 0.09  # a word off its twins' spacing by more than this
TWIN_DEV = 0.07  # a line off its twins by more than this
TWIN_MIN_NCC = 0.55  # below this the twins aren't the same audio
TWIN_RANGE = 0.8
EDGE_REACH = 0.35
EDGE_DEV = 0.10  # a first word further than this from the voice's rise out of quiet
ORPHAN_RISE = 9.0  # dB per RISE_LAG: a rise this clear is a syllable's attack
ORPHAN_MAX_GAP = 1.2
ORPHAN_MAX_PER = 0.16  # seconds a syllable: a word squeezed tighter than this likely lost a syllable
NOV_SPAN = 8  # frames either side of the spectral-change measure (40 ms)
NOV_OK = 0.035  # spectral change this big at a tick confirms it
PITCH_OK = 0.8  # semitones: a pitch step this big at a tick confirms it
REFINE_REACH = 0.04
HISS_DB = -46.0  # high-band level above this counts as a consonant's hiss
VOICE_DB = -38.0  # low-band level above this counts as voice
WEAK_CONF = 0.6  # a word below this (or on the grid, or interpolated) gets read whatever the tests say

CLASSES = {  # weights of the (low, mid, high) band rises per first phoneme
    'fric': (0.1, 0.2, 0.7),
    'plos': (0.3, 0.3, 0.4),
    'sono': (0.6, 0.4, 0.0),
    'vowel': (0.7, 0.3, 0.0),
}

ARPA = {
    **{p: 'fric' for p in 'S SH F TH DH HH Z ZH V CH JH'.split()},
    **{p: 'plos' for p in 'P T K B D G'.split()},
    **{p: 'sono' for p in 'M N NG L R W Y'.split()},
}


CMU_FULL: dict[str, str] = {}


def _cmudict() -> dict[str, str]:
    for base in (ROOT, Path.home() / 'code/iabied-musical'):
        p = base / 'out/cache/cmudict/cmudict.dict'
        if p.exists():
            d: dict[str, str] = {}
            for raw in p.read_text(errors='ignore').split('\n'):
                a = raw.split('#')[0].split()
                if len(a) >= 2 and not a[0].endswith(')'):
                    d[a[0]] = re.sub(r'\d', '', a[1])
                    CMU_FULL[a[0]] = ' '.join(a[1:])
            return d
    return {}


CMU = _cmudict()


def syllables(word: str) -> int:
    w = re.sub(r"[^a-z']", '', word.lower())
    if w in CMU_FULL:
        return max(1, len(re.findall(r'[AEIOU][A-Z]\d', CMU_FULL[w])))
    return max(1, len(re.findall(r'[aeiouy]+', w)))


def phoneme_class(word: str) -> str:
    """The class of the word's first sound, from cmudict or its spelling."""
    w = re.sub(r"[^a-z']", '', word.lower().replace('-', ' ').split(' ')[0])
    if w and w in CMU:
        return ARPA.get(CMU[w], 'vowel')
    if re.match(r'^[0-9]', word):
        return 'fric' if word[0] in '4567' else 'sono' if word[0] in '19' else 'plos' if word[0] in '28' else 'fric'
    for pre, c in (('kn', 'sono'), ('wr', 'sono'), ('wh', 'sono'), ('ph', 'fric'), ('ch', 'fric'), ('sh', 'fric'),
                   ('th', 'fric')):
        if w.startswith(pre):
            return c
    if not w:
        return 'vowel'
    h = w[0]
    if h in 'aeiou':
        return 'vowel'
    if h == 'c':
        return 'fric' if w[1:2] in ('e', 'i', 'y') else 'plos'
    if h in 'sfzvhjx':
        return 'fric'
    if h in 'ptkbdgq':
        return 'plos'
    return 'sono'


# --- stem + features ---------------------------------------------------------
def find_stem(sd: Path, explicit: str | None, audio: str | None) -> Path:
    if explicit:
        return Path(explicit)
    roots = [ROOT, Path.home() / 'code/iabied-musical', Path.home() / 'Dropbox/code/iabied-musical']
    for r in roots:
        stems = sorted((r / 'songs' / sd.name / 'work' / 'stems').glob('*/vocals.wav'), key=lambda p: p.stat().st_mtime)
        if stems:
            return stems[-1]
    from separate import separate

    a = sorted((sd / 'audio').glob('*.m4a'))[0] if audio is None else Path(audio)
    return separate(a, ROOT / 'out/onset-audit/stems')['vocals']


class Feats:
    def __init__(self, stem: Path):
        key = hashlib.sha1(f'{stem}:{stem.stat().st_size}:{SR}:{HOP}:{N_FFT}'.encode()).hexdigest()[:16]
        cache = ROOT / 'out/onset-audit/features' / f'{key}.npz'
        if not cache.exists():
            import librosa

            y = load_audio(stem, SR)
            S = librosa.feature.melspectrogram(y=y, sr=SR, n_fft=N_FFT, hop_length=HOP, n_mels=64, fmin=60, fmax=SR / 2,
                                               power=2.0)
            mel = librosa.power_to_db(S, ref=np.max).astype(np.float32)
            freqs = librosa.mel_frequencies(64, fmin=60, fmax=SR / 2)
            f0, _, _ = librosa.pyin(y, fmin=80, fmax=900, sr=SR, frame_length=1024, hop_length=HOP * 2)
            cache.parent.mkdir(parents=True, exist_ok=True)
            np.savez_compressed(cache, mel=mel, freqs=freqs, f0=f0.astype(np.float32))
        d = np.load(cache)
        self.mel = np.maximum(d['mel'], FLOOR_DB)
        self.freqs = d['freqs']
        self.fps = SR / HOP
        m = self.mel
        rise = np.zeros_like(m)
        rise[:, RISE_LAG:] = np.maximum(m[:, RISE_LAG:] - m[:, :-RISE_LAG], 0)
        # a rise counts at the middle of its span
        rise = np.roll(rise, -RISE_LAG // 2, axis=1)
        f = self.freqs
        bands = ((f >= 80) & (f < 1200), (f >= 1200) & (f < 4000), (f >= 4000))
        self.rise = np.stack([rise[b].mean(0) for b in bands])
        self.level = np.stack([m[b].mean(0) for b in bands])
        kernel = np.array([0.25, 0.5, 0.25])
        self.rise = np.stack([np.convolve(r, kernel, 'same') for r in self.rise])
        # spectral change: a word start that opens on no energy rise (legato, /n/, /l/) still turns the spectrum
        v = m - FLOOR_DB
        w = NOV_SPAN
        cs = np.cumsum(np.pad(v, ((0, 0), (1, 0))), axis=1)
        before = np.zeros_like(v)
        after = np.zeros_like(v)
        before[:, w:] = (cs[:, w:-1] - cs[:, :-w - 1]) / w
        after[:, :-w] = (cs[:, w + 1:] - cs[:, 1:-w]) / w
        na = np.linalg.norm(before, axis=0) + 1e-6
        nb = np.linalg.norm(after, axis=0) + 1e-6
        self.nov = 1 - (before * after).sum(0) / (na * nb)
        loud = self.level[0] > VOICE_DB
        # pitch steps: semitones between the 40 ms before and after each frame
        f0 = d['f0']
        semi = 12 * np.log2(np.where(f0 > 0, f0, np.nan))
        semi = np.repeat(semi, 2)[:m.shape[1]]
        if len(semi) < m.shape[1]:
            semi = np.pad(semi, (0, m.shape[1] - len(semi)), constant_values=np.nan)
        self.semi = semi
        k = 8
        win = np.lib.stride_tricks.sliding_window_view(semi, k)
        good = np.isfinite(win).sum(1) >= 3
        with np.errstate(all='ignore'):
            import warnings

            with warnings.catch_warnings():
                warnings.simplefilter('ignore', RuntimeWarning)
                med = np.where(good, np.nanmedian(np.where(good[:, None], win, 0.0), axis=1), np.nan)
        step = np.zeros(m.shape[1])
        diff = np.abs(med[k:] - med[:-k])  # the window after i minus the window before i
        step[k:k + len(diff)] = np.nan_to_num(diff)
        self.step = step
        self.voiced = np.isfinite(semi)
        self.loud = loud

    def curve(self, cls: str) -> np.ndarray:
        w = CLASSES[cls]
        return w[0] * self.rise[0] + w[1] * self.rise[1] + w[2] * self.rise[2]

    def frame(self, t: float) -> int:
        return int(np.clip(round(t * self.fps), 0, self.mel.shape[1] - 1))

    def peak_near(self, curve: np.ndarray, t: float, reach: float) -> float:
        a, b = self.frame(t - reach), self.frame(t + reach) + 1
        return float(curve[a:b].max()) if b > a else 0.0

    def peaks(self, curve: np.ndarray, t0: float, t1: float) -> list[tuple[float, float]]:
        """Local maxima of the curve in [t0, t1]: (time, height)."""
        a, b = max(1, self.frame(t0)), min(len(curve) - 1, self.frame(t1))
        out = []
        for i in range(a, b):
            if curve[i] >= curve[i - 1] and curve[i] > curve[i + 1]:
                out.append((i / self.fps, float(curve[i])))
        return out

    def rising_edge(self, curve: np.ndarray, t: float) -> float:
        """A rise's left edge: where the curve climbs through a third of the peak."""
        i = self.frame(t)
        lim = curve[i] / 3
        while i > 0 and curve[i - 1] > lim and t - (i - 1) / self.fps < 0.05:
            i -= 1
        return i / self.fps


# --- the tests ---------------------------------------------------------------
def sung_words(l: dict) -> list[dict]:
    return [w for w in l['words'] if w.get('t0') is not None]


def norm_text(s: str) -> str:
    return re.sub(r'[^a-z0-9 ]', '', s.lower()).strip()


def test_word(fx: Feats, line: dict, nxt_t0: float | None, prv_t0: float | None) -> list[dict]:
    """A word is flagged only when nothing at its tick looks like a word start
    (no rise, no spectral turn, no pitch step) and a clear rise lies between its
    neighbours' ticks."""
    words = sung_words(line)
    out = []
    for k, w in enumerate(words):
        cls = phoneme_class(w['text'])
        c = fx.curve(cls)
        t = w['t0']
        here = fx.peak_near(c, t, NEAR)
        nov = fx.peak_near(fx.nov, t, NEAR)
        step = fx.peak_near(fx.step, t, NEAR)
        if here >= CLEAR_RISE * 0.8 or nov >= NOV_OK or step >= PITCH_OK:
            continue
        lo = words[k - 1]['t0'] + 0.06 if k > 0 else (prv_t0 + 0.06 if prv_t0 is not None else t - REACH)
        hi = words[k + 1]['t0'] - 0.06 if k + 1 < len(words) else (nxt_t0 - 0.06 if nxt_t0 is not None else t + REACH)
        lo, hi = max(lo, t - REACH), min(hi, t + REACH)
        cands = [(pt, h) for pt, h in fx.peaks(c, lo, hi) if h >= CLEAR_RISE and h >= here * STRONGER]
        if not cands:
            continue
        pt, h = min(cands, key=lambda p: abs(p[0] - t) - 0.015 * p[1])
        pt = fx.rising_edge(c, pt)
        if abs(pt - t) <= MIN_DEV:
            continue
        out.append(dict(kind='word', word=k, text=w['text'], t0=t, onset=round(pt, 3), dev=round(pt - t, 3),
                        rise=round(h, 1), here=round(here, 1), nov=round(nov, 3), step=round(step, 1), cls=cls,
                        method=w['method'], conf=w['confidence']))
    return out


def test_orphan(fx: Feats, line: dict, prv_word: dict | None) -> list[dict]:
    """A word ticked on its second syllable leaves its first syllable with no
    word: count the clear rises between two ticks against the syllables the first
    word has to sing. One rise too many, and the second word may start there."""
    words = sung_words(line)
    out = []
    any_curve = fx.curve('plos')
    pairs = [(prv_word, words[0])] if prv_word else []
    pairs += list(zip(words, words[1:]))
    for a, b in pairs:
        gap = b['t0'] - a['t0']
        if gap < 0.2 or gap > ORPHAN_MAX_GAP or syllables(b['text']) < 2:
            continue
        need = syllables(a['text']) - 1
        rises = [p for p in fx.peaks(any_curve, a['t0'] + 0.07, b['t0'] - 0.07) if p[1] >= ORPHAN_RISE]
        # rises closer than 90 ms are one attack
        merged: list[tuple[float, float]] = []
        for p in rises:
            if merged and p[0] - merged[-1][0] < 0.09:
                if p[1] > merged[-1][1]:
                    merged[-1] = (merged[-1][0], p[1])
            else:
                merged.append(p)
        if len(merged) > need:
            pt, h = merged[need]
            # the second word's tick would leave its first syllable no time: it should be short
            span = (b['t1'] or b['t0'] + 0.3) - b['t0']
            per = span / syllables(b['text'])
            if per > ORPHAN_MAX_PER:
                continue
            e = fx.rising_edge(any_curve, pt)
            out.append(dict(kind='orphan', text=b['text'], t0=b['t0'], onset=round(e, 3), dev=round(e - b['t0'], 3),
                            rise=round(h, 1), per=round(per, 2), method=b['method'], conf=b['confidence']))
    return out


def test_edge(fx: Feats, line: dict, prev_end: float | None) -> dict | None:
    """A word sung out of silence has an unmistakable start: the voice comes up
    from nothing. Flag a first word whose tick isn't there."""
    words = sung_words(line)
    w = words[0]
    t = w['t0']
    lvl = fx.level[0]
    # the voice's first frame in reach of the tick after at least 80 ms of quiet
    a, b = fx.frame(t - EDGE_REACH), fx.frame(t + EDGE_REACH)
    quiet = 16
    i = a
    edges = []
    while i < b:
        if lvl[i] > VOICE_DB and (lvl[max(0, i - quiet):i] <= VOICE_DB).all():
            edges.append(i / fx.fps)
        i += 1
    if not edges:
        return None
    e = min(edges, key=lambda x: abs(x - t))
    if abs(e - t) <= EDGE_DEV:
        return None
    return dict(kind='edge', word=0, text=w['text'], t0=t, onset=round(e, 3), dev=round(e - t, 3), method=w['method'],
                conf=w['confidence'])


def test_shift(fx: Feats, line: dict) -> dict | None:
    words = sung_words(line)
    if len(words) < 2:
        return None
    curves = [fx.curve(phoneme_class(w['text'])) for w in words]
    ts = np.array([w['t0'] for w in words])
    shifts = np.arange(-SHIFT_MAX, SHIFT_MAX + 0.001, 0.005)
    n = 3  # +-15 ms of slack per word
    score = np.zeros(len(shifts))
    for s, ds in enumerate(shifts):
        tot = 0.0
        for c, t in zip(curves, ts):
            i = fx.frame(t + ds)
            tot += float(c[max(0, i - n):i + n + 1].max())
        score[s] = tot / len(ts)
    zero = float(score[np.abs(shifts) <= 0.03].max())
    best = int(np.argmax(score))
    if abs(shifts[best]) <= MIN_DEV or score[best] < CLEAR_RISE * 0.9 or score[best] < zero * SHIFT_GAIN:
        return None
    return dict(kind='shift', shift=round(float(shifts[best]), 3), score=round(float(score[best]), 1),
                zero=round(zero, 1))


def test_rhythm(lines: list[dict]) -> dict[int, dict]:
    """Same text, different spacing: the odd one out, per line."""
    groups: dict[str, list[dict]] = {}
    for l in lines:
        ws = sung_words(l)
        if len(ws) >= 3 and l.get('detected', True):
            groups.setdefault(norm_text(l['text']), []).append(l)
    out = {}
    for g in groups.values():
        if len(g) < 3:
            continue
        offs = np.array([[w['t0'] - sung_words(l)[0]['t0'] for w in sung_words(l)] for l in g])
        med = np.median(offs, axis=0)
        for l, row in zip(g, offs):
            dev = row - med
            # a robust fit: the line may simply start late, so take out its median
            dev = dev - np.median(dev)
            if np.max(np.abs(dev)) > RHYTHM_DEV:
                out[l['index']] = dict(kind='rhythm', devs=[round(float(x), 2) for x in dev],
                                       worst=round(float(dev[np.argmax(np.abs(dev))]), 3))
    return out


TWIN_TABLE: list[str] = []


def test_twin(fx: Feats, lines: list[dict]) -> dict[int, dict]:
    """Where a repeated line's audio is, against its twins: each line's shift is
    the median over its twins of (the audio's lag) - (the ticks' lag)."""
    groups: dict[str, list[dict]] = {}
    for l in lines:
        ws = sung_words(l)
        if ws and l.get('detected', True) and ws[-1]['t0'] > ws[0]['t0']:
            groups.setdefault(norm_text(l['text']), []).append(l)
    out = {}
    fps = fx.fps
    rng = int(TWIN_RANGE * fps)
    m = fx.mel - fx.mel.mean(axis=0, keepdims=True)
    for g in groups.values():
        if len(g) < 2:
            continue
        spans = []
        for l in g:
            ws = sung_words(l)
            spans.append((ws[0]['t0'], max(ws[-1]['t0'] + 0.25, l['t1'] or 0)))
        n = len(g)
        d = np.full((n, n), np.nan)
        q = np.zeros((n, n))
        for i in range(n):
            a, b = fx.frame(spans[i][0]), fx.frame(spans[i][1])
            tpl = m[:, a:b]
            if tpl.shape[1] < 20:
                continue
            tpl = tpl - tpl.mean()
            tn = np.linalg.norm(tpl) + 1e-6
            for j in range(n):
                if i == j:
                    continue
                aj = fx.frame(spans[j][0])
                best, bl = -1.0, 0
                for lag in range(-rng, rng + 1, 2):
                    s = aj + lag
                    if s < 0 or s + tpl.shape[1] > m.shape[1]:
                        continue
                    seg = m[:, s:s + tpl.shape[1]]
                    seg = seg - seg.mean()
                    v = float((tpl * seg).sum() / (tn * (np.linalg.norm(seg) + 1e-6)))
                    if v > best:
                        best, bl = v, lag
                d[i, j] = bl / fps  # j's audio is later than its ticks by this, relative to i
                q[i, j] = best
        # each line's own shift, from the pairs (lag i->j says j is later than i by lag)
        sh = np.zeros(n)
        for _ in range(8):
            for j in range(n):
                v = [sh[i] + d[i, j] for i in range(n) if i != j and q[i, j] >= TWIN_MIN_NCC]
                if v:
                    sh[j] = float(np.median(v))
        have = [j for j in range(n) if any(q[i, j] >= TWIN_MIN_NCC for i in range(n) if i != j)]
        if len(have) < 2:
            continue
        # the reference: the repeat whose ticks sit best on rises
        def tick_score(l: dict) -> float:
            ws = sung_words(l)
            return float(np.mean([fx.peak_near(fx.curve(phoneme_class(w['text'])), w['t0'], 0.02) for w in ws]))

        scores = [tick_score(g[j]) for j in have]
        ref = sh[have[int(np.argmax(scores))]]
        cluster = [sh[j] for j in have if abs(sh[j] - ref) <= TWIN_DEV]
        ref = float(np.median(cluster))
        TWIN_TABLE.append(f'"{g[0]["text"][:40]}": ' + ' '.join(
            f"#{g[j]['index']}@{spans[j][0]:.2f}{'t' if sung_words(g[j])[0]['method'] == 'template' else ''} {sh[j] - ref:+.2f}" + ('' if j in have else '?') for j in range(n)))
        for j in have:
            dev = float(sh[j] - ref)
            if abs(dev) > TWIN_DEV:
                out[g[j]['index']] = dict(kind='twin', shift=round(dev, 3), n=len(have),
                                          ncc=round(float(np.mean([q[i, j] for i in range(n) if q[i, j] >= TWIN_MIN_NCC])), 2))
    return out


def list_hiss(timing: dict, fx: Feats, gap: float = 0.09) -> list[str]:
    """Words opening on /s sh f th ch j/ whose tick sits on the vowel: `gap` or more
    after the left edge of their hiss block on the stem's high band. The aligner's
    most common error by far. A block that reaches into the word before isn't this
    word's; "after-s" marks a word whose hiss may be shared with the word before."""
    hi = fx.level[2]
    want = {'S', 'SH', 'F', 'TH', 'CH', 'JH'}

    def first(w: str) -> str:
        k = re.sub(r"[^a-z']", '', w.lower().replace('-', ' ').split(' ')[0])
        return CMU.get(k) or {'s': 'S', 'f': 'F'}.get(k[:1], '')

    def edge(t: float) -> float | None:
        i = fx.frame(t + 0.02)
        if hi[i] < HISS_DB:
            j = i
            while j > fx.frame(t - 0.12) and hi[j] < HISS_DB:
                j -= 1
            if hi[j] < HISS_DB:
                return None
            i = j
        lim = fx.frame(t - 0.45)
        while i > lim and hi[i - 1] >= HISS_DB:
            i -= 1
        return i / fx.fps

    out = []
    for l in sorted(timing['lines'], key=lambda x: x['index']):
        ws = l['words']
        bits = []
        for k, w in enumerate(ws):
            if w.get('t0') is None or first(w['text']) not in want:
                continue
            e = edge(w['t0'])
            if e is None or w['t0'] - e < gap:
                continue
            pv = ws[k - 1] if k else None
            if pv is not None and e <= pv['t0'] + 0.04:
                continue
            tail = re.sub(r'[^a-z]', '', pv['text'].lower())[-1:] if pv else ''
            note = f' after-{tail}' if tail and tail in 'sztfhdkgpxc' else ''
            bits.append(f"{w['text']} {w['t0']:.2f}>{e:.2f}({e - w['t0']:+.2f}{note})")
        if bits:
            out.append(f"{l['index']:3d} {l['section']:>7} | " + ' '.join(bits))
    return out


def list_repeats(timing: dict, thr: float = 0.08) -> list[str]:
    """Repeated lines word by word: each word against the group's median spacing,
    after taking out its line's own offset. Takes (a repeat is usually the same
    vocal at a fixed offset) make any outlier an error on one side or the other;
    read both sides on the stem. A pair's difference shows halved here, so pairs
    use half the threshold."""
    groups: dict[str, list[dict]] = {}
    for l in sorted(timing['lines'], key=lambda x: x['index']):
        if l.get('detected', True) and len(l['words']) >= 2:
            groups.setdefault(norm_text(l['text']), []).append(l)
    out = []
    for t, ls in groups.items():
        if len(ls) < 2:
            continue
        rel = [[w['t0'] for w in l['words']] for l in ls]
        offs = [float(np.median([b - a for a, b in zip(rel[0], r)])) for r in rel]
        al = [[x - o for x in r] for r, o in zip(rel, offs)]
        med = [float(np.median(c)) for c in zip(*al)]
        lim = thr / 2 if len(ls) == 2 else thr
        rows = []
        for l, r in zip(ls, al):
            bad = [f"{l['words'][k]['text']} {r[k] - med[k]:+.2f}" for k in range(len(med)) if abs(r[k] - med[k]) > lim]
            if bad:
                rows.append(f"  #{l['index']}@{l['t0']:.2f} " + ' '.join(bad))
        if rows:
            out.append(f'"{t[:50]}" offsets ' + ' '.join(f'{o:.2f}' for o in offs))
            out += rows
    return out


def audit(timing: dict, fx: Feats) -> list[dict]:
    lines = sorted(timing['lines'], key=lambda l: l['index'])
    rhythm = test_rhythm(lines)
    twin = test_twin(fx, lines)
    rows = []
    for n, l in enumerate(lines):
        ws = sung_words(l)
        if not ws:
            continue
        nxt = next((sung_words(x)[0]['t0'] for x in lines[n + 1:] if sung_words(x) and sung_words(x)[0]['t0'] > ws[-1]['t0']), None)
        prv = next((sung_words(x)[-1]['t0'] for x in reversed(lines[:n]) if sung_words(x) and sung_words(x)[-1]['t0'] < ws[0]['t0']), None)
        flags = test_word(fx, l, nxt, prv)
        e = test_edge(fx, l, prv)
        if e:
            flags.append(e)
        prv_w = sung_words(lines[n - 1])[-1] if n and sung_words(lines[n - 1]) else None
        flags += test_orphan(fx, l, prv_w if prv_w and prv_w['t0'] < ws[0]['t0'] else None)
        sh = test_shift(fx, l)
        if sh:
            flags.append(sh)
        if l['index'] in rhythm:
            flags.append(rhythm[l['index']])
        if l['index'] in twin:
            flags.append(twin[l['index']])
        weak = [w for w in ws if w['method'] in ('grid', 'interp') or w['confidence'] < WEAK_CONF]
        if weak and not any(w['method'] == 'manual' for w in ws):
            flags.append(dict(kind='weak', n=len(weak), of=len(ws), methods=''.join(sorted({w['method'][0] for w in weak}))))
        if not flags:
            continue
        kinds = {f['kind'] for f in flags}
        word_flags = [f for f in flags if f['kind'] in ('word', 'edge', 'orphan')]
        worst = max([abs(f['dev']) for f in word_flags] + [abs(f.get('shift', 0)) for f in flags] + [0])
        strength = len(word_flags) + 2 * ('shift' in kinds) + 2 * ('twin' in kinds) + ('rhythm' in kinds) + 2 * ('edge' in kinds)
        rows.append(dict(index=l['index'], section=l['section'], voice=l.get('voice'), text=l['text'],
                         t0=ws[0]['t0'], t1=ws[-1]['t1'] or ws[-1]['t0'], detected=l.get('detected', True),
                         flags=flags, worst=round(worst, 3), strength=strength))
    return rows


def passes(row: dict, min_strength: int) -> bool:
    return row['strength'] >= min_strength


# --- the answer key ----------------------------------------------------------
def score_key(rows: list[dict], timing: dict, key: dict, min_strength: int) -> dict:
    """Lines the key changed by more than MIN_DEV (the errors a viewer can catch)
    against lines the detector flagged."""
    truth = {}
    for a, b in zip(timing['lines'], key['lines']):
        ds = [(w['text'], round(x['t0'] - w['t0'], 3)) for w, x in zip(a['words'], b['words'])
              if w.get('t0') is not None and x.get('t0') is not None and abs(x['t0'] - w['t0']) > 0.001]
        if ds:
            truth[a['index']] = ds
    big = {i for i, ds in truth.items() if max(abs(d) for _, d in ds) > MIN_DEV}
    flagged = {r['index'] for r in rows if passes(r, min_strength)}
    hit_all = flagged & set(truth)
    hit_big = flagged & big
    res = dict(lines_changed=len(truth), lines_changed_big=len(big), flagged=len(flagged),
               found_changed=len(hit_all), found_big=len(hit_big), false_alarms=len(flagged - set(truth)),
               recall_all=round(len(hit_all) / max(1, len(truth)), 3), recall_big=round(len(hit_big) / max(1, len(big)), 3),
               precision=round(len(hit_all) / max(1, len(flagged)), 3),
               missed=sorted(set(truth) - flagged), false_alarm_lines=sorted(flagged - set(truth)))
    return res


# --- the zoom sheet ----------------------------------------------------------
def sheet(rows: list[dict], timing: dict, fx: Feats, out: Path, cols: int = 2, nrow: int = 4) -> list[Path]:
    """Pages of panels, one per line: full-band mel, pitch (cyan), word ticks
    (white), proposals (yellow), the beat grid along the bottom (8ths)."""
    import matplotlib

    matplotlib.use('Agg')
    import matplotlib.pyplot as plt

    by_index = {l['index']: l for l in timing['lines']}
    beats = np.array(timing['beatTimes'])
    pages = []
    per = cols * nrow
    mel_lo, mel_hi = 1127 * np.log1p(60 / 700), 1127 * np.log1p((SR / 2) / 700)
    for p in range(0, len(rows), per):
        chunk = rows[p:p + per]
        fig, axes = plt.subplots(nrow, cols, figsize=(16, 2.0 * nrow), squeeze=False)
        for ax in axes.flat:
            ax.axis('off')
        for ax, r in zip(axes.flat, chunk):
            ax.axis('on')
            t0, t1 = r['t0'] - 0.5, r['t1'] + 0.35
            a, b = fx.frame(t0), fx.frame(t1)
            ax.imshow(fx.mel[:, a:b], origin='lower', aspect='auto', extent=[a / fx.fps, b / fx.fps, 0, 64], cmap='magma',
                      vmin=FLOOR_DB, vmax=-5)
            xs = np.arange(a, b)
            f = 440 * 2 ** ((fx.semi[a:b] - 12 * np.log2(440)) / 12)
            ax.plot(xs / fx.fps, 64 * (1127 * np.log1p(f / 700) - mel_lo) / (mel_hi - mel_lo), '.', color='#4DE3FF', ms=0.7)
            for bt in beats[(beats >= t0) & (beats <= t1)]:
                ax.plot([bt, bt], [0, 2.4], color='#9FFFA0', lw=1.2)
            halves = (beats[:-1] + beats[1:]) / 2
            for bt in halves[(halves >= t0) & (halves <= t1)]:
                ax.plot([bt, bt], [0, 1.2], color='#9FFFA0', lw=0.8)
            for k, w in enumerate(sung_words(by_index[r['index']])):
                ax.axvline(w['t0'], color='white', lw=0.8)
                ax.text(w['t0'] + 0.006, 63 - 6 * (k % 2), f"{w['text'][:11]}", color='white', fontsize=7, va='top')
            for f_ in r['flags']:
                if f_['kind'] in ('word', 'edge', 'orphan'):
                    ax.axvline(f_['onset'], color='#FFE14D', lw=1.0, ls=(0, (2, 2)))
            lab = ' '.join(f"{f_['kind']}{f_.get('shift', f_.get('worst', 0)):+.2f}" for f_ in r['flags']
                           if f_['kind'] in ('shift', 'twin', 'rhythm'))
            ax.set_title(f"#{r['index']} {r['section']} {r['text'][:46]} {lab}", fontsize=8, loc='left', pad=2)
            ax.tick_params(labelsize=7, length=2, pad=1)
            ax.set_yticks([])
            ax.set_xticks(np.arange(np.ceil(t0 * 5) / 5, t1, 0.2))
            ax.set_xlim(t0, t1)
        fig.tight_layout(pad=0.3)
        path = out.with_name(f'{out.stem}-{p // per + 1}{out.suffix}')
        fig.savefig(path, dpi=100)
        plt.close(fig)
        pages.append(path)
    return pages


# --- corrections: anchors.json + both timing copies -----------------------------
FILMS = {  # song id -> the film's folder under src/cinema/songs
    'easy-call': 'easy', 'and-yet': 'andyet', 'grown-not-crafted': 'grown', 'go-hard': 'gohard', 'ice-cream': 'icecream',
    'correct-nest': 'nest', 'hopes-and-copes': 'hopes', 'point-a-stick': 'stick', 'could-a-superintelligence-do-that': 'quiz',
    'sixteen-hours': 'sixteen', 'sable-mini': 'mini', 'the-world-doesnt-end-when-you-die': 'world', 'first-try': 'try',
    'prompt-critical': 'pc', 'lead-into-gold': 'gold', 'i-dont-want-to-be-alarmist': 'alarm', 'ladder-in-the-dark': 'ladder',
    'shut-it-down': 'shut', 'where-theres-life': 'life',
}


def patch_line(lines: list[dict], row: dict) -> dict | None:
    """The word starts in `row`, by the rules of analyze.py's apply_anchors, on a
    finished timing file: a word ends where the next starts; a line's last word
    keeps its end if it moved under 0.1 s and moves it with itself otherwise; the
    line before ends where this one now starts, if that's new overlap."""
    order = sorted(lines, key=lambda x: x['index'])
    same = [x for x in order if x['section'] == row['section'] and x['text'] == row['text']]
    nth = row.get('nth', 0)
    if nth >= len(same) or len(row['words']) != len(same[nth]['words']):
        raise SystemExit(f"no match: {row['section']} {row['text']!r} nth {nth} ({len(row['words'])} words)")
    l = same[nth]
    ws = l['words']
    old = [(w['t0'], w['t1']) for w in ws]
    old_line_t0 = l['t0']
    ts = [a if a is not None else w['t0'] for a, w in zip(row['words'], ws)]
    if any(y <= x for x, y in zip(ts, ts[1:])):
        raise SystemExit(f"not increasing: {row['text']!r} {ts}")
    for k, w in enumerate(ws):
        a = row['words'][k]
        if a is None or abs(a - w['t0']) < 0.0005:
            continue
        d = a - w['t0']
        if k + 1 < len(ws):
            t1 = ts[k + 1] - 0.02
        else:
            t1 = w['t1'] if abs(d) < 0.1 else w['t1'] + d
            t1 = max(t1, a + 0.1)
        w.update(t0=float(a), t1=round(float(t1), 3), confidence=0.8, method='manual')
        if k > 0:
            pv = ws[k - 1]
            # a kept word before it ends where it starts: no overlap; and, if they were joined, no new gap
            if pv['t1'] > a - 0.02 or abs(old[k - 1][1] - old[k][0]) < 0.035:
                pv['t1'] = round(float(a) - 0.02, 3)
    # a kept word after a moved one was left alone; nothing else moves
    l['t0'] = ws[0]['t0']
    l['t1'] = ws[-1]['t1']
    l['confidence'] = round(float(np.mean([w['confidence'] for w in ws])), 3)
    i = order.index(l)
    if i > 0 and ws[0]['t0'] < old_line_t0:
        p = order[i - 1]
        if p['words'] and p['t1'] is not None and p['t1'] > ws[0]['t0'] and p['t1'] <= old_line_t0 + 0.03 and p['words'][-1]['t0'] < ws[0]['t0'] - 0.05:
            p['t1'] = round(ws[0]['t0'] - 0.01, 3)
            p['words'][-1]['t1'] = p['t1']
    return l


def refine(path: Path, timing: dict, fx: Feats) -> None:
    """Times read off a sheet are good to about 20 ms. Where a clear rise of the
    word's first-phoneme curve lies near, take that rise's left edge. A row with
    "exact" (a whole line moved by a cross-correlation) is left as it is."""
    d = json.loads(path.read_text())
    order = sorted(timing['lines'], key=lambda x: x['index'])
    for row in d['lines']:
        same = [x for x in order if x['section'] == row['section'] and x['text'] == row['text']]
        l = same[row.get('nth', 0)]
        out = []
        for a, w in zip(row['words'], l['words']):
            if a is None or row.get('exact'):
                out.append(a)
                continue
            c = fx.curve(phoneme_class(w['text']))
            pk = [(t, h) for t, h in fx.peaks(c, a - REFINE_REACH, a + REFINE_REACH) if h >= CLEAR_RISE * 0.8]
            if pk:
                t, _ = max(pk, key=lambda x: x[1])
                e = round(fx.rising_edge(c, t), 3)
                out.append(e)
            else:
                out.append(a)
        print(f"{l['index']:3d} {l['text'][:40]:40} " + ' '.join(
            f"{w['text'][:10]} {w['t0']:.2f}>{(o if o is not None else w['t0']):.2f}" + ('' if a is None or abs(o - a) < 0.0005 else f'(read {a:.2f})')
            for a, o, w in zip(row['words'], out, l['words']) if a is not None))
        row['words'] = out
    path.write_text(json.dumps(d, indent=1, ensure_ascii=False) + '\n')


def base_timing(sd: Path) -> dict:
    import subprocess

    rel = f'songs/{sd.name}/timing.json'
    return json.loads(subprocess.check_output(['git', 'show', f'origin/mv8-base:{rel}'], cwd=ROOT))


def film_hits(song: str) -> list[tuple[str, int, str]]:
    """Every word a film keys something to, from its helpers' quoted arguments:
    (normalised word, line number, file). Word *ends* (wordEnd) don't count."""
    d = ROOT / 'src/cinema/songs' / FILMS.get(song, song)
    call = re.compile(r"""\b(?:wordT|wordAt|wt|w0|w|W|at|word)\(\s*(?:[\w.\[\]?!]+\s*,\s*)?['"]([^'"]{1,30})['"]""")
    out = []
    for f in sorted(d.rglob('*.ts')):
        for n, raw in enumerate(f.read_text().split('\n'), 1):
            for m in call.finditer(raw):
                out.append((re.sub(r'[^a-z0-9]', '', m.group(1).lower()), n, str(f.relative_to(d))))
    return out


def apply(song: str, sd: Path, decisions: dict, record: Path | None, audit_note: str | None) -> None:
    pub = ROOT / 'public/timing' / f'{song}.json'
    tp = sd / 'timing.json'
    timing = json.loads(tp.read_text())
    ap = sd / 'anchors.json'
    anchors = json.loads(ap.read_text()) if ap.exists() else {'note': '', 'lines': []}
    for row in decisions.get('lines', []):
        row.pop('exact', None)
        patch_line(timing['lines'], row)
        same = [a for a in anchors['lines'] if a['section'] == row['section'] and a['text'] == row['text'] and a.get('nth', 0) == row.get('nth', 0)]
        if same:
            a = same[0]
            a['words'] = [n if n is not None else o for n, o in zip(row['words'], a['words'])]
            if row['why'] not in a.get('why', ''):
                a['why'] = (a.get('why', '') + '; ' + row['why']).strip('; ')
        else:
            anchors['lines'].append(row)
    order = {(l['section'], l['text'], 0): l['t0'] for l in reversed(timing['lines'])}
    anchors['lines'].sort(key=lambda a: min((x for x in a['words'] if x is not None), default=order.get((a['section'], a['text'], 0), 0)))
    text = json.dumps(timing, separators=(',', ':')) + '\n'
    tp.write_text(text)
    pub.write_text(text)
    ap.write_text(json.dumps(anchors, indent=1, ensure_ascii=False) + '\n')
    if record:
        write_record(song, sd, timing, decisions, record, audit_note)


def write_record(song: str, sd: Path, timing: dict, decisions: dict, record: Path, audit_note: str | None) -> None:
    base = base_timing(sd)
    keyed = film_hits(song)
    rows, spans, big = [], [], []
    moved: list[dict] = []
    for a, b in zip(sorted(base['lines'], key=lambda x: x['index']), sorted(timing['lines'], key=lambda x: x['index'])):
        ds = [(w, x, x['t0'] - w['t0']) for w, x in zip(a['words'], b['words']) if abs(x['t0'] - w['t0']) > 0.0005]
        tail_changed = any(abs(x['t1'] - w['t1']) > 0.0005 for w, x in zip(a['words'], b['words']))
        if not ds and not tail_changed:
            continue
        spans.append((min(a['t0'], b['t0']) - 0.5, max(a['t1'], b['t1']) + 0.5))
        if not ds:
            continue
        worst = max(ds, key=lambda d: abs(d[2]))
        rows.append((b['index'], b['section'], b['text'], a['t0'], a['t1'], worst))
        big.append((abs(worst[2]), worst[2], worst[0]['text'], worst[0]['t0'], b['text']))
        far = [(w, d) for w, x, d in ds if abs(d) > 0.1]
        if far:
            found, where = [], []
            for w, d in far:
                key = re.sub(r'[^a-z0-9]', '', w['text'].lower())
                # the section's own files first: "that" is keyed all over a film
                hits = [(f, n) for k, n, f in keyed if k == key]
                own = [h for h in hits if Path(h[0]).stem.split('-')[0] == b['section']]
                hits = own or hits
                if hits:
                    found.append(f"{w['text']} {d:+.2f}")
                    where += hits
            if found:
                files: dict[str, list[int]] = {}
                for f, n in where:
                    files.setdefault(f, []).append(n)
                moved.append(dict(t=a['t0'], line=b['index'], text=b['text'], words=found,
                                  where=', '.join(f'{f}:{",".join(str(n) for n in sorted(set(ns))[:4])}' for f, ns in sorted(files.items())[:3]),
                                  start=round(b['t0'] - a['t0'], 2)))
    spans.sort()
    merged: list[list[float]] = []
    for s, e in spans:
        if merged and s <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], e)
        else:
            merged.append([s, e])
    num = sd.name.split('-')[0]
    lines = [f'# Sync audit, No. {num} `{song}`', '']
    if audit_note:
        lines += [audit_note, '']
    lines += [f'**Lines changed: {len(rows)}** of {len(timing["lines"])}.', '']
    big.sort(reverse=True)
    if big:
        lines += ['Largest errors: ' + '; '.join(f'"{t}" {d:+.2f} s at {t0:.2f}' for _, d, t, t0, _ in big[:6]) + '.', '']
    lines += ['## Changed ranges (re-render)', '', ', '.join(f'{max(0, s):.1f}-{e:.1f}' for s, e in merged) or 'none', '',
              '## Lines', '', '| line | section | text | was t0-t1 | largest move |', '|---|---|---|---|---|']
    for i, sec, text, t0, t1, w in rows:
        lines.append(f'| {i} | {sec} | {text} | {t0:.2f}-{t1:.2f} | {w[0]["text"]} {w[2]:+.2f} |')
    lines += ['', '## Hits moved over 0.1 s', '', "Words moved more than 0.1 s that the film keys something to (its `wordT`-style helpers; the section's own files where they key it). They move with the word; check the shot.", '']
    if moved:
        lines += ['| line | was | line start moved | words | keyed in |', '|---|---|---|---|---|']
        for h in moved:
            lines.append(f"| {h['line']} | {h['t']:.2f} | {h['start']:+.2f} | {', '.join(h['words'])} | {h['where']} |")
    else:
        lines.append('None.')
    if decisions.get('notes'):
        lines += ['', '## Read and left alone', ''] + [f'- {n}' for n in decisions['notes']]
    lines.append('')
    record.parent.mkdir(parents=True, exist_ok=True)
    record.write_text('\n'.join(lines))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--song', required=True)
    ap.add_argument('--timing', default=None)
    ap.add_argument('--stem', default=None)
    ap.add_argument('--key', default=None, help='a corrected timing file: score the detector against it')
    ap.add_argument('--min-strength', type=int, default=1)
    ap.add_argument('--from', dest='t0', type=float, default=0.0)
    ap.add_argument('--to', dest='t1', type=float, default=1e9)
    ap.add_argument('--json', default=None)
    ap.add_argument('--sheet', default=None, help='png of the flagged lines, zoomed')
    ap.add_argument('--lines', default=None, help='comma-separated line indices for --sheet')
    ap.add_argument('--top', type=int, default=0, help='--sheet only the N lines with the most evidence')
    ap.add_argument('--cols', type=int, default=2)
    ap.add_argument('--rows', type=int, default=4)
    ap.add_argument('--quiet', action='store_true')
    ap.add_argument('--hiss', action='store_true', help='list the words ticked on the vowel after their /s sh f th ch j/')
    ap.add_argument('--repeats', action='store_true', help='list repeated lines\' words off their group\'s spacing')
    ap.add_argument('--twins', action='store_true', help='print every repeated line group and each repeat\'s shift')
    ap.add_argument('--refine', default=None, help='a corrections JSON: snap each time read off a sheet to the rise beside it, in place')
    ap.add_argument('--apply', default=None, help='a JSON of corrections ({"lines": [anchor rows], "notes": [...]}): anchors.json + both timing copies')
    ap.add_argument('--record', default=None, help='with --apply: the markdown record to write')
    ap.add_argument('--note', default=None, help='with --record: the audit numbers line')
    args = ap.parse_args()
    if args.apply:
        sd = resolve_song_dir(args.song)
        apply(args.song, sd, json.loads(Path(args.apply).read_text()), Path(args.record) if args.record else None, args.note)
        return

    sd = resolve_song_dir(args.song)
    timing = json.loads(Path(args.timing or sd / 'timing.json').read_text())
    stem = find_stem(sd, args.stem, None)
    fx = Feats(stem)
    if args.refine:
        refine(Path(args.refine), timing, fx)
        return
    rows = [r for r in audit(timing, fx) if args.t0 <= r['t0'] <= args.t1]
    if args.json:
        Path(args.json).write_text(json.dumps(rows, indent=1))
    if not args.quiet:
        print(f'stem: {stem}')
        print(f'{sum(r["strength"] > 0 for r in rows)} of {len(timing["lines"])} lines flagged, {sum(r["strength"] == 0 for r in rows)} more weak')
        for r in sorted(rows, key=lambda r: r['t0']):
            bits = []
            for f in r['flags']:
                if f['kind'] == 'word':
                    bits.append(f"{f['text']} {f['t0']:.2f}->{f['onset']:.2f}({f['dev']:+.2f},{f['method'][0]}{f['conf']:.1f},{f['here']:.0f}/{f['rise']:.0f})")
                elif f['kind'] == 'edge':
                    bits.append(f"EDGE {f['text']} {f['t0']:.2f}->{f['onset']:.2f}({f['dev']:+.2f})")
                elif f['kind'] == 'orphan':
                    bits.append(f"ORPHAN {f['text']} {f['t0']:.2f}->{f['onset']:.2f}({f['dev']:+.2f},{f['per']:.2f}s/syl)")
                elif f['kind'] == 'shift':
                    bits.append(f"SHIFT{f['shift']:+.2f}({f['zero']:.0f}/{f['score']:.0f})")
                elif f['kind'] == 'weak':
                    bits.append(f"weak({f['n']}/{f['of']},{f['methods']})")
                elif f['kind'] == 'twin':
                    bits.append(f"TWIN{f['shift']:+.2f}(n{f['n']},{f['ncc']:.2f})")
                else:
                    bits.append(f"RHYTHM{f['worst']:+.2f}")
            print(f"{r['index']:3d} {r['t0']:7.2f} {r['section']:>7} {r['text'][:34]:34} s{r['strength']} " + ' '.join(bits))
    if args.hiss:
        print('hiss (tick>left edge of its consonant):')
        print('\n'.join(list_hiss(timing, fx)))
    if args.repeats:
        print('repeats (word against its group\'s spacing):')
        print('\n'.join(list_repeats(timing)))
    if args.twins:
        print('twins (line @first tick, shift off the group):')
        for row in TWIN_TABLE:
            print('  ' + row)
    if args.key:
        key = json.loads(Path(args.key).read_text())
        for s in (1, 2, 3, 4):
            print(f'strength>={s}:', json.dumps(score_key(rows, timing, key, s)))
    if args.sheet:
        sel = rows
        if args.top:
            sel = sorted(rows, key=lambda r: (r['strength'], r['worst']), reverse=True)[:args.top]
            sel.sort(key=lambda r: r['t0'])
        if args.lines:
            ids = {int(x) for x in args.lines.split(',')}
            ws = {l['index']: l for l in timing['lines']}
            have = {r['index'] for r in rows}
            sel = [r for r in rows if r['index'] in ids] + [
                dict(index=i, section=ws[i]['section'], text=ws[i]['text'], t0=sung_words(ws[i])[0]['t0'],
                     t1=sung_words(ws[i])[-1]['t1'] or sung_words(ws[i])[-1]['t0'], flags=[]) for i in sorted(ids - have)]
            sel.sort(key=lambda r: r['t0'])
        for p in sheet(sel, timing, fx, Path(args.sheet), cols=args.cols, nrow=args.rows):
            print(p)


if __name__ == '__main__':
    main()
