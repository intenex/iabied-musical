"""Exercise the fitted control curves without rendering or loading video."""
import csv
import json
from pathlib import Path
import tempfile
import unittest

import numpy as np

from bench import VIEWS
from matched import TAKES, measure


class TestMatched(unittest.TestCase):
    def test_frames(self):
        keys = []
        self.assertEqual(sum(t.frames for t in TAKES.values()), 1226)
        for t in TAKES.values():
            frames = [t.index(k) for k in t.keys]
            self.assertEqual(sorted(set(frames)), frames)
            self.assertEqual(t.read().shape, (t.frames, 447))
            for k in t.keys:
                keys.append(k)
                self.assertEqual(VIEWS[k]['role'], t.view['role'])
                self.assertEqual(VIEWS[k]['file'], t.view['file'])
        self.assertCountEqual(keys, VIEWS.keys())

    def test_crop_and_scale(self):
        for t in TAKES.values():
            pts = np.array([[.5, .5], [511.5, 511.5], [-1.5, 288.25]])
            for k in t.keys:
                x, y, side = VIEWS[k]['crop']
                native = t.crop(pts, k) * (side/512) + [x, y]
                np.testing.assert_allclose(t.source(pts), native, atol=1.e-9)
            np.testing.assert_allclose(t.crop(pts, t.name), pts, atol=1.e-9)

    def test_invalid_camera(self):
        t = TAKES['f0']
        x = t.read()
        with self.assertRaises(ValueError):
            t.validate(x[:-1])
        x[5, 6] = 0
        with self.assertRaises(ValueError):
            t.validate(x)
        x[5, 6] = np.nan
        with self.assertRaises(ValueError):
            t.validate(x)
        with self.assertRaises(KeyError):
            t.index('j0')

    def test_all_marked_views(self):
        with tempfile.TemporaryDirectory() as work:
            path = Path(work)
            measure(TAKES.values(), path)
            result = json.loads((path/'metrics.json').read_text())
            self.assertEqual(result['frames_evaluated'], len(VIEWS))
            self.assertCountEqual(result['views'], VIEWS)
            for role, n, lips in [('June', 71, 202), ('Felix', 70, 224)]:
                summary = result['summary'][role]
                self.assertEqual(summary['nose']['n'], n)
                self.assertLess(summary['nose']['maximum'], .01)
                for name in ('upper_lip', 'lower_lip'):
                    self.assertEqual(summary[name]['n'], lips)
                    self.assertLess(summary[name]['p90'], .23)
                    self.assertEqual(summary[name+'_corners']['n'] +
                                     summary[name+'_interior']['n'], lips)

    def test_motion(self):
        t = TAKES['j1']
        with tempfile.TemporaryDirectory() as work:
            path = Path(work)
            r = measure([t], path, True)
            self.assertEqual(r['frames_evaluated'], t.frames)
            with (path/'j1-motion.csv').open() as f:
                data = list(csv.DictReader(f))
            self.assertEqual(len(data), 98*t.frames)
            self.assertEqual(int(data[0]['frame_24']), t.first)
            self.assertEqual(int(data[-1]['frame_24']), t.last)
            for key in t.keys:
                row = data[98*t.index(key)+6]
                self.assertEqual(row['mark'], 'nose_tip')
                sample = r['views'][key]['landmarks']['nose_tip']
                np.testing.assert_allclose([float(row['x']), float(row['y'])],
                                           sample['projected'], atol=1.e-5)


if __name__ == '__main__':
    unittest.main()
