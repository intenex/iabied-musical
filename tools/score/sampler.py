"""
Render notes through an SFZ instrument with sfizz_render (offline, sample-accurate).

A part's notes and controllers become a one-track MIDI file at the score's tempo; the
instrument's mapping in tools/score/sfz/ is copied next to it with `#define $LIB <path>`
in front, and sfizz_render writes a 32-bit float stereo WAV.
"""
from __future__ import annotations

import random
import subprocess
from pathlib import Path

import mido
import numpy as np
import soundfile as sf

from .config import LIB, SFIZZ, SFZ_DIR, SR
from .notation import Control, Note, TempoMap

TPB = 960


def resolve_sfz(name: str, dst_dir: Path) -> Path:
    src = SFZ_DIR / name
    if not src.exists():
        raise FileNotFoundError(f'no mapping {src}')
    if not LIB.exists():
        raise FileNotFoundError(f'no sample libraries at {LIB} (set IABIED_SCORE_LIB)')
    dst_dir.mkdir(parents=True, exist_ok=True)
    out = dst_dir / name
    # hint_ram_based: load every sample whole. Offline, sfizz's streaming sometimes leaves a voice
    # silent after its preloaded head (~0.2 s); in RAM there is nothing left to stream.
    out.write_text(f'#define $LIB {LIB}\n<control>\nhint_ram_based=1\n' + src.read_text())
    return out


def realize(notes: list[Note], controls: list[Control], tempo: TempoMap, offset: float, humanize: tuple[float, float], seed: int):
    """
    Notes and controllers in seconds (offset = where bar 1 lands), humanized:
    a seeded gaussian timing spread (clipped at 2.5 sigma) and velocity spread.
    Returns [(t_on, t_off, pitch, vel)], [(t, cc, value)].
    """
    rng = random.Random(seed)
    sig_t, sig_v = humanize
    out = []
    for n in notes:
        jt = max(-2.5 * sig_t, min(2.5 * sig_t, rng.gauss(0, sig_t))) if sig_t else 0.0
        jv = max(-2.5 * sig_v, min(2.5 * sig_v, rng.gauss(0, sig_v))) if sig_v else 0.0
        if n.tag == 'hit':  # a hit tied to a picture event stays exactly where it was put
            jt = 0.0
        t0 = offset + tempo.seconds(n.t) + n.shift + jt
        t1 = offset + tempo.seconds(n.t + n.dur) + n.shift + jt
        out.append((max(0.0, t0), max(t0 + 0.02, t1 - 0.004), n.pitch, max(1, min(127, int(round(n.vel + jv))))))
    # one key, one note at a time: a note ends just before the next strike of its key. (A MIDI
    # note-off ends every voice on its key, so with humanizing a repeated note could otherwise
    # start a few ms before the previous one's note-off and be killed by it.)
    by_key: dict[int, list[int]] = {}
    for i, e in enumerate(out):
        by_key.setdefault(e[2], []).append(i)
    for idx in by_key.values():
        idx.sort(key=lambda i: out[i][0])
        for a, b in zip(idx, idx[1:]):
            t0, t1, p, v = out[a]
            if out[b][0] < t1 + 0.002:
                out[a] = (t0, max(t0 + 0.01, out[b][0] - 0.002), p, v)
    ccs = [(max(0.0, offset + tempo.seconds(c.t)), c.cc, max(0, min(127, c.value))) for c in controls]
    return out, ccs


