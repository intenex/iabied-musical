"""Measure the fitted performances in the source camera at 24 fps.

The cast in the films uses the shared heads and dialogue tracks. These
separate control curves are for replaying and comparing twelve individual
performances. No image or audio samples are stored in the curves.
"""
import argparse
import csv
from dataclasses import dataclass
import json
import math
from pathlib import Path

import numpy as np

from audit import csv_measures, csv_profiles
from bench import (CACHE, CHANNELS, HERE, NAMES, PERIMETER, VIEWS, Measure,
                   controls_vector, distance_scale, engine, project)
from profiles import lips
from score import describe, landmark_rows, signed_edge, summarize


FPS = 24
CAMERA = 7
EXPRESSION = CAMERA + len(CHANNELS)
COLUMNS = EXPRESSION + PERIMETER


@dataclass(frozen=True)
class Take:
    name: str
    first: int
    last: int
    keys: tuple[str, ...]

    @property
    def frames(self):
        return self.last - self.first + 1

    @property
    def view(self):
        return VIEWS[self.name]

    def index(self, key):
        # Match the decoder. A seek may fall between presentation times.
        if key not in self.keys:
            raise KeyError(key)
        frame = math.ceil(FPS * VIEWS[key]['time'] - .0001)
        i = frame - self.first
        if not 0 <= i < self.frames:
            raise ValueError(f'{key} falls outside {self.name}')
        return i

    def source(self, pixels):
        return np.asarray(pixels)*distance_scale(self.view) + self.view['crop'][:2]

    def crop(self, pixels, key):
        # Do this *after* perspective projection. Recentring the camera before
        # projection would also move the eye point and change the parallax.
        view = VIEWS[key]
        return (self.source(pixels) - view['crop'][:2]) / distance_scale(view)

    def read(self, directory=HERE/'curves'):
        with np.load(directory/(self.name+'.npz'), allow_pickle=False) as f:
            if int(f['first']) != self.first or int(f['fps']) != FPS:
                raise ValueError(f'Unexpected time base for {self.name}')
            return self.validate(f['head'])

    def validate(self, values):
        if values.shape != (self.frames, COLUMNS) or not np.isfinite(values).all():
            raise ValueError(f'Invalid performance for {self.name}')
        if np.any(values[:, 0] <= 0) or np.any(values[:, 6] <= 150):
            raise ValueError('Invalid camera scale or distance')
        for frame in values:
            controls_vector(frame[EXPRESSION:], perimeter=True)
        return values.astype(float, copy=False)


TAKES = {
    t.name: t for t in (
        Take('j0', 1060, 1217, ('ja0', 'ja1', 'j0', 'ja3', 'ja2')),
        Take('j1', 1410, 1454, ('jb0', 'j1', 'jb1')),
        Take('j2', 286, 374, ('jc0', 'jc1', 'j2')),
        Take('j3', 136, 239, ('j3',)),
        Take('j4', 448, 602, ('jd0', 'j4')),
        Take('j6', 666, 759, ('je0', 'je1', 'j6', 'je2')),
        Take('f0', 1296, 1392, ('fa0', 'f0', 'fa1')),
        Take('f1', 1050, 1135, ('fb0', 'fb1', 'f1')),
        Take('f2', 268, 390, ('f2', 'fc0', 'fc1', 'fc2')),
        Take('f3', 862, 947, ('f3', 'fd0')),
        Take('f4', 448, 579, ('fe2', 'fe0', 'f4', 'fe1')),
        Take('f5', 2478, 2534, ('f5', 'ff0')),
    )
}


def project_frame(m, take, pose):
    return m.image(take.view, pose[:CAMERA], pose[CAMERA:EXPRESSION],
                   curves=True, controls=pose[EXPRESSION:])


