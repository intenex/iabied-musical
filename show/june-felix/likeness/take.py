"""Replay a calibrated take in the native portrait renderer.

The static record contains a comb and coefficients on spatial / material
bases. The time series contains the camera, facial rig, pose and lights.
Neither contains a photograph. The same data works at any render size.
"""
import argparse
from contextlib import contextmanager
from pathlib import Path
import os
import struct
import subprocess
import tempfile

import numpy as np

from bench import VIEWS, actor, binary, line
from matched import TAKES, FPS

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
MOTION = ROOT / 'out/june-felix/likeness/motion'
CELLS = 16 + 21**3 + 61**3 + 301*13 + 119**3 + 24**3 + 52**3 + 9*113**2
ROOTS = 16*17*16


def dimensions(name, data, shape):
    if data.shape != shape or not np.all(np.isfinite(data)):
        raise ValueError(f'{name} requires finite data of shape {shape}')
    return data


def record(stream, view, offsets, field, pigment, fibres=None):
    stations = len(offsets)
    if not 0 < stations <= 32768:
        raise ValueError('Invalid comb')
    stream.write(struct.pack('<4sIII', b'JTK1', actor(view), stations, CELLS))
    dimensions('comb', offsets, (stations, 4)).astype('<f4', copy=False).tofile(stream)
    np.pad(dimensions('field', field, (ROOTS, 3)), ((0, 0), (0, 1))).astype('<f4').tofile(stream)
    dimensions('pigment', pigment, (CELLS, 4)).astype('<f4', copy=False).tofile(stream)
    if fibres is not None and len(fibres):
        if len(fibres) > 96:
            raise ValueError('Too many loose lock colours')
        stream.write(struct.pack('<I', len(fibres)))
        dimensions('fibre colours', fibres, (len(fibres), 13, 4, 4)).astype('<f4', copy=False).tofile(stream)


@contextmanager
def camera(name, offsets, field, pigment, *, size=512, samples=8, surfaces=False, fibres=None,
           executable=MOTION):
    """Stage one actor, then evaluate any number of poses."""
    view = VIEWS[name]
    flags = ['--surfaces'] if surfaces else []
    with tempfile.TemporaryDirectory() as scratch:
        study = Path(scratch)/'study.bin'
        with study.open('wb') as stream:
            record(stream, view, offsets, field, pigment, fibres)
        cmd = [executable, str(size), str(samples), '--take', study, *flags]
        env = dict(os.environ, JF_GI='0', JF_PASS='0')
        with subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              cwd=ROOT, env=env) as child:
            def render(head, light, meter, glass, body=None, motion=None, wisps=None, spill=None, bridge=None):
                pose = [0] if body is None else [1, *dimensions('figure', body, (11,))]
                wind = [0] if motion is None else [1, *dimensions('motion', motion, (ROOTS, 3)).round(5).ravel()]
                if wisps is not None and len(wisps):
                    if len(wisps) > 96:
                        raise ValueError('Too many loose locks')
                    wind[0] += 2
                    wind.extend([len(wisps), *dimensions('wisps', wisps, (len(wisps), 13, 4)).round(5).ravel()])
                if spill is not None or bridge is not None:
                    fill = np.zeros((64, 3)) if spill is None else dimensions('spill', spill, (64, 3))
                    relief = np.zeros(24) if bridge is None else dimensions('bridge', bridge, (24,))
                    wind = [wind[0]+4, *fill.ravel(), *relief, *wind[1:]]
                child.stdin.write(line([actor(view)], dimensions('performance', head, (447,)),
                                       dimensions('meter', meter, (188, 3)).ravel(),
                                       dimensions('eye', glass, (2, 16)).ravel(), wind, pose,
                                       dimensions('light', light, (14,))))
                child.stdin.flush()
                color = np.frombuffer(binary(child, 4*size**2), 'u1').reshape(size, size, 4)
                uv = None
                if surfaces:
                    uv = np.frombuffer(binary(child, 16*size**2), '<f4').reshape(size, size, 4)
                return color[..., :3], uv

            try:
                yield render
                child.stdin.close()
                if child.wait():
                    raise RuntimeError('Study failed')
            finally:
                if child.poll() is None:
                    child.terminate()


def coat(data):
    """Expand the sparse rest-space coefficients for one actor."""
    gaps, colors = data['indices'], data['colors']
    if (gaps.ndim != 1 or gaps.dtype.kind != 'u' or len(gaps) > CELLS
            or not gaps.size or not gaps.all() or int(gaps.max()) > CELLS):
        raise ValueError('Invalid surface cells')
    slots = np.cumsum(gaps, dtype=np.int64)-1
    if slots[-1] >= CELLS:
        raise ValueError('Surface cell is outside the lattice')
    paint = np.zeros((CELLS, 4), '<f4')
    paint[slots] = dimensions('surface', colors, (len(slots), 4))
    return paint


