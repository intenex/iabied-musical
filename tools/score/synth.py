"""
The parts no sample library has, synthesized: celesta, brushes, a ticking clock, and the
felt piano's key mechanics. Every one is deterministic (seeded noise, seeded phases).

Each takes realized events [(t_on, t_off, pitch, vel)] in seconds and returns stereo
float32 (n, 2) of `length` seconds.
"""
from __future__ import annotations

import numpy as np
from scipy import signal

from .config import SR
from .dsp import butter_band
from .theory import hz


def _rng(seed: int, k: int) -> np.random.Generator:
    return np.random.default_rng((seed * 1_000_003 + k) & 0x7FFFFFFF)


def _place(out: np.ndarray, x: np.ndarray, t: float, pan: float):
    i = int(round(t * SR))
    if i < 0:
        x = x[-i:]
        i = 0
    if i >= len(out):
        return
    n = min(len(x), len(out) - i)
    th = (pan + 1) * np.pi / 4
    out[i:i + n, 0] += x[:n] * np.cos(th) * np.sqrt(2)
    out[i:i + n, 1] += x[:n] * np.sin(th) * np.sqrt(2)


# ---------------------------------------------------------------- celesta

#: free-free bar modes (ratio, level dB at full brightness, decay as a fraction of the fundamental's)
CELESTA_MODES = [(1.0, 0.0, 1.0), (2.0, -22.0, 0.45), (2.756, -16.0, 0.10), (5.404, -26.0, 0.045), (8.933, -34.0, 0.022)]


def celesta(events, length: float, seed: int = 11, decay: float = 1.7, damp: float = 0.14) -> np.ndarray:
    """
    Modal celesta: steel bars over wooden resonators, struck by felt hammers. A strong
    fundamental (with a faint slow beat from a twin a cent away), a weak octave, and the bar's
    inharmonic overtones that die within a tenth of a second; soft notes are darker.
    `decay`: the fundamental's 1/e time at C5 (shorter up high); `damp`: after note-off.
    """
    out = np.zeros((int(round(length * SR)), 2), np.float32)
    for k, (t0, t1, p, v) in enumerate(events):
        rng = _rng(seed, k)
        f = hz(p)
        b = v / 127
        amp = b ** 1.5
        tau0 = decay * (523.25 / f) ** 0.55
        hold = max(0.05, t1 - t0)
        n = int(min(hold + 6 * damp, 7 * tau0) * SR) + 1
        t = np.arange(n) / SR
        damper = np.where(t < hold, 1.0, np.exp(-(t - hold) / damp))
        x = np.zeros(n)
        for ratio, lvl, tsc in CELESTA_MODES:
            fk = f * ratio
            if fk > SR / 2 * 0.9:
                continue
            g = 10 ** ((lvl - (1 - b) * (8 if ratio > 1.5 else 0)) / 20)
            ph = rng.uniform(0, 2 * np.pi)
            x += g * np.sin(2 * np.pi * fk * t + ph) * np.exp(-t / (tau0 * tsc))
            if ratio == 1.0:
                x += 0.22 * np.sin(2 * np.pi * fk * 2 ** (1.1 / 1200) * t + ph + 1.3) * np.exp(-t / (tau0 * 1.15))
        x *= damper
        att = int(0.0018 * SR)
        x[:att] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(att) / att)
        # the felt hammer's touch
        nb = int(0.005 * SR)
        click = butter_band(rng.standard_normal(nb), 1800, 5200, order=2) * np.exp(-np.arange(nb) / (0.0012 * SR))
        x[:nb] += click * 0.02 * b
        _place(out, (x * amp * 0.5).astype(np.float32), t0, pan=np.clip((p - 79) / 30, -0.35, 0.35))
    return out


# ---------------------------------------------------------------- brushes

SWEEP, TAP = 1, 2


