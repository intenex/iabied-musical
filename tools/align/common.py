"""Shared helpers for the alignment pipeline: paths, audio I/O, text normalisation."""
from __future__ import annotations

import hashlib
import os
import re
import shutil
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
FFMPEG = os.environ.get('FFMPEG') or shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'


def resolve_song_dir(song_id: str) -> Path:
    """songs/<id> if it exists, else the numbered folder songs/NN-<id>."""
    songs = ROOT / 'songs'
    direct = songs / song_id
    if direct.exists():
        return direct
    if songs.exists():
        for d in sorted(songs.iterdir()):
            if d.is_dir() and re.fullmatch(r'\d+-' + re.escape(song_id), d.name):
                return d
    return direct


def file_hash(path: Path, extra: str = '') -> str:
    """Cheap content hash: size + first/last 4 MB."""
    h = hashlib.sha1()
    st = path.stat()
    h.update(f'{st.st_size}|{extra}'.encode())
    with open(path, 'rb') as f:
        h.update(f.read(4 << 20))
        if st.st_size > 8 << 20:
            f.seek(-(4 << 20), 2)
            h.update(f.read())
    return h.hexdigest()[:16]


def load_audio(path: Path, sr: int, mono: bool = True) -> np.ndarray:
    """Decode any format ffmpeg understands to float32 at `sr`.
    Returns (n,) for mono or (channels, n) for stereo."""
    ch = 1 if mono else 2
    cmd = [FFMPEG, '-nostdin', '-loglevel', 'error', '-i', str(path), '-f', 'f32le', '-acodec', 'pcm_f32le',
           '-ac', str(ch), '-ar', str(sr), '-']
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    y = np.frombuffer(raw, dtype=np.float32).copy()
    if mono:
        return y
    return y.reshape(-1, 2).T.copy()


def pick_device(prefer: str = 'auto'):
    import torch

    if prefer != 'auto':
        return torch.device(prefer)
    if torch.backends.mps.is_available():
        return torch.device('mps')
    if torch.cuda.is_available():
        return torch.device('cuda')
    return torch.device('cpu')


# ---------------------------------------------------------------------------
# text normalisation (shared by expected lyrics and ASR output)

_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
         'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']


def num_words(n: int) -> list[str]:
    if n < 20:
        return [_ONES[n]]
    if n < 100:
        return [_TENS[n // 10]] + ([_ONES[n % 10]] if n % 10 else [])
    for div, name in ((10 ** 12, 'trillion'), (10 ** 9, 'billion'), (10 ** 6, 'million'), (1000, 'thousand'), (100, 'hundred')):
        if n >= div:
            head = num_words(n // div) + [name]
            return head + (num_words(n % div) if n % div else [])
    return [str(n)]


def normalize_token(tok: str) -> list[str]:
    """One raw token -> zero or more normalised words (lowercase a-z and ')."""
    t = tok.lower().replace('’', "'").replace('‘', "'")
    t = t.replace('—', ' ').replace('–', ' ')
    # spelled letters "c-a-t-t-c-a" -> "cattca"
    if re.fullmatch(r"[\W_]*([a-z][\-.]){2,}[a-z][\W_]*", t):
        t = re.sub(r'[^a-z]', '', t)
    t = t.replace('&', ' and ').replace('%', ' percent ').replace('$', ' dollars ')
    out: list[str] = []
    for part in re.split(r"[\s\-/]+", t):
        part = re.sub(r"[^a-z0-9']", '', part).strip("'")
        if not part:
            continue
        m = re.fullmatch(r'(\d+)(st|nd|rd|th|s)?', part.replace(',', ''))
        if m:
            out.extend(num_words(int(m.group(1))))
            continue
        out.append(part)
    return out


def normalize_text(text: str) -> list[str]:
    words: list[str] = []
    for tok in re.sub(r'(\d),(\d{3})', r'\1\2', text).split():
        words.extend(normalize_token(tok))
    return words


def phonetic_key(w: str) -> str:
    """Very small 'sounds-like' key for fuzzy matching of sung words."""
    s = w.lower().replace("'", '')
    for a, b in (('ph', 'f'), ('ght', 't'), ('gh', ''), ('ck', 'k'), ('wr', 'r'), ('kn', 'n'), ('wh', 'w'),
                 ('qu', 'kw'), ('x', 'ks'), ('z', 's'), ('th', 't'), ('dg', 'j'), ('c', 'k'), ('v', 'f')):
        s = s.replace(a, b)
    if not s:
        return s
    head, rest = s[0], re.sub(r'[aeiouy]', '', s[1:])
    key = head + rest
    return re.sub(r'(.)\1+', r'\1', key)


def levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def word_similarity(a: str, b: str) -> float:
    """0..1 similarity of two normalised words: character edit distance, with a
    phonetic-key edit distance as a (slightly discounted) second opinion."""
    if a == b:
        return 1.0
    if not a or not b:
        return 0.0
    s1 = 1 - levenshtein(a, b) / max(len(a), len(b))
    ka, kb = phonetic_key(a), phonetic_key(b)
    s2 = 1 - levenshtein(ka, kb) / max(len(ka), len(kb), 1) if ka and kb else 0.0
    return max(s1, 0.92 * s2)


def syllables(word: str) -> int:
    """Same heuristic as src/score/timemap.ts `syllables`."""
    w = re.sub(r'[^a-z]', '', word.lower())
    if not w:
        return 1
    if len(w) <= 3:
        return 1
    trimmed = re.sub(r'(?:[^laeiouy]es|ed|[^laeiouy]e)$', '', w)
    trimmed = re.sub(r'^y', '', trimmed)
    m = re.findall(r'[aeiouy]+', trimmed)
    return max(1, len(m))
