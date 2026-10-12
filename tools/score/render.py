"""
Render a cue: its score (show/score/<cue>.py) in one form, through the house palette and
the shared room, to stems, a mix, MIDI and an events file.

    venv/bin/python -m tools.score.render midnight-kitchen [--form scene] [--out DIR]
                    [--part piano=felt-upright-vsco] [--loop]

Outputs in DIR (default out/score/<cue>/<form>/):
    <cue>.wav       the cue, float, at CUE_LUFS (or the cue's own) integrated
    <cue>.m4a       the same, AAC 192 kbps
    <cue>.mid       every part, humanized, one track each (at the cue's tempo: opens in a DAW)
    <cue>.json      tempo, bar 1's time, sections, chords, marks (phrase ends, swells, hits)
    stems/*.wav     each part after its EQ and level, plus the room's return; they sum to the mix

--loop folds the ring-out back onto the start, so the file loops without a seam (its
length is exactly the form's bars).
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import sys
import time
from pathlib import Path

import mido
import numpy as np

from . import dsp
from .config import CUES, OUT, SR
from .instruments import INSTRUMENTS, MECHANICS_DB
from .notation import Cue, Score
from .sampler import TPB, realize, render_sfz
from .synth import SYNTHS, felt_mechanics

#: the cue file's level on its own (the scene mixer sets its level against the dialogue)
CUE_LUFS = -20.0
#: seconds rendered after the form's last bar (the ring-out; folded back in a loop)
TAIL = 6.0
#: sample ceiling for the cue on its own
CEILING_DBTP = -1.0


def load_cue(cue_id: str):
    path = CUES / f'{cue_id}.py'
    if not path.exists():
        raise SystemExit(f'no cue {path}')
    spec = importlib.util.spec_from_file_location(f'cue_{cue_id.replace("-", "_")}', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if not isinstance(getattr(mod, 'cue', None), Cue):
        raise SystemExit(f'{path}: no `cue = Cue(...)`')
    return mod


def render(cue_id: str, form: str, out: Path, part_swap: dict[str, str] | None = None, loop: bool = False, quiet: bool = False) -> dict:
    t_start = time.time()
    mod = load_cue(cue_id)
    cue: Cue = mod.cue
    mix_over: dict = getattr(mod, 'MIX', {})
    room_ret = getattr(mod, 'ROOM_RETURN_DB', 0.0)
    target = getattr(mod, 'CUE_LUFS', CUE_LUFS)
    if form not in cue.forms and all(x in cue.sections for x in form.split()):
        cue.form(form, form)  # an ad-hoc form: section names in order
    sc: Score = cue.build(form)
    earliest = min([n.t for n in sc.notes] + [0.0])
    offset = max(0.0, -sc.tempo.seconds(earliest)) + (0.05 if earliest < 0 else 0.0)
    body = offset + sc.tempo.seconds(sc.length)
    length = body + TAIL
    work = out / 'work'
    stems: dict[str, np.ndarray] = {}
    realized: dict[str, list] = {}
    for k, (part, inst_name) in enumerate(sorted(cue.parts.items())):
        inst_name = (part_swap or {}).get(part, inst_name)
        inst = INSTRUMENTS[inst_name]
        notes = [n for n in sc.notes if n.part == part]
        ccs = [c for c in sc.controls if c.part == part]
        if not notes:
            continue
        ev, cc = realize(notes, ccs, sc.tempo, offset, cue.humanize.get(part, (0.006, 3.0)), seed=cue.seed * 101 + k)
        realized[part] = ev
        if 'sfz' in inst:
            x = render_sfz(inst['sfz'], ev, cc, length, work, part, init_cc=inst.get('init_cc'))
        else:
            x = SYNTHS[inst['synth']](ev, length)
        if inst.get('mechanics'):
            x = x + felt_mechanics(ev, length) * dsp.undb(MECHANICS_DB)
        m = {**inst, **mix_over.get(part, {})}
        x = dsp.eq(x, m.get('eq', []))
        x = dsp.pan(x * dsp.undb(m.get('gain', 0.0)), m.get('pan', 0.0))
        stems[part] = x.astype(np.float32)
        if not quiet:
            print(f'  {part:9s} {inst_name:18s} {len(ev):4d} notes  peak {dsp.db(np.abs(x).max()):6.1f} dBFS')
    # the shared room
    ir = dsp.room_ir(dsp.HOUSE_ROOM)
    send = np.zeros((int(round(length * SR)), 2), np.float32)
    for part, x in stems.items():
        m = {**INSTRUMENTS[(part_swap or {}).get(part, cue.parts[part])], **mix_over.get(part, {})}
        send += x * m.get('send', 0.2)
    wet = dsp.reverb(send, ir)[:len(send)] * dsp.undb(room_ret)
    stems['room'] = wet.astype(np.float32)
    mix = sum(stems.values())
    mix = dsp.eq(mix, [('hp', 32, 0.6)])
    if loop:
        L = int(round(sc.tempo.seconds(sc.length) * SR))
        if offset > 0:
            raise SystemExit('--loop needs a form without a pickup before bar 1')
        tail = mix[L:].copy()
        mix = mix[:L].copy()
        mix[:len(tail)] += tail[:L]
        for p in stems:
            t2 = stems[p][L:].copy()
            stems[p] = stems[p][:L].copy()
            stems[p][:len(t2)] += t2[:L]
    # level: the cue alone at its target, under the ceiling
    I = dsp.lufs(mix)
    g = target - I
    tp = dsp.true_peak(mix) + g
    if tp > CEILING_DBTP:
        g -= tp - CEILING_DBTP
    gain = dsp.undb(g)
    mix = (mix * gain).astype(np.float32)
    out.mkdir(parents=True, exist_ok=True)
    (out / 'stems').mkdir(exist_ok=True)
    for p, x in stems.items():
        dsp.write_wav(out / 'stems' / f'{p}.wav', x * gain)
    wav = out / f'{cue_id}.wav'
    dsp.write_wav(wav, mix)
    dsp.encode_m4a(wav, out / f'{cue_id}.m4a')
    write_score_midi(out / f'{cue_id}.mid', realized, cue)
    info = {
        'cue': cue_id,
        'form': form,
        'loop': loop,
        'bpm': cue.bpm,
        'meter': cue.meter,
        'key': cue.key,
        'bar1': round(offset, 4),
        'duration': round(len(mix) / SR, 4),
        'body': round(sc.tempo.seconds(sc.length), 4),
        'lufs': round(dsp.lufs(mix), 2),
        'gain_db': round(g, 2),
        'sections': [{'name': n, 'bar': int(b // cue.meter) + 1, 'bars': bars, 't': round(offset + sc.tempo.seconds(b), 4)} for n, b, bars in sc.sections],
        'chords': [{'t': round(offset + sc.tempo.seconds(b), 4), 'beat': b, 'symbol': c.symbol} for b, d, c in sc.chords],
        'marks': [{'t': round(offset + sc.tempo.seconds(m.t), 4), 'kind': m.kind, 'text': m.text, **({'picture': m.picture} if m.picture is not None else {}),
                   **({'part': m.part} if m.part else {})} for m in sc.marks],
        'fit': {'scene': cue.scene, 'start': cue.scene_start, 'handoff_at': cue.handoff_at, 'handoff': cue.handoff, 'gain_db': cue.scene_gain_db}
        if cue.scene else None,
        'parts': {p: (part_swap or {}).get(p, i) for p, i in cue.parts.items()},
        'notes': {p: len(v) for p, v in realized.items()},
    }
    (out / f'{cue_id}.json').write_text(json.dumps(info, indent=1) + '\n')
    for f in (work / 'sfz').glob('*.sfz'):
        f.unlink()
    if not quiet:
        print(f'  {cue_id} [{form}{", loop" if loop else ""}]: {info["duration"]:.2f} s at {info["lufs"]:.1f} LUFS -> {wav}  ({time.time() - t_start:.0f} s)')
    return info


def write_score_midi(path: Path, realized: dict[str, list], cue: Cue):
    """every part's humanized notes, one track each, on a grid at the cue's tempo"""
    tempo = mido.bpm2tempo(cue.bpm)
    spt = tempo / 1e6 / TPB
    mf = mido.MidiFile(ticks_per_beat=TPB)
    meta = mido.MidiTrack()
    meta.append(mido.MetaMessage('track_name', name=cue.id, time=0))
    meta.append(mido.MetaMessage('set_tempo', tempo=tempo, time=0))
    meta.append(mido.MetaMessage('time_signature', numerator=cue.meter, denominator=4, time=0))
    mf.tracks.append(meta)
    for ch, (part, ev) in enumerate(sorted(realized.items())):
        tr = mido.MidiTrack()
        tr.append(mido.MetaMessage('track_name', name=part, time=0))
        msgs = []
        for t0, t1, p, v in ev:
            msgs.append((int(round(t0 / spt)), 1, mido.Message('note_on', note=p, velocity=v, channel=ch % 16)))
            msgs.append((int(round(t1 / spt)), 0, mido.Message('note_off', note=p, velocity=0, channel=ch % 16)))
        msgs.sort(key=lambda m: (m[0], m[1]))
        last = 0
        for tick, _, m in msgs:
            m.time = tick - last
            tr.append(m)
            last = tick
        mf.tracks.append(tr)
    mf.save(str(path))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cue')
    ap.add_argument('--form', default='scene')
    ap.add_argument('--out', type=Path)
    ap.add_argument('--part', action='append', default=[], help='part=instrument, to try another instrument on a part')
    ap.add_argument('--loop', action='store_true')
    a = ap.parse_args(argv)
    swap = dict(x.split('=', 1) for x in a.part)
    out = a.out or OUT / a.cue / a.form.replace(' ', '-')
    render(a.cue, a.form, out, swap, a.loop)


if __name__ == '__main__':
    sys.exit(main())
