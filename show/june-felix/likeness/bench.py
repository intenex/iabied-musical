"""Registration and native probes for the local June and Felix study."""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess

import numpy as np
from scipy.spatial.transform import Rotation

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CACHE = ROOT / 'out/june-felix/likeness'
FIXTURE = json.loads((HERE / 'views.json').read_text())
VIEWS = FIXTURE['views']
SIZE = 512
MUSCLES = 57
NODES = 32
CONTROLS = MUSCLES + 3*NODES
LIP_PADS, BITE, NASAL = 44, 16, 12
DETAIL = CONTROLS + LIP_PADS + BITE + NASAL
LENS, ARCH, TEMPLE = 8, 72, 12
ORBITAL = DETAIL + LENS + ARCH + TEMPLE
PERIMETER = ORBITAL + NODES*3
CHANNELS = ('jaw smile inner knit outer gazeX gazeY squint wide frown droop blink '
            'funnel close wry pout stretch arch lift lower side pucker cheek press tuck tongue th').split()
NAMES = ('left_outer left_inner right_inner right_outer ala_l ala_r nose_tip nose_base '
         'mouth_l mouth_r mouth_center chin ear_l_top ear_l_bottom ear_r_top ear_r_bottom '
         'pupil_l pupil_r lid_l_top lid_l_bottom lid_r_top lid_r_bottom '
         'brow_l_1 brow_l_2 brow_l_3 brow_l_4 brow_r_1 brow_r_2 brow_r_3 brow_r_4 '
         'lip_top lip_bottom').split()


def distance_scale(view):
    return view['crop'][2] / SIZE


def targets(view):
    """Unmarked coordinates are NaN. Lid and lip apertures have only Y marks."""
    e = view['eyes']
    rows = (view['landmarks'] + e[:2] + [[None, v] for v in e[2:6]] +
            e[6:] + [[None, v] for v in view['lips']])
    return np.array([point or [None, None] for point in rows], dtype=float)


def check_sources(directory):
    files = []
    for record in FIXTURE['files']:
        path = directory / record['file']
        with path.open('rb') as f:
            h = hashlib.sha256()
            for chunk in iter(lambda: f.read(1 << 20), b''):
                h.update(chunk)
        if h.hexdigest() != record['sha256']:
            raise ValueError(f'The annotations do not match {path}')
        files.append(path)
    return files


def crop_rgb(path, view):
    x, y, size = view['crop']
    vf = f'crop={size}:{size}:{x}:{y}:exact=1,scale={SIZE}:{SIZE}:flags=lanczos'
    data = subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-threads', '2', '-ss', str(view['time']),
        '-i', path, '-frames:v', '1', '-vf', vf, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-',
    ])
    if len(data) != SIZE*SIZE*3:
        raise ValueError(f"Missing frame at {view['time']} in {path}")
    return np.frombuffer(data, 'u1').reshape(SIZE, SIZE, 3)


def project(xyz, camera):
    """Project a point in the unscaled cranium frame to crop-edge coordinates."""
    s, x, y, yaw, pitch, roll, d = camera
    rot = Rotation.from_euler('ZYX', [roll, yaw, pitch], degrees=True).as_matrix()
    p = (xyz - [0, 0, 71]) @ rot.T
    p += [(x-256)/s, (256-y)/s, 0]
    return p[..., :2]*(s*d/(d-p[..., 2:3]))*[1, -1] + [256, 256]


def camera_location(camera):
    """Eye position in the same skull frame as the projected surfaces."""
    s, x, y, yaw, pitch, roll, d = camera
    rot = Rotation.from_euler('ZYX', [roll, yaw, pitch], degrees=True).as_matrix()
    return np.array([(256-x)/s, (y-256)/s, d]) @ rot + [0, 0, 71]


def padded(values):
    if len(values) > len(CHANNELS):
        raise ValueError('Unknown facial channels')
    result = np.zeros(len(CHANNELS))
    result[:len(values)] = values
    if len(values) < 23:
        result[22] = .72 * result[1]
    return result


def controls_vector(values, *, extended=False, orbital=False, perimeter=False):
    """Support previously exported speech and gaze tracks as well as full poses."""
    data = np.asarray(values, dtype=float)
    if data.ndim != 1 or len(data) not in (25, MUSCLES, CONTROLS, DETAIL, ORBITAL, PERIMETER):
        raise ValueError("Unexpected number of articulation controls")
    if not np.all(np.isfinite(data)):
        raise ValueError("Non-finite articulation control")
    if perimeter and len(data) == PERIMETER:
        if np.max(np.abs(data[ORBITAL:])) > 18:
            raise ValueError("Perimeter control out of range")
        controls_vector(data[:ORBITAL], orbital=True)
        return data
    if perimeter:
        return np.pad(controls_vector(data, orbital=True), (0, PERIMETER-ORBITAL))
    size = ORBITAL if orbital else DETAIL if extended else CONTROLS
    if len(data) > size:
        raise ValueError("Enable the corresponding controls for the longer track")
    if len(data) >= DETAIL and np.any(np.abs(data[DETAIL-NASAL:DETAIL]) > 6):
        raise ValueError("Nasal control out of range")
    data = data if len(data) == size else np.pad(data, (0, size-len(data)))
    if orbital:
        axes = data[DETAIL:DETAIL+LENS].reshape(2, 4)
        arches = data[DETAIL+LENS:-TEMPLE].reshape(2, -1)
        if np.any(axes[:, :2]+data[27:29] < -7.8) or np.any(np.abs(axes[:, 2:]) > .65):
            raise ValueError("Invalid corneal axes")
        if np.any(np.abs(arches[:, 14:20]) > 1.5) or np.any(np.abs(data[-TEMPLE:]) > 10):
            raise ValueError("Invalid orbital ridge")
    return data


