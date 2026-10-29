#!/usr/bin/env python3
"""How studio feature animation times mouths to sound, measured on official trailers with sound (lipsync-pro.md L0).

    PY=~/.venvs/iabied-align/bin/python     # always with -I; the tool puts tools/align on sys.path itself
    $PY -I tools/toyface/refmouth.py prep <film|all> [--force stem,asr,ctc,align,cuts]
    $PY -I tools/toyface/refmouth.py words <film> [t0 t1]            aligned words, phonemes, cuts and events as text
    $PY -I tools/toyface/refmouth.py shots <film>                    thumbnail sheet of the shots that carry dialogue
    $PY -I tools/toyface/refmouth.py frame <film> <sec|#frame>... [--crop x0,y0,x1,y1] [--scale 0.36]
    $PY -I tools/toyface/refmouth.py sheet <labels.json> [--page k] [--cols 8] [--tile 160]
    $PY -I tools/toyface/refmouth.py stats [labels.json ...] [--json out.json] [--detail]

Films (out/cache/ref/av/<film>.mp4; copyrighted, downloaded with the user's OK: never commit, copy into the repo or
redistribute anything made from them): toystory4 insideout2 luca elemental turningred soul (Pixar), moana2 (Disney),
wildrobot (DreamWorks), httyd2025 (live action: real mouths, reported apart from the animated medians).
Fetched 2026-10-29 with yt-dlp from the studios' official uploads (YouTube ids): the six Pixar ones as
tools/gauntlet/fetch-ref.sh lists them, their sound as `-f bestaudio[ext=m4a]` muxed onto ref/pixar/trailers' video;
moana2 hDZ7y8RP5HE, wildrobot 67vbA5ZJdKQ, httyd2025 22w7z_lT6YM as
`-f "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]" --merge-output-format mp4`. Ask the user before fetching again.
The labels behind docs/research/lipsync-pro.md's L0 table are committed in tools/toyface/refmouth-labels/ (stats takes
their paths); out/cache/ref/work/labels/ is the working copy.

prep (one film at a time; the GPU is shared with renders), all cached in out/cache/ref/work/<film>/:
  vocals.flac   htdemucs vocal stem (tools/align/separate.py), mono 44.1 kHz 24-bit (the float stems are deleted)
  feat.npz      the stem's loudness every 5 ms (16 ms window): db (full band), hi (1-8 kHz), lo (80-900 Hz)
  asr.json      Whisper large-v3-turbo word times on the stem (tools/align/asr.py)
  emis.npy      wav2vec2 LV60K-960h English character CTC log-probs, 20 ms frames (float16)
  align.json    each Whisper phrase force-aligned letter by letter (our CTC Viterbi, '|' between words, a garbage state
                at the ends), CMUdict phonemes (stress 0/1/2) mapped onto the letters by a small letter-to-phoneme DP:
                words[] = {i, w, raw, t0, t1, conf, phrase, func, oov, ph: [{p, t0, t1}]}
  cuts.json     ffmpeg scene scores per frame and the cuts (score >= 0.3)
  meta.json     fps (exact), size

Frame times: frame k is shown from k/fps (its sample instant) to (k+1)/fps. Every lead below is sound time minus
picture time: positive means the picture is early. Frames are reported at 24 fps (41.7 ms).

Sound events (computed from feat.npz around the aligned letters; drawn on the sheets to check them):
  B/P  cl = the closure (the steepest 1-8 kHz drop before the release; none after a silence), rel = the burst (the
       steepest 1-8 kHz rise in the letter's span +-)
  M    cl = the murmur onset (the steepest 1-8 kHz drop; the voice onset after a silence), rel = the release
  vowels: the loudest 5 ms step of the vowel's span (full band)

Labels: one JSON per shot in out/cache/ref/work/labels/<id>.json, written by hand from the sheets:
  {"id": "ts4-woody-a", "film": "toystory4", "who": "Woody", "f0": 1234, "f1": 1301,
   "box": [[frame, cx, cy, w, h], ...],   mouth box keyframes in source pixels (linear in between, held at the ends)
   "open": "000123 3321...",              one character per frame from f0 (spaces ignored): 0 lips together,
                                          1 just parted, 2 small, 3 open, 4 wide; '-' not visible / not judged
   "teeth": "--UUUB...",                  optional, per frame: U upper only, L lower only, B both, N none, '-' unjudged
   "corner": [[frame, "L"|"R"|"0"], ...],  the screen side whose corner leads (pulled up/out) from that frame on
   "words": [i0, i1],                     optional: the global word indices (refmouth words) this character says
   "audio": "clean"|"music",              music under the line: its timings against the sound are left out
   "gain": 3.0,                           optional: brighten a dark shot's crops on the sheet
   "skip": [[fa, fb], ...],               optional frame ranges to ignore (hidden mouth, another voice)
   "moves": {"<word i>": [move_frame, shape_frame]},  optional, after a silence: the first frame the mouth moves and
                                          the first frame its first shape is formed (overrides the automatic ones)
   "notes": "..."}

sheet also writes out/cache/ref/work/auto/<id>.json: per frame the dark gap (px) of the box's middle sixth, a check on
the hand labels (stats prints its rank correlation with them per shot and uses it only where r >= 0.6).

stats prints, over the animated shots and the live-action ones apart: M/B/P closures against the sound, holds and the
frames to close and open; the lead of the first move after a silence; the opening's peak against each stressed vowel's
loudest moment; opening peaks per syllable; stressed vs unstressed and function-word opening; the mouth in pauses;
corner switches; rise and fall frames; teeth. n, median, quartiles, in frames at 24 fps and ms.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'align'))


def _find(rel: str) -> Path:
    # the cache lives in the main checkout's out/cache; a worktree sits at <main>/out/wt-*
    for base in (ROOT / 'out' / 'cache', ROOT.parent / 'cache'):
        if (base / rel).exists():
            return base / rel
    return ROOT / 'out' / 'cache' / rel


CACHE = Path(os.environ['REFMOUTH_CACHE']) if os.environ.get('REFMOUTH_CACHE') else _find('ref')
CMUDICT = _find('cmudict/cmudict.dict')
WORK = CACHE / 'work'
LABELS = WORK / 'labels'
FFMPEG = shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'
FFPROBE = shutil.which('ffprobe') or '/opt/homebrew/bin/ffprobe'
STUDIO = {'toystory4': 'Pixar', 'insideout2': 'Pixar', 'luca': 'Pixar', 'elemental': 'Pixar', 'turningred': 'Pixar',
          'soul': 'Pixar', 'moana2': 'Disney', 'wildrobot': 'DreamWorks', 'httyd2025': 'live action'}
LIVE = {'httyd2025'}
SR = 16000
HOP = 0.005          # feature step (s)
EMF = 0.02           # CTC emission frame (s)
F24 = 1000.0 / 24    # ms per frame at 24 fps
FONT = '/System/Library/Fonts/SFNS.ttf'
MONO = '/System/Library/Fonts/Menlo.ttc'

VOWELS = {'AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW'}
FUNC = set('''a an the of to in on at for with from by as into onto upon about and or but nor if so than that this these
those it its it's i i'm i'll i've i'd me my you you're you'll you've you'd your he he's him his she she's her we we're
we'll we've us our they they're they'll them their there's be is am are was were been being do does did have has had
will would can could shall should may might must just to'''.split())
FILLERS = {'uh', 'um', 'umm', 'hmm', 'huh', 'ah', 'er', 'mm'}
LV_LABELS = ('-', '|', 'E', 'T', 'A', 'O', 'N', 'I', 'H', 'S', 'R', 'D', 'L', 'U', 'M', 'W', 'C', 'F', 'G', 'Y', 'P',
             'B', 'V', 'K', "'", 'X', 'J', 'Q', 'Z')
LV_ID = {c: i for i, c in enumerate(LV_LABELS)}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# ----------------------------------------------------------------------------------------------------------------
# film files

def wdir(film: str) -> Path:
    d = WORK / film
    d.mkdir(parents=True, exist_ok=True)
    return d


def av_path(film: str) -> Path:
    return CACHE / 'av' / f'{film}.mp4'


def meta(film: str) -> dict:
    p = wdir(film) / 'meta.json'
    if p.exists():
        return json.loads(p.read_text())
    out = subprocess.run([FFPROBE, '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                          'stream=width,height,r_frame_rate,nb_frames', '-of', 'json', str(av_path(film))],
                         capture_output=True, text=True, check=True).stdout
    s = json.loads(out)['streams'][0]
    num, den = map(int, s['r_frame_rate'].split('/'))
    m = {'w': s['width'], 'h': s['height'], 'num': num, 'den': den, 'fps': num / den, 'frames': int(s.get('nb_frames') or 0)}
    p.write_text(json.dumps(m))
    return m


_Y16: dict[str, np.ndarray] = {}


def vocals16(film: str) -> np.ndarray:
    if film not in _Y16:
        from common import load_audio
        _Y16[film] = load_audio(wdir(film) / 'vocals.flac', SR)
    return _Y16[film]


def features(y: np.ndarray) -> dict:
    """Band energies every HOP s, centred windows of 16 ms."""
    n_fft, hop = 256, int(HOP * SR)
    ypad = np.pad(y.astype(np.float64), (n_fft // 2, n_fft // 2))
    n = 1 + (len(ypad) - n_fft) // hop
    win = np.hanning(n_fft)
    freqs = np.fft.rfftfreq(n_fft, 1 / SR)
    hi_m = (freqs >= 1000) & (freqs < 8000)
    lo_m = (freqs >= 80) & (freqs < 900)
    db, hi, lo = (np.empty(n, np.float32) for _ in range(3))
    for a in range(0, n, 4096):
        b = min(n, a + 4096)
        fr = np.lib.stride_tricks.sliding_window_view(ypad, n_fft)[a * hop:(b - 1) * hop + 1:hop]
        sp = np.abs(np.fft.rfft(fr * win, axis=1)) ** 2
        db[a:b] = 10 * np.log10(sp.sum(1) + 1e-10)
        hi[a:b] = 10 * np.log10(sp[:, hi_m].sum(1) + 1e-10)
        lo[a:b] = 10 * np.log10(sp[:, lo_m].sum(1) + 1e-10)
    return {'db': db, 'hi': hi, 'lo': lo}


_FEAT: dict[str, dict] = {}


def feat(film: str) -> dict:
    if film not in _FEAT:
        z = np.load(wdir(film) / 'feat.npz')
        _FEAT[film] = {k: z[k] for k in z.files}
    return _FEAT[film]


def load_align(film: str) -> dict:
    return json.loads((wdir(film) / 'align.json').read_text())


def load_cuts(film: str) -> dict:
    """cuts.json with the cuts recomputed from the scores: a score >= 0.3, or an isolated spike >= 0.09 that is at
    least 3x every other score within 3 frames (cuts between shots of one palette score low)."""
    cu = json.loads((wdir(film) / 'cuts.json').read_text())
    s = cu['scores']
    out = []
    for k in range(1, len(s)):
        nb = [s[j] for j in range(max(0, k - 3), min(len(s), k + 4)) if j != k]
        if s[k] >= 0.3 or s[k] >= 0.09 and s[k] >= 3 * max(nb + [0.0]):
            if not out or k - out[-1] > 2:
                out.append(k)
    cu['cuts'] = out
    return cu


# ----------------------------------------------------------------------------------------------------------------
# prep

def lv60k_emissions(y16: np.ndarray, chunk: float = 20.0, ctx: float = 1.5) -> np.ndarray:
    import torch
    from torchaudio.pipelines import WAV2VEC2_ASR_LARGE_LV60K_960H as BUNDLE

    from common import pick_device
    dev = pick_device('auto')
    model = BUNDLE.get_model().to(dev).eval()
    n_frames = int(math.ceil(len(y16) / SR / EMF))
    out = np.full((n_frames, len(LV_LABELS)), -30.0, np.float32)
    out[:, 0] = 0.0
    dur = len(y16) / SR
    pos = 0.0
    while pos < dur:
        a, b = max(0.0, pos - ctx), min(dur, pos + chunk + ctx)
        x = torch.from_numpy(y16[int(a * SR):int(b * SR)].astype(np.float32).copy())[None]
        with torch.inference_mode():
            try:
                em, _ = model(x.to(dev))
            except Exception as e:  # an MPS op gap: CPU
                log(f'  lv60k on {dev} failed ({type(e).__name__}); CPU')
                dev = torch.device('cpu')
                model = model.to(dev)
                em, _ = model(x)
            em = torch.log_softmax(em.float(), dim=-1)[0].cpu().numpy()
        g0, lo = int(round(a / EMF)), int(round(pos / EMF))
        hi = min(n_frames, int(round(min(dur, pos + chunk) / EMF)))
        j0, j1 = lo - g0, min(hi - g0, len(em))
        if j1 > j0:
            out[lo:lo + (j1 - j0)] = em[j0:j1]
        pos += chunk
    return out


def ctc_viterbi(lp: np.ndarray, toks: list[int], garbage: float = -4.0):
    """CTC forced alignment of `toks` in lp (T, C) log-probs, blank 0. States: G0, (blank, token) x K, blank, G1, where
    G0/G1 are garbage states (constant log-prob) that absorb the window's ends. Returns per token [first, last] frame
    on its own state, or None if it does not fit."""
    T, K = lp.shape[0], len(toks)
    S = 2 * K + 3
    E = np.empty((T, S), np.float64)
    E[:, 0] = garbage
    E[:, S - 1] = garbage
    for j in range(K + 1):
        E[:, 1 + 2 * j] = lp[:, 0]
    for j, tk in enumerate(toks):
        E[:, 2 + 2 * j] = lp[:, tk]
    skip = np.zeros(S, bool)
    for j in range(K):
        skip[2 + 2 * j] = j == 0 or toks[j] != toks[j - 1]
    skip[S - 1] = True
    NEG = -1e30
    D = np.full(S, NEG)
    D[:3] = E[0, :3]
    BP = np.zeros((T, S), np.int8)
    ar = np.arange(S)
    for t in range(1, T):
        adv = np.concatenate(([NEG], D[:-1]))
        skp = np.concatenate(([NEG, NEG], D[:-2]))
        skp[~skip] = NEG
        st = np.stack([D, adv, skp])
        arg = st.argmax(0)
        D = st[arg, ar] + E[t]
        BP[t] = arg
    s = max((S - 1, S - 2, S - 3), key=lambda k: D[k])
    if D[s] < NEG / 2:
        return None
    path = np.empty(T, np.int64)
    for t in range(T - 1, -1, -1):
        path[t] = s
        s -= int(BP[t, s])
    spans: list = [None] * K
    for t in range(T):
        st = int(path[t])
        if 2 <= st <= S - 3 and st % 2 == 0:
            j = (st - 2) // 2
            if spans[j] is None:
                spans[j] = [t, t]
            else:
                spans[j][1] = t
    return spans


_CMU: dict[str, list[str]] | None = None


def cmu() -> dict[str, list[str]]:
    global _CMU
    if _CMU is None:
        _CMU = {}
        for line in CMUDICT.read_text(encoding='latin-1').splitlines():
            line = line.split('#')[0].strip()
            if not line:
                continue
            w, *ph = line.split()
            if '(' in w:  # variants: keep the first
                continue
            _CMU[w] = ph
    return _CMU


CONS = {'B': 'b bb', 'P': 'p pp', 'M': 'm mm', 'F': 'f ff ph gh', 'V': 'v f vv', 'TH': 'th', 'DH': 'th',
        'S': 's ss c sc ce z x', 'Z': 'z s zz ss x', 'SH': 'sh ti ci s ch ss si sci ce', 'ZH': 's si g z ge ti',
        'CH': 'ch tch t c ti', 'JH': 'j g dg dge ge gg d di', 'K': 'k c ck ch q cc kk x qu', 'G': 'g gg gh gu x',
        'NG': 'ng n', 'N': 'n nn kn gn ne pn', 'L': 'l ll le', 'R': 'r rr wr rh re', 'W': 'w wh u o',
        'Y': 'y i j e', 'HH': 'h wh j', 'T': 't tt ed d th pt bt', 'D': 'd dd ed ld'}
CONS = {k: set(v.split()) for k, v in CONS.items()}
ER_L = {'r', 'er', 'ir', 'ur', 'or', 'ar', 're', 'yr', 'ear', 'our', 'eur', 'err', 'urr', 'irr', 'ere'}
ONE_TWO = {('x', 'K', 'S'), ('x', 'G', 'Z'), ('x', 'K', 'SH'), ('u', 'Y', 'UW'), ('u', 'Y', 'UH'), ('u', 'Y', 'AH'),
           ('u', 'Y', 'ER'), ('o', 'W', 'AH'), ('i', 'Y', 'AH'), ('e', 'Y', 'UW')}


def _cost(lt: str, ph: tuple) -> float:
    """Cost of letters lt (0-3) sounding as phonemes ph (0-2, stress stripped)."""
    if not ph:
        if len(lt) != 1:
            return 9.0
        return {'e': 0.5, "'": 0.0, 'h': 0.7}.get(lt, 1.2 if lt in 'gkwbtluaiopndsc' else 2.0)
    if not lt:
        return 4.0
    if len(ph) == 2:
        return 0.3 if len(lt) == 1 and (lt, *ph) in ONE_TWO else 9.0
    p = ph[0]
    if p == 'ER' and lt in ER_L:
        return 0.0
    if p in VOWELS:
        if all(c in 'aeiouy' for c in lt):
            return 0.1 * (len(lt) - 1)
        if len(lt) >= 2 and lt[0] in 'aeiouy' and all(c in 'aeiouywhr' for c in lt[1:]) and lt[-1] != 'r' or lt in ('igh', 'augh', 'ough', 'eigh'):
            return 0.2
        return 9.0 if len(lt) > 1 else 3.0
    opts = CONS.get(p, set())
    if lt in opts:
        return 0.0 if len(lt) == 1 else 0.1
    if len(lt) == 2 and lt[0] == lt[1] and lt[0] in opts:
        return 0.1
    return 9.0 if len(lt) > 1 else (1.5 if lt not in 'aeiouy' else 3.0)


def l2p(word: str, phones: list[str]) -> list[tuple[int, int, list[int]]]:
    """Align letters to phonemes. Returns groups (letter_start, letter_end, [phone indices]) in order; silent letters
    get an empty phone list."""
    L, P = len(word), len(phones)
    base = [re.sub(r'\d', '', p) for p in phones]
    INF = 1e18
    C = np.full((L + 1, P + 1), INF)
    B: dict = {}
    C[0, 0] = 0
    for i in range(L + 1):
        for j in range(P + 1):
            if C[i, j] >= INF:
                continue
            for dl in range(0, 4):
                for dp in range(0, 3):
                    if dl == 0 and dp == 0 or i + dl > L or j + dp > P or (dl == 0 and dp > 1):
                        continue
                    c = C[i, j] + _cost(word[i:i + dl], tuple(base[j:j + dp]))
                    if c < C[i + dl, j + dp]:
                        C[i + dl, j + dp] = c
                        B[(i + dl, j + dp)] = (i, j)
    groups = []
    i, j = L, P
    while (i, j) != (0, 0):
        pi, pj = B[(i, j)]
        groups.append((pi, i, list(range(pj, j))))
        i, j = pi, pj
    return groups[::-1]


def guess_phones(word: str) -> list[str]:
    """Out-of-dictionary fallback: letters to rough phonemes, first vowel group stressed."""
    out, first = [], True
    w = word.replace("'", '')
    i = 0
    simple = {'b': 'B', 'p': 'P', 'm': 'M', 'f': 'F', 'v': 'V', 's': 'S', 'z': 'Z', 't': 'T', 'd': 'D', 'k': 'K',
              'c': 'K', 'g': 'G', 'n': 'N', 'l': 'L', 'r': 'R', 'w': 'W', 'h': 'HH', 'j': 'JH', 'q': 'K', 'x': 'K'}
    while i < len(w):
        if w[i] in 'aeiouy' and not (w[i] == 'y' and i == 0):
            j = i
            while j < len(w) and w[j] in 'aeiouy':
                j += 1
            if not (j == len(w) and w[i:j] == 'e' and out):
                out.append('AH1' if first else 'AH0')
                first = False
            i = j
        else:
            two = w[i:i + 2]
            if two in ('th', 'sh', 'ch', 'ph', 'ng'):
                out.append({'th': 'TH', 'sh': 'SH', 'ch': 'CH', 'ph': 'F', 'ng': 'NG'}[two])
                i += 2
                continue
            if w[i] == 'y':
                out.append('Y')
            elif w[i] in simple and not (out and out[-1] == simple[w[i]]):
                out.append(simple[w[i]])
            i += 1
    return out or ['AH1']


def align_words(asr_words: list[dict], em: np.ndarray) -> dict:
    flat = []
    for w in asr_words:
        norms = [n for n in w['norm'] if re.sub(r"[^a-z]", '', n)]
        if not norms:
            continue
        d = (w['t1'] - w['t0']) / len(norms)
        for k, n in enumerate(norms):
            flat.append({'w': n, 'raw': w['text'] if k == len(norms) - 1 else n, 'wt0': w['t0'] + k * d,
                         'wt1': w['t0'] + (k + 1) * d, 'seg': w['seg']})
    phrases: list[list[int]] = []
    for i, w in enumerate(flat):
        if phrases and w['seg'] == flat[i - 1]['seg'] and w['wt0'] - flat[i - 1]['wt1'] < 0.5:
            phrases[-1].append(i)
        else:
            phrases.append([i])
    dic = cmu()
    words = []
    for pi, idx in enumerate(phrases):
        ws = [flat[i] for i in idx]
        lo, hi = ws[0]['wt0'] - 0.4, ws[-1]['wt1'] + 0.4
        if pi > 0:
            lo = max(lo, (flat[phrases[pi - 1][-1]]['wt1'] + ws[0]['wt0']) / 2)
        if pi + 1 < len(phrases):
            hi = min(hi, (ws[-1]['wt1'] + flat[phrases[pi + 1][0]]['wt0']) / 2)
        toks, owner = [], []
        for k, w in enumerate(ws):
            if k:
                toks.append(LV_ID['|'])
                owner.append(None)
            for ci, ch in enumerate(w['w'].upper()):
                if ch in LV_ID:
                    toks.append(LV_ID[ch])
                    owner.append((k, ci))
        f0 = max(0, int(lo / EMF))
        f1 = min(len(em), int(math.ceil(hi / EMF)))
        need = len(toks) * 2 + 4
        if f1 - f0 < need:
            f0, f1 = max(0, f0 - (need - (f1 - f0)) // 2 - 2), min(len(em), f1 + (need - (f1 - f0)) // 2 + 2)
        spans = ctc_viterbi(em[f0:f1], toks)
        if spans is None:
            log(f'  align: phrase {pi} did not fit ({" ".join(w["w"] for w in ws)})')
            continue
        starts = {}
        cores = {}
        probs: dict[int, list[float]] = {}
        for tk, (a, b), own in zip(toks, spans, owner):
            if own is None:
                continue
            starts[own] = (f0 + a) * EMF + 0.01
            cores[own] = (f0 + b + 1) * EMF + 0.01
            probs.setdefault(own[0], []).append(float(np.mean(np.exp(em[f0 + a:f0 + b + 1, tk]))))
        for k, w in enumerate(ws):
            n = len(w['w'])
            cs = [starts.get((k, ci)) for ci in range(n)]
            ce = [cores.get((k, ci)) for ci in range(n)]
            if any(c is None for c in cs):
                continue
            nxt = starts.get((k + 1, 0), 1e9)
            letters = []
            for ci in range(n):
                end = cs[ci + 1] if ci + 1 < n else min(ce[ci] + 0.04, nxt)
                letters.append([cs[ci], max(end, cs[ci] + 0.01)])
            pron = dic.get(w['w'])
            oov = pron is None
            if oov:
                pron = guess_phones(w['w'])
            groups = l2p(w['w'], pron)
            ph_t: dict[int, list[float]] = {}
            pend = None  # silent letters before the first sounding one
            last = None
            for a, b, pis in groups:
                if b > a:
                    ta, tb = letters[a][0], letters[b - 1][1]
                else:  # a phoneme with no letter of its own: share its neighbour's time
                    ta, tb = letters[min(max(a - 1, 0), n - 1)]
                if not pis:
                    if last is None:
                        pend = ta if pend is None else pend
                    else:
                        ph_t[last][1] = max(ph_t[last][1], tb)
                    continue
                for m, p in enumerate(pis):  # one letter, two phonemes: split its time
                    u0, u1 = ta + (tb - ta) * m / len(pis), ta + (tb - ta) * (m + 1) / len(pis)
                    if pend is not None:
                        u0, pend = pend, None
                    ph_t[p] = [u0, u1]
                    last = p
            ph = [{'p': pron[p], 't0': round(ph_t[p][0], 3), 't1': round(ph_t[p][1], 3)} for p in sorted(ph_t)]
            words.append({'i': len(words), 'w': w['w'], 'raw': w['raw'], 't0': round(letters[0][0], 3),
                          't1': round(letters[-1][1], 3), 'conf': round(float(np.mean(probs.get(k, [0]))), 3),
                          'phrase': pi, 'func': w['w'] in FUNC, 'oov': oov, 'ph': ph})
    return {'words': words}


def detect_cuts(film: str) -> dict:
    W = wdir(film)
    m = meta(film)
    tmp = W / 'scores.txt'
    vf = f"scale=320:-2,select='gte(scene\\,0)',metadata=print:key=lavfi.scene_score:file={tmp}"
    subprocess.run([FFMPEG, '-nostdin', '-hide_banner', '-loglevel', 'error', '-i', str(av_path(film)), '-vf', vf,
                    '-an', '-f', 'null', '-'], check=True)
    scores = {}
    cur = None
    for line in tmp.read_text().splitlines():
        mm = re.search(r'pts_time:([0-9.]+)', line)
        if mm:
            cur = int(round(float(mm.group(1)) * m['fps']))
            continue
        mm = re.search(r'scene_score=([0-9.]+)', line)
        if mm and cur is not None:
            scores[cur] = float(mm.group(1))
    tmp.unlink()
    n = max(scores) + 1 if scores else 0
    arr = [round(scores.get(k, 0.0), 3) for k in range(n)]
    cuts = [k for k in range(1, n) if arr[k] >= 0.3]
    return {'scores': arr, 'cuts': cuts}


def prep(film: str, force: set[str]):
    W = wdir(film)
    m = meta(film)
    log(f'[{film}] {m["w"]}x{m["h"]} {m["fps"]:.3f} fps')
    voc = W / 'vocals.flac'
    if 'stem' in force or not voc.exists():
        import soundfile as sf

        from separate import separate
        paths = separate(av_path(film), W / 'stems', log=log)
        y, sr = sf.read(str(paths['vocals']), dtype='float32')
        sf.write(str(voc), y.mean(axis=1) if y.ndim == 2 else y, sr, subtype='PCM_24')
        shutil.rmtree(W / 'stems')
        for k in ('feat', 'asr', 'ctc', 'align'):
            force.add(k)
    y16 = vocals16(film)
    if 'feat' in force or not (W / 'feat.npz').exists():
        np.savez_compressed(W / 'feat.npz', **features(y16))
    asr_p = W / 'asr.json'
    if 'asr' in force and asr_p.exists():
        asr_p.unlink()
        force.add('align')
    from asr import transcribe_words
    words = transcribe_words(y16, 'openai/whisper-large-v3-turbo', 'auto', is_stem=True, cache=asr_p, log=log)
    em_p = W / 'emis.npy'
    if 'ctc' in force or not em_p.exists():
        np.save(em_p, lv60k_emissions(y16).astype(np.float16))
        force.add('align')
    al_p = W / 'align.json'
    if 'align' in force or not al_p.exists():
        al = align_words(words, np.load(em_p).astype(np.float32))
        al_p.write_text(json.dumps(al, separators=(',', ':')))
        log(f'  align: {len(al["words"])} words')
    cu_p = W / 'cuts.json'
    if 'cuts' in force or not cu_p.exists():
        cu = detect_cuts(film)
        cu_p.write_text(json.dumps(cu, separators=(',', ':')))
        log(f'  cuts: {len(cu["cuts"])}')


# ----------------------------------------------------------------------------------------------------------------
# sound events

def _idx(t: float) -> int:
    return int(round(t / HOP))


def speech_ref(film: str) -> float:
    """The film's speech level: 90th percentile of the stem's dB inside aligned words."""
    F = feat(film)
    A = load_align(film)
    vals = [F['db'][_idx(w['t0']):_idx(w['t1'])] for w in A['words']]
    vals = [v for v in vals if len(v)]
    return float(np.percentile(np.concatenate(vals), 90)) if vals else -20.0


def _smooth(x: np.ndarray, k: int = 3) -> np.ndarray:
    return np.convolve(x, np.ones(k) / k, mode='same')


def _deriv(x: np.ndarray, lag: int = 4) -> np.ndarray:
    """x[t + lag/2] - x[t - lag/2] (dB change over lag*HOP s), centred."""
    d = np.zeros_like(x)
    h = lag // 2
    d[h:len(x) - h] = x[2 * h:] - x[:len(x) - 2 * h]
    return d


def silence_before(film: str, t: float, thr: float) -> float:
    """How long the stem was quiet (below thr dB) before t, s (up to 2 s)."""
    db = _smooth(feat(film)['db'], 5)
    k = _idx(t) - 1
    n = 0
    while k >= 0 and db[k] < thr and n < 400:
        k -= 1
        n += 1
    return n * HOP


def voice_onset(film: str, w: dict, thr: float) -> float:
    """The first time the stem rises above thr dB near a word's start."""
    db = _smooth(feat(film)['db'], 3)
    a, b = _idx(w['t0'] - 0.15), _idx(w['t0'] + 0.15)
    for k in range(max(1, a), b):
        if db[k] >= thr and db[k - 1] < thr:
            return k * HOP
    return w['t0']


