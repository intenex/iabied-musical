"""Timing regressions for the offline acting proofs."""
import csv
import unittest

import numpy as np

from performance_review import PAIRS, before_frame, comparison, picture_clock, shot, sync_check


class Comparison(unittest.TestCase):
    def test_previous_release_never_borrows_the_other_speaker(self):
        self.assertEqual(before_frame(PAIRS['Tonight'],'SM',960.,960),956)
        self.assertEqual(before_frame(PAIRS['Fleece-vest'],'P',751.1,751),749)
        before = dict(first=0,aperture=[100,0,0,200,100,100],sealed=[1,2],
                      cuts=[(3,'June'),(6,'Felix')])
        self.assertIsNone(before_frame(before,'M',3.1,3))
        with self.assertRaises(ValueError):
            before_frame(dict(before,sealed=[3]),'B',3.1,3)

    def test_original_closures_join_by_recorded_release(self):
        a = dict(id='01', role='JUNE', word='people', sound='P', audibleFrame='123.2')
        b = dict(a, audibleFrame='126.4')
        old = [dict(a,originalOpenFrame=''),dict(b,originalOpenFrame='124')]
        new = [dict(b,openFrame='127'),dict(a,openFrame='123')]
        rows = list(csv.DictReader(comparison(old,new).splitlines()))
        self.assertEqual(rows[0]['originalErrorMs'],'-80.0')
        self.assertEqual(rows[0]['revisedErrorMs'],'20.0')
        self.assertEqual(rows[1]['originalErrorMs'],'')
        self.assertEqual(rows[1]['revisedErrorMs'],'-6.67')
        with self.assertRaisesRegex(ValueError,'differ'):
            comparison(old,new[:1])
        with self.assertRaisesRegex(ValueError,'Repeated'):
            comparison(old,new+new)
        with self.assertRaisesRegex(ValueError,'Missing revised'):
            comparison(old,[new[0],dict(a,openFrame='')])


class PictureClock(unittest.TestCase):
    def test_every_exposure(self):
        stream = {'time_base':'1/15360', 'duration_ts':2048}
        frames = [{'pts':i*512} for i in range(4)]
        picture_clock(stream, frames, 4)
        with self.assertRaisesRegex(ValueError,'span'):
            picture_clock(stream, frames[:-1], 4)
        # Still averages 30 fps and has the right start, end and count.
        frames[2]['pts'] = frames[1]['pts']
        with self.assertRaisesRegex(ValueError,'frame 2'):
            picture_clock(stream, frames, 4)

    def test_half_frame_and_short_tail(self):
        stream = {'time_base':'1/90000', 'duration_ts':6000}
        frames = [{'pts':0}, {'pts':3000}]
        picture_clock(stream, frames, 2)
        with self.assertRaises(ValueError):
            picture_clock(stream, [{'pts':1500}, {'pts':4500}], 2)
        with self.assertRaises(ValueError):
            picture_clock(dict(stream, duration_ts=5999), frames, 2)

    def test_hand_and_shared_shots_have_no_speaker_curve(self):
        self.assertEqual(shot([100,'Both'])[2], 'both')
        for subject in ['Pour','Letter']:
            self.assertEqual(shot([100,subject])[2], 'insert')
        self.assertEqual(shot([100,'June',0,20,5,65,8,15,27])[2], 'insert')
        self.assertEqual(shot([100,'Felix',0,20,5,65])[2], 'face')


class RecordedSound(unittest.TestCase):
    def test_gain_and_encoder_padding(self):
        source = np.random.default_rng(74).normal(size=44100)
        result = sync_check(np.pad(.7*source,(0,512)),source)
        self.assertEqual(result, [(0,1.)]*4)
        with self.assertRaisesRegex(ValueError,'length'):
            sync_check(source[:-1100], source)

    def test_drift_in_quiet_final_third(self):
        t = np.arange(44100)/44100.
        source = np.sin(2*np.pi*(140*t+22*t*t))
        source[29400:] *= .04
        late = source.copy()
        late[29400:29403] = 0.
        late[29403:] = source[29400:-3]
        # An aggregate correlation would let this pass.
        self.assertGreater(np.corrcoef(late,source)[0,1], .999)
        with self.assertRaisesRegex(ValueError, 'displaced'):
            sync_check(late,source)


if __name__=='__main__':
    unittest.main()
