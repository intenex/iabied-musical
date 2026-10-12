"""Pitch names, chord symbols and voice-leading for the score notation.

Pitches are MIDI numbers with C4 = 60 (scientific pitch: A4 = 440 Hz = 69). Names are
letter + accidentals + octave: `D4`, `Bb3`, `F#2`, `Ebb5`.

Chord symbols: root + quality + optional slash bass, e.g. `Dm9`, `Bbmaj7`, `A7b9`,
`Gm6/Bb`, `C7sus4`, `Em7b5`, `Fmaj7#11`, `Dm(maj9)`. QUALITIES lists every quality the
parser knows; add one there and every cue can use it.
"""
from __future__ import annotations

import itertools
import re
from dataclasses import dataclass

LETTER = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

_PITCH = re.compile(r'^([A-G])(#{1,2}|b{1,2})?(-?\d)$')
_PC = re.compile(r'^([A-G])(#{1,2}|b{1,2})?')


def pitch_class(name: str) -> int:
    m = _PC.match(name)
    if not m:
        raise ValueError(f'not a pitch class: {name!r}')
    acc = m.group(2) or ''
    return (LETTER[m.group(1)] + acc.count('#') - acc.count('b')) % 12


def midi(name: str) -> int:
    """'D4' -> 62, 'Bb3' -> 58, 'F#2' -> 42"""
    m = _PITCH.match(name)
    if not m:
        raise ValueError(f'not a pitch: {name!r} (letter, accidentals, octave: D4, Bb3, F#2)')
    acc = m.group(2) or ''
    return 12 * (int(m.group(3)) + 1) + LETTER[m.group(1)] + acc.count('#') - acc.count('b')


