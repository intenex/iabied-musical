"""Run the portable mouth calculations without starting Blender."""
from pathlib import Path
from types import SimpleNamespace
import json
import sys
import unittest

import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent/'library'))
import lip_edges as mouth
import lip_fit as fit
import lip_profile as profile


class LipEdges(unittest.TestCase):
    def test_thin_solve_keeps_repeatable_motion(self):
        codes = np.random.default_rng(20).normal(size=(64,7))
        codes[:,3] = codes[:,1]+codes[:,2]
        codes[:,4] *= 1.e-9
        solved = fit.inverse(codes)
        self.assertEqual(solved.shape,(7,64))
        np.testing.assert_allclose(solved,np.linalg.pinv(codes,rcond=1.e-5),atol=1.e-13)
        np.testing.assert_allclose(fit.project(codes,fit.project(solved,codes)),codes,atol=1.e-8)

    def test_reject_empty_or_nonfinite_calibration(self):
        for codes in (np.zeros((10,4)),np.empty((0,4)),np.full((10,4),np.nan)):
            with self.assertRaises(ValueError):
                fit.inverse(codes)
        with self.assertRaises(ValueError):
            fit.project(np.ones((1,2)),np.array([[1.],[np.inf]]))

    def test_tuck_does_not_require_a_change_in_aperture(self):
        rings = np.zeros((6,208))
        lower = np.exp(-np.square(profile.COLUMNS/35.))
        rings[:,1:82:2] = np.array([0.,-.1,-.9,-2.1,-1.7,-.4])[:,None]*lower
        rings[:,83:164:2] = -rings[:,1:82:2]*.3
        rings[:,:164:2] = np.linspace(-.3,.4,len(rings))[:,None]
        gap = np.zeros((6,165))
        clip = SimpleNamespace(rings=rings,n=6,edge=gap)
        pose,base = np.ones((6,1)),np.zeros((1,123))
        target = profile.error(clip,pose,base,gap,-.04)
        modes,projection = profile.fit([target[:3],target[3:]])
        cal = dict(base=base,projection=projection,centre=-.04)
        weights = profile.weights(clip,pose,gap,cal)
        np.testing.assert_allclose(weights@modes,target,atol=.045)
        self.assertFalse(fit.opening(rings).any())
        clip.edge = None
        self.assertFalse(profile.weights(clip,pose,gap,cal).any())

    def test_saved_profile_matches_at_both_edges_without_changing_pressure(self):
        modes = np.random.default_rng(17).uniform(-3.,3.,(3,123))
        up,front = np.array([0.,.8,.6]),np.array([0.,-.6,.8])
        poles,roll = np.array([54,55])*329+164,40000+np.arange(2)*13*187+93
        indices = profile.COLUMNS[None,:]
        def capture(index,ids,displacement):
            self.assertEqual(len(np.unique(ids)),len(ids))
            data = np.zeros((50000,3))
            data[ids] = displacement/.00122
            edge = data[poles[:,None]+indices]
            np.testing.assert_allclose(data[roll[:,None]+indices],edge)
            self.assertFalse(data[roll[:,None]+12*187+indices].any())
            target = modes[index-mouth.PROFILE].reshape(3,41)
            np.testing.assert_allclose(edge@front,target[:2],atol=.00025)
            np.testing.assert_allclose(edge[0]@up,target[2],atol=.00025)
            np.testing.assert_allclose((edge[1]-edge[0])@up,0.,atol=1.e-12)
        profile.sculpt(modes,poles,roll,(14,20),up,front,.00122,mouth.PROFILE,capture)

    def test_closure_between_coarser_landmarks(self):
        target = np.zeros((2,mouth.COUNT))
        target[1,32:130] = 7.
        current = target.copy()
        current[:,39] += [-.93,.72]
        # Both errors pass a check on just the 41 fitting landmarks.
        np.testing.assert_array_equal(current[:,2::4],target[:,2::4])
        change = mouth.residual(target,current)
        self.assertEqual(np.count_nonzero(change),2)
        self.assertTrue(np.all(change*512 == np.rint(change*512)))
        after = current+mouth.STEP*change
        self.assertLess(abs(after[0,39]),.034)
        self.assertLess(abs(after[1,39]-7),.081)

    def test_subthreshold_motion_adds_no_keys(self):
        target = np.zeros((3,mouth.COUNT))
        target[1] = 8
        change = mouth.residual(target,target+np.array([.03,.075,-.03])[:,None])
        self.assertFalse(np.any(change))

    def test_pressure_closes_both_rolls_without_flattening_a_quiet_vowel(self):
        clip = SimpleNamespace(face=np.array([[0.,1.],[0.,.91],[0.,.12]]),
                               upper=np.array([0.,.041,.009]),lower=np.zeros(3))
        pressed = mouth.contacts(clip)
        np.testing.assert_array_equal(pressed,[True,False,False])
        shape = np.tile(np.linspace(.001,.027,mouth.COUNT),(3,1))
        current = shape.copy()
        current[0,12:43] = -.03
        move = mouth.residual(shape,current,pressed)
        self.assertLess(abs((current+mouth.STEP*move)[0]).max(),.006)
        self.assertFalse(move[1:].any())

    def test_reject_invalid_targets(self):
        actual = np.zeros((1,mouth.COUNT))
        for invalid in (actual[:,:-1],actual[0],actual+np.nan,actual+3.):
            with self.assertRaises(ValueError):
                mouth.residual(invalid,actual)

    def test_rim_follows_the_moving_corner_on_a_tilted_head(self):
        # The gap on the vertical axis is already correct. The inner
        # surface can still come through the skin or leave a slit.
        axis = np.array([0.,.8,.6])
        delta = np.zeros((2,187,3))
        delta[0] = [0.4,-.9,1.2]
        delta[1] = [-.3,.6,-.8]
        correction = mouth.rim_offsets(delta+.9*axis,axis)
        self.assertEqual(correction.shape,(2,13,187,3))
        np.testing.assert_allclose(correction[:,0,11:-11], delta[:,11:-11])
        np.testing.assert_allclose(correction@axis,0.,atol=1.e-14)
        np.testing.assert_array_equal(correction[:,-1],0.)
        np.testing.assert_array_equal(correction[:,:,[0,-1]],0.)
        np.testing.assert_allclose(correction[0,6],correction[1,6])

    def test_inner_surface_cannot_turn_inside_out(self):
        # Two sides with a different centre line at every depth. Include
        # a negative gap behind the rim, as in a fitted closed mouth.
        rows = np.linspace(0.,1.,13)[:,None]
        rest = np.zeros((2,13,187))
        rest[0] = 1.4*np.sin(8*rows)
        rest[1] = rest[0]+4*rows-2.7*np.sin(5*rows)
        slope, flare = mouth.roll_profile(rest,rest[:,0])
        np.testing.assert_array_equal(slope[0],np.ones(187))
        self.assertFalse(np.any(flare[0]))
        poses = np.array([np.zeros(165), np.full(165,17.),
                          np.linspace(0.,12.,165), np.linspace(7.,0.,165)])
        shapes = mouth.roll_shapes()
        self.assertTrue(np.all(shapes>=0))
        self.assertLessEqual(shapes.sum(axis=0).max(),1.)
        weights = mouth.roll_weights(poses)
        self.assertFalse(weights[0].any())
        self.assertTrue(np.all((weights>=0)&(weights<=1)))
        for gap,roll in zip(poses,weights@shapes):
            behind = slope[:,11:-11]*gap+flare[:,11:-11]*roll
            self.assertGreaterEqual(behind.min(),0)
            np.testing.assert_array_equal(behind[0],gap)

    def test_match_channels_and_preserve_unmeasured_studies(self):
        field = np.zeros((2,mouth.COUNT))
        field[1,75:90] = 2.
        data = dict(field=field.tolist(),active=[75],labels=['jawOpen'],roll=mouth.ROLL)
        rig = SimpleNamespace(data={mouth.FIELD:json.dumps(data)})
        clip = SimpleNamespace(name='june',n=2,edge=None)
        values = dict(jawOpen=np.array([0.,1.]))
        result = mouth.corrections(clip,rig,values)
        self.assertEqual(mouth.channel('jawOpen'),('["face_jawOpen"]',0))
        self.assertEqual(mouth.channel(mouth.label(75)),(mouth.PATH,75))
        self.assertFalse(result[mouth.label(75)].any())
        self.assertTrue(np.all(result[mouth.label(mouth.COUNT)]==1))
        self.assertGreater(result[mouth.label(mouth.COUNT+1)][1],0)
        clip.edge = np.zeros((2,mouth.COUNT))
        clip.face = np.zeros((2,27))
        clip.upper, clip.lower = np.ones(2), np.zeros(2)
        clip.edge[1,76:90] = 2.
        result = mouth.corrections(clip,rig,values)
        self.assertLess(result[mouth.label(75)][1],-.97)
        with self.assertRaises(ValueError):
            mouth.corrections(clip,rig,dict(smile=values['jawOpen']))
        clip.id = 'new-line'
        clip.edge[1,91] = .4
        with self.assertRaisesRegex(ValueError,'Rebuild the lip edge shapes for june'):
            mouth.corrections(clip,rig,values)
