"""Run after build.sh. No source videos needed."""
import unittest

import numpy as np

from bench import VIEWS, NAMES, Measure, engine, project, padded, targets
from score import centre, landmark_rows, measure_frame, summarize


class TestRegistration(unittest.TestCase):
    def test_data(self):
        self.assertEqual(len(VIEWS), 36)
        self.assertEqual(sum(sum(p is not None for p in v['landmarks']) for v in VIEWS.values()), 504)
        self.assertEqual(sum(sum(bool(p) for p in v['nostrils']) for v in VIEWS.values()), 51)
        for key, view in VIEWS.items():
            self.assertEqual(view['role'].lower()[0], key[0])
            self.assertEqual(len(view['camera']), 7)
            self.assertEqual(len(view['expression']), 23)
            self.assertEqual(len(view['light']), 14)
            self.assertEqual(targets(view).shape, (len(NAMES), 2))
            self.assertEqual(len(padded(view['initial_expression'])), 27)
            x, y, size = view['crop']
            self.assertTrue(0 <= x <= 1280-size and 0 <= y <= 720-size)

    def test_image_coordinates(self):
        points = np.array([[0, 0, 71], [1, -2, 71], [1, -2, 571]])
        uv = project(points, [2, 256, 256, 0, 0, 0, 1000])
        np.testing.assert_allclose(uv, [[256, 256], [258, 260], [260, 264]])
        v = VIEWS['j0']
        y = targets(v).copy()
        y[:, 0] += 1
        y[:, 1] -= 2
        rows = landmark_rows(v, y)
        self.assertAlmostEqual(rows['lip_top']['distance'], 2*v['crop'][2]/512)
        self.assertAlmostEqual(rows['nose_tip']['distance'], np.sqrt(5)*v['crop'][2]/512)
        self.assertNotIn('ear_r_top', rows)

    def test_opening(self):
        y, x = np.mgrid[:72, :72]+.5
        expected = np.array([32.7, 37.2])
        a = 190 - 130*np.exp(-(((x-expected[0])/5)**2+((y-expected[1])/2.3)**2))
        result = centre(np.repeat(a[:, :, None], 3, axis=2), [34, 36], 2.0)
        np.testing.assert_allclose(result[0], expected, atol=.1)
        self.assertIsNone(centre(np.full((72, 72, 3), 129), [34, 36], 1.7))

    def test_native(self):
        rows = {}
        with engine('measure') as worker:
            m = Measure(worker)
            for key, view in VIEWS.items():
                p = m.image(view, view['camera'], view['expression'], curves=True)
                self.assertEqual(p.shape, (166, 2))
                self.assertTrue(np.isfinite(p).all())
                rows[key] = dict(role=view['role'], **measure_frame(key, view, m))
        summary = summarize(rows)
        for role in ('June', 'Felix'):
            for group in ('structure', 'mouth', 'nose'):
                self.assertLess(summary[role][group]['median'], 5)
            self.assertLess(summary[role]['lip_y']['median'], 2)
        for group, total in (('jaw', 251), ('ears', 152)):
            self.assertEqual(sum(v[group]['n'] for v in summary.values()), total)


if __name__ == '__main__':
    unittest.main()