def write_midi(path: Path, events: list[tuple[float, float, int, int]], ccs: list[tuple[float, int, int]], end: float, name: str = 'part',
               bpm: float = 120.0, init_cc: dict[int, int] | None = None):
    """a one-track MIDI file in seconds (one fixed tempo: the times are already absolute)"""
    tempo = mido.bpm2tempo(bpm)
    spt = tempo / 1e6 / TPB  # seconds per tick
    msgs: list[tuple[int, int, mido.Message]] = []
    for c, v in (init_cc or {}).items():
        msgs.append((0, 0, mido.Message('control_change', control=c, value=v)))
    for t, cc, v in ccs:
        msgs.append((int(round(t / spt)), 1, mido.Message('control_change', control=cc, value=v)))
    for t0, t1, p, v in events:
        # note-offs sort before note-ons at the same tick so a repeated note re-strikes
        msgs.append((int(round(t1 / spt)), 0, mido.Message('note_off', note=p, velocity=0)))
        msgs.append((int(round(t0 / spt)), 2, mido.Message('note_on', note=p, velocity=v)))
    # sfizz_render --use-eot stops at the last event it plays (it skips the end-of-track's own
    # delay), so an unused controller at `end` holds the file open for the ring-out
    msgs.append((int(round(end / spt)), 3, mido.Message('control_change', control=102, value=0)))
    msgs.sort(key=lambda m: (m[0], m[1]))
    mf = mido.MidiFile(ticks_per_beat=TPB)
    tr = mido.MidiTrack()
    mf.tracks.append(tr)
    tr.append(mido.MetaMessage('track_name', name=name, time=0))
    tr.append(mido.MetaMessage('set_tempo', tempo=tempo, time=0))
    last = 0
    for tick, _, m in msgs:
        m.time = tick - last
        tr.append(m)
        last = tick
    tr.append(mido.MetaMessage('end_of_track', time=max(0, int(round(end / spt)) - last)))
    path.parent.mkdir(parents=True, exist_ok=True)
    mf.save(str(path))


#: a note whose first SILENT_WINDOW s holds no sample above SILENT_LEVEL did not render
SILENT_WINDOW = 0.25
SILENT_LEVEL = 1e-6
CHECK_HELD = 1.0
RENDER_TRIES = 4


def silent_notes(x: np.ndarray, events) -> list[tuple[float, int]]:
    """
    Notes with digital silence where they should sound: at their start, or in any 50 ms of their
    first CHECK_HELD s while held (where a streamed voice would die; later a short sample, a pizz,
    may simply have ended).
    """
    a = np.abs(x).max(axis=1)
    out = []
    hop = int(0.05 * SR)
    for t0, t1, p, v in events:
        i = int(t0 * SR)
        j = min(len(a), max(i + int(SILENT_WINDOW * SR), int(min(t1, t0 + CHECK_HELD) * SR)))
        if j <= i:
            continue
        seg = a[i:j]
        n = len(seg) // hop
        if seg[:int(SILENT_WINDOW * SR)].max() < SILENT_LEVEL or (n and seg[:n * hop].reshape(n, hop).max(1).min() < SILENT_LEVEL):
            out.append((round(t0, 3), p))
    return out


def render_sfz(sfz_name: str, events, ccs, end: float, work: Path, tag: str, init_cc: dict[int, int] | None = None) -> np.ndarray:
    """
    Render through sfizz; returns float32 stereo (n, 2) of exactly `end` seconds. Every note is
    checked to have sounded (sfizz, rarely and not reproducibly, renders a file of silence);
    a render with a silent note is redone, up to RENDER_TRIES times.
    """
    work.mkdir(parents=True, exist_ok=True)
    sfz = resolve_sfz(sfz_name, work / 'sfz')
    mid = work / f'{tag}.mid'
    wav = work / f'{tag}.sfizz.wav'
    write_midi(mid, events, ccs, end, name=tag, init_cc=init_cc)
    n = int(round(end * SR))
    for attempt in range(1, RENDER_TRIES + 1):
        r = subprocess.run(['nice', '-n', '10', str(SFIZZ), '--sfz', str(sfz), '--midi', str(mid), '--wav', str(wav), '-s', str(SR), '-q', '3', '-p', '256',
                            '--use-eot', '--f32'], capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError(f'sfizz_render failed for {tag}:\n{r.stdout[-2000:]}\n{r.stderr[-2000:]}')
        for line in (r.stdout + r.stderr).splitlines():
            if 'rror' in line or 'nknown' in line or 'nsupported' in line:
                print(f'  sfizz [{tag}]: {line.strip()}')
        x, sr = sf.read(str(wav), dtype='float32', always_2d=True)
        wav.unlink()
        if sr != SR:
            raise RuntimeError(f'{wav}: {sr} Hz, wanted {SR}')
        if len(x) < n:
            x = np.vstack([x, np.zeros((n - len(x), 2), np.float32)])
        x = x[:n]
        bad = silent_notes(x, events)
        if not bad:
            return x
        print(f'  sfizz [{tag}]: {len(bad)} note(s) did not sound (first at {bad[0][0]} s, key {bad[0][1]}); rendering again ({attempt}/{RENDER_TRIES})')
    raise RuntimeError(f'sfizz_render for {tag}: notes still silent after {RENDER_TRIES} renders: {bad[:5]}')
