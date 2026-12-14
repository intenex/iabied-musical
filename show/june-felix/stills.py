"""Make high-resolution RGB stills directly from the character and film rigs."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys

from movies import CACHE, CAST, ORIENTATIONS, ROOT, SEND_OFF, engine, record, selected, send_off, sha, streams

HEADSHOTS = {'June': 114, 'Felix': 109, 'Okafor': 119, 'Ada': 83}


def expose(engine, args, dest, w, h, samples, rays):
    dest.parent.mkdir(exist_ok=True, parents=True)
    tmp = dest.with_suffix('.partial.png')
    env = dict(os.environ, JF_GI=str(rays), JF_PASS='0', JF_SHUTTER='.42')
    env.pop('JF_SCOUT', None)
    process = subprocess.Popen([engine, str(w), str(h), str(samples), *args], cwd=ROOT,
                               stdout=subprocess.PIPE, env=env)
    try:
        subprocess.run([
            'ffmpeg', '-nostdin', '-loglevel', 'error', '-xerror', '-y',
            '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{w}x{h}', '-i', 'pipe:0',
            '-frames:v', '1', '-update', '1', '-pix_fmt', 'rgb24', '-threads', '3', tmp
        ], stdin=process.stdout, check=True)
        process.stdout.close()
        if process.wait():
            raise ValueError(f'{engine} failed')
    finally:
        if process.poll() is None:
            process.terminate()
            process.wait()
    info, = streams(tmp, count=True)
    if (info['codec_name'], info['width'], info['height'], info['nb_read_frames']) != ('png', w, h, '1'):
        raise ValueError(f'{dest} dimensions or frame count changed')
    tmp.replace(dest)
    print(dest, flush=True)
    return dict(width=w, height=h, samples=samples, rays=rays, renderer=engine.name,
                renderer_sha256=sha(engine), png_sha256=sha(dest))


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, default=CACHE)
    p.add_argument('--samples', type=int, default=64, choices=range(1, 65), metavar='1-64')
    p.add_argument('--fine', action='store_true', help='Use the more detailed cast built with --fine')
    group = p.add_mutually_exclusive_group(required=True)
    group.add_argument('--cast', nargs='*', type=str.capitalize, choices=CAST, help='No name for all four')
    group.add_argument('--curtain', type=int, metavar='FRAME', help='Zero-based frame of the curtain call')
    group.add_argument('--film', nargs=2, metavar=('ID', 'FRAME'), help='A film ID and a zero-based frame')
    p.add_argument('--aspect', choices=ORIENTATIONS, default='landscape')
    a = p.parse_args()
    root = a.output.resolve()
    proofs = root / 'checks/stills'
    proofs.mkdir(exist_ok=True, parents=True)
    if a.cast is not None:
        for name in a.cast or CAST:
            frame = HEADSHOTS[name]
            dest = root / 'characters' / (name + '.png')
            args = [name.lower(), str(frame), '1']
            image = expose(engine(True, a.fine), args, dest, 2880, 3600, a.samples, 0)
            record(proofs / (name + '.json'), dict(**image, actor=name, frame=frame))
    else:
        curtain = a.curtain is not None
        renderer = engine(False, a.fine, curtain=curtain)
        if curtain:
            name, frame = SEND_OFF, a.curtain
            n = send_off(renderer)['frames']
        else:
            name, = selected([a.film[0]])
            frame = int(a.film[1])
            n = json.loads((CACHE / 'poses' / (name + '.json')).read_text())['n']
        if not 0 <= frame < n:
            p.error(f'Choose a frame in 0–{n-1}')
        w, h = (3840, 2160) if a.aspect == 'landscape' else (2160, 3840)
        stem = f'{name}-{frame:04d}-{a.aspect}'
        args = ['scene', name[5:], str(frame), '1']
        dest = root / 'stills' / (stem + '.png')
        image = expose(renderer, args, dest, w, h, a.samples, 128)
        record(proofs / (stem + '.json'), dict(**image, scene=name, frame=frame))


if __name__ == '__main__':
    try:
        run()
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as e:
        sys.exit(str(e))
