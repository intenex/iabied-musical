"""Optional local analysis of the existing book recordings for June and Felix.

Only the small motion curves go with the animation. The renderer does not
load a model or run any voice synthesis. See README.md for the exact weights.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
import onnxruntime as ort

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RATE = 16000
FPS = 30
SHA = {
    'wav2arkit_cpu.onnx': 'cdecbfad3915dd20b2f0718942d0b8894b2ee11edcc5a9a9da45d29a46af2ed9',
    'wav2arkit_cpu.onnx.data': 'c0f0364673c6e50be126b193e2b56809c16ac6bee4805aea9b8251ce53429bf8',
}


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def model(directory):
    for name, expected in SHA.items():
        if digest(directory/name) != expected:
            raise ValueError('Check the weights for '+name)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    return ort.InferenceSession(str(directory/'wav2arkit_cpu.onnx'), options, providers=['CPUExecutionProvider'])


def sound(path):
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-nostdin', '-threads', '1', '-i', path,
        '-ac', '1', '-ar', str(RATE), '-f', 'f32le', 'pipe:1'])
    return np.frombuffer(data, np.float32)


def locate(mix, voice, lo, hi):
    """Locate each isolated voice on the final soundtrack, including interruptions."""
    a = max(0, lo-RATE//5)
    y = mix[a:hi+RATE//5]
    size = 1 << (len(y)+len(voice)-1).bit_length()
    scores = np.fft.irfft(np.fft.rfft(y, size)*np.conj(np.fft.rfft(voice, size)), size)
    lag = int(scores.argmax())
    if lag >= len(y):
        lag -= size
    start, stop = max(0, lag), min(len(y), lag+len(voice))
    v = voice[start-lag:stop-lag]
    m = y[start:stop]
    similarity = float(np.sum(v*m)/np.sqrt(np.sum(v*v)*np.sum(m*m)+1e-20))
    return a+lag, similarity


def frication(x):
    # Darker vowels, weak breaths and momentary clicks should not pinch
    # the mouth. Look for sustained noise above the formants, with a
    # soft floor relative to this speaker's volume.
    frames = len(x)*FPS//RATE
    samples = np.rint(np.arange(frames)*RATE/FPS).astype(int)
    a = np.pad(x, 320)[samples[:, None]+np.arange(640)]
    spectrum = np.abs(np.fft.rfft(a*np.hanning(640))/320)**2

    def band(start, end):
        # At 16 kHz, each bin of the 640-sample FFT spans 25 Hz.
        return 10*np.log10(spectrum[:, start//25:end//25].sum(axis=1)+1e-10)

    loud = max(-38, np.percentile(band(0, 8000), 96))
    noise = band(4275, 7925)
    body = band(375, 2700)
    strength = np.clip((noise-loud+25)/14, 0, 1)*np.clip((noise-body+2.5)/11, 0, 1)
    neighbors = np.pad(strength, 1)
    strength = np.minimum(strength, np.maximum(neighbors[2:], neighbors[:-2]))
    return strength


def analyse(engine, x):
    # Nine frames of room at each end let anticipations and releases
    # complete. The samples are on the film clock, including subframe trims.
    out = engine.run(['blendshapes'], {'audio_waveform': x[None, :]})[0][0]
    count = len(x)*FPS//RATE
    if out.shape == (count+1, 52):
        # A rounded-up duration (notably 8.1 s) can produce one spare
        # sample. Extend the trailing silence to keep interior ticks exact.
        extended = np.pad(x, (0, 1600))
        out = engine.run(['blendshapes'], {'audio_waveform': extended[None, :]})[0][0]
        if len(out) == count+3:
            out = out[:count]
    if out.shape != (count, 52) or not np.isfinite(out).all():
        raise ValueError('Unexpected expression samples')
    # Sample a 40 ms energy window at each frame centre. A robust reference
    # keeps the strength of individual syllables within the actor's delivery.
    centers = np.rint((np.arange(count)+.5)*(RATE/FPS)).astype(int)
    slices = np.pad(x, 320)[centers[:, None]+np.arange(640)]
    db = 10*np.log10(np.mean(slices*slices, axis=1)+1e-10)
    peak = max(np.percentile(db, 96), -38)
    strength = np.clip(1+(db-peak)/35, 0, 1)
    # Keep the acoustic effort separate from the authored expressions.
    # Neither the actor's eye motion nor their smile comes from this fit.
    def pair(left):
        return (out[:, left]+out[:, left+1])*.5
    curves = np.stack([
        out[:, 24], out[:, 26], out[:, 37], out[:, 31],
        pair(47), pair(33), pair(45), out[:, 39],
        out[:, 32]-out[:, 38], strength, frication(x),
    ], axis=1)
    return np.rint(1000*curves).astype(int).tolist()


def line_fit(engine, line, mix):
    path = (ROOT/line['clip']).resolve()
    if path.parent != (ROOT/'show/voice').resolve() or path.suffix != '.mp3':
        raise ValueError('Expected an original voice clip')
    voice = sound(path)
    lo, hi = [round(line[k]*RATE) for k in ('t0', 't1')]
    origin, score = locate(mix, voice, lo, hi)
    a, b = max(lo, origin), min(hi, origin+len(voice))
    if b <= a or not .5 <= score <= 1.001:
        raise ValueError(f"Check the alignment of {path.name}, correlation {score:.4f}")
    # Align to an exact multiple of three frames / 1600 samples.
    base = lo//1600*3-9
    zero = base*RATE//FPS
    length = ((hi-zero+1599)//1600+3)*1600
    x = np.zeros(length, np.float32)
    x[a-zero:b-zero] = voice[a-origin:b-origin]
    return dict(line=line['i'], speaker=line['speaker'], clip=path.stem, sha256=digest(path),
                in_sample=lo, out_sample=hi, origin=origin, score=round(score, 5),
                first=base, poses=analyse(engine, x))


def run():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('model', type=Path, help='Local directory with the two ONNX files')
    cli.add_argument('ids', nargs='*', help='Scene IDs, by default all spoken scenes')
    cli.add_argument('--output', type=Path, default=HERE/'diction')
    cli.add_argument('--verify', action='store_true')
    args = cli.parse_args()
    timing = ROOT/'public/show/timing'
    takes = {}
    for path in sorted(timing.glob('book-*.json')):
        if args.ids and path.stem[5:] not in args.ids:
            continue
        scene = json.loads(path.read_text())
        if scene['lines']:
            takes[path] = scene
    unknown = set(args.ids) - {p.stem[5:] for p in takes}
    if unknown:
        cli.error('No dialogue for '+', '.join(sorted(unknown)))
    if not takes:
        cli.error('No dialogue timings found')
    engine = model(args.model)
    if not args.verify:
        args.output.mkdir(parents=True, exist_ok=True)
    for path, scene in takes.items():
        audio = ROOT/'public/show/audio'/(path.stem+'.m4a')
        mix = sound(audio)
        lines = [line_fit(engine, l, mix) for l in scene['lines']]
        data = dict(fps=FPS, rate=RATE, sound=digest(audio), lines=lines)
        dest = args.output/path.name
        if args.verify:
            saved = json.loads(dest.read_text())
            for take, old in zip(lines, saved['lines'], strict=True):
                actual, stored = np.array(take.pop('poses')), np.array(old.pop('poses'))
                if actual.shape != stored.shape or np.max(np.abs(actual-stored)) > 1:
                    raise ValueError('Different oral motion in '+path.name)
            if saved != data:
                raise ValueError('Different edit in '+path.name)
        else:
            part = dest.with_suffix('.part')
            part.write_text(json.dumps(data, separators=(',', ':')).replace('},{"line"', '},\n{"line"')+'\n')
            part.replace(dest)
        print(path.stem, len(lines), 'lines, minimum correlation', min(r['score'] for r in lines), flush=True)


if __name__ == '__main__':
    run()