def observed_frame(m, take, key, pose, projected):
    view = VIEWS[key]
    p = take.crop(projected, key)
    profiles = lips(key, view, p[32:98].reshape(2, 33, 2))
    result = dict(role=view['role'], take=take.name, frame=take.first+take.index(key),
                  landmarks=landmark_rows(view, p), profiles=profiles)
    if 'jaw' in view:
        cloud = m.points(view, pose[CAMERA:EXPRESSION], mode=2, controls=pose[EXPRESSION:])
        cloud = take.crop(project(cloud, pose[:CAMERA]), key)
        split = 164*324
        for name, part in [('jaw', cloud[:split]), ('ears', cloud[split:])]:
            edges = signed_edge(part, view[name], key, name == 'ears')
            result[name] = {i: float(px*distance_scale(view)) for i, px in edges}
    return result


def distribution(observations):
    result = summarize(observations)
    # Keep the full measurements including both commissures. Separately
    # report the interior, since the far corner can be hidden in profile.
    for role, metrics in result.items():
        for profile in ('lower_lip', 'upper_lip'):
            groups = [v['profiles'][profile] for v in observations.values() if v['role'] == role]
            metrics[profile+'_interior'] = describe([q['distance'] for v in groups for q in v[1:-1]])
            metrics[profile+'_corners'] = describe([q['distance'] for v in groups for q in (v[0], v[-1])])
    return result


def measure(takes, output, trajectories=False):
    output.mkdir(parents=True, exist_ok=True)
    results = {}
    count = 0
    with engine('measure') as native:
        m = Measure(native)
        for t in takes:
            poses = t.read()
            keys = {t.index(k): k for k in t.keys}
            points = []
            for i in range(t.frames) if trajectories else sorted(keys):
                projection = project_frame(m, t, poses[i])
                if not np.isfinite(projection).all():
                    raise ValueError(f'Invalid projection on {t.name} at frame {i}')
                if trajectories:
                    points.append(t.source(projection))
                if i in keys:
                    k = keys[i]
                    results[k] = observed_frame(m, t, k, poses[i], projection)
                count += 1
            if trajectories:
                save_path(output/(t.name+'-motion.csv'), t, points)
    data = dict(fps=FPS, frames_evaluated=count, marked_views=len(results),
                units='source pixels', scope='fitted control curves before lighting',
                summary=distribution(results), views=results)
    csv_measures(output/'landmarks.csv', results)
    csv_profiles(output/'profiles.csv', results)
    (output/'metrics.json').write_text(json.dumps(data, indent=2, allow_nan=False)+'\n')
    return data


def save_path(path, take, points):
    """Actual projections, including on frames without manual annotations."""
    labels = list(NAMES)
    labels.extend(f'{lip}_{i:02d}' for lip in ('upper_lip', 'lower_lip') for i in range(33))
    with path.open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['frame_24', 'mark', 'x', 'y'])
        for i, points_at_frame in enumerate(points):
            for mark, xy in zip(labels, points_at_frame[:len(labels)], strict=True):
                writer.writerow([i+take.first, mark, *np.round(xy, 5)])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--take', action='append', choices=sorted(TAKES))
    parser.add_argument('--output', type=Path, default=CACHE/'matched')
    parser.add_argument('--trajectories', action='store_true',
                        help='Also project the moving rig on every unmarked frame')
    args = parser.parse_args()
    names = dict.fromkeys(args.take or TAKES)
    data = measure([TAKES[k] for k in names], args.output, args.trajectories)
    print(f"{data['frames_evaluated']} projected frames, {data['marked_views']} measured views")
    for actor, metrics in data['summary'].items():
        for group in ('nose', 'pupil', 'upper_lip', 'lower_lip', 'jaw', 'ears'):
            r = metrics.get(group, {})
            if r.get('n'):
                print(f"{actor:6} {group:12} n={r['n']:3} median {r['median']:.5f} "
                      f"p90 {r['p90']:.5f} max {r['maximum']:.5f}")


if __name__ == '__main__':
    main()
