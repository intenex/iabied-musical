"""
The score notation: a cue is written as sections of bars, with a chord chart and parts.

    cue = Cue('midnight-kitchen', bpm=82, key='D minor')
    cue.part('piano', 'felt-piano')
    intro = cue.section('intro', 'Dm9 | Bbmaj7 | Gm9 | A7sus4 A7b9')

    @intro.write
    def _(s):
        s.melody('piano', 'r2. r8 A3:8 | F4:4. E4:8 D4:2 | ...', dyn='p')
        s.comp('piano', lo=50, hi=64, dyn='pp')

    cue.form('scene', 'intro theme bridge theme2 outro')

Time is in beats (quarter notes) from the form's bar 1, beat 1; bars are `meter` beats.

Chord charts: bars split by `|`; the chords in a bar share it evenly; `-` holds the chord
before it for one more share ("Gm7 - - C7" is three beats of Gm7 and one of C7).

Melody strings (one token per note, `|` checks the bar lines):
    D4:4      a note and its length: 1 whole, 2 half, 4 quarter, 8 eighth, 16; `.` dots it,
              `t` makes it a triplet (8t). A token without a length reuses the last one.
    r:2  r2   a rest (r2. r8 r16 ...)
    [D3 A3]:2 notes struck together
    D4:2~     tied into the next note of the same pitch
    D4:8'     staccato (half length)     D4:4^ accent      D4:8? ghost (soft)
    pp p mp mf f   the dynamic for the notes after it
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from typing import Callable

from .theory import Chord, chord, midi, nearest, voice

DYN = {'ppp': 18, 'pp': 28, 'p': 40, 'mp': 52, 'mf': 66, 'f': 80, 'ff': 96}
#: a hit is placed this much (s) after its frame: the felt piano's key thump leads its note by 4 ms
HIT_SAFETY = 0.005


@dataclass
class Note:
    t: float  # beats from bar 1
    dur: float  # beats
    pitch: int
    vel: int
    part: str
    #: seconds added at realize time (chord rolls, a melody's lead); humanize adds its own
    shift: float = 0.0
    tag: str = ''


@dataclass
class Control:
    t: float
    cc: int
    value: int
    part: str


@dataclass
class Mark:
    """a named moment the QA reports (a phrase end aimed at a pause, a swell, a hit)"""
    t: float
    kind: str  # 'phrase' and 'swell' are aimed at pauses (the QA checks); 'note' is information; 'hit' is tied to a picture
    text: str
    picture: float | None = None  # for a hit tied to a picture event: the event's time (s)
    part: str | None = None  # the part that plays a hit (the QA measures its onset there)


class TempoMap:
    """piecewise-constant tempo: [(beat, bpm), ...], the first at beat <= every note"""

    def __init__(self, changes: list[tuple[float, float]]):
        self.changes = sorted(changes)

    def _abs(self, beat: float) -> float:
        """seconds from the first change's beat"""
        ch = self.changes
        t = 0.0
        b0, bpm = ch[0]
        if beat < b0:
            return (beat - b0) * 60 / bpm
        for b1, nxt in ch[1:]:
            if beat < b1:
                break
            t += (b1 - b0) * 60 / bpm
            b0, bpm = b1, nxt
        return t + (beat - b0) * 60 / bpm

    def seconds(self, beat: float) -> float:
        """seconds from bar 1, beat 1 (beat 0) to `beat` (negative before it)"""
        return self._abs(beat) - self._abs(0.0)

    def beats(self, sec: float) -> float:
        lo, hi = -64.0, 4096.0
        for _ in range(80):
            mid = (lo + hi) / 2
            if self.seconds(mid) < sec:
                lo = mid
            else:
                hi = mid
        return (lo + hi) / 2

    def bpm_at(self, beat: float) -> float:
        bpm = self.changes[0][1]
        for b, v in self.changes:
            if b <= beat:
                bpm = v
        return bpm


