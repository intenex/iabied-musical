"""Numerical take replay without a renderer or source media."""
import unittest

import numpy as np

from take import CELLS, ROOTS, TAKES, coat, dimensions, performance, winds


class TestSurface(unittest.TestCase):
    def test_sparse(self):
        colors = np.arange(12, dtype=np.float32).reshape(3, 4)
        result = coat(dict(indices=np.array([1, 2, CELLS-3], np.uint32), colors=colors))
        self.assertEqual(result.shape, (CELLS, 4))
        np.testing.assert_array_equal(result[[0, 2, -1]], colors)
        self.assertEqual(np.count_nonzero(result), np.count_nonzero(colors))

    def test_bad_cells(self):
        for gaps in ([], [0], [1, 0], [1, CELLS], [CELLS+1]):
            with self.subTest(gaps=gaps), self.assertRaises(ValueError):
                coat(dict(indices=np.array(gaps, np.uint32), colors=np.zeros((len(gaps), 4))))
        with self.assertRaises(ValueError):
            dimensions('sample', np.array([0, np.nan]), (2,))

    def test_guides(self):
        track = dict(basis=np.zeros((1, 3)), r=9., animation=np.array([[[0., 0., 0.]], [[4., 0., 0.]]]))
        lifted = winds(track, 2)
        self.assertEqual(lifted.shape, (2, ROOTS, 3))
        np.testing.assert_array_equal(lifted[0], 0.)
        self.assertGreater(lifted[1, :, 0].max(), 3.9)
        np.testing.assert_array_equal(lifted[1, :, 1:], 0.)
        self.assertEqual(lifted[1, :, 0].argmax(), (8*17+6)*16+7)
        with self.assertRaises(ValueError):
            winds(dict(track, rest=np.zeros((1, ROOTS, 3))), 2)
        with self.assertRaises(ValueError):
            winds(dict(track, animation=track['animation']*100), 2)
        with self.assertRaises(ValueError):
            winds(track, 1)

    def test_all_takes(self):
        frames = 0
        for name, t in TAKES.items():
            with self.subTest(take=name):
                surfaces, tracks = performance(name)
                frames += t.frames
                self.assertEqual(tracks['motion'].shape, (t.frames, ROOTS, 3))
                self.assertEqual(tracks['head'].shape, (t.frames, 447))
                for arr in tracks.values():
                    self.assertEqual(len(arr), t.frames)
                    self.assertTrue(np.isfinite(arr).all())
                self.assertEqual('fibres' in surfaces, 'wisps' in tracks)
                self.assertGreater(np.count_nonzero(surfaces['pigment']), 0)
        self.assertEqual(frames, 1226)


if __name__ == '__main__':
    unittest.main()
