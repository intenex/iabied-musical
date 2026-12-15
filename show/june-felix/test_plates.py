"""Run from this folder with python3 -B -m unittest test_plates."""
from copy import deepcopy
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from plates import label, unchanged


class Retake(unittest.TestCase):
    def setUp(self):
        work = TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.stage = Path(work.name)
        self.receipt = self.stage / 'cache/new/Apartment-landscape.json'
        previous = self.stage / 'cache/old' / self.receipt.name
        previous.parent.mkdir(parents=True)
        rows = [dict(id='01', plate='a'), dict(id='01', plate='b'), dict(id='02', plate='c')]
        self.proof = dict(rows=rows, size=[3840, 2160], cams=dict(a=1, b=2, c=3),
                          inputs=dict(poses={'book-01': 'take 1', 'book-02': 'take 2'},
                                      light='dusk', quality=64, renderer='fine'))
        for name in 'abc':
            (self.stage / name).write_text(name)
        images = {name: label(self.stage / name) for name in 'abc'}
        previous.write_text(json.dumps(dict(self.proof, images=images)))

    def check(self, expected, proof):
        self.assertEqual(set(unchanged(self.stage, self.receipt, proof)), set(expected))

    def test_new_action_replaces_all_its_shots(self):
        self.check('abc', self.proof)
        self.proof['inputs']['poses']['book-01'] = 'new take'
        self.check('c', self.proof)

    def test_lens_damage_and_missing_file(self):
        self.proof['cams']['b'] = 99
        self.check('ac', self.proof)
        (self.stage / 'c').write_text('x')
        self.check('a', self.proof)
        (self.stage / 'a').unlink()
        self.check('', self.proof)

    def test_changed_setup_or_cut(self):
        for name in ('light', 'quality', 'renderer', 'another shader'):
            revised = deepcopy(self.proof)
            revised['inputs'][name] = 'new'
            self.check('', revised)
        self.proof['rows'][0]['frame'] = 2
        self.check('', self.proof)
