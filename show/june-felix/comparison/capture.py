"""Capture actors and dialogue for a frame-accurate local comparison.

Run with the cache, binaries, audit and source that made this edition,
before changing poses or the camera. Repeating a capture is safe.
"""
import argparse
import csv
import io
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from scipy.ndimage import gaussian_filter1d

from compare import HERE, read, require, sha, write_json, select

ROOT = HERE.parents[2]
SOURCE = HERE.parent
CACHE = ROOT / 'out/june-felix'
ROLES = ['JUNE', 'FELIX', 'OKAFOR', 'ADA']


def project(binary, key):
    raw = subprocess.check_output([binary, key], cwd=ROOT, text=True)
    source = io.StringIO(raw)
    fields = next(source).strip().split(',')
    types = [(k, 'i4' if k in ('i', 'role') else 'f4') for k in fields]
    return np.loadtxt(source, dtype=types, delimiter=',', ndmin=1).view(np.recarray)


def centres(x, camera, key):
    """Store projected centres and scale, leaving magnification to the player."""
    w, h = (1920, 1080) if camera == 'w' else (1080, 1920)

    def points(feature):
        return np.column_stack([x[camera + feature + a] for a in 'xyz'])

    mouth = points('talk')
    scale = mouth[:, 2] * x.face_size
    eyes = points('eye')
    hands = np.stack([.69 * points('pad' + s) + .31 * points('hand' + s) for s in 'LR'], axis=1)
    data = np.column_stack((mouth[:, :2], scale, eyes[:, :2], hands.reshape(len(x), 6))).astype('f8')
    require(np.isfinite(data).all(), f'{key} has an invalid projection')
    visible = ((mouth[:, 0] > .017*w) & (mouth[:, 0] < .983*w) &
               (mouth[:, 1] > .017*h) & (mouth[:, 1] < .983*h) &
               (x[camera + 'front'] > .09) & (scale > .24) & (scale < 8.8))
    if key == '00':  # The paper hides the face in the opening insert.
        visible[:] = False

    # Smooth the tracking window, never the animation. Discontinuities include
    # inserts in held shots and performers who re-enter after a long absence.
    require(np.all(np.diff(x.i) > 0), f'{key} has out-of-order frames')
    cuts = (np.diff(x.i) != 1) | (np.diff(x.shot) != 0)
    cuts |= np.abs(np.diff(np.log(np.maximum(scale, .001)))) > .25
    cuts |= np.linalg.norm(np.diff(mouth[:, :2], axis=0), axis=1) > .17*max(w, h)
    for hand in range(2):
        p = np.clip(hands[:, hand, :2], [-.3*w, -.3*h], [1.3*w, 1.3*h])
        cuts |= np.linalg.norm(np.diff(p, axis=0), axis=1) > .32*max(w, h)
    cuts = np.r_[0, np.flatnonzero(cuts)+1, len(x)]
    scales = [2, 7, 10]
    for lo, hi in zip(cuts[:-1], cuts[1:], strict=True):
        part = data[lo:hi]
        if len(part) > 2:
            part[:] = gaussian_filter1d(part, 1.06, axis=0, mode='nearest')
            part[:, scales] = gaussian_filter1d(part[:, scales], 2.4, axis=0, mode='nearest')
        if np.sum(visible[lo:hi]) < min(4, len(part)):
            visible[lo:hi] = False
    data[~visible, :5] = 0
    data[:, scales] *= 100
    start = int(x.i[0])
    frames = np.zeros((int(x.i[-1]) - start + 1, 11), dtype=int)
    frames[x.i-start] = np.clip(np.rint(data), -10800, 10800)
    return [start, frames.tolist()]


