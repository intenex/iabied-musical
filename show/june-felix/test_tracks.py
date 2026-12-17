"""Tests for camera movement in the exported, film-relative paths."""
import csv
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tracks import FIELDS, jumps


class CameraPath(unittest.TestCase):
    def read(self, points, width=3840):
        with TemporaryDirectory() as work:
            file = Path(work)/'test.csv'
            with file.open('w', newline='') as handle:
                writer = csv.writer(handle)
                writer.writerow(FIELDS)
                # With a 36 mm lens and sensor, at 1 m a 1 cm lateral
                # movement is 1% of the frame width. Look along +Y.
                for n, (x, y, shot) in enumerate(points):
                    writer.writerow([n, 500 + n, shot, x, 0, 0, x, y, 0, 0, 36, 36, 1, 2, 0, 0])
            return list(jumps(file, width))

    def test_step(self):
        path = [(0, 1, 1), (0, 1, 1), (.01, 1, 1), (.01, 1, 1)]
        for width in (3840, 2160):
            (n, shift, before, after), = self.read(path, width)
            self.assertEqual((n, before, after), (2, 0, 0))
            self.assertAlmostEqual(shift, .01 * width)
        self.assertFalse(self.read(path, 500))

    def test_shot_endpoints(self):
        start = [(0, 1, 1)] + [(.02, 1, 1)] * 3
        end = [(1.02, 1, 2)] * 3 + [(1, 1, 2)]
        for take in [start + end, end + start]:
            expected = [1, 7] if take[0][2] == 1 else [3, 5]
            self.assertEqual([x[0] for x in self.read(take)], expected)

    def test_short_shots_and_whip_pans(self):
        fast = [(0, 1, 1), (.02, 1, 1), (.03, 1, 1), (.03, 1, 1)]
        short = [(0, 1, 2), (.1, 1, 2), (.1, 1, 2)]
        self.assertFalse(self.read(fast + short + fast[::-1]))
        self.assertFalse(self.read(short[:1]))
        self.assertFalse(self.read(short[:2]))

    def test_edits_and_intentional_moves(self):
        self.assertFalse(self.read([(0, 1, 1)] * 2 + [(.1, 1, 2)] * 2))
        self.assertFalse(self.read([(i * .1, 1, 1) for i in range(10)]))
        self.assertFalse(self.read([(0, y, 1) for y in (1, 1, 30, 30)]))