def quiet_run(film: str, t: float, thr: float) -> tuple[float, float]:
    """The last run of the stem below thr dB that ends within [t - 0.12, t + 0.06]: (its length, its end), or (0, t)."""
    db = _smooth(feat(film)['db'], 5)
    a, b = _idx(t - 0.12), _idx(t + 0.06)
    end = None
    for k in range(b, a - 1, -1):
        if 0 < k < len(db) and db[k - 1] < thr <= db[k]:
            end = k
            break
    if end is None:
        return 0.0, t
    k = end - 1
    while k > 0 and db[k] < thr and end - k < 400:
        k -= 1
    return (end - 1 - k) * HOP, end * HOP


def _steep(x: np.ndarray, t0: float, t1: float, sign: int, min_db: float) -> float | None:
    a, b = _idx(t0), _idx(t1)
    if b <= a:
        return None
    k = a + int(np.argmax(sign * x[a:b]))
    return k * HOP if sign * x[k] >= min_db else None


def word_events(film: str, words: list[dict], thr: float) -> list[dict]:
    """Vowel loudness peaks, then bilabial closures and releases (a cluster such as the m-p of "important" is one
    closure), searched between the neighbouring vowels' peaks, for these words (in order)."""
    F = feat(film)
    hi = _smooth(F['hi'], 3)
    dhi = _deriv(hi, 4)
    db = _smooth(F['db'], 3)
    ev = []
    allph = [(wi, pj, p) for wi, w in enumerate(words) for pj, p in enumerate(w['ph'])]
    base_of = [re.sub(r'\d', '', p['p']) for _, _, p in allph]
    loud_at = {}
    for n, (wi, pj, p) in enumerate(allph):
        if base_of[n] not in VOWELS:
            continue
        w = words[wi]
        stress = int(p['p'][-1]) if p['p'][-1].isdigit() else 0
        a, b = _idx(p['t0'] - 0.02), _idx(p['t1'] + 0.02)
        loud = (a + int(np.argmax(db[a:b]))) * HOP if b > a else (p['t0'] + p['t1']) / 2
        loud_at[n] = loud
        cls = 'F' if w['func'] else ('S' if stress == 1 else ('U' if stress == 0 else '2'))
        q = pj   # the syllable's onset: the consonants before the vowel, inside the word
        while q > 0 and re.sub(r'\d', '', w['ph'][q - 1]['p']) not in VOWELS:
            q -= 1
        ev.append({'kind': 'vow', 'p': p['p'], 'w': w['i'], 'word': w['w'], 'ph': pj, 't0': p['t0'], 't1': p['t1'],
                   'on': w['ph'][q]['t0'], 'loud': loud, 'cls': cls, 'db': float(db[_idx(loud)])})
    n = 0
    while n < len(allph):
        wi, pj, p = allph[n]
        base = base_of[n]
        if base not in ('B', 'P', 'M'):
            n += 1
            continue
        w = words[wi]
        m = n
        while m + 1 < len(allph) and base_of[m + 1] in ('B', 'P', 'M') and allph[m + 1][2]['t0'] - allph[m][2]['t1'] < 0.1:
            m += 1
        last, lbase = allph[m][2], base_of[m]
        pv = [loud_at[k] for k in loud_at if k < n and loud_at[k] > p['t0'] - 0.5]
        nv = [loud_at[k] for k in loud_at if k > m and loud_at[k] < last['t1'] + 0.5]
        lo_b = max(pv) + 0.02 if pv else p['t0'] - 0.15
        hi_b = min(nv) - 0.01 if nv else last['t1'] + 0.15
        prev_end = allph[n - 1][2]['t1'] if n > 0 else p['t0'] - 1
        qlen, qend = quiet_run(film, p['t0'], thr)
        after_sil = qlen >= 0.15 and (not pv or max(pv) < qend - 0.02) or p['t0'] - prev_end > 0.2
        # the lips-closed signature: the 1-8 kHz band 10 dB under the neighbouring vowels' (a murmur, a voice bar or
        # the silence of a stop); the run of it that best overlaps the aligned letters is the closure
        refs = [hi[_idx(t)] for t in (pv[-1:] if pv else []) + nv[:1]]
        ref = min(refs) if refs else float(np.max(hi[_idx(p['t0'] - 0.2):_idx(last['t1'] + 0.2)]))
        a, b = _idx(lo_b - (0.25 if not pv else 0.0)), _idx(hi_b)
        mask = hi[a:b] < ref - 10
        best, cl, rel = None, None, None
        k = 0
        while k < len(mask):
            if not mask[k]:
                k += 1
                continue
            j = k
            while j < len(mask) and mask[j]:
                j += 1
            r0, r1 = (a + k) * HOP, (a + j) * HOP
            ov = min(r1, last['t1'] + 0.03) - max(r0, p['t0'] - 0.03)
            gap = max(0.0, max(r0, p['t0'] - 0.03) - min(r1, last['t1'] + 0.03))
            score = ov if ov > 0 else -gap
            if score > -0.08 and (best is None or score > best[0]):
                best = (score, r0, r1)
            k = j
        if best is not None:
            _, r0, r1 = best
            silent_start = after_sil and (qend - qlen - 0.02 <= r0 <= qend + 0.02 or r0 < qend)
            if silent_start:
                cl = voice_onset(film, {'t0': qend}, thr) if base == 'M' else None
            else:
                cl = r0
            rel = r1 if r1 < last['t1'] + 0.12 and nv else None
            if rel is not None and lbase in ('B', 'P'):
                k2 = _steep(dhi, rel - 0.02, rel + 0.02, +1, 0.0)
                rel = k2 if k2 is not None else rel
        if best is None:   # no clear dip: the old cues (steepest falls and rises)
            if base == 'M':
                cl = qend if after_sil else _steep(dhi, max(lo_b, p['t0'] - 0.10), p['t0'] + 0.06, -1, 3.0)
            if lbase in ('B', 'P'):
                rel = _steep(dhi, max(lo_b, last['t0'] - 0.06), max(hi_b, last['t0'] + 0.02), +1, 5.0)
            elif nv:
                st = (cl if cl is not None else p['t0']) + 0.03
                rel = _steep(dhi, st, min(hi_b, st + 0.3), +1, 3.0)
            if base in ('B', 'P') and not after_sil:
                end = rel if rel is not None else last['t1']
                cl = _steep(dhi, max(lo_b, end - 0.30), end - 0.03, -1, 4.0)
        if after_sil and base in ('B', 'P') and rel is None:
            rel = qend   # after a silence the burst is the voice onset
        ev.append({'kind': 'bil', 'p': base if m == n else base + lbase, 'w': w['i'], 'word': w['w'], 'ph': pj,
                   't0': p['t0'], 't1': last['t1'], 'cl': cl, 'rel': rel, 'after_sil': bool(after_sil),
                   'sil': round(qlen, 3), 'final': allph[m][1] == len(words[allph[m][0]]['ph']) - 1,
                   'before_pause': not nv})
        n = m + 1
    ev.sort(key=lambda e: (e['t0'], e['kind']))
    return ev