def winds(data, count):
    """Lift the animated guides into the fixed grid over the scalp."""
    controls = data['basis'].astype(float)
    k = len(controls)
    dimensions('guide locations', controls, (k, 3))
    r = float(data['r'])
    if not 0 < r <= 100 or not 0 < k <= 128:
        raise ValueError('Invalid guide count or radius')
    motion = dimensions('guides', data['animation'], (count, k, 3))
    grid = np.indices((16, 17, 16)).reshape(3, -1)[::-1].T
    xyz = (grid - np.array([7, 6, 8]))*22.
    weight = np.exp(-.5 * np.sum(((xyz[:, None]-controls)/r)**2, axis=-1))
    weight /= weight.sum(1, keepdims=True)+.014
    lifted = np.asarray(weight @ motion, dtype='<f4')
    if ('bias' in data) != ('rest' in data):
        raise ValueError('Missing secondary hair guides')
    if 'rest' in data:
        k = len(data['rest'])
        local = dimensions('local hair field', data['rest'], (k, ROOTS, 3))
        bias = dimensions('local field weights', data['bias'], (count, k))
        lifted += np.einsum('nk,kij->nij', bias, local)
    if not np.isfinite(lifted).all() or np.max(np.sum(lifted**2, axis=2)) > 61**2:
        raise ValueError('Hair displacement exceeds the comb range')
    return lifted


def performance(name, folder=HERE):
    """Join the measured face track to its own lighting and hair rig."""
    take = TAKES[name]
    with np.load(folder/'surfaces'/(name+'.npz'), allow_pickle=False) as archive:
        data = {k: archive[k] for k in archive.files}
    if int(data['actor']) != actor(take.view):
        raise ValueError(f'Wrong coat for {name}')
    if not 0 < len(data['offsets']) <= 32768:
        raise ValueError(f'Invalid comb for {name}')
    dimensions('comb', data['offsets'], (len(data['offsets']), 4))
    dimensions('field', data['field'], (ROOTS, 3))
    static = dict(offsets=data['offsets'], field=data['field'], pigment=coat(data))
    frames = take.frames
    moving = dict(head=take.read(folder/'curves'), motion=winds(data, frames))
    for key, shape in [('light', (14,)), ('meter', (188, 3)), ('glass', (2, 16)),
                       ('body', (11,)), ('spill', (64, 3)), ('bridge', (24,))]:
        if key != 'bridge' or key in data:
            moving[key] = dimensions(key, data[key], (frames, *shape))
    if ('fibres' in data) != ('wisps' in data):
        raise ValueError('Missing loose locks or their colours')
    if 'fibres' in data:
        count = len(data['fibres'])
        if not 0 < count <= 96:
            raise ValueError('Unsupported number of loose locks')
        static['fibres'] = dimensions('fibres', data['fibres'], (count, 13, 4, 4))
        moving['wisps'] = dimensions('wisps', data['wisps'], (frames, count, 13, 4))
    return static, moving


def replay(name, indices, size=768, samples=8, figure=False):
    """Yield RGB frames. Frame zero is the beginning of the local take."""
    static, tracks = performance(name)
    if not figure:
        tracks.pop('body')
    with camera(name, **static, size=size, samples=samples) as render:
        for i in indices:
            if not 0 <= i < TAKES[name].frames:
                raise IndexError(f'Frame {i} out of range for {name}')
            image, _ = render(**{key: arr[i] for key, arr in tracks.items()})
            yield image


def publish(name, directory, size, samples, *, figure=False, key=None):
    take = TAKES[name]
    indices = [take.index(key)] if key else range(take.frames)
    directory.mkdir(parents=True, exist_ok=True)
    stem = f'{name}-{key}' if key else name
    file = directory/(stem + ('.png' if key else '.mp4'))
    options = (['-frames:v', '1', '-update', '1'] if key else
               ['-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-threads', '4',
                '-vf', 'scale=out_color_matrix=bt709,format=yuv420p',
                '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                '-movflags', '+faststart'])
    with tempfile.TemporaryDirectory(dir=directory) as tmp:
        staged = Path(tmp)/file.name
        args = ['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                '-s', f'{size}x{size}', '-framerate', str(FPS), '-i', '-', '-an', *options, staged]
        with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
            for image in replay(name, indices, size, samples, figure):
                encoder.stdin.write(image.tobytes())
            encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError(f'Could not write {file}')
        if not key:
            frames = subprocess.check_output([
                'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames',
                '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', staged])
            if int(frames) != take.frames:
                raise RuntimeError(f'Truncated playback of {name}')
        staged.replace(file)
    print(f'{name}  {len(indices)} frames  {file}', flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('takes', nargs='*', help='One or more take names. Defaults to all twelve.')
    p.add_argument('--size', type=int, default=768)
    p.add_argument('--samples', type=int, default=8)
    p.add_argument('--output', type=Path, default=MOTION.parent/'performances')
    p.add_argument('--figure', action='store_true', help='Include the shoulder and costume rig')
    what = p.add_mutually_exclusive_group()
    what.add_argument('--still', help='Render one measured view in its take camera')
    what.add_argument('--check', action='store_true', help='Evaluate the tracks on CPU only')
    args = p.parse_args()
    if not 64 <= args.size <= 4096 or args.size % 2 or not 1 <= args.samples <= 64:
        p.error('Use an even size from 64 through 4096 and 1 to 64 samples')
    names = args.takes or list(TAKES)
    if set(names)-TAKES.keys():
        p.error('Choose from ' + ', '.join(TAKES))
    if args.still:
        names = [n for n in names if args.still in TAKES[n].keys]
        if len(names) != 1:
            p.error('No matching view in these takes')
    for name in names:
        if args.check:
            performance(name)
            print(f'{name}  {TAKES[name].frames} valid frames')
        else:
            publish(name, args.output, args.size, args.samples, figure=args.figure, key=args.still)


if __name__ == '__main__':
    main()
