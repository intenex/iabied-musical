"""Reject lost syllables and missing consonants in the fitted mouth."""
import math
import tempfile
import unittest
from pathlib import Path

from check_releases import (between_contacts, closure, cluster, dental_after_m,
                            give_me, marks, profile_releases, release, rounded_onset,
                            sibilant, vowel_before_f)


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.track = {i: (1., .3) for i in range(11)}
        self.track.update({2: (2., .1), 3: (2., .15), 4: (3., .2), 5: (5., .3),
                           6: (2., .45), 7: (0., .96), 8: (0., 1.), 9: (2., .3)})
        self.tuck = {i: .9 if 2 <= i <= 3 else .1 for i in self.track}

    def test_contact_vowel_and_release(self):
        self.assertEqual((3, 5, 7, 5.), between_contacts(self.track, self.tuck, 5))
        self.assertEqual((7, 5.), closure(self.track, 7.4))
        self.assertEqual(9, release(self.track, 9.1))

    def test_profile_requires_lower_lip_to_roll_in_during_b_to_v(self):
        depth = dict.fromkeys(self.track,1.)
        cues = [('obviously','BV',9.2)]
        track = self.track | {9:(.88,.3)}
        self.assertEqual(profile_releases(track,depth | {9:4.3},cues),[(*cues[0],9)])
        for bad in (depth, depth | {9:math.nan}, {}, depth | {9:3.2}):
            with self.assertRaises(ValueError):
                profile_releases(track,bad,cues)

    def test_vowel_before_f(self):
        tuck = {i: .92 if i in (5,6) else .1 for i in self.track}
        self.assertEqual(vowel_before_f(self.track, tuck, 4., 5.3), (4, 3., 5))
        for changed in ({4:.93}, {6:.4}, {4:math.nan}, {5:.3}):
            with self.subTest(changed=changed), self.assertRaises(ValueError):
                vowel_before_f(self.track, tuck | changed, 4., 5.3)
        for peak, edge in [(4.,6.2), (4.,4.), (3.8,5.3), (4.,math.inf)]:
            with self.subTest(peak=peak, edge=edge), self.assertRaises(ValueError):
                vowel_before_f(self.track, tuck, peak, edge)
        for changed in ({4:(2.49,.2)}, {6:(0.,.97)}, {5:(math.nan,.4)}):
            with self.subTest(changed=changed), self.assertRaises(ValueError):
                vowel_before_f(self.track | changed, tuck, 4., 5.3)
        del tuck[5]
        with self.assertRaises(ValueError):
            vowel_before_f(self.track, tuck, 4., 5.3)

    def test_w_finds_the_vowel_before_a_stop(self):
        track = {3: (23., 77., .81, .1), 4: (29., 94., .63, .2),
                 5: (40., 144., .23, .3), 6: (44., 80., .1, .54)}
        self.assertEqual((3, 5, 23., 40., 77., 144.), rounded_onset(track, 4.4, 6.1))
        for bad in ((39., 140., .75, .1), (24., 151., .25, .1),
                    (38., 87., .3, .1), (39., 140., .2, .95), (math.nan, 140., .2, .1)):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                rounded_onset({**track, 5: bad}, 4.4, 6.1)

    def test_w_requires_the_recorded_order_and_visible_samples(self):
        for a, b in ((3., 2.), (3., 5.), (3., 3.1), (math.nan, 4.)):
            with self.assertRaises(ValueError):
                rounded_onset({}, a, b)

    def test_dental_on_release(self):
        tip = {8: (0., 3.), 9: (-2., 4.), 10: (-.4, 3.5)}
        self.assertEqual((9, 10, 1., 3.5, -.4), dental_after_m(self.track, tip, 5., 11.))
        self.assertEqual((9, 9, 2., 4., -2.), dental_after_m(self.track, tip, 5., 10.))

    def test_dental_behind_seal_or_late(self):
        self.track.update({11: (3., .2), 12: (4., .1)})
        with self.assertRaisesRegex(ValueError, 'No tongue'):
            dental_after_m(self.track, {8: (0., 4.), 12: (0., 3.)}, 5., 13.)
        with self.assertRaisesRegex(ValueError, 'Missing M'):
            dental_after_m(self.track, {9: (0., 3.)}, 1., 5.)

    def test_dental_clearance(self):
        for tip, gap in [(-4., 4.), (2., 4.), (-1., .2), (0., 8.)]:
            with self.assertRaisesRegex(ValueError, 'No tongue'):
                dental_after_m(self.track, {9: (tip, gap)}, 5., 11.)
        with self.assertRaisesRegex(ValueError, 'Invalid dental'):
            dental_after_m(self.track, {9: (math.nan, 4.)}, 5., 11.)

    def test_release_on_time_but_vowel_cut_short(self):
        self.track[5] = self.track[6] = (0., 1.)
        self.assertEqual(9, release(self.track, 9.1))
        with self.assertRaisesRegex(ValueError, 'mistimed contact'):
            closure(self.track, 7.4)

    def test_must_part_before_closing(self):
        self.track[4] = self.track[5] = self.track[6] = (.4, .46)
        with self.assertRaisesRegex(ValueError, 'vowel covered'):
            closure(self.track, 7.4)
        self.track[6] = (math.nan, .46)
        with self.assertRaisesRegex(ValueError, 'invalid pose'):
            closure(self.track, 7.4)

    def test_single_frame_does_not_seal(self):
        self.track[8] = (1.7, .48)
        with self.assertRaisesRegex(ValueError, 'contact'):
            closure(self.track, 7.)

    def test_quick_v_between_vowel_and_m(self):
        self.track[6] = (.6, .5)
        self.tuck[6] = .9
        give_me(self.track, self.tuck, 7)
        self.tuck[5] = .9
        with self.assertRaisesRegex(ValueError, 'V covered'):
            give_me(self.track, self.tuck, 7)
        self.tuck[5] = self.tuck[6] = .3
        with self.assertRaisesRegex(ValueError, 'V lost'):
            give_me(self.track, self.tuck, 7)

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

    def test_f_before_or_after_a_vowel(self):
        self.track[-1], self.tuck[-1] = (1., .2), .1
        self.assertEqual(cluster(self.track, self.tuck, 'FA', 2.2, 5.), (2, 4))
        self.tuck[6] = .9
        self.assertEqual(cluster(self.track, self.tuck, 'IF', 5., 6.3), (5, 6))
        self.track[5] = (1.8, .2)
        with self.assertRaisesRegex(ValueError, 'Vowel lost'):
            cluster(self.track, self.tuck, 'IF', 5., 6.3)

    def test_early_release_even_with_a_strong_vowel(self):
        self.track[-1], self.tuck[-1] = (1., .2), .1
        self.tuck[3] = .15
        with self.assertRaisesRegex(ValueError, 'Mistimed F/V release'):
            cluster(self.track, self.tuck, 'FA', 2.2, 5.)

    def test_s_held_until_m(self):
        self.track[11], self.tuck[11] = (2., .1), .1
        self.assertEqual(cluster(self.track, self.tuck, 'SM', 7.1, 9.), (7, 9))
        self.track[5] = self.track[6] = (0., 1.)
        self.assertEqual(release(self.track, 9.), 9)
        with self.assertRaisesRegex(ValueError, 'S covered'):
            cluster(self.track, self.tuck, 'SM', 7.1, 9.)

    def test_f_requires_contact_after_the_vowel(self):
        # The first F must not stand in for the missing second F.
        with self.assertRaisesRegex(ValueError, 'F missed'):
            cluster(self.track, self.tuck, 'IF', 5., 6.3)

    def test_invalid_cluster(self):
        with self.assertRaisesRegex(ValueError, 'Invalid timing'):
            cluster(self.track, self.tuck, 'SM', 7., 6.)
        with self.assertRaisesRegex(ValueError, 'invalid pose'):
            cluster(self.track, self.tuck, 'SM', 7., 9.)

    def test_sibilant_uses_the_same_frame_for_both_meshes(self):
        tips = {5: (.9, .6), 7: (.7, 1.)}
        self.assertEqual((5, 5., .6, .9), sibilant(self.track, self.tuck, tips, 5., 8.))
        tips[5] = (.8, 4.)
        with self.assertRaisesRegex(ValueError, 'No open sibilant'):
            sibilant(self.track, self.tuck, tips, 5., 8.)

    def test_sibilant_requires_a_clear_lip_near_the_sound(self):
        for tips in ({3: (.8, 1.)}, {4: (.1, 1.)}, {5: (.8, 1.)}, {}):
            with self.assertRaisesRegex(ValueError, 'No open sibilant'):
                sibilant(self.track, self.tuck, tips, 3.75, 4.75)
        with self.assertRaisesRegex(ValueError, 'Invalid sibilant pose'):
            sibilant(self.track, self.tuck, {5: (.8, math.nan)}, 5., 7.)


if __name__ == '__main__':
    unittest.main()