def line(*inputs):
    return (' '.join(str(x) for row in inputs for x in row)+'\n').encode('ascii')


def actor(view):
    return ('June', 'Felix').index(view['role'])


@contextmanager
def engine(name, *args):
    exe = CACHE / name
    if not exe.is_file():
        raise FileNotFoundError('Build the study first with bash show/june-felix/likeness/build.sh')
    with subprocess.Popen([exe, *args], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          cwd=ROOT, env=dict(os.environ, JF_GI='0', JF_PASS='0')) as worker:
        try:
            yield worker
            worker.stdin.close()
            if worker.wait():
                raise RuntimeError(f'{name} failed')
        finally:
            if worker.poll() is None:
                worker.terminate()


def binary(worker, size):
    data = worker.stdout.read(size)
    if len(data) != size:
        raise RuntimeError(f'{worker.args[0]} returned {len(data)} of {size} bytes')
    return data


def performance():
    """Fitted study cameras, expression channels and lights in the original crop."""
    settings = json.loads((HERE / 'performance.json').read_text())
    if settings.keys() != VIEWS.keys():
        raise ValueError("The performance and the trace list must cover the same frames")
    result = {}
    for key, view in VIEWS.items():
        camera, expression, light = settings[key]
        if ([len(camera), len(expression), len(light)] != [7, len(CHANNELS), 14] or
                not np.isfinite(camera + expression + light).all() or camera[0] <= 0 or camera[6] < 150):
            raise ValueError(f"Invalid calibration for {key}")
        result[key] = dict(view, camera=camera, expression=expression, light=light)
    return result


class Measure:
    def __init__(self, worker, *, principal=False):
        self.worker = worker
        self.principal = principal

    def points(self, view, expression, mode=0, *, camera=None, controls=None):
        w = self.worker
        if camera is not None and mode not in (0, 1):
            raise ValueError('Only landmark modes have a refracted projection')
        if mode not in (0, 1, 2, 3, 6, 7):
            raise ValueError('Unknown measurement mode')
        eye = () if camera is None else camera_location(camera)
        values = ()
        if self.principal:
            if controls is not None:
                raise ValueError("A principal has a fixed fit")
            mode += 40
        if controls is not None:
            extended = np.size(controls) == DETAIL
            orbital = np.size(controls) == ORBITAL
            perimeter = np.size(controls) == PERIMETER
            values = controls_vector(controls, extended=extended, orbital=orbital, perimeter=perimeter)
            mode += 32 if perimeter else 24 if orbital else 16 if extended else 8
        w.stdin.write(line([mode + (4 if len(eye) else 0), actor(view)], padded(expression), values, eye))
        w.stdin.flush()
        n, = struct.unpack('<I', binary(w, 4))
        if not 0 < n <= 1000000:
            raise ValueError('Invalid point count')
        return np.frombuffer(binary(w, n*12), '<f4').reshape(n, 3).astype(float)

    def layout(self, view, *, perimeter=False):
        values = np.zeros(PERIMETER) if perimeter else None
        return self.points(view, [], mode=6, controls=values).reshape(NODES, 2, 3)

    def image(self, view, camera, expression, curves=False, *, controls=None):
        pts = self.points(view, expression, int(curves), camera=camera, controls=controls)
        return project(pts, camera)


@contextmanager
def photographs(size=SIZE, samples=20, surfaces=True, *, controls=False, extended=False, orbital=False, styled=False,
                perimeter=False, principal=False, name="photo"):
    flags = ['--surfaces'] if surfaces else []
    if principal:
        if any((controls, extended, orbital, styled, perimeter)):
            raise ValueError("A principal has a fixed fit")
        flags.append('--principal')
    if styled:
        flags.append('--style')
    if perimeter:
        flags.append('--perimeter')
    elif orbital:
        flags.append('--orbit')
    elif extended:
        flags.append('--detail')
    elif controls:
        flags.append('--controls')
    with engine(name, str(size), str(samples), *flags) as worker:
        def render(view):
            pose = view.get('body')
            if pose is not None and len(pose) != 11:
                raise ValueError('Expected 3 spine angles and two groups of 4 arm angles')
            detail = view.get('controls', [])
            if controls or extended or orbital or perimeter:
                detail = controls_vector(detail, extended=extended, orbital=orbital, perimeter=perimeter)
            elif len(detail):
                raise ValueError("Unexpected number of articulation controls")
            comb = []
            if styled or 'offsets' in view or 'roots' in view:
                from grooming import style_inputs
                comb = style_inputs(view, styled)
            worker.stdin.write(line([actor(view)], view['camera'], padded(view['expression']), detail, comb,
                                    [1, *pose] if pose is not None else [0], view['light']))
            worker.stdin.flush()
            color = np.frombuffer(binary(worker, size*size*4), 'u1').reshape(size, size, 4)
            uv = None
            if surfaces:
                uv = np.frombuffer(binary(worker, size*size*16), '<f4').reshape(size, size, 4)
            return color[..., :3], uv
        yield render
