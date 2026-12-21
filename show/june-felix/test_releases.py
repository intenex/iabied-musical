"""Reject lost syllables and missing consonants in the fitted mouth."""
import math
import tempfile
import unittest
from pathlib import Path

from check_releases import between_contacts, marks, release


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.track = {i: (1., .3) for i in range(11)}
        self.track.update({2: (2., .1), 3: (2., .15), 4: (3., .2), 5: (5., .3),
                           6: (2., .45), 7: (0., .96), 8: (0., 1.), 9: (2., .3)})
        self.tuck = {i: .9 if 2 <= i <= 3 else .1 for i in self.track}

    def test_contact_vowel_and_release(self):
        self.assertEqual((3, 5, 7, 5.), between_contacts(self.track, self.tuck, 5))
        self.assertEqual(9, release(self.track, 9.1))

    def test_smaller_pulse_in_a_fast_word(self):
        self.track[4] = (2., .2)
        self.track[5] = (3.9, .2)
        self.track[6] = (0., 1.)
        self.assertEqual((3, 5, 6, 3.9), between_contacts(self.track, self.tuck, 5))

    def test_a_strong_later_vowel_does_not_hide_a_flat_one(self):
        self.track[5] = (2., .3)
        self.track[9] = (11., .2)
        with self.assertRaisesRegex(ValueError, 'Weak'):
            between_contacts(self.track, self.tuck, 5)

    def test_keep_teeth_contact(self):
        self.tuck[3] = .1
        with self.assertRaisesRegex(ValueError, 'Missing F/V'):
            between_contacts(self.track, self.tuck, 5)

    def test_no_one_frame_closures(self):
        self.track[8] = (1., .1)
        self.assertIsNone(release(self.track, 9))
        with self.assertRaisesRegex(ValueError, 'M/B'):
            between_contacts(self.track, self.tuck, 5)

    def test_direct_transition_to_teeth(self):
        self.track[9] = (.7, .4)
        self.tuck[9] = .93
        self.assertEqual(9, release(self.track, 9.2, self.tuck))
        self.assertEqual(10, release(self.track, 9.2))
        self.tuck[9] = .1
        self.assertIsNone(release(self.track, 9.2, self.tuck))

    def test_release_after_a_quiet_stop(self):
        self.track[9] = (.5, .4)
        self.track[10] = (.9, .2)
        self.assertIsNone(release(self.track, 9.1))
        self.track[10] = (1.4, .2)
        self.assertEqual(10, release(self.track, 9.1))

    def test_one_mark_per_acoustic_attack(self):
        row = '08\tclip\tStep by\tB\t91.7\n'
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/'cues.tsv'
            path.write_text('id\tclip\tword\tsound\toffset\n' + row + row)
            with self.assertRaisesRegex(ValueError, 'repeated release'):
                list(marks(path))

    def test_tuck_must_relax(self):
        self.tuck[5] = .8
        with self.assertRaisesRegex(ValueError, 'Lower lip'):
            between_contacts(self.track, self.tuck, 5)

    def test_bad_sample(self):
        self.track[5] = (math.nan, .1)
        with self.assertRaisesRegex(ValueError, 'invalid'):
            between_contacts(self.track, self.tuck, 5)


if __name__ == '__main__':
    unittest.main()