_DUR = re.compile(r'^(1|2|4|8|16|32)(\.{0,2})(t?)$')
_NOTE = re.compile(r"^(r|\[[^\]]*\]|[A-G](?:#{1,2}|b{1,2})?-?\d)(?::([0-9.t]+))?([~'^?]*)$")


def _dur(s: str) -> float:
    m = _DUR.match(s)
    if not m:
        raise ValueError(f'bad length {s!r} (1 2 4 8 16 32, dots, t for triplet)')
    d = 4 / int(m.group(1))
    d *= {0: 1, 1: 1.5, 2: 1.75}[len(m.group(2))]
    if m.group(3):
        d *= 2 / 3
    return d


@dataclass
class Parsed:
    t: float
    dur: float
    pitches: list[int]
    vel: int
    tie: bool
    stacc: bool
    accent: bool
    ghost: bool


def parse_line(text: str, start: float, meter: int, where: str) -> list[Parsed]:
    """parse a melody string from beat `start` (section-relative); checks every bar line"""
    out: list[Parsed] = []
    pos = start
    last = 1.0
    vel = DYN['mp']
    bar_start = math.floor(start / meter + 1e-9) * meter
    toks = re.findall(r'\[[^\]]*\]\S*|\S+', text.replace('|', ' | '))
    for tok in toks:
        if tok == '|':
            if abs(pos - (bar_start + meter)) > 1e-6:
                bar = int(bar_start // meter) + 1
                raise ValueError(f'{where}: bar {bar} holds {pos - bar_start:g} beats, not {meter} (at "{tok}")')
            bar_start += meter
            continue
        if tok in DYN:
            vel = DYN[tok]
            continue
        rest = re.match(r'^r:?([0-9.t]+)$', tok)
        if rest:  # r2. is r:2.
            last = _dur(rest.group(1))
            pos += last
            continue
        m = _NOTE.match(tok)
        if not m:
            raise ValueError(f'{where}: cannot read {tok!r}')
        what, d, flags = m.group(1), m.group(2), m.group(3) or ''
        if d:
            last = _dur(d)
        if what != 'r':
            pitches = [midi(p) for p in what.strip('[]').split()] if what.startswith('[') else [midi(what)]
            out.append(Parsed(pos, last, pitches, vel, '~' in flags, "'" in flags, '^' in flags, '?' in flags))
        pos += last
    return out


@dataclass
class Section:
    cue: 'Cue'
    name: str
    bars: int
    #: (beat within the section, length in beats, chord)
    chords: list[tuple[float, float, Chord]]
    writers: list[Callable[['Writer'], None]] = field(default_factory=list)

    def write(self, fn: Callable[['Writer'], None]):
        self.writers.append(fn)
        return fn

    def chord_at(self, beat: float) -> Chord:
        for b, d, c in self.chords:
            if b - 1e-9 <= beat < b + d - 1e-9:
                return c
        return self.chords[-1][2] if beat >= 0 else self.chords[0][2]


def parse_chart(text: str, meter: int) -> list[tuple[float, float, Chord]]:
    bars = [b.split() for b in text.strip().split('|')]
    out: list[tuple[float, float, Chord]] = []
    for k, toks in enumerate(bars):
        if not toks:
            raise ValueError(f'chord chart bar {k + 1} is empty')
        share = meter / len(toks)
        for j, tok in enumerate(toks):
            b = k * meter + j * share
            if tok == '-':
                if not out:
                    raise ValueError('a chart cannot start with -')
                b0, d0, c0 = out[-1]
                out[-1] = (b0, d0 + share, c0)
            else:
                out.append((b, share, chord(tok)))
    return out


class Cue:
    def __init__(self, id: str, bpm: float, key: str = '', meter: int = 4, seed: int = 1):
        self.id = id
        self.bpm = bpm
        self.key = key
        self.meter = meter
        self.seed = seed
        self.sections: dict[str, Section] = {}
        self.forms: dict[str, list[str]] = {}
        self.parts: dict[str, str] = {}
        #: per-part humanize: timing spread (s, gaussian sigma) and velocity spread
        self.humanize: dict[str, tuple[float, float]] = {}
        #: [(beat, bpm)] tempo changes after the first (a form may add its own)
        self.tempo_changes: list[tuple[float, float]] = []
        self.scene: str | None = None
        self.scene_start = 0.0
        self.handoff_at: float | None = None
        self.handoff: float | None = None

    def fit(self, scene: str, start: float, handoff_at: float | None = None, handoff: float | None = None, gain_db: float = 0.0):
        """
        The scene this cue is fitted to: `start` is the scene time (s) where bar 1 lands. The
        score fades out under the next song's vamp from `handoff_at` (scene s; default the vamp's
        start) over `handoff` s (default tools/score/mixscene.py HANDOFF). Hits are placed in
        scene time (Writer.hit), so they stay on their picture events. `gain_db` trims the cue's level
        in this scene (the mixer sets it from the cue's integrated loudness; a cue with a big
        crescendo peaks further above that than a steady one).
        """
        self.scene_gain_db = gain_db
        self.scene = scene
        self.scene_start = start
        self.handoff_at = handoff_at
        self.handoff = handoff

    def part(self, name: str, instrument: str, timing: float = 0.006, velocity: float = 3.0):
        self.parts[name] = instrument
        self.humanize[name] = (timing, velocity)

    def section(self, name: str, chart: str) -> Section:
        chords = parse_chart(chart, self.meter)
        bars = int(round(sum(d for _, d, _ in chords) / self.meter))
        s = Section(self, name, bars, chords)
        self.sections[name] = s
        return s

    def form(self, name: str, sections: str):
        for s in sections.split():
            if s not in self.sections:
                raise ValueError(f'form {name}: no section {s!r}')
        self.forms[name] = sections.split()

    def build(self, form: str) -> 'Score':
        sc = Score(self, form)
        beat = 0.0
        for k, sname in enumerate(self.forms[form]):
            sec = self.sections[sname]
            sc.sections.append((sname, beat, sec.bars))
            for b, d, c in sec.chords:
                sc.chords.append((beat + b, d, c))
            w = Writer(sc, sec, beat, k, self.forms[form])
            for fn in sec.writers:
                fn(w)
            beat += sec.bars * self.meter
        sc.length = beat
        sc.finish()
        return sc


class Score:
    """a cue laid out in one form: every note and controller in beats from bar 1"""

    def __init__(self, cue: Cue, form: str):
        self.cue = cue
        self.form = form
        self.notes: list[Note] = []
        self.controls: list[Control] = []
        self.marks: list[Mark] = []
        self.sections: list[tuple[str, float, int]] = []
        self.chords: list[tuple[float, float, Chord]] = []
        self.length = 0.0
        self.tempo = TempoMap([(-64.0, cue.bpm)] + cue.tempo_changes)

    def finish(self):
        self.notes.sort(key=lambda n: (n.t, n.part, n.pitch))
        self.controls.sort(key=lambda c: (c.t, c.part, c.cc))
        self.marks.sort(key=lambda m: m.t)

    def bar_time(self, bar: int, beat: float = 1.0) -> float:
        """seconds at bar `bar` (1-based), beat `beat` (1-based)"""
        return self.tempo.seconds((bar - 1) * self.cue.meter + beat - 1)

    def chord_at(self, beat: float) -> Chord:
        for b, d, c in self.chords:
            if b - 1e-9 <= beat < b + d - 1e-9:
                return c
        return self.chords[-1][2]


class Writer:
    """what a section's write function gets: helpers that place parts in the form"""

    def __init__(self, score: Score, sec: Section, start: float, index: int, order: list[str]):
        self.score = score
        self.sec = sec
        self.start = start
        self.index = index
        self.order = order
        self.meter = score.cue.meter

    # -- where we are
    @property
    def next(self) -> str | None:
        """the section that follows this one in the form (None at the end)"""
        return self.order[self.index + 1] if self.index + 1 < len(self.order) else None

    @property
    def prev(self) -> str | None:
        return self.order[self.index - 1] if self.index > 0 else None

    def at(self, bar: int, beat: float = 1.0) -> float:
        """section-relative beat of bar `bar` (1-based in this section), beat `beat`"""
        return (bar - 1) * self.meter + beat - 1

    def _add(self, part: str, t: float, dur: float, pitch: int, vel: int, shift: float = 0.0, tag: str = ''):
        if part not in self.score.cue.parts:
            raise ValueError(f'no part {part!r} (declare it with cue.part)')
        self.score.notes.append(Note(self.start + t, dur, pitch, max(1, min(127, int(round(vel)))), part, shift, tag))

    def mark(self, kind: str, bar: int, beat: float, text: str, picture: float | None = None):
        self.score.marks.append(Mark(self.start + self.at(bar, beat), kind, text, picture))

    def beat_at(self, scene_time: float) -> float:
        """the section-relative beat sounding at a scene time (s), from the cue's fit"""
        return self.score.tempo.beats(scene_time - self.score.cue.scene_start) - self.start

    def hit(self, part: str, picture: float, pitches: str, dur: float = 1.0, dyn: str = 'p', text: str = '', frames: float = 1.0, fps: float = 30.0):
        """
        An accent tied to a picture event at scene time `picture` (s): it sounds `frames` video
        frames after the first frame that shows the event (never before), unhumanized. `pitches`:
        'F1 F2'. The QA checks it in the decoded final file.
        """
        first = math.ceil(picture * fps - 1e-6) / fps
        t = first + frames / fps + HIT_SAFETY
        b = self.beat_at(t)
        for k, p in enumerate(pitches.split()):
            self._add(part, b, dur, midi(p), DYN[dyn] + (0 if k else 2), 0.0, 'hit')
        self.score.marks.append(Mark(self.start + b, 'hit', text or f'{pitches} on the picture event at {picture:.3f} s', picture, part))

    # -- written parts
    def melody(self, part: str, text: str, at: float = 0.0, dyn: str | None = None, arch: float = 6.0,
               contour: float = 0.5, lead: float = 0.0, tag: str = '', transpose: int = 0, roll: float = 0.0):
        """
        A written line from section beat `at` (negative = a pickup before the section).
        Phrasing: `arch` velocity points of rise and fall over each phrase (notes between rests
        of a beat or more), `contour` points per semitone above the phrase's mean pitch;
        long notes lean in, short passing notes ease off. `lead` (s) plays the line that much
        ahead of the beat (a melody leads the accompaniment); `roll` (s) between chord notes.
        """
        where = f'{self.score.cue.id}/{self.sec.name}/{part}'
        ps = parse_line(text, at, self.meter, where)
        if dyn:
            for p in ps:
                p.vel = DYN[dyn] if p.vel == DYN['mp'] else p.vel
        # ties
        merged: list[Parsed] = []
        for p in ps:
            if merged and merged[-1].tie and merged[-1].pitches == p.pitches and abs(merged[-1].t + merged[-1].dur - p.t) < 1e-6:
                merged[-1].dur += p.dur
                merged[-1].tie = p.tie
            else:
                merged.append(p)
        # phrases: split at gaps of a beat or more
        phrases: list[list[Parsed]] = []
        for p in merged:
            if not phrases or p.t - (phrases[-1][-1].t + phrases[-1][-1].dur) >= 1 - 1e-6:
                phrases.append([])
            phrases[-1].append(p)
        for ph in phrases:
            t0 = ph[0].t
            t1 = ph[-1].t + ph[-1].dur
            mean = sum(sum(p.pitches) / len(p.pitches) for p in ph) / len(ph)
            for p in ph:
                u = (p.t - t0) / max(1e-6, t1 - t0)
                v = p.vel + arch * math.sin(math.pi * min(1.0, u * 1.15))
                v += contour * (max(p.pitches) - mean)
                v += 3 if p.dur >= 1 else (-4 if p.dur <= 0.5 else 0)
                if p.accent:
                    v += 12
                if p.ghost:
                    v *= 0.6
                d = p.dur * (0.5 if p.stacc else 1.0)
                for k, q in enumerate(sorted(p.pitches)):
                    self._add(part, p.t, d, q + transpose, v - (2 if k < len(p.pitches) - 1 else 0), -lead + k * roll, tag)

    def notes(self, part: str, text: str, at: float = 0.0, dyn: str | None = None, roll: float = 0.0, tag: str = ''):
        """like melody() without the phrasing: for chords and figures written out"""
        self.melody(part, text, at=at, dyn=dyn, arch=0.0, contour=0.0, roll=roll, tag=tag)

    # -- parts drawn from the chord chart
    def comp(self, part: str, lo: int = 50, hi: int = 65, n: int = 3, dyn: str = 'pp', roll: float = 0.018,
             rhythm: str = '1', below_melody: str | None = None, bars: tuple[int, int] | None = None, accent_first: float = 3):
        """
        Voicings of each chord (rootless, led smoothly, kept under the melody's lowest note
        while that chord sounds when `below_melody` names the melody's part). `rhythm`: beats
        within each chord to strike, e.g. '1' (on the chord), '1 2.5' (and an anticipation).
        """
        prev = None
        vel = DYN[dyn]
        for b, d, c in self._chords(bars):
            below = None
            if below_melody:
                ns = [x.pitch for x in self.score.notes if x.part == below_melody and x.t < self.start + b + d and x.t + x.dur > self.start + b]
                below = min(ns) if ns else None
            v = voice(c, prev, lo, hi, n=n, below=below)
            if not v:
                continue
            prev = v
            for k, r in enumerate(float(x) for x in rhythm.split()):
                if r - 1 >= d - 1e-6:
                    continue
                for j, p in enumerate(v):
                    self._add(part, b + r - 1, d - (r - 1), p, vel + (accent_first if k == 0 else -2) - (j == 0) * 2, j * roll, 'comp')

    def bassline(self, part: str, style: str = 'two', lo: int = 33, hi: int = 50, dyn: str = 'p', bars: tuple[int, int] | None = None,
                 approach: bool = True, octave: int = 2):
        """
        A bass part from the chart. Styles: 'root' (the root, held), 'two' (root on the chord,
        then the fifth or the third halfway through a chord of two beats or more), 'walk'
        (quarter notes: root, chord tone, chord tone, approach). With `approach`, the last beat
        before a chord change leads into the next root by a step.
        """
        vel = DYN[dyn]
        chords = self._chords(bars)
        all_chords = self.sec.chords
        prev_p = None
        for idx, (b, d, c) in enumerate(chords):
            root_p = nearest(c.bass, prev_p if prev_p is not None else 12 * (octave + 1) + 2)
            while root_p < lo:
                root_p += 12
            while root_p > hi:
                root_p -= 12
            # the next chord (in this section or the next one's first)
            nxt = None
            for bb, dd, cc in all_chords:
                if bb >= b + d - 1e-6:
                    nxt = cc
                    break
            if nxt is None and self.next:
                nxt = self.score.cue.sections[self.next].chords[0][2]
            if style == 'root':
                self._add(part, b, d, root_p, vel + 2)
            elif style == 'two':
                if d >= 2 - 1e-6:
                    half = d / 2
                    self._add(part, b, half, root_p, vel + 3)
                    second = nearest(c.fifth, root_p + 5)
                    if second > hi:
                        second -= 12
                    if approach and nxt is not None and d >= 4 - 1e-6:
                        # beat 3: the fifth; beat 4: a step into the next root
                        self._add(part, b + half, 1, second, vel - 2)
                        tgt = nearest(nxt.bass, root_p)
                        step = tgt - 1 if tgt > second else tgt + 1
                        if tgt == root_p:
                            step = second
                        self._add(part, b + half + 1, d - half - 1, step, vel - 5)
                    else:
                        self._add(part, b + half, d - half, second, vel - 2)
                else:
                    self._add(part, b, d, root_p, vel + 1)
            elif style == 'walk':
                tones = [root_p, nearest(c.third or c.fifth, root_p + 4), nearest(c.fifth, root_p + 7)]
                for k in range(int(round(d))):
                    if k == int(round(d)) - 1 and approach and nxt is not None:
                        tgt = nearest(nxt.bass, root_p)
                        p = tgt + (1 if tones[min(k, 2)] > tgt else -1)
                    else:
                        p = tones[min(k, 2)]
                    self._add(part, b + k, 1, p, vel + (3 if k == 0 else -1 if k % 2 else -3))
            prev_p = root_p

    def lh(self, part: str, style: str = 'open5', octave: int = 2, dyn: str = 'pp', bars: tuple[int, int] | None = None, roll: float = 0.03):
        """the piano's left hand: 'root' alone, 'open5' (root and fifth), 'tenth' (root and the third above the octave)"""
        vel = DYN[dyn]
        for b, d, c in self._chords(bars):
            r = 12 * (octave + 1) + c.bass
            if r < 34:
                r += 12
            ps = [r]
            if style == 'open5':
                ps.append(r + ((c.fifth - c.bass) % 12 or 7))
            elif style == 'tenth' and c.third is not None:
                ps.append(r + 12 + (c.third - c.bass) % 12)
            for k, p in enumerate(ps):
                self._add(part, b, d, p, vel + 2 - 3 * k, k * roll, 'lh')

    def pedal(self, part: str, bars: tuple[int, int] | None = None, every: float | None = None, lift: float = 0.03, depress: float = 0.10):
        """
        Legato pedalling: the pedal comes up just as each chord is struck and goes down
        again `depress` s later (seconds, converted at the section's tempo). `every` re-pedals
        that many beats within a long chord.
        """
        tm = self.score.tempo
        for b, d, c in self._chords(bars):
            hits = [b]
            if every:
                k = every
                while k < d - 1e-6:
                    hits.append(b + k)
                    k += every
            for h in hits:
                bt = self.start + h
                spb = 60 / tm.bpm_at(bt)
                self.score.controls.append(Control(bt - lift / spb, 64, 0, part))
                self.score.controls.append(Control(bt + depress / spb, 64, 127, part))

    def pedal_off(self, part: str, bar: int, beat: float = 1.0):
        self.score.controls.append(Control(self.start + self.at(bar, beat), 64, 0, part))

    def pedal_on(self, part: str, beat: float):
        """the sustain pedal down at section beat `beat` (and left down)"""
        self.score.controls.append(Control(self.start + beat, 64, 127, part))

    def cc(self, part: str, cc: int, points: list[tuple[float, float]], step: float = 0.125):
        """a controller curve: [(section beat, value 0-127), ...], straight lines between, sampled every `step` beats"""
        pts = sorted(points)
        for (b0, v0), (b1, v1) in zip(pts, pts[1:]):
            n = max(1, int(round((b1 - b0) / step)))
            for k in range(n):
                u = k / n
                self.score.controls.append(Control(self.start + b0 + u * (b1 - b0), cc, int(round(v0 + u * (v1 - v0))), part))
        b, v = pts[-1]
        self.score.controls.append(Control(self.start + b, cc, int(round(v)), part))

    def expression(self, part: str, lo: float = 80, hi: float = 108, cc: int = 11, peak: float = 0.4, end: float | None = None):
        """
        Bowed phrasing: over each of the part's notes in this section, the controller rises
        from `lo` to `hi` at `peak` of the note and eases back (to `end`, default halfway).
        """
        z = self.start + self.sec.bars * self.meter
        ns = sorted((n for n in self.score.notes if n.part == part and self.start - 1 <= n.t < z), key=lambda n: n.t)
        pts: list[tuple[float, float]] = []
        for n in ns:
            b0 = n.t - self.start
            settle = (lo + hi) / 2 if end is None else end
            pts += [(b0, lo), (b0 + peak * n.dur, hi), (b0 + 0.97 * n.dur, settle)]
        clean: list[tuple[float, float]] = []
        for b, v in sorted(pts):
            if clean and b <= clean[-1][0] + 1e-6:
                clean[-1] = (clean[-1][0], v)
            else:
                clean.append((b, v))
        if len(clean) >= 2:
            self.cc(part, cc, clean)

    # -- percussion drawn as notes (the synth parts read the pitch as a sound)
    def brushes(self, part: str, dyn: str = 'pp', bars: tuple[int, int] | None = None, taps: str = '2 4', sweep: float = 2.0, swing: float = 0.62,
                fills: bool = False):
        """
        Ballad brushes: a sweep every `sweep` beats (pitch 1, its length the sweep), taps on
        `taps` (pitch 2), and with `fills` a swung ghost tap before beat 1 of every other bar.
        """
        vel = DYN[dyn]
        b0, b1 = (0, self.sec.bars) if bars is None else (bars[0] - 1, bars[1])
        for bar in range(b0, b1):
            base = bar * self.meter
            k = 0.0
            while k < self.meter - 1e-6:
                self._add(part, base + k, sweep, 1, vel - 4 + (2 if k == 0 else 0))
                k += sweep
            for tb in (float(x) for x in taps.split()):
                self._add(part, base + tb - 1, 0.25, 2, vel + 2)
            if fills and bar % 2 == 1:
                self._add(part, base + self.meter - 1 + swing, 0.2, 2, vel * 0.55)

    def clock(self, part: str, dyn: str = 'ppp', bars: tuple[int, int] | None = None, every: float = 1.0, start: float | None = None,
              end: float | None = None):
        """a tick-tock on every `every` beats (pitch 1 tick, 2 tock); `start`/`end` (section beats, may be negative) override `bars`"""
        vel = DYN[dyn]
        b0, b1 = (0, self.sec.bars) if bars is None else (bars[0] - 1, bars[1])
        t = b0 * self.meter if start is None else start
        stop = b1 * self.meter if end is None else end
        k = int(round(t / every)) % 2
        while t < stop - 1e-6:
            self._add(part, t, every * 0.5, 1 + (k % 2), vel)
            t += every
            k += 1

    def cut(self, parts: list[str], beat: float, choke: float = 0.06, cc: int = 11):
        """
        A sudden drop at section beat `beat`: every note of `parts` still sounding stops there,
        and the expression controller falls to 0 over `choke` s (no release tail but the room's).
        """
        at = self.start + beat
        spb = 60 / self.score.tempo.bpm_at(at)
        for n in self.score.notes:
            if n.part in parts and n.t < at < n.t + n.dur:
                n.dur = at - n.t + choke / spb
        for p in parts:
            self.score.controls = [c for c in self.score.controls if not (c.part == p and c.cc == cc and c.t > at)]
            before = [c for c in self.score.controls if c.part == p and c.cc == cc and c.t <= at]
            v0 = max(before, key=lambda c: c.t).value if before else 100
            steps = 6
            for k in range(steps + 1):
                self.score.controls.append(Control(at + k * choke / spb / steps, cc, int(round(v0 * (1 - k / steps))), p))

    def _chords(self, bars: tuple[int, int] | None):
        if bars is None:
            return self.sec.chords
        a = (bars[0] - 1) * self.meter
        z = bars[1] * self.meter
        return [(b, d, c) for b, d, c in self.sec.chords if a - 1e-6 <= b < z - 1e-6]