def peaks(voice, first, count):
    """Four amplitude peaks per frame of the isolated voice, in mix time."""
    path = ROOT / 'show/voice' / (voice['clip'] + '.mp3')
    require(sha(path) == voice['sha256'], f'Changed voice {path.name}')
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-nostdin', '-threads', '1', '-i', path,
        '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'
    ])
    samples = np.frombuffer(data, '<f4')
    origin = voice['origin']
    zero = first*16000//30
    signal = np.zeros((count*16000 + 29)//30, dtype=np.float32)
    start = max(zero, origin, voice['in_sample'])
    end = min(zero + len(signal), origin + len(samples), voice['out_sample'])
    require(end > start, f'{path.name} is outside the line')
    signal[start-zero:end-zero] = samples[start-origin:end-origin]
    ticks = (np.arange(count*4, dtype=np.int64) + first*4)*16000//120-zero
    wave = np.maximum.reduceat(np.abs(signal), ticks)
    return np.rint(wave/np.maximum(wave.max(), .00001)*100).astype(int).tolist()


def dialogue(entry, actors, seals):
    key = entry['id']
    data = read(ROOT / 'public/show/timing' / f'book-{key}.json')
    lines, traces = [], []
    if not entry['lines']:
        return lines, traces
    voices = read(SOURCE / 'diction' / f'book-{key}.json')
    require(voices['fps'] == 30 and voices['rate'] == 16000 and
            voices['sound'] == sha(ROOT / 'public/show/audio' / f'book-{key}.m4a'),
            f'Refit diction for {key}')
    for n, (line, t, v) in enumerate(zip(entry['lines'], data['lines'], voices['lines'], strict=True)):
        role = ROLES.index(line['speaker'])
        words = [[round(w['t0']*30), round(w['t1']*30), w['text']] for w in t['words']]
        require(v['line'] == t['i'] == n and line['speaker'] == t['speaker'] == v['speaker']
                and line['a'] == t['t0'] and line['b'] == t['t1']
                and line['text'] == ' '.join(w[2] for w in words), f'Check {key} line {n+1}')
        lines.append(dict(start=round(line['a']*30), stop=round(line['b']*30), role=role, words=words))
        first = max(0, int(line['a']*30)-5)
        stop = min(entry['frames'], int(np.ceil(line['b']*30))+5)
        count = stop-first
        track = actors[role]
        active = track[(track.i >= first) & (track.i < stop)]
        gap = np.full(count, -1, np.int32)
        gap[active.i-first] = np.rint(active.gap*100).astype(int)
        require(np.any(gap >= 0), f'Missing actor in {key} line {n+1}')
        marks = []
        for row in seals:
            if row['role'] != line['speaker'] or not line['a']-.051 <= float(row['sound']) < line['b']+.034:
                continue
            a, b = int(row['first']), int(row['last'])
            require(first <= a <= b < stop and np.all((0 <= gap[a-first:b+1-first]) &
                                                      (gap[a-first:b+1-first] <= 2)),
                    f'Check lip closure on {key} frame {a}')
            marks.append([a, b])
        traces.append(dict(start=first, count=count, speaker=role, audio=peaks(v, first, count),
                           gap=gap.tolist(), marked=marks))
    require(sum(len(s['marked']) for s in traces) == len(seals), f'Unassigned closure on {key}')
    return lines, traces


def capture(entry, projections, seals, identity):
    key = entry['id']
    require(np.all((projections.i >= 0) & (projections.i < entry['frames'])),
            f'Invalid frame numbers for {key}')
    actors = {int(k): projections[projections.role == k] for k in np.unique(projections.role)}
    maps = {c: {r: centres(x, c, key) for r, x in actors.items()} for c in 'wp'}
    lines, traces = dialogue(entry, actors, seals)
    take = dict(id=key, title=entry['title'], side=entry['side'], frames=entry['frames'], lines=lines)
    return dict(version=1, identity=identity, take=take, maps=maps, traces=traces)


def identity(key, frames):
    closing = key == '20'
    where = CACHE / 'poses' / ('curtain' if closing else '')
    tag = 'book-' + key
    meta = read(where / (tag + '.json'))
    require((meta['n'], meta['id'], meta['rate']) == (frames, tag, 30), f'Stale poses for {key}')
    result = dict(pose_sha256=sha(where / (tag + '.pose')),
                  stage_sha256=sha(CACHE / ('curtain-fine' if closing else 'stage-fine')))
    if key == '00':
        result['match_pose_sha256'] = sha(where / 'book-01.pose')
    if closing:
        result['marks_sha256'] = sha(where / (tag + '.marks'))
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('edition', type=Path)
    p.add_argument('ids', nargs='*', help='Such as 00 01 06~learn-values 20. Default is all.')
    args = p.parse_args()
    dest = args.edition / 'checks/comparison'
    entries = select(args.edition, args.ids)
    seals = []
    if any(e['lines'] for e in entries):
        with (CACHE / 'qa/closures.csv').open() as f:
            seals = list(csv.DictReader(f))
    with TemporaryDirectory() as tmp:
        for entry in entries:
            key = entry['id']
            closing = key == '20'
            binary = Path(tmp) / ('closing' if closing else 'book')
            if not binary.exists():
                flags = ['-DJF_CURTAIN=1'] if closing else []
                subprocess.run(['xcrun', '-sdk', 'macosx', 'clang++', '-std=c++20', '-O3',
                                '-DJF_FINE=1', *flags, HERE / 'project.cpp', '-o', binary], check=True)
            inputs = identity(key, entry['frames'])
            data = capture(entry, project(binary, key), [s for s in seals if s['id'] == key], inputs)
            require(inputs == identity(key, entry['frames']), f'{key} changed during capture')
            write_json(dest / f'book-{key}.json', data)
            print(key, entry['frames'], 'frames,', len(data['traces']), 'lines', flush=True)


if __name__ == '__main__':
    main()