# ----------------------------------------------------------------------------------------------------------------
# frames

def read_frames(film: str, fa: int, fb: int) -> dict[int, np.ndarray]:
    """Full-size RGB frames fa..fb (inclusive), keyed by frame index (from each frame's pts)."""
    m = meta(film)
    fps, W, H = m['fps'], m['w'], m['h']
    ta, tb = fa / fps, fb / fps
    ss = max(0.0, ta - 2.0)
    eps = 0.3 / fps
    vf = f"select='between(t\\,{ta - eps:.6f}\\,{tb + eps:.6f})',showinfo"
    p = subprocess.run([FFMPEG, '-nostdin', '-hide_banner', '-loglevel', 'info', '-ss', f'{ss:.6f}', '-copyts', '-i',
                        str(av_path(film)), '-an', '-vf', vf, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt',
                        'rgb24', '-'], capture_output=True)
    pts = [float(x) for x in re.findall(r'pts_time:\s*([0-9.]+)', p.stderr.decode(errors='replace'))]
    size = W * H * 3
    n = len(p.stdout) // size
    out = {}
    for i in range(min(n, len(pts))):
        out[int(round(pts[i] * fps))] = np.frombuffer(p.stdout, np.uint8, size, i * size).reshape(H, W, 3)
    return out


def grab(film: str, frames: list[int], width: int) -> dict[int, np.ndarray]:
    """Small frames by exact index, one decoding pass."""
    m = meta(film)
    h = int(round(width * m['h'] / m['w'] / 2)) * 2
    want = sorted(set(frames))
    sel = '+'.join(f'eq(n\\,{k})' for k in want)
    p = subprocess.run([FFMPEG, '-nostdin', '-hide_banner', '-loglevel', 'error', '-i', str(av_path(film)), '-an',
                        '-vf', f"select='{sel}',scale={width}:{h}", '-fps_mode', 'passthrough', '-f', 'rawvideo',
                        '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True)
    size = width * h * 3
    n = len(p.stdout) // size
    return {want[i]: np.frombuffer(p.stdout, np.uint8, size, i * size).reshape(h, width, 3) for i in range(min(n, len(want)))}


def _font(size: int, mono: bool = False):
    from PIL import ImageFont
    return ImageFont.truetype(MONO if mono else FONT, size)


# ----------------------------------------------------------------------------------------------------------------
# words / shots / frame

def cmd_words(film: str, t0: float | None, t1: float | None):
    A = load_align(film)
    m = meta(film)
    cuts = load_cuts(film)['cuts'] if (wdir(film) / 'cuts.json').exists() else []
    thr = speech_ref(film) - 30
    ev = {(e['w'], e['ph']): e for e in word_events(film, A['words'], thr)}
    ci = 0
    last_phrase = None
    for w in A['words']:
        if t0 is not None and w['t1'] < t0 or t1 is not None and w['t0'] > t1:
            continue
        while ci < len(cuts) and cuts[ci] / m['fps'] <= w['t0']:
            if t0 is None or cuts[ci] / m['fps'] >= t0 - 1:
                print(f'   ---- cut at #{cuts[ci]} {cuts[ci] / m["fps"]:.3f}s')
            ci += 1
        if w['phrase'] != last_phrase:
            print(f'  [phrase {w["phrase"]}]')
            last_phrase = w['phrase']
        phs = []
        for pj, p in enumerate(w['ph']):
            e = ev.get((w['i'], pj))
            extra = ''
            if e and e['kind'] == 'bil':
                extra = f'(cl {e["cl"]:.3f})' if e['cl'] is not None else '(cl -)'
                extra += f'(rel {e["rel"]:.3f})' if e['rel'] is not None else '(rel -)'
                if e['after_sil']:
                    extra += '(after silence)'
            elif e and e['kind'] == 'vow':
                extra = f'(loud {e["loud"]:.3f} {e["cls"]})'
            phs.append(f'{p["p"]}@{p["t0"]:.3f}{extra}')
        print(f'{w["i"]:4d} {w["t0"]:8.3f}-{w["t1"]:.3f} #{int(w["t0"] * m["fps"])}-{int(w["t1"] * m["fps"])} '
              f'{w["raw"]!s:14} conf {w["conf"]:.2f}{" func" if w["func"] else ""}{" OOV" if w["oov"] else ""}  '
              + ' '.join(phs))


def shots_of(film: str) -> list[dict]:
    m = meta(film)
    cu = load_cuts(film)
    bounds = [0] + cu['cuts'] + [len(cu['scores'])]
    A = load_align(film)
    out = []
    for a, b in zip(bounds, bounds[1:]):
        ws = [w for w in A['words'] if a <= (w['t0'] + w['t1']) / 2 * m['fps'] < b]
        if ws:
            out.append({'f0': a, 'f1': b - 1, 'words': ws})
    return out


def cmd_shots(film: str, width: int = 172, cols: int = 8):
    from PIL import Image, ImageDraw
    m = meta(film)
    sh = shots_of(film)
    mids = [int(round((s['words'][0]['t0'] + s['words'][-1]['t1']) / 2 * m['fps'])) for s in sh]
    mids = [min(max(k, s['f0']), s['f1']) for k, s in zip(mids, sh)]
    th = grab(film, mids, width)
    h = next(iter(th.values())).shape[0] if th else 100
    rows = math.ceil(len(sh) / cols)
    cell_h = h + 44
    img = Image.new('RGB', (cols * (width + 6) + 6, rows * cell_h + 30), (24, 24, 24))
    d = ImageDraw.Draw(img)
    f = _font(11)
    d.text((6, 6), f'{film}: {len(sh)} shots with words (thumb = middle of the words)', fill=(230, 230, 230), font=_font(14))
    for n, (s, k) in enumerate(zip(sh, mids)):
        x, y = 6 + (n % cols) * (width + 6), 30 + (n // cols) * cell_h
        if k in th:
            img.paste(Image.fromarray(th[k]), (x, y))
        txt = ' '.join(w['raw'] for w in s['words'])
        d.text((x, y + h + 1), f'S{n} #{s["f0"]}-{s["f1"]} {s["f0"] / m["fps"]:.1f}-{(s["f1"] + 1) / m["fps"]:.1f}s',
               fill=(255, 220, 120), font=f)
        d.text((x, y + h + 14), txt[:30], fill=(220, 220, 220), font=f)
        d.text((x, y + h + 27), txt[30:60], fill=(220, 220, 220), font=f)
    out = wdir(film) / 'shots.png'
    img.save(out)
    print(out)
    for n, s in enumerate(sh):
        print(f'S{n:<3d} #{s["f0"]}-{s["f1"]} {s["f0"] / m["fps"]:.2f}-{(s["f1"] + 1) / m["fps"]:.2f}s  '
              f'w{s["words"][0]["i"]}-{s["words"][-1]["i"]}  ' + ' '.join(w['raw'] for w in s['words']))


def cmd_frame(film: str, specs: list[str], scale: float, crop: str | None):
    from PIL import Image, ImageDraw
    m = meta(film)
    ks = [int(s[1:]) if s.startswith('#') else int(round(float(s) * m['fps'])) for s in specs]
    tiles = []
    f = _font(12)
    for k in ks:
        fr = read_frames(film, k, k).get(k)
        if fr is None:
            continue
        im = Image.fromarray(fr)
        x0, y0, x1, y1 = (0, 0, m['w'], m['h'])
        if crop:
            x0, y0, x1, y1 = map(int, crop.split(','))
            im = im.crop((x0, y0, x1, y1))
        W2, H2 = int(im.width * scale), int(im.height * scale)
        im = im.resize((W2, H2), Image.LANCZOS)
        ov = Image.new('RGBA', im.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        span = x1 - x0
        step = 200 if span / scale > 0 and span * scale < 900 and span > 1200 else (100 if span > 600 else (50 if span > 250 else 20))
        for gx in range((x0 // step + 1) * step, x1, step):
            X = (gx - x0) * scale
            d.line([(X, 0), (X, H2)], fill=(0, 255, 255, 70), width=1)
            d.text((X + 2, 2), str(gx), fill=(255, 255, 0, 255), font=f)
        for gy in range((y0 // step + 1) * step, y1, step):
            Y = (gy - y0) * scale
            d.line([(0, Y), (W2, Y)], fill=(0, 255, 255, 70), width=1)
            d.text((2, Y + 1), str(gy), fill=(255, 255, 0, 255), font=f)
        im = Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB')
        d = ImageDraw.Draw(im)
        d.text((W2 - 140, H2 - 16), f'#{k} {k / m["fps"]:.3f}s', fill=(255, 80, 80), font=f)
        tiles.append(im)
    W = max(t.width for t in tiles)
    out = Image.new('RGB', (W, sum(t.height + 4 for t in tiles)), (0, 0, 0))
    y = 0
    for t in tiles:
        out.paste(t, (0, y))
        y += t.height + 4
    p = wdir(film) / f'frame-{"-".join(str(k) for k in ks)}.png'
    out.save(p)
    print(p)


# ----------------------------------------------------------------------------------------------------------------
# labels

def load_label(path: Path) -> dict:
    L = json.loads(Path(path).read_text())
    n = L['f1'] - L['f0'] + 1
    L['n'] = n

    def series(key):
        s = re.sub(r'\s+', '', L.get(key, '') or '')
        s = (s + '-' * n)[:n]
        return s
    L['open_s'] = series('open')
    L['open_a'] = np.array([float(c) if c.isdigit() else np.nan for c in L['open_s']])
    L['teeth_s'] = series('teeth')
    for fa, fb in L.get('skip', []):
        for k in range(max(fa, L['f0']), min(fb, L['f1']) + 1):
            L['open_a'][k - L['f0']] = np.nan
    return L


def interp_box(L: dict, f: int) -> list[float]:
    ks = sorted(L['box'], key=lambda b: b[0])
    if f <= ks[0][0]:
        return list(ks[0][1:])
    if f >= ks[-1][0]:
        return list(ks[-1][1:])
    for a, b in zip(ks, ks[1:]):
        if a[0] <= f <= b[0]:
            u = (f - a[0]) / (b[0] - a[0]) if b[0] > a[0] else 0.0
            return [a[i] + u * (b[i] - a[i]) for i in range(1, 5)]
    return list(ks[-1][1:])


def shot_words(L: dict, A: dict, fps: float) -> list[dict]:
    if L.get('words'):
        i0, i1 = L['words']
        return [w for w in A['words'] if i0 <= w['i'] <= i1]
    ta, tb = L['f0'] / fps, (L['f1'] + 1) / fps
    return [w for w in A['words'] if w['t0'] >= ta - 0.02 and w['t1'] <= tb + 0.02]


def dark_height(crop, frac: float = 0.5) -> float:
    """The mouth's dark opening in the box's middle sixth (columns), in source px: the longest run of rows darker than
    `frac` x the box's 75th-percentile brightness. Teeth (bright) are not counted, so it reads the cavity, i.e. the
    jaw and lips apart beyond the teeth. A check on the hand labels, never a replacement (see the sheets)."""
    a = np.asarray(crop.convert('L'), np.float32)
    h, w = a.shape
    sl = a[:, int(w * 0.42):int(w * 0.58)].mean(axis=1)
    thr = np.percentile(a, 75) * frac
    best = run = 0
    for v in sl[int(h * 0.1):int(h * 0.9)]:
        run = run + 1 if v < thr else 0
        best = max(best, run)
    return float(best)


def cmd_sheet(path: Path, page: int | None, cols: int, tile_w: int, rows: int = 6):
    from PIL import Image, ImageDraw
    import matplotlib
    L = load_label(path)
    film = L['film']
    m = meta(film)
    fps = m['fps']
    A = load_align(film)
    thr = speech_ref(film) - 30
    words = shot_words(L, A, fps)
    allw = [w for w in A['words'] if w['t1'] >= L['f0'] / fps - 0.5 and w['t0'] <= (L['f1'] + 1) / fps + 0.5]
    ev = word_events(film, allw, thr)
    F = feat(film)
    db = _smooth(F['db'], 3)
    ref = speech_ref(film)
    y16 = vocals16(film)
    per = cols * rows
    pages = range(math.ceil(L['n'] / per)) if page is None else [page]
    bw, bh = L['box'][0][3], L['box'][0][4]
    tile_h = int(round(tile_w * bh / bw))
    fT, fS = _font(13), _font(11)
    cmap = matplotlib.colormaps['magma']
    outs = []
    for pg in pages:
        fa = L['f0'] + pg * per
        fb = min(L['f1'], fa + per - 1)
        if fa > fb:
            continue
        frames = read_frames(film, fa, fb)
        nf = fb - fa + 1
        nrow = math.ceil(nf / cols)
        cell_h = tile_h + 30
        Wd = 8 + cols * (tile_w + 4) + 4
        strip_y = 34 + nrow * cell_h + 6
        KY, SPY = 80, 120
        Ht = strip_y + 18 + 28 + KY + SPY + 18
        img = Image.new('RGB', (Wd, Ht), (20, 20, 20))
        d = ImageDraw.Draw(img)
        said = ' '.join(w['raw'] for w in words)
        d.text((8, 4), f'{L["id"]}  {film} {L.get("who", "")}  #{fa}-{fb} ({fa / fps:.3f}-{(fb + 1) / fps:.3f}s)  p{pg + 1}/{len(pages) if page is None else "?"}',
               fill=(255, 220, 120), font=fT)
        d.text((8, 18), said[:170], fill=(210, 210, 210), font=fS)
        crops, prev = {}, None
        motion, dark = {}, {}
        for k in range(fa, fb + 1):
            fr = frames.get(k)
            if fr is None:
                continue
            cx, cy, w, h = interp_box(L, k)
            im = Image.fromarray(fr).crop((int(cx - w / 2), int(cy - h / 2), int(cx + w / 2), int(cy + h / 2)))
            if L.get('gain'):   # a dark shot: brighten the crop for reading (the label's "gain")
                im = Image.fromarray(np.clip(np.asarray(im, np.float32) * L['gain'], 0, 255).astype(np.uint8))
            g = np.asarray(im.convert('L').resize((64, max(8, int(64 * h / w)))), np.float32)
            if prev is not None and prev.shape == g.shape:
                motion[k] = float(np.abs(g - prev).mean())
            prev = g
            crops[k] = im
            dark[k] = dark_height(im, L.get('dark_frac', 0.5))
        mref = np.percentile(list(motion.values()), 90) if motion else 1.0
        for k in range(fa, fb + 1):
            n = k - fa
            x, y = 8 + (n % cols) * (tile_w + 4), 34 + (n // cols) * cell_h
            if k in crops:
                img.paste(crops[k].resize((tile_w, tile_h), Image.LANCZOS), (x, y))
            t = k / fps
            t2 = (k + 1) / fps
            phs = [(min(t2, p['t1']) - max(t, p['t0']), p['p'], w['w']) for w in allw for p in w['ph']
                   if p['t1'] > t and p['t0'] < t2]
            phs.sort(key=lambda z: -z[0])
            txt = '/'.join(z[1] for z in phs[:2])
            wd = phs[0][2] if phs else ''
            marks = ''.join(('c' if e['cl'] is not None and t <= e['cl'] < t2 else '') +
                            ('r' if e['rel'] is not None and t <= e['rel'] < t2 else '')
                            for e in ev if e['kind'] == 'bil')
            lab = L['open_s'][k - L['f0']]
            d.text((x + 1, y + tile_h + 1), f'#{k} {t:.2f}' + (f' d{dark[k]:.0f}' if k in dark else ''), fill=(200, 200, 200), font=fS)
            if lab != '-':
                d.text((x + tile_w - 12, y + tile_h + 1), lab, fill=(80, 255, 120), font=fT)
            d.text((x + 1, y + tile_h + 13), f'{txt} {wd}'[:24] + (f' [{marks}]' if marks else ''),
                   fill=(255, 200, 90) if marks else (150, 200, 255), font=fS)
            a, b = _idx(t), _idx(t2)
            lv = float(db[a:b].max()) if b > a else -99
            u = min(1.0, max(0.0, (lv - (ref - 40)) / 40))
            d.rectangle([x, y + tile_h + 26, x + int(u * (tile_w // 2 - 2)), y + tile_h + 29], fill=(90, 220, 90))
            mv = min(1.0, motion.get(k, 0) / (mref + 1e-6))
            d.rectangle([x + tile_w // 2, y + tile_h + 26, x + tile_w // 2 + int(mv * (tile_w // 2 - 2)), y + tile_h + 29],
                        fill=(240, 140, 40))
        # ---- strip: words, phones, kymograph (the box's middle fifth, one column per frame) + labels, spectrogram
        X0, X1 = 8, Wd - 8
        ta, tb = fa / fps, (fb + 1) / fps

        def X(tt):
            return X0 + (tt - ta) / (tb - ta) * (X1 - X0)
        y0 = strip_y
        for w in allw:
            if w['t1'] > ta and w['t0'] < tb:
                d.text((X(max(w['t0'], ta)) + 1, y0), w['raw'], fill=(255, 255, 255), font=fS)
        yp = y0 + 16
        flip = 0
        for w in allw:
            for p in w['ph']:
                if p['t1'] > ta and p['t0'] < tb:
                    xx = X(max(p['t0'], ta))
                    d.line([(xx, yp), (xx, yp + 26)], fill=(90, 90, 90))
                    d.text((xx + 1, yp + flip * 13), p['p'], fill=(255, 170, 170) if p['p'][:1] in 'BPM' and len(p['p']) <= 2 else (170, 200, 255), font=fS)
                    flip ^= 1
        yk = yp + 28
        for k in range(fa, fb + 1):
            if k not in crops:
                continue
            im = crops[k]
            col = np.asarray(im, np.uint8)[:, int(im.width * 0.4):int(im.width * 0.6)].mean(axis=1)
            colimg = Image.fromarray(col[:, None, :].astype(np.uint8)).resize(
                (max(1, int(X(min(tb, (k + 1) / fps)) - X(k / fps))), KY), Image.BILINEAR)
            img.paste(colimg, (int(X(k / fps)), yk))
        vals = L['open_a'][fa - L['f0']:fb - L['f0'] + 1]
        pts = [(X((fa + i + 0.5) / fps), yk + KY - 4 - v / 4 * (KY - 8)) for i, v in enumerate(vals) if not np.isnan(v)]
        if len(pts) > 1:
            d.line(pts, fill=(80, 255, 120), width=2)
        dmax = max(list(dark.values()) + [1.0])
        pts = [(X((k + 0.5) / fps), yk + KY - 4 - dark[k] / dmax * (KY - 8)) for k in range(fa, fb + 1) if k in dark]
        if len(pts) > 1:
            d.line(pts, fill=(0, 220, 255), width=1)
        ys = yk + KY
        a, b = int(ta * SR), int(tb * SR)
        seg = y16[max(0, a - 128):b + 128].astype(np.float64)
        hop = 32
        nfr = max(1, (len(seg) - 256) // hop)
        fr2 = np.lib.stride_tricks.sliding_window_view(seg, 256)[::hop][:nfr]
        sp = 10 * np.log10(np.abs(np.fft.rfft(fr2 * np.hanning(256), axis=1)) ** 2 + 1e-10)
        top = np.percentile(sp, 99.5)
        z = np.clip((sp - (top - 70)) / 70, 0, 1)[:, ::-1].T  # (freq high->low, time)
        rgb = (cmap(z)[:, :, :3] * 255).astype(np.uint8)
        img.paste(Image.fromarray(rgb).resize((X1 - X0, SPY), Image.BILINEAR), (X0, ys))
        # loudness curve over the spectrogram
        k0, k1 = _idx(ta), _idx(tb)
        pts = [(X(kk * HOP), ys + SPY - 2 - min(1, max(0, (db[kk] - (ref - 45)) / 45)) * (SPY - 4)) for kk in range(k0, k1)]
        if len(pts) > 1:
            d.line(pts, fill=(255, 255, 255), width=1)
        for k in range(fa, fb + 2):
            xx = X(k / fps)
            d.line([(xx, yk), (xx, ys + SPY)], fill=(70, 70, 70))
            if (k - fa) % 2 == 0 and k <= fb:
                d.text((xx + 1, ys + SPY + 2), str(k % 1000), fill=(180, 180, 180), font=fS)
        for e in ev:
            if e['kind'] == 'bil':
                for key, colr in (('cl', (0, 230, 255)), ('rel', (255, 240, 0))):
                    tt = e[key]
                    if tt is not None and ta <= tt < tb:
                        d.line([(X(tt), ys), (X(tt), ys + SPY)], fill=colr, width=2)
                        d.text((X(tt) + 2, ys + 2 + (0 if key == 'cl' else 12)), f'{e["p"]}{key}', fill=colr, font=fS)
            elif ta <= e['loud'] < tb:
                xx = X(e['loud'])
                d.polygon([(xx - 4, ys + SPY - 1), (xx + 4, ys + SPY - 1), (xx, ys + SPY - 9)],
                          fill=(255, 255, 255) if e['cls'] == 'S' else (120, 120, 120))
        ap_ = WORK / 'auto' / f'{L["id"]}.json'
        ap_.parent.mkdir(parents=True, exist_ok=True)
        prev_auto = json.loads(ap_.read_text()) if ap_.exists() else {}
        prev_auto.update({str(k): v for k, v in dark.items()})
        ap_.write_text(json.dumps(prev_auto))
        print('dark', ' '.join(f'{k % 1000}:{dark[k]:.0f}' for k in sorted(dark)))
        out = WORK / 'sheets' / f'{L["id"]}-p{pg + 1}.png'
        out.parent.mkdir(parents=True, exist_ok=True)
        img.save(out)
        outs.append(out)
        print(out, img.size)
    return outs


# ----------------------------------------------------------------------------------------------------------------
# stats

def runs(vals: list) -> list[list]:
    """Collapse a series into runs [value, first_index, last_index]; None values break nothing (kept as runs)."""
    out = []
    for i, v in enumerate(vals):
        if out and out[-1][0] == v:
            out[-1][2] = i
        else:
            out.append([v, i, i])
    return out


def analyze(L: dict) -> dict:
    film = L['film']
    m = meta(film)
    fps = m['fps']
    A = load_align(film)
    words = shot_words(L, A, fps)
    ref = speech_ref(film)
    thr = ref - 30
    ev = word_events(film, words, thr)
    op = L['open_a']
    f0, n = L['f0'], L['n']
    T = [(f0 + i) / fps for i in range(n)]
    lab = [None if np.isnan(v) else int(v) for v in op]
    res: dict = {'id': L['id'], 'film': film, 'live': film in LIVE, 'bil': [], 'onset': [], 'peak': [], 'syl': [],
                 'phr': [], 'pause': [], 'rise': [], 'fall': [], 'teeth': {}, 'corner': {}}
    ap_ = WORK / 'auto' / f'{L["id"]}.json'   # the sheets' dark gap per frame (px), a check on the hand labels
    dark = {int(k): v for k, v in json.loads(ap_.read_text()).items()} if ap_.exists() else {}
    pairs = [(lab[i], dark[f0 + i]) for i in range(n) if lab[i] is not None and f0 + i in dark]
    if len(pairs) >= 8 and len(set(p[0] for p in pairs)) > 1:
        from scipy.stats import spearmanr
        res['dark_r'] = float(spearmanr([p[0] for p in pairs], [p[1] for p in pairs])[0])

    def fi(t):  # frame (index into the shot) whose interval holds t
        return int(math.floor(t * fps + 1e-6)) - f0

    def ok(i):
        return 0 <= i < n and lab[i] is not None

    # --- bilabials (timing against the sound only where the stem is clean: "audio": "music" keeps the picture-only ones)
    timed = L.get('audio') != 'music'
    for e in (e for e in ev if e['kind'] == 'bil'):
        anchor = e['rel'] if e['rel'] is not None else e['t1']
        lo_i, hi_i = max(0, fi(min(e['t0'], e['cl'] or e['t0']) - 0.25)), fi(anchor + 0.06)
        need = max(0, fi(min(e['t0'], e['cl'] or e['t0'])) - 3)
        if fi(anchor) < 1 or hi_i >= n or not all(ok(i) for i in range(need, hi_i + 1)):
            continue
        while lo_i < need or not ok(lo_i):
            lo_i += 1
        cands = [r for r in runs(lab) if r[0] == 0 and r[2] >= lo_i and r[1] <= hi_i]
        rec = {'shot': L['id'], 'p': e['p'], 'word': e['word'], 'w': e['w'], 'after_sil': e['after_sil'],
               'final': e['final'], 'before_pause': e.get('before_pause', False), 'cl': e['cl'], 'rel': e['rel'],
               'shut': bool(cands), 'timed': timed}
        if cands:
            r = min(cands, key=lambda r: abs((r[1] + r[2]) / 2 - fi(anchor)))
            s0, s1 = r[1], r[2]
            censored = s0 == 0 or s1 == n - 1   # the closure runs off the shot's edge
            if not censored:
                rec['hold'] = s1 - s0 + 1
            rec.update({'t_shut': T[s0], 't_open': T[s1] + 1 / fps, 'censored': censored})
            if timed and e['cl'] is not None and s0 > 0:
                rec['lead_cl'] = e['cl'] - T[s0]          # + = the lips shut before the sound closes
            if timed and e['rel'] is not None:
                if s0 > 0:
                    rec['lead_rel_shut'] = e['rel'] - T[s0]   # how long before the burst the lips are shut
                if s1 < n - 1:
                    rec['open_vs_rel'] = (T[s1] + 1 / fps) - e['rel']  # first open frame - burst (+ = opens after it)
            j = s0 - 1
            while j >= 0 and ok(j) and lab[j] < 2 and (j == s0 - 1 or lab[j] >= lab[j + 1]) and s0 - j <= 4:
                j -= 1
            if j >= 0 and ok(j) and lab[j] >= 2 and all(lab[q] > lab[q + 1] or lab[q + 1] == 0 for q in range(j, s0 - 1)):
                rec['close_frames'] = s0 - j
            j = s1 + 1
            while j < n and ok(j) and lab[j] < 2 and j - s1 <= 4:
                j += 1
            if j < n and ok(j) and lab[j] >= 2 and all(lab[q + 1] > lab[q] or lab[q] == 0 for q in range(s1, j)):
                rec['open_frames'] = j - s1
        res['bil'].append(rec)

    # --- syllables: opening at each vowel, regions between vowel loudness peaks; fillers (uh, um...) left out
    vows = [e for e in ev if e['kind'] == 'vow']
    for q, e in enumerate(vows):
        left = (vows[q - 1]['loud'] + e['loud']) / 2 if q > 0 and vows[q - 1]['w'] >= e['w'] - 1 else e['t0'] - 0.15
        right = (vows[q + 1]['loud'] + e['loud']) / 2 if q + 1 < len(vows) and vows[q + 1]['w'] <= e['w'] + 1 else e['t1'] + 0.1
        if e['word'] in FILLERS:
            continue
        a, b = fi(max(left, min(e['on'] - 0.04, e['loud'] - 0.10))), fi(min(right, e['loud'] + 0.02))
        if a < 0 or b >= n or b < a or not all(ok(i) for i in range(a, b + 1)):
            continue
        v = max(lab[i] for i in range(a, b + 1))
        dk = [dark[f0 + i] for i in range(a, b + 1) if f0 + i in dark]
        res['syl'].append({'shot': L['id'], 'word': e['word'], 'p': e['p'], 'cls': e['cls'], 'open': v, 'db': e['db'],
                           'dark': max(dk) if len(dk) == b - a + 1 else None, 'a': a, 'b': b, 'loud': e['loud']})
        if e['cls'] != 'S' or not timed:
            continue
        # the distinct opening peak (a run higher than both neighbours) overlapping [left - 0.12 s, right]
        a2, b2 = max(0, fi(left - 0.12)), min(n - 1, fi(right))
        rr = runs(lab)
        best = None
        for qi, r in enumerate(rr):
            if r[0] is None or r[0] < 1 or r[2] < a2 or r[1] > b2:
                continue
            lo_ok = qi > 0 and rr[qi - 1][0] is not None and rr[qi - 1][0] < r[0]
            hi_ok = qi + 1 < len(rr) and rr[qi + 1][0] is not None and rr[qi + 1][0] < r[0]
            if not (lo_ok and hi_ok):
                continue
            tc = (T[r[1]] + T[r[2]]) / 2
            if best is None or r[0] > best[0][0] or r[0] == best[0][0] and abs(tc - e['loud']) < abs(best[1] - e['loud']):
                best = (r, tc)
        if best is None:
            res['peak'].append({'shot': L['id'], 'word': e['word'], 'merged': True})
            continue
        r, tc = best
        res['peak'].append({'shot': L['id'], 'word': e['word'], 'lead': e['loud'] - tc, 'level': r[0],
                            'plateau': r[2] - r[1] + 1})

    # --- opening peaks per syllable: runs of syllables (no pause >= 0.3 s, every frame between them labelled); a peak is
    # a run of the label series higher than both its neighbours, overlapping the run's frames
    sy = sorted(res['syl'], key=lambda x: x['loud'])
    groups: list[list[dict]] = []
    for x in sy:
        if groups and x['loud'] - groups[-1][-1]['loud'] < 0.45 and all(ok(i) for i in range(groups[-1][-1]['b'], x['a'] + 1)):
            groups[-1].append(x)
        else:
            groups.append([x])
    rr_all = runs(lab)
    for g in groups:
        a, b = g[0]['a'], g[-1]['b']
        peaks = 0
        for qi, r in enumerate(rr_all):
            if r[0] is None or r[0] < 1 or r[2] < a or r[1] > b:
                continue
            lo_ok = qi == 0 or rr_all[qi - 1][0] is None or rr_all[qi - 1][0] < r[0]
            hi_ok = qi + 1 == len(rr_all) or rr_all[qi + 1][0] is None or rr_all[qi + 1][0] < r[0]
            peaks += lo_ok and hi_ok
        res['phr'].append({'shot': L['id'], 'text': ' '.join(dict.fromkeys(x['word'] for x in g)), 'syl': len(g),
                           'peaks': peaks, 'dur': (b - a + 1) / fps})

    # --- pauses between words: the stem 15 dB under the quieter neighbouring word's peak for >= 0.15 s (a fixed
    # threshold misses them: trailer stems keep some music under the gaps)
    dbs = _smooth(feat(film)['db'], 5)
    for w1, w2 in zip(words, words[1:]):
        if w2['t0'] - w1['t1'] < 0.10:
            continue
        pk = min(float(dbs[_idx(w1['t0']):_idx(w1['t1']) + 1].max()), float(dbs[_idx(w2['t0']):_idx(w2['t1']) + 1].max()))
        a, b = _idx(w1['t1'] - 0.08), _idx(w2['t0'] + 0.08)
        quiet = np.where(dbs[a:b] < pk - 15)[0]
        if len(quiet) == 0:
            continue
        pa, pb = (a + quiet[0]) * HOP, (a + quiet[-1] + 1) * HOP
        dur = pb - pa
        if dur < 0.15:
            continue
        ins = [i for i in range(n) if T[i] >= pa and T[i] + 1 / fps <= pb + 1e-6]
        if not ins:
            ins = [i for i in range(n) if pa <= T[i] < pb]
        if not ins or not all(ok(i) for i in ins):
            continue
        nxt = re.sub(r'\d', '', w2['ph'][0]['p']) if w2['ph'] else ''
        res['pause'].append({'shot': L['id'], 'dur': dur, 'min': min(lab[i] for i in ins), 'max': max(lab[i] for i in ins),
                             'next': w2['w'], 'next_bil': nxt in ('M', 'B', 'P', 'F', 'V'), 'after': w1['w'],
                             'frames': len(ins)})

    # --- after a silence of >= 0.25 s: the first move and the first shape before the voice
    for w in words:
        on = voice_onset(film, w, thr)
        sil = silence_before(film, on, thr)
        prev = [x for x in A['words'] if x['t1'] <= w['t0'] and x['i'] < w['i']]
        if sil < 0.25 or prev and on - prev[-1]['t1'] < 0.25:
            continue
        io = fi(on)
        rest_i = max(0, fi(on - min(sil, 0.6)))
        if io - rest_i < 3 or io >= n or not timed or not all(ok(i) for i in range(rest_i, io + 1)):
            continue
        man = (L.get('moves') or {}).get(str(w['i']))
        rr = [r for r in runs(lab[rest_i:io + 1]) if r[2] - r[1] + 1 >= 3 or r[1] == 0]
        if not rr:
            continue
        rest = rr[-1][0]
        mv = rest_i + rr[-1][2] + 1
        if mv > min(n - 1, io + 3) or mv >= n:
            mv = None
        first = w['ph'][0]['p'] if w['ph'] else ''
        rec = {'shot': L['id'], 'word': w['w'], 'first': first, 'onset': on, 'sil': sil, 'rest': rest}
        if man:
            rec['move'] = on - (man[0] / fps)
            if len(man) > 1 and man[1] is not None:
                rec['shape'] = on - (man[1] / fps)
            rec['manual'] = True
        elif mv is not None:
            rec['move'] = on - T[mv]
        res['onset'].append(rec)

    # --- rise / fall around vowel openings (troughs and peaks of the label series in the speech span)
    if words:
        a, b = max(0, fi(words[0]['t0'] - 0.3)), min(n - 1, fi(words[-1]['t1'] + 0.3))
        seg = lab[a:b + 1]
        rr = runs(seg)
        for q in range(1, len(rr) - 1):
            v = rr[q][0]
            if v is None or v < 2 or rr[q - 1][0] is None or rr[q + 1][0] is None:
                continue
            if not (rr[q - 1][0] < v and rr[q + 1][0] < v):
                continue
            # walk to the troughs
            l = q - 1
            while l - 1 >= 0 and rr[l - 1][0] is not None and rr[l - 1][0] < rr[l][0]:
                l -= 1
            r = q + 1
            while r + 1 < len(rr) and rr[r + 1][0] is not None and rr[r + 1][0] < rr[r][0]:
                r += 1
            if v - rr[l][0] >= 2:
                res['rise'].append({'shot': L['id'], 'frames': rr[q][1] - rr[l][2], 'from': rr[l][0], 'to': v})
            if v - rr[r][0] >= 2:
                res['fall'].append({'shot': L['id'], 'frames': rr[r][1] - rr[q][2], 'from': v, 'to': rr[r][0]})

    # --- teeth, corners
    for i in range(n):
        c = L['teeth_s'][i]
        if c != '-' and ok(i) and lab[i] >= 2:
            res['teeth'][c] = res['teeth'].get(c, 0) + 1
    if words:
        speech = 0.0
        for w1, w2 in zip(words, words[1:]):
            speech += min(w2['t0'] - w1['t1'], 0.6) if w2['t0'] > w1['t1'] else 0
        speech += sum(w['t1'] - w['t0'] for w in words)
        sides = [s for _, s in sorted(L.get('corner', []))]
        lr = [s for s in sides if s in ('L', 'R')]
        sw = sum(1 for x, y in zip(lr, lr[1:]) if x != y)
        thoughts = 1 + sum(1 for w in words[:-1] if re.search(r'[.?!;:,—]$', w['raw']))
        res['corner'] = {'shot': L['id'], 'switches': sw, 'speech_s': speech, 'thoughts': thoughts,
                         'sides': ''.join(sides), 'labelled': bool(L.get('corner'))}
    return res


def q3(xs: list[float]) -> tuple:
    a = np.array(xs, float)
    return (len(a), float(np.median(a)), float(np.percentile(a, 25)), float(np.percentile(a, 75))) if len(a) else (0, np.nan, np.nan, np.nan)


def fmt_ms(xs: list[float]) -> str:
    n, md, lo, hi = q3([x * 1000 for x in xs])
    if not n:
        return 'n 0'
    return f'n {n}: {md / F24:+.2f} f ({lo / F24:+.2f}..{hi / F24:+.2f}) = {md:+.0f} ms ({lo:+.0f}..{hi:+.0f})'


def fmt_n(xs: list[float], unit: str = 'f') -> str:
    n, md, lo, hi = q3(xs)
    if not n:
        return 'n 0'
    ms = f' = {md * F24:.0f} ms ({lo * F24:.0f}..{hi * F24:.0f})' if unit == 'f' else ''
    return f'n {n}: {md:.2f} ({lo:.2f}..{hi:.2f}){" frames" if unit == "f" else ""}{ms}'


def summarize(rs: list[dict], title: str) -> list[str]:
    out = [f'## {title}: {len(rs)} shots ({", ".join(sorted(set(r["film"] for r in rs)))})']
    bil = [b for r in rs for b in r['bil']]
    shut = [b for b in bil if b['shut']]
    out.append(f'M/B/P: {len(bil)} labelled, {len(shut)} shut ({100 * len(shut) / max(1, len(bil)):.0f}%); '
               f'not shut: {", ".join(b["word"] + ":" + b["p"] for b in bil if not b["shut"])[:300]}')
    for p in ('BP', 'M'):
        sel = [b for b in shut if (b['p'][-1] in 'BP' if p == 'BP' else b['p'][-1] == 'M')]
        mid = [b for b in sel if not b['after_sil']]
        out.append(f'  {p} lead of the first shut frame over the closure sound (mid-phrase): '
                   f'{fmt_ms([b["lead_cl"] for b in mid if "lead_cl" in b])}')
        if p == 'M':
            out.append(f'  M after a silence: first shut frame before the murmur onset: '
                       f'{fmt_ms([b["lead_cl"] for b in sel if b["after_sil"] and "lead_cl" in b])}')
        if p == 'BP':
            out.append(f'  BP first shut frame before the burst: mid-phrase {fmt_ms([b["lead_rel_shut"] for b in mid if "lead_rel_shut" in b])}')
            out.append(f'     after a silence: {fmt_ms([b["lead_rel_shut"] for b in sel if b["after_sil"] and "lead_rel_shut" in b])}')
        out.append(f'  {p} first open frame after the release (+ = after it): {fmt_ms([b["open_vs_rel"] for b in sel if "open_vs_rel" in b])}')
        out.append(f'  {p} hold (shut frames, closures inside the shot): {fmt_n([b["hold"] for b in sel if "hold" in b])}')
        out.append(f'  {p} frames to close (last frame >= 2 to the first shut): {fmt_n([b["close_frames"] for b in sel if "close_frames" in b])}')
        out.append(f'  {p} frames to open (last shut to the first >= 2): {fmt_n([b["open_frames"] for b in sel if "open_frames" in b])}')
    on = [o for r in rs for o in r['onset']]
    out.append(f'After a silence >= 0.25 s, first move before the voice: {fmt_ms([o["move"] for o in on if "move" in o])}'
               f'; never moved before it: {sum(1 for o in on if "move" not in o)}')
    out.append(f'   first shape before the voice (manual marks): {fmt_ms([o["shape"] for o in on if "shape" in o])}')
    pk = [p for r in rs for p in r['peak'] if not p.get('merged')]
    mg = [p for r in rs for p in r['peak'] if p.get('merged')]
    out.append(f'Opening peak before the stressed vowel\'s loudest moment: {fmt_ms([p["lead"] for p in pk])}; '
               f'plateau {fmt_n([p["plateau"] for p in pk])}; stressed vowels with no peak of their own: {len(mg)}')
    ph = [p for r in rs for p in r['phr']]
    ratio = [p['peaks'] / p['syl'] for p in ph if p['syl']]
    out.append(f'Opening peaks per syllable (per phrase): {fmt_n(ratio, "")}; pooled '
               f'{sum(p["peaks"] for p in ph)}/{sum(p["syl"] for p in ph)} = '
               f'{sum(p["peaks"] for p in ph) / max(1, sum(p["syl"] for p in ph)):.2f}; syllables/s '
               f'{sum(p["syl"] for p in ph) / max(1e-6, sum(p["dur"] for p in ph)):.1f}')
    sy = [s for r in rs for s in r['syl']]
    for c, name in (('S', 'stressed (content, primary)'), ('2', 'secondary'), ('U', 'unstressed (content)'), ('F', 'function words')):
        out.append(f'  opening at {name}: {fmt_n([s["open"] for s in sy if s["cls"] == c], "")}')
    per = []
    for r in rs:
        S = [s['open'] for s in r['syl'] if s['cls'] == 'S']
        UF = [s['open'] for s in r['syl'] if s['cls'] in ('U', 'F')]
        if len(S) >= 2 and len(UF) >= 2 and np.mean(S) > 0:
            per.append(np.mean(UF) / np.mean(S))
    mS = np.median([s['open'] for s in sy if s['cls'] == 'S']) if sy else np.nan
    mU = np.median([s['open'] for s in sy if s['cls'] in ('U', 'F')]) if sy else np.nan
    out.append(f'  unstressed+function / stressed: medians {mU:.2f}/{mS:.2f} = {mU / mS if mS else np.nan:.2f}; '
               f'per-shot mean ratio {fmt_n(per, "")}')
    # the levels are not linear in height: as rough fractions of a wide-open mouth
    FR = {0: 0.0, 1: 0.1, 2: 0.3, 3: 0.6, 4: 0.9}
    perf = []
    for r in rs:
        S = [FR[s['open']] for s in r['syl'] if s['cls'] == 'S']
        UF = [FR[s['open']] for s in r['syl'] if s['cls'] in ('U', 'F')]
        if len(S) >= 2 and len(UF) >= 2 and np.mean(S) > 0:
            perf.append(np.mean(UF) / np.mean(S))
    out.append(f'  the same as fractions of wide ({FR}): stressed {fmt_n([FR[s["open"]] for s in sy if s["cls"] == "S"], "")}; '
               f'unstressed+function {fmt_n([FR[s["open"]] for s in sy if s["cls"] in ("U", "F")], "")}; per-shot ratio {fmt_n(perf, "")}')
    # the auto dark gap (px), in shots where it follows the hand labels (Spearman r >= 0.6)
    good = [r for r in rs if r.get('dark_r', 0) >= 0.6]
    perd = []
    for r in good:
        S = [s['dark'] for s in r['syl'] if s['cls'] == 'S' and s['dark'] is not None]
        UF = [s['dark'] for s in r['syl'] if s['cls'] in ('U', 'F') and s['dark'] is not None]
        if len(S) >= 2 and len(UF) >= 2 and np.mean(S) > 0:
            perd.append(np.mean(UF) / np.mean(S))
    out.append(f'  auto dark gap vs labels, Spearman r per shot: {", ".join(f"{r["id"]} {r["dark_r"]:.2f}" for r in rs if "dark_r" in r)}')
    out.append(f'  dark-gap px ratio unstressed+function / stressed in shots with r >= 0.6: {fmt_n(perd, "")}')
    pa = [p for r in rs for p in r['pause']]
    for lo, hi in ((0.15, 0.6), (0.6, 99)):
        sel = [p for p in pa if lo <= p['dur'] < hi]
        nb = [p for p in sel if not p['next_bil']]
        out.append(f'Pauses {lo}-{hi if hi < 99 else "+"} s: {len(sel)}, shut {sum(1 for p in sel if p["min"] == 0)}; '
                   f'before a non-M/B/P/F/V word: {len(nb)}, shut {sum(1 for p in nb if p["min"] == 0)}; '
                   f'min opening {fmt_n([p["min"] for p in sel], "")}')
    co = [r['corner'] for r in rs if r['corner'] and r['corner'].get('labelled')]
    sw = sum(c['switches'] for c in co)
    sp = sum(c['speech_s'] for c in co)
    th = sum(c['thoughts'] for c in co)
    out.append(f'Corner switches: {sw} in {sp:.1f} s of speech = {60 * sw / max(sp, 1e-6):.1f}/min; {sw}/{th} thoughts '
               f'= {sw / max(th, 1):.2f} per thought ({"; ".join(c["shot"] + ":" + c["sides"] for c in co)})')
    out.append(f'Rise (trough to full opening, >= 2 levels): {fmt_n([x["frames"] for r in rs for x in r["rise"]])}')
    out.append(f'Fall (full opening to trough, >= 2 levels): {fmt_n([x["frames"] for r in rs for x in r["fall"]])}')
    out.append(f'   from/to closed (0) only: rise {fmt_n([x["frames"] for r in rs for x in r["rise"] if x["from"] == 0])}; '
               f'fall {fmt_n([x["frames"] for r in rs for x in r["fall"] if x["to"] == 0])}')
    tt: dict = {}
    for r in rs:
        for k, v in r['teeth'].items():
            tt[k] = tt.get(k, 0) + v
    out.append(f'Teeth on open frames (>= 2): {tt}')
    return out


def cmd_stats(paths: list[Path], out_json: Path | None, detail: bool):
    rs = [analyze(load_label(p)) for p in paths]
    anim = [r for r in rs if not r['live']]
    live = [r for r in rs if r['live']]
    lines = summarize(anim, 'Animated') + [''] + (summarize(live, 'Live action') if live else [])
    print('\n'.join(lines))
    if detail:
        for r in rs:
            print(f'\n# {r["id"]}')
            for b in r['bil']:
                print('  bil', {k: (round(v, 3) if isinstance(v, float) else v) for k, v in b.items() if k != 'shot'})
            for o in r['onset']:
                print('  onset', {k: (round(v, 3) if isinstance(v, float) else v) for k, v in o.items() if k != 'shot'})
            for p in r['peak']:
                print('  peak', {k: (round(v, 3) if isinstance(v, float) else v) for k, v in p.items() if k != 'shot'})
            for p in r['pause']:
                print('  pause', {k: (round(v, 3) if isinstance(v, float) else v) for k, v in p.items() if k != 'shot'})
            for p in r['phr']:
                print('  phrase', p['syl'], 'syl', p['peaks'], 'peaks', p['text'])
            print('  syl', ' '.join(f'{s["word"]}:{s["cls"]}{s["open"]}' for s in r['syl']))
            print('  corner', r['corner'], 'rise', [x['frames'] for x in r['rise']], 'fall', [x['frames'] for x in r['fall']])
    if out_json:
        Path(out_json).write_text(json.dumps(rs, indent=1, default=float))


# ----------------------------------------------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('prep')
    p.add_argument('film')
    p.add_argument('--force', default='')
    p = sub.add_parser('words')
    p.add_argument('film')
    p.add_argument('t0', nargs='?', type=float)
    p.add_argument('t1', nargs='?', type=float)
    p = sub.add_parser('shots')
    p.add_argument('film')
    p = sub.add_parser('frame')
    p.add_argument('film')
    p.add_argument('specs', nargs='+')
    p.add_argument('--scale', type=float, default=0.36)
    p.add_argument('--crop', default=None)
    p = sub.add_parser('sheet')
    p.add_argument('labels')
    p.add_argument('--page', type=int, default=None)
    p.add_argument('--cols', type=int, default=8)
    p.add_argument('--tile', type=int, default=160)
    p.add_argument('--rows', type=int, default=6)
    p = sub.add_parser('stats')
    p.add_argument('labels', nargs='*')
    p.add_argument('--json', default=None)
    p.add_argument('--detail', action='store_true')
    a = ap.parse_args()
    if a.cmd == 'prep':
        films = list(STUDIO) if a.film == 'all' else [a.film]
        for f in films:
            prep(f, set(x for x in a.force.split(',') if x))
    elif a.cmd == 'words':
        cmd_words(a.film, a.t0, a.t1)
    elif a.cmd == 'shots':
        cmd_shots(a.film)
    elif a.cmd == 'frame':
        cmd_frame(a.film, a.specs, a.scale, a.crop)
    elif a.cmd == 'sheet':
        cmd_sheet(Path(a.labels), None if a.page is None else a.page - 1, a.cols, a.tile, a.rows)
    elif a.cmd == 'stats':
        paths = [Path(x) for x in a.labels] or sorted(LABELS.glob('*.json'))
        cmd_stats(paths, Path(a.json) if a.json else None, a.detail)


if __name__ == '__main__':
    main()
