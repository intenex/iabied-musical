"""
Measurement QA for a score render (nobody here can listen, so everything is measured).

    venv/bin/python -m tools.score.qa cue   <render dir>                 the cue on its own
    venv/bin/python -m tools.score.qa scene <mix dir> [--final FILE]     a cue mixed under a scene

cue:   integrated loudness, true peak, loudness range, clipped samples; the energy share by
       band (sub-60 Hz, which phones don't play; the 200 Hz-6 kHz phone band; 1-4 kHz, where
       speech lives); each part's level while it plays; a spectrogram and a piano roll (PNG).
scene: all of that for the score as mixed, plus: the score's level against the dialogue
       during every line and in the gaps between lines; the score's 1-4 kHz energy under
       speech against the dialogue's; the final mix's loudness against the site's scenes;
       every mark (a phrase end aimed at a pause, a swell) checked against the pauses; every
       hit tied to a picture event checked to land one frame after it, never before, in the
       decoded final file (--final: the m4a or the muxed mp4).
Writes report.txt, spectrogram.png and pianoroll.png into the folder.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import mido
import numpy as np

from . import dsp
from .config import SR, TIMING
from .spot import pauses

BANDS = [('sub <60 Hz', 20, 60), ('low 60-200', 60, 200), ('phone 200-6k', 200, 6000), ('speech 1-4k', 1000, 4000), ('air >6k', 6000, 20000)]
#: the site's scene mixes measure -18.0 LUFS integrated (public/show/audio, 2026-10-11)
SITE_LUFS = -18.0
FPS = 30


def level_report(x: np.ndarray, name: str) -> list[str]:
    r = dsp.ebur128(x)
    clip = int((np.abs(x) >= 0.999).sum())
    shares = dsp.band_share(x, [(lo, hi) for _, lo, hi in BANDS])
    out = [f'{name}: {r["I"]:.1f} LUFS integrated, true peak {dsp.true_peak(x):.1f} dBTP, LRA {r["LRA"]:.1f} LU, clipped samples {clip}']
    out.append('  energy by band: ' + ', '.join(f'{b[0]} {100 * s:.1f}%' for b, s in zip(BANDS, shares)))
    return out


def part_levels(stems: Path) -> list[str]:
    out = ['  each part while it plays (K-weighted, frames within 20 dB of its loudest):']
    for f in sorted(stems.glob('*.wav')):
        x = dsp.read_audio(f)
        k = dsp.k_weight(x)
        p = (k ** 2).sum(1)
        hop = int(0.4 * SR)
        n = len(p) // hop
        if n == 0:
            continue
        e = p[:n * hop].reshape(n, hop).mean(1)
        lv = 10 * np.log10(e + 1e-20) - 0.691
        act = lv > lv.max() - 20
        out.append(f'    {f.stem:10s} {10 * np.log10(e[act].mean() + 1e-20) - 0.691:6.1f} LUFS active ({act.sum() * 0.4:5.1f} s), peak {dsp.db(np.abs(x).max()):6.1f} dBFS')
    return out


def read_midi(path: Path) -> dict[str, list[tuple[float, float, int, int]]]:
    mf = mido.MidiFile(str(path))
    tempo = 500000
    for m in mf.tracks[0]:
        if m.type == 'set_tempo':
            tempo = m.tempo
    spt = tempo / 1e6 / mf.ticks_per_beat
    parts = {}
    for tr in mf.tracks[1:]:
        name = next((m.name for m in tr if m.type == 'track_name'), 'part')
        t = 0
        on = {}
        ev = []
        for m in tr:
            t += m.time
            if m.type == 'note_on' and m.velocity > 0:
                on.setdefault(m.note, []).append((t, m.velocity))
            elif m.type in ('note_off', 'note_on') and on.get(m.note):
                t0, v = on[m.note].pop(0)
                ev.append((t0 * spt, t * spt, m.note, v))
        parts[name] = ev
    return parts


COLORS = {'piano': '#2a6fdb', 'bass': '#7a4b2a', 'cello': '#c2410c', 'celesta': '#9333ea', 'brushes': '#6b7280', 'clock': '#059669',
          'vc': '#b45309', 'vla': '#16a34a', 'vln': '#0891b2', 'flute': '#db2777', 'pulse': '#4b5563'}


def pianoroll(png: Path, midi: Path, info: dict, offset: float, timing: dict | None, ps, title: str, until: float | None = None):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    parts = read_midi(midi)
    pitched = {k: v for k, v in parts.items() if k not in ('brushes', 'clock')}
    perc = {k: v for k, v in parts.items() if k in ('brushes', 'clock')}
    end = until or max(t1 for v in parts.values() for _, t1, _, _ in v) + offset + 1
    fig, (ax, ax2) = plt.subplots(2, 1, figsize=(24, 11), sharex=True, gridspec_kw={'height_ratios': [8, 1]})
    if timing:
        for ln in timing['lines']:
            c = '#fde68a' if ln['speaker'] == 'JUNE' else '#bfdbfe'
            ax.axvspan(ln['t0'], ln['t1'], ymin=0.94, ymax=1.0, color=c, lw=0)
            ax.text(ln['t0'] + 0.05, 104, ln['speaker'][0] + ': ' + ' '.join(w['text'] for w in ln['words'])[:46], fontsize=6.5, va='center', clip_on=True)
            ax.axvspan(ln['t0'], ln['t1'], ymin=0, ymax=0.94, color=c, alpha=0.18, lw=0)
    for a, b in ps:
        ax.axvspan(a, b, color='white', alpha=0.9, lw=0, zorder=0.5)
        ax2.axvspan(a, b, color='#e5e7eb', lw=0)
    for s in info['sections']:
        t = s['t'] + offset
        ax.axvline(t, color='#111827', lw=1.2)
        ax.text(t + 0.08, 30.5, f'{s["name"]} (bar {s["bar"]})', fontsize=9, weight='bold')
    for c in info['chords']:
        ax.text(c['t'] + offset + 0.05, 98.5, c['symbol'], fontsize=8, color='#374151')
    for m in info.get('marks', []):
        ax.axvline(m['t'] + offset, color='#dc2626', lw=0.8, ls='--')
    for name, ev in pitched.items():
        col = COLORS.get(name, '#000')
        for t0, t1, p, v in ev:
            ax.add_patch(plt.Rectangle((t0 + offset, p - 0.4), t1 - t0, 0.8, color=col, alpha=0.35 + 0.65 * v / 127, lw=0))
        ax.plot([], [], color=col, lw=6, label=name)
    for k, (name, ev) in enumerate(sorted(perc.items())):
        col = COLORS.get(name, '#000')
        for t0, t1, p, v in ev:
            y = k + (0.3 if p == 2 else 0)
            ax2.add_patch(plt.Rectangle((t0 + offset, y), max(0.04, t1 - t0) if name == 'brushes' and p == 1 else 0.05, 0.3, color=col, alpha=0.3 + 0.7 * v / 127, lw=0))
        ax2.text(0.1 + offset, k + 0.15, name, fontsize=8)
    ax.set_ylim(30, 106)
    ax.set_xlim(0, end)
    ax2.set_ylim(0, max(1, len(perc)))
    ax2.set_yticks([])
    ax.set_yticks(range(36, 100, 12))
    ax.set_yticklabels([f'C{o}' for o in range(2, 8)])
    ax.grid(axis='y', color='#e5e7eb', lw=0.5)
    ax.legend(loc='lower right', fontsize=9)
    ax.set_title(title, fontsize=12)
    ax2.set_xlabel('seconds')
    ax2.set_xticks(np.arange(0, end + 1, 2))
    fig.tight_layout()
    fig.savefig(png, dpi=90)
    plt.close(fig)


def spectrogram(png: Path, panels: list[tuple[str, np.ndarray]], timing: dict | None, until: float | None = None):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from scipy import signal
    fig, axes = plt.subplots(len(panels), 1, figsize=(24, 4.2 * len(panels)), sharex=True, squeeze=False)
    for ax, (name, x) in zip(axes[:, 0], panels):
        m = x.mean(1) if x.ndim == 2 else x
        f, t, S = signal.spectrogram(m, fs=SR, nperseg=4096, noverlap=3072, window='hann', mode='psd')
        S = 10 * np.log10(S + 1e-16)
        top = np.percentile(S, 99.7)
        ax.pcolormesh(t, f, S, vmin=top - 75, vmax=top, cmap='magma', shading='auto')
        ax.set_yscale('log')
        ax.set_ylim(40, 16000)
        for fy in (60, 200, 1000, 4000, 6000):
            ax.axhline(fy, color='#93c5fd', lw=0.6, ls=':')
        if timing:
            for ln in timing['lines']:
                ax.axvspan(ln['t0'], ln['t1'], ymin=0.97, ymax=1, color='#fde68a' if ln['speaker'] == 'JUNE' else '#bfdbfe', lw=0)
        ax.set_ylabel(name + ' (Hz)')
        if until:
            ax.set_xlim(0, until)
    axes[-1, 0].set_xlabel('seconds (dotted: 60, 200, 1k, 4k, 6k Hz)')
    fig.tight_layout()
    fig.savefig(png, dpi=80)
    plt.close(fig)


def cue_qa(d: Path) -> list[str]:
    info = json.loads(next(d.glob('*.json')).read_text())
    wav = d / f'{info["cue"]}.wav'
    x = dsp.read_audio(wav)
    rep = [f'cue {info["cue"]} [{info["form"]}{", loop" if info["loop"] else ""}] {info["bpm"]} BPM {info["key"]}, {len(x) / SR:.2f} s']
    rep += level_report(x, 'cue')
    rep += part_levels(d / 'stems')
    m4a = d / f'{info["cue"]}.m4a'
    if m4a.exists():
        y = dsp.read_audio(m4a)
        rep.append(f'  m4a: {dsp.ebur128(y)["I"]:.1f} LUFS, true peak {dsp.true_peak(y):.1f} dBTP, {len(y) / SR:.2f} s')
    if info['loop']:
        seam = np.abs(x[-64:].mean(0) - x[:64].mean(0)).max()
        jump = dsp.db(np.abs(x[0] - x[-1]).max())
        rep.append(f'  loop seam: last-to-first sample step {jump:.1f} dBFS (the file loops onto itself; the ring-out is folded into bar 1)')
    pianoroll(d / 'pianoroll.png', d / f'{info["cue"]}.mid', info, 0.0, None, [], f'{info["cue"]} [{info["form"]}]: piano roll')
    spectrogram(d / 'spectrogram.png', [('cue', x)], None)
    return rep


def scene_qa(d: Path, final: Path | None) -> list[str]:
    meta = json.loads((d / 'mix.json').read_text())
    scene = meta['scene']
    timing = json.loads((TIMING / f'{scene}.json').read_text())
    info = meta['cue_info']
    start = meta['start']
    dia = dsp.read_audio(d / 'dialogue.wav')
    score = dsp.read_audio(d / 'score.wav')
    mix = dsp.read_audio(d / 'mix.wav')
    rep = [f'scene {scene} with {info["cue"]} [{info["form"]}] from {start:.2f} s ({meta["note"]})']
    rep += level_report(mix, 'final mix (wav)')
    I = dsp.ebur128(mix)['I']
    rep.append(f'  against the site: {I - SITE_LUFS:+.1f} LU from {SITE_LUFS} LUFS')
    rep += level_report(score, 'score as mixed')
    dI = dsp.ebur128(dia)['I']
    sI = dsp.ebur128(score)['I']
    rep.append(f'  score {sI - dI:+.1f} LU against the dialogue, integrated over the scene')
    # per line and in the gaps
    lines = [(ln['t0'], ln['t1']) for ln in timing['lines']]
    ps = pauses(scene)
    music_end = meta.get('score_end', len(score) / SR)
    rep.append('  per line: dialogue and score loudness over the line (K-weighted, ungated), score under dialogue:')
    worst = -1e9
    for ln, (a, b) in zip(timing['lines'], lines):
        if a >= music_end:
            continue
        b2 = min(b, music_end)
        ld = dsp.span_loudness(dia, [(a, b2)])
        ls = dsp.span_loudness(score, [(a, b2)])
        worst = max(worst, ls - ld)
        words = ' '.join(w['text'] for w in ln['words'])
        rep.append(f'    {a:6.2f}-{b2:6.2f} {ln["speaker"][:5]:5s} dia {ld:6.1f}  score {ls:6.1f}  ({ls - ld:+5.1f} LU)  {words[:60]}')
    gaps = [(a, b) for a, b in ps if b - a >= 0.3 and a < music_end]
    if gaps:
        lg = dsp.span_loudness(score, [(a, min(b, music_end)) for a, b in gaps])
        lu = dsp.span_loudness(score, [(a, min(b, music_end)) for a, b in lines if a < music_end])
        rep.append(f'  score in the pauses (>= 0.3 s): {lg:.1f} LUFS; under the lines: {lu:.1f} LUFS ({lg - lu:+.1f} dB in the pauses); loudest line-relative: {worst:+.1f} LU')
    # 1-4 kHz under speech
    sp = [(a, min(b, music_end)) for a, b in lines if a < music_end]
    bd = dsp.butter_band(dia, 1000, 4000)
    bs = dsp.butter_band(score, 1000, 4000)

    def e(x, spans):
        return 10 * np.log10(sum((x[int(a * SR):int(b * SR)] ** 2).sum() for a, b in spans) / max(1, sum(int(b * SR) - int(a * SR) for a, b in spans)) + 1e-20)

    rep.append(f'  1-4 kHz under speech: dialogue {e(bd, sp):.1f} dB, score {e(bs, sp):.1f} dB ({e(bs, sp) - e(bd, sp):+.1f} dB)')
    # level smoothness: the duck's gain curve
    if (d / 'duck.json').exists():
        dk = json.loads((d / 'duck.json').read_text())
        g = np.array(dk['gain_db'])
        step = np.abs(np.diff(g)).max() / dk['hop']
        rep.append(f'  duck: {dk["min_db"]:.1f} dB under the lines, ramps {dk["attack"] * 1000:.0f} ms down / {dk["release"] * 1000:.0f} ms up, '
                   f'steepest {step:.0f} dB/s, {dk["releases"]} release(s) in the scene (gaps under {dk["hold_gap"]:.2f} s held: no pumping)')
    shift = start - info.get('bar1', 0.0)  # cue-file time -> scene time
    # marks against the pauses
    for m in info.get('marks', []):
        if m.get('picture') is not None:
            continue
        t = m['t'] + shift
        if m['kind'] not in ('phrase', 'swell'):
            rep.append(f'  mark {m["kind"]:6s} {t:6.2f} s: {m["text"]}')
            continue
        hit = next(((a, b) for a, b in ps if a - 0.03 <= t <= b - 0.05), None)
        near = min(ps, key=lambda p: min(abs(p[0] - t), abs(p[1] - t)))
        where = f'in the pause {hit[0]:.2f}-{hit[1]:.2f}' if hit else f'NOT in a pause (nearest {near[0]:.2f}-{near[1]:.2f})'
        rep.append(f'  mark {m["kind"]:6s} {t:6.2f} s {where}: {m["text"]}')
    lag = 0
    if final:
        y = dsp.read_audio(final)
        from scipy import signal
        seg = slice(int(5 * SR), int(15 * SR))
        c = signal.correlate(y[seg, 0], mix[seg, 0], mode='full', method='fft')
        lag = int(np.argmax(c) - (seg.stop - seg.start - 1))
        rep.append(f'  decoded final {final.name}: {len(y) / SR:.3f} s, {dsp.ebur128(y)["I"]:.1f} LUFS, true peak {dsp.true_peak(y):.1f} dBTP, lag against the mix {lag} samples')
    # hits tied to picture events: the onset measured in the score as mixed, moved by the final file's measured lag
    hits = [m for m in info.get('marks', []) if m.get('picture') is not None]
    if not hits:
        rep.append('  picture hits: none in this cue (no musical hit is tied to a picture event)')
    for m in hits:
        t_pic = m['picture']
        first = np.ceil(t_pic * FPS - 1e-6) / FPS
        placed = m['t'] + shift
        # the onset in the hit's own part (the cue's stem, moved to scene time) where the other parts can't blur it
        stem = Path(meta['cue_dir']) / 'stems' / f'{m.get("part")}.wav'
        if m.get('part') and stem.exists():
            y_part = dsp.read_audio(stem)
            heard = onset_near(y_part, m['t'], win=0.08) + shift + lag / SR
        else:
            heard = onset_near(score, placed, win=0.08) + lag / SR
        f_first = (heard - first) * FPS
        f_event = (heard - t_pic) * FPS
        ok = 0.5 <= f_first <= 1.6 and heard > t_pic
        where = f'in {final.name}' if final else 'in the mix (no --final given)'
        rep.append(f'  hit "{m["text"]}": picture event {t_pic:.3f} s, first frame showing it {first:.3f} s; placed {placed:.3f} s, '
                   f'heard {heard:.3f} s {where}: {f_first:+.2f} frames after that frame ({f_event:+.2f} after the event) {"OK" if ok else "FIX: want +1 frame"}')
    until = timing['duration']
    pianoroll(d / 'pianoroll.png', d / 'cue.mid', info, shift, timing, ps, f'{scene} + {info["cue"]}: the score against the dialogue (shaded: lines; white: pauses; red dashes: marks)', until)
    spectrogram(d / 'spectrogram.png', [('score as mixed', score), ('dialogue', dia), ('final mix', mix)], timing, until)
    return rep


def onset_near(y: np.ndarray, t: float, win: float = 0.25, band: tuple[float | None, float | None] = (None, None)) -> float:
    """
    The attack within +-win of t (s): where the 1 ms-smoothed level (dB, optionally of one
    band) rises fastest, then walked back to where that rise began (10% of the jump).
    """
    a = max(0, int((t - win) * SR))
    b = min(len(y), int((t + win) * SR))
    m = np.asarray(y[a:b], np.float64)
    m = m.mean(1) if m.ndim == 2 else m
    if band != (None, None):
        m = dsp.butter_band(m, band[0], band[1], order=2)
    k = max(1, int(0.001 * SR))
    e = np.sqrt(np.convolve(m * m, np.ones(k) / k, mode='same')) + 1e-9
    lv = 20 * np.log10(e)
    d = np.zeros_like(lv)
    s = int(0.002 * SR)
    d[s:] = lv[s:] - lv[:-s]
    j = int(np.argmax(d))
    base = lv[max(0, j - 2 * s)]
    top = lv[min(len(lv) - 1, j + 3 * s)]
    thr = base + 0.1 * (top - base)
    i = j
    while i > 0 and lv[i] > thr:
        i -= 1
    return (a + i) / SR


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('mode', choices=['cue', 'scene'])
    ap.add_argument('dir', type=Path)
    ap.add_argument('--final', type=Path)
    a = ap.parse_args(argv)
    rep = cue_qa(a.dir) if a.mode == 'cue' else scene_qa(a.dir, a.final)
    text = '\n'.join(rep) + '\n'
    (a.dir / 'report.txt').write_text(text)
    print(text)


if __name__ == '__main__':
    sys.exit(main())
