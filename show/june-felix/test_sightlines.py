"""The camera report must catch short obstructions without counting a cut twice."""
import unittest

from report import covered_words


class ReadableSpeech(unittest.TestCase):
    def setUp(self):
        self.down = dict(id='01', role='FELIX', first='62', last='75', text='down,')
        self.cross = {'id': '01', 'role': '1', 'frame': '71', 'tall': '0',
                      'from': '0', 'side': '0', 'hits': '15'}

    def test_wipe_only_at_the_cut(self):
        a = self.cross
        frames = [a, dict(a, frame='70'), dict(a, frame='69'), dict(a, frame='72')]
        n, wipe, problems = covered_words([self.down], frames)
        self.assertEqual((n, wipe), (4, 2))
        self.assertEqual(problems, {('01', '0', '1', 'down,'): {69, 72}})

    def test_the_speakers_own_hand_is_never_the_wipe(self):
        a = self.cross
        fingers = [dict(a, hits='1', **{'from': '1'}), a, dict(a, tall='1')]
        n, wipe, problems = covered_words([self.down], fingers)
        self.assertEqual((n, wipe), (2, 2))
        self.assertEqual(problems, {('01', '0', '1', 'down,'): {71}})

    def test_silent_listener_and_near_miss(self):
        a = self.cross
        frames = [dict(a, role='0'), dict(a, frame='76'), dict(a, hits='0')]
        self.assertEqual(covered_words([self.down], frames), (1, 0, {}))

    def test_two_words_share_the_same_exposure(self):
        a = dict(self.cross, role='0', tall='1')
        words = [dict(self.down, role='JUNE', last='71', text='the'),
                 dict(self.down, role='JUNE', first='71', text='prize.')]
        n, wipe, problems = covered_words(words, [a, dict(a, side='1')])
        self.assertEqual((n, wipe), (1, 0))
        self.assertEqual(problems, {('01', '1', '0', 'the'): {71},
                                    ('01', '1', '0', 'prize.'): {71}})


if __name__ == '__main__':
    unittest.main()