def name(p: int, flats: bool = True) -> str:
    return (NAMES_FLAT if flats else NAMES_SHARP)[p % 12] + str(p // 12 - 1)


def hz(p: float) -> float:
    return 440.0 * 2 ** ((p - 69) / 12)


# ---------------------------------------------------------------- chords

#: quality -> intervals above the root (semitones). 9/11/13 are written above the octave.
QUALITIES: dict[str, tuple[int, ...]] = {
    '': (0, 4, 7),
    'm': (0, 3, 7),
    'dim': (0, 3, 6),
    'aug': (0, 4, 8),
    'sus2': (0, 2, 7),
    'sus4': (0, 5, 7),
    '6': (0, 4, 7, 9),
    'm6': (0, 3, 7, 9),
    '69': (0, 4, 7, 9, 14),
    'm69': (0, 3, 7, 9, 14),
    'add9': (0, 4, 7, 14),
    'madd9': (0, 3, 7, 14),
    '7': (0, 4, 7, 10),
    'maj7': (0, 4, 7, 11),
    'm7': (0, 3, 7, 10),
    'm(maj7)': (0, 3, 7, 11),
    'm(maj9)': (0, 3, 7, 11, 14),
    'm7b5': (0, 3, 6, 10),
    'dim7': (0, 3, 6, 9),
    '7sus4': (0, 5, 7, 10),
    '9sus4': (0, 5, 7, 10, 14),
    '9': (0, 4, 7, 10, 14),
    '7b9': (0, 4, 7, 10, 13),
    '7#9': (0, 4, 7, 10, 15),
    '7b13': (0, 4, 7, 10, 20),
    '13': (0, 4, 7, 10, 14, 21),
    'maj9': (0, 4, 7, 11, 14),
    'maj7#11': (0, 4, 7, 11, 18),
    'maj9#11': (0, 4, 7, 11, 14, 18),
    'm9': (0, 3, 7, 10, 14),
    'm11': (0, 3, 7, 10, 14, 17),
}

#: which chord tones a rootless voicing keeps first (by interval class above the root)
_PRIORITY = {3: 0, 4: 0, 10: 1, 11: 1, 2: 2, 1: 2, 9: 3, 5: 3, 6: 4, 8: 4, 7: 5, 0: 9}


@dataclass(frozen=True)
class Chord:
    symbol: str
    root: int  # pitch class
    intervals: tuple[int, ...]
    bass: int  # pitch class of the lowest note (the root unless a slash chord)

    @property
    def tones(self) -> list[int]:
        """pitch classes, root first"""
        return [(self.root + i) % 12 for i in self.intervals]

    def has(self, iv: int) -> bool:
        return any(i % 12 == iv % 12 for i in self.intervals)

    @property
    def third(self) -> int | None:
        for iv in (4, 3, 5, 2):  # a sus chord's 4th (or 2nd) stands in for the third
            if self.has(iv):
                return (self.root + iv) % 12
        return None

    @property
    def fifth(self) -> int:
        for iv in (7, 6, 8):
            if self.has(iv):
                return (self.root + iv) % 12
        return (self.root + 7) % 12

    @property
    def seventh(self) -> int | None:
        for iv in (10, 11, 9):
            if any(i == iv for i in self.intervals):
                return (self.root + iv) % 12
        return None


_SYMBOL = re.compile(r'^([A-G](?:#|b)?)(.*?)(?:/([A-G](?:#|b)?))?$')


def chord(symbol: str) -> Chord:
    m = _SYMBOL.match(symbol.strip())
    if not m:
        raise ValueError(f'not a chord symbol: {symbol!r}')
    root = pitch_class(m.group(1))
    q = m.group(2)
    if q not in QUALITIES:
        raise ValueError(f'{symbol!r}: unknown quality {q!r} (known: {", ".join(repr(k) for k in QUALITIES)})')
    bass = pitch_class(m.group(3)) if m.group(3) else root
    return Chord(symbol.strip(), root, QUALITIES[q], bass)


# ---------------------------------------------------------------- voicing


def nearest(pc: int, target: float) -> int:
    """the pitch of class `pc` nearest to `target`"""
    base = int(round(target)) - 6
    for p in range(base, base + 13):
        if p % 12 == pc % 12:
            best = p
            break
    return best if abs(best - target) <= abs(best + 12 - target) else best + 12


def rootless(ch: Chord, n: int = 4) -> list[int]:
    """the `n` most telling tones (pitch classes) for a voicing without the root"""
    ivs = sorted({i % 12 for i in ch.intervals if i % 12 != 0}, key=lambda i: (_PRIORITY.get(i, 6), i))
    keep = ivs[:n]
    if len(keep) < n and ch.bass != ch.root:
        keep.append(0)  # a slash chord: the root becomes a colour tone
    while len(keep) < n:
        keep.append(0 if 0 not in keep else 7)
    return [(ch.root + i) % 12 for i in keep]


def voice(ch: Chord, prev: list[int] | None, lo: int, hi: int, n: int = 4, below: int | None = None,
          center: float | None = None) -> list[int]:
    """
    A close-ish voicing of `ch`'s rootless tones in [lo, hi], led smoothly from `prev`
    (the least total movement), never reaching `below` or above (the melody's lowest
    note), with no minor second between the lowest two voices (mud) and no voice gap
    wider than a sixth. Deterministic.
    """
    pcs = rootless(ch, n)
    top = hi if below is None else min(hi, below - 1)
    cands: list[list[int]] = []
    options = []
    for pc in pcs:
        opts = [p for p in range(lo, top + 1) if p % 12 == pc]
        if not opts:
            return []
        options.append(opts)
    for combo in itertools.product(*options):
        v = sorted(combo)
        if len(set(v)) < len(v):
            continue
        if v[-1] - v[0] > 14:
            continue
        if any(b - a > 9 for a, b in zip(v, v[1:])):
            continue
        if len(v) > 1 and v[1] - v[0] == 1 and v[0] < 57:
            continue
        cands.append(v)
    if not cands:
        return []
    mid = center if center is not None else (lo + top) / 2

    def cost(v: list[int]) -> float:
        c = 0.0
        if prev:
            pv = sorted(prev)
            if len(pv) == len(v):
                c += sum(abs(a - b) for a, b in zip(v, pv))
            else:
                c += sum(min(abs(a - b) for b in pv) for a in v)
        c += 0.35 * abs(sum(v) / len(v) - mid)
        # a semitone at the top of the voicing grinds against the melody
        if v[-1] - v[-2] == 1:
            c += 2.0
        return c

    return min(cands, key=lambda v: (cost(v), v))