def brushes(events, length: float, seed: int = 23) -> np.ndarray:
    """
    A brushed snare: pitch 1 is a sweep (the brush stirring the head for the note's length:
    filtered noise that swells and fades, grainy with bristles), pitch 2 a tap (a soft
    splash of bristles, the wires answering, a little of the head's ring).
    """
    out = np.zeros((int(round(length * SR)), 2), np.float32)
    for k, (t0, t1, p, v) in enumerate(events):
        rng = _rng(seed, k)
        b = v / 127
        if p == SWEEP:
            d = max(0.15, t1 - t0)
            n = int(d * SR)
            u = np.arange(n) / n
            env = np.where(u < 0.35, (u / 0.35) ** 1.2, ((1 - u) / 0.65) ** 1.6)
            grain = 1 + 0.35 * butter_band(rng.standard_normal(n), None, 40, order=2) / 0.05
            noise = rng.standard_normal(n)
            x = butter_band(noise, 1400, 9000, order=2) + 0.25 * butter_band(noise, 450, 1400, order=2)
            x *= env * np.clip(grain, 0.3, 1.7) * 0.11 * b
            # the brush circles the head: drift a little across the stereo field
            n2 = len(x)
            panv = 0.08 + 0.16 * np.sin(np.pi * np.arange(n2) / n2 + rng.uniform(0, 1))
            i = int(round(t0 * SR))
            m = min(n2, len(out) - i)
            if m > 0:
                th = (panv[:m] + 1) * np.pi / 4
                out[i:i + m, 0] += (x[:m] * np.cos(th) * np.sqrt(2)).astype(np.float32)
                out[i:i + m, 1] += (x[:m] * np.sin(th) * np.sqrt(2)).astype(np.float32)
        else:
            n = int(0.25 * SR)
            t = np.arange(n) / SR
            noise = rng.standard_normal(n)
            splash = butter_band(noise, 1500, 8000, order=2) * np.exp(-t / 0.011)
            att = int(0.0025 * SR)
            splash[:att] *= np.linspace(0, 1, att)
            wires = butter_band(rng.standard_normal(n), 3000, 9000, order=2) * np.exp(-t / 0.055) * 0.32
            head = (np.sin(2 * np.pi * 188 * t) * np.exp(-t / 0.04) * 0.10 + np.sin(2 * np.pi * 331 * t) * np.exp(-t / 0.025) * 0.05)
            x = (splash + wires + head) * 0.5 * b
            _place(out, x.astype(np.float32), t0, pan=0.14)
    return out


# ---------------------------------------------------------------- the kitchen clock

#: a small wooden-cased wall clock: the escapement's modes (Hz, decay s, level)
TICK_MODES = [(2350, 0.006, 1.0), (3550, 0.0035, 0.5), (1480, 0.009, 0.6), (720, 0.012, 0.3), (5200, 0.002, 0.15)]


def clock(events, length: float, seed: int = 31, pan: float = -0.4) -> np.ndarray:
    """a small wall clock: pitch 1 'tick', pitch 2 'tock' (the same escapement a little lower)"""
    out = np.zeros((int(round(length * SR)), 2), np.float32)
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    for k, (t0, t1, p, v) in enumerate(events):
        rng = _rng(seed, k)
        sc = 1.0 if p == 1 else 0.875
        x = np.zeros(n)
        for f, tau, g in TICK_MODES:
            x += g * np.sin(2 * np.pi * f * sc * t + rng.uniform(0, 6.28)) * np.exp(-t / tau)
        click = butter_band(rng.standard_normal(int(0.0015 * SR)), 600, 4500, order=2) * 0.35
        x[:len(click)] += click
        x *= (v / 127) * 0.25 * 10 ** (rng.normal(0, 0.4) / 20)
        _place(out, x.astype(np.float32), t0, pan=pan)
    return out


# ---------------------------------------------------------------- the felt piano's mechanics


def felt_mechanics(events, length: float, seed: int = 41) -> np.ndarray:
    """
    The soft 'thock' of a felt-strip piano: under every note, the key bottoming out and the
    felted hammer landing (a short low thump and a breath of felt noise), louder with velocity.
    """
    out = np.zeros((int(round(length * SR)), 2), np.float32)
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    for k, (t0, t1, p, v) in enumerate(events):
        rng = _rng(seed, k)
        b = (v / 127) ** 1.3
        f = rng.uniform(95, 140)
        thump = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.018)
        felt = butter_band(rng.standard_normal(n), 180, 900, order=2) * np.exp(-t / 0.009) * 0.6
        att = int(0.003 * SR)
        x = thump + felt
        x[:att] *= np.linspace(0, 1, att)
        _place(out, (x * b * 0.03).astype(np.float32), t0 - 0.004, pan=np.clip((p - 60) / 40, -0.4, 0.4))
    return out


# ---------------------------------------------------------------- a soft low pulse (a heartbeat under the floor)


def pulse(events, length: float, seed: int = 53) -> np.ndarray:
    """a muffled low thump per note: a sine at the pitch, dropping into it from a little above, with a touch of its octave"""
    out = np.zeros((int(round(length * SR)), 2), np.float32)
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    for k, (t0, t1, p, v) in enumerate(events):
        f = hz(p)
        ph = 2 * np.pi * np.cumsum(f * (1 + 0.15 * np.exp(-t / 0.03))) / SR
        x = (np.sin(ph) + 0.25 * np.sin(2 * ph)) * np.exp(-t / 0.16)
        att = int(0.006 * SR)
        x[:att] *= np.linspace(0, 1, att)
        _place(out, (x * (v / 127) ** 1.4 * 0.4).astype(np.float32), t0, pan=0.0)
    return out


SYNTHS = {'celesta': celesta, 'brushes': brushes, 'clock': clock, 'felt-mechanics': felt_mechanics, 'pulse': pulse}
