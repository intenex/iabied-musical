"""Run after build.sh. No source videos needed."""
import unittest

import numpy as np

from bench import DETAIL, BITE, NASAL, LIP_PADS, ORBITAL, LENS, ARCH, TEMPLE
from bench import MUSCLES, NODES, controls_vector, CONTROLS, VIEWS, NAMES, Measure, engine, project, padded, targets, camera_location, performance, photographs
from profiles import APERTURES, OUTLINES, nearest, hair_points, teeth, hair, opening_columns, limbus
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

    def test_contours(self):
        self.assertEqual(set(APERTURES), set(VIEWS))
        self.assertEqual(sum(len(v) for v in APERTURES.values()), 426)
        self.assertEqual(sum(len(s) == 4 for v in APERTURES.values() for s in v), 182)
        self.assertEqual(sum(len(line) for k in OUTLINES for line in hair_points(k)), 5627)
        curve = np.array([[1, 2], [1, 2], [3, 2], [3, 0]])
        data = np.array([[0, 2], [2, 2.5], [4, 1], [3, -1]])
        np.testing.assert_allclose(nearest(curve, data), [[1, 2], [2, 2], [3, 1], [3, 0]])
        image = np.zeros((512, 512, 3), np.uint8)
        uv = np.zeros((512, 512, 4), 'f')
        v = VIEWS['j0']
        for result in (teeth('j0', v, uv), hair('j0', v, uv), opening_columns(v, image, image)):
            self.assertGreater(len(result), 0)
            self.assertTrue(all(r['distance'] is None for r in result))
        self.assertEqual(limbus(v, image, image, uv), [])
        # Lower teeth must not fill a gap in the upper row.
        uv[411:418, 274:343, 2] = 5
        uv[411:418, 274:343, 0] = -1
        self.assertTrue(all(r['distance'] is None for r in teeth('j0', v, uv)))
        uv[393:401, 274:343, 2] = 5
        self.assertTrue(all(r['projected'][1] == 401*v['crop'][2]/512 for r in teeth('j0', v, uv)))

    def test_eye(self):
        camera = [2, 240, 246, 0, 0, 0, 1000]
        np.testing.assert_allclose(camera_location(camera), [8, -5, 1071])
        view = VIEWS['j0']
        with engine('measure') as worker:
            m = Measure(worker)
            a = m.points(view, view['expression'])
            b = m.points(view, view['expression'], camera=view['camera'])
            mask = np.r_[0:16, 18:32]
            np.testing.assert_allclose(a[mask], b[mask])
            change = np.linalg.norm(a[16:18]-b[16:18], axis=1)
            self.assertTrue(np.all((change > .01) & (change < 1.5)))
            with self.assertRaises(ValueError):
                m.points(view, view['expression'], mode=2, camera=view['camera'])

    def test_correctives(self):
        with engine('measure') as worker:
            m = Measure(worker)
            for key, view in VIEWS.items():
                args = (view, view['expression'], 1)
                neutral = m.points(*args)
                zero = np.zeros(CONTROLS)
                np.testing.assert_array_equal(neutral, m.points(*args, controls=zero))
            for key in ['j0', 'f0']:
                view = VIEWS[key]
                closed = padded(view['expression']).copy()
                closed[13] = 1
                a = m.points(view, closed, 1)
                zero[11:20] = 2
                np.testing.assert_array_equal(a, m.points(view, closed, 1, controls=zero))
                zero[2:11] = 1.5
                b = m.points(view, closed, 1, controls=zero)
                self.assertGreater(b[48, 1] - a[48, 1], 1)
                self.assertGreater(b[81, 1] - a[81, 1], 1)
                zero[:] = 0
                with self.assertRaises(ValueError):
                    m.points(view, closed, 1, controls=zero[1:])

    def test_surfaces(self):
        self.assertEqual(DETAIL, 225)
        with engine('measure') as worker:
            m = Measure(worker)
            for key in ['j0', 'f2']:
                v = VIEWS[key]
                p = padded(v['expression'])
                controls = np.zeros(DETAIL)
                q = m.points(v, p, 1)
                np.testing.assert_array_equal(q, m.points(v, p, 1, controls=controls))
                # The first spline carries both sides. The second can only
                # separate an open lip. An oral adjustment leaves the eyes alone.
                controls[CONTROLS:CONTROLS+17] = .75
                r = m.points(v, p, 1, controls=controls)
                # The fitted head slightly changes the direction of the shift.
                np.testing.assert_allclose((r-q)[[48, 81], 1], .75, atol=.02)
                np.testing.assert_array_equal(r[98:], q[98:])
                p[13] = 1
                baseline = m.points(v, p, 1, controls=controls)
                controls[CONTROLS+17:CONTROLS+34] = 2
                shut = m.points(v, p, 1, controls=controls)
                np.testing.assert_array_equal(shut, baseline)
                np.testing.assert_allclose(shut[32:65, 1], shut[65:98, 1], atol=.004)
                controls[:] = 0
                before = m.points(v, p, 7, controls=controls)
                controls[-NASAL] = .25
                change = m.points(v, p, 7, controls=controls)-before
                self.assertGreater(np.linalg.norm(change[0]), .1)
                np.testing.assert_array_equal(change[1], 0)
                with self.assertRaises(ValueError):
                    controls_vector(controls)
                controls[-1] = 7
                with self.assertRaises(ValueError):
                    m.points(v, p, 7, controls=controls)
        self.assertEqual(DETAIL, CONTROLS + LIP_PADS + BITE + NASAL)

    def test_ocular_corrections(self):
        with engine('measure') as worker:
            m = Measure(worker)
            for key in ['j2', 'f2']:
                view = VIEWS[key]
                pose = padded(view['expression'])
                pose[11] = 1
                controls = np.zeros(CONTROLS)
                a = m.points(view, pose, 1)
                controls[25] = .5
                controls[29:33] = 1
                controls[33:37] = -.4
                controls[47:51] = 1
                b = m.points(view, pose, 1, controls=controls)
                self.assertGreater(b[16, 0], a[16, 0])
                self.assertLess(b[17, 0], a[17, 0])
                self.assertGreater(b[22, 1], a[22, 1])
                np.testing.assert_array_equal(a[26:98], b[26:98])
                for start in (98, 132):
                    np.testing.assert_allclose(b[start:start+17], b[start+17:start+34], atol=1e-5)

    def test_orbit(self):
        with engine('measure') as worker:
            m = Measure(worker)
            for key in ('j0', 'f2'):
                v = VIEWS[key]
                p = padded(v['expression'])
                z = np.zeros(ORBITAL)
                args = (v, p, 1)
                before = m.points(*args, camera=v['camera'])
                np.testing.assert_allclose(m.points(*args, camera=v['camera'], controls=z),
                                           before, atol=1.e-5)
                # The orbital rim moves the brow hair together with the skin.
                z[-TEMPLE:-TEMPLE+6] = .75
                changed = m.points(*args, camera=v['camera'], controls=z)
                self.assertGreater(np.max(changed[22:26, 2]-before[22:26, 2]), .5)
                np.testing.assert_array_equal(changed[26:30], before[26:30])
                np.testing.assert_array_equal(changed[32:98], before[32:98])
                z[:] = 0
                z[DETAIL:DETAIL+4] = [.61, -.43, .26, .15]
                changed = m.points(*args, camera=v['camera'], controls=z)
                self.assertGreater(np.linalg.norm(changed[16]-before[16]), .01)
                np.testing.assert_array_equal(changed[17:], before[17:])
                z[:] = 0
                z[DETAIL+LENS:DETAIL+LENS+ARCH] = np.tile(
                    np.r_[np.zeros(20), np.linspace(-1, 1, 8), np.linspace(1, -1, 8)], 2)
                a = m.points(*args, controls=z)
                np.testing.assert_allclose(a[18:22], before[18:22], atol=1.e-5)
                self.assertGreater(np.max(np.abs(a[98:]-before[98:])), .1)
                p[11] = 1
                a = m.points(*args, controls=z)
                for start in (98, 132):
                    np.testing.assert_allclose(a[start:start+17], a[start+17:start+34], atol=1.e-5)
                for ix in (DETAIL, DETAIL+3, DETAIL+LENS+14, -1):
                    with self.assertRaises(ValueError):
                        bad = z.copy()
                        bad[ix] = -12
                        m.points(*args, controls=bad)

    def test_perimeter(self):
        from bench import PERIMETER
        with engine('measure') as worker:
            m = Measure(worker)
            for k in ['j1', 'f3']:
                v = VIEWS[k]
                layout = m.layout(v, perimeter=True)
                self.assertEqual(layout.shape, (32, 2, 3))
                self.assertTrue(np.all(layout[:, 1, :] > 0))
                controls = np.zeros(PERIMETER)
                args = (v, v['expression'], 1)
                base = m.points(*args)
                np.testing.assert_array_equal(base, m.points(*args, controls=controls))
                # Separate the upper ear rim and lobe without moving the
                # opposite side or changing the jaw, eyes or nasal floor.
                controls[ORBITAL+3*9+1] = 1.5
                changed = m.points(*args, controls=controls)
                self.assertGreater(changed[12, 1] - base[12, 1], .8)
                np.testing.assert_array_equal(changed[:12], base[:12])
                np.testing.assert_array_equal(changed[13:], base[13:])
                controls[-1] = 30.
                with self.assertRaises(ValueError):
                    m.points(*args, controls=controls)

    def test_locks(self):
        from grooming import FIELD, Locks, stations, style_inputs
        for role, count, groups in [('June', 9122, 245), ('Felix', 8889, 277)]:
            p = stations(role)
            self.assertEqual(p.shape, (count, 10))
            self.assertEqual(len(np.unique(p[:, 0])), groups)
            self.assertTrue(np.all(p[:, 8:] > 0))
            self.assertTrue(np.all(p[p[:, 1] == 0, 0] == np.arange(1, groups+1)))
            s = Locks(role)
            data = np.zeros((count, 4))
            data[p[:, 0] == 1, 0] = 1.4
            np.testing.assert_allclose(s.settle(data, steps=3), data, atol=1.e-7)
            data[5, 0] += 8
            settled = s.settle(data)
            self.assertLess(s.strain(settled).max(), .56)
            self.assertTrue(np.all(settled[p[:, 0] != 1] == 0))
            view = dict(role=role, offsets=settled)
            self.assertEqual(len(style_inputs(view, True)), 1+4*count+np.prod(FIELD))
            for bad in [dict(roots=np.zeros(3)), dict(offsets=data[:-1]), dict(offsets=data*np.nan)]:
                with self.assertRaises(ValueError):
                    style_inputs({**view, **bad}, True)
            with self.assertRaises(ValueError):
                style_inputs(view, False)

    def test_cage(self):
        with engine('measure') as worker:
            m = Measure(worker)
            for key in ('j0', 'f1'):
                view = VIEWS[key]
                args = (view, view['expression'])
                layout = m.layout(view)
                self.assertEqual(layout.shape, (NODES, 2, 3))
                center, radius = layout.transpose(1, 0, 2)
                self.assertTrue((radius > 0).all())
                offsets = np.random.default_rng(4).normal(size=(NODES, 3))*.5
                controls = np.r_[np.zeros(MUSCLES), offsets.ravel()]
                for mode in (1, 7):
                    p = m.points(*args, mode)
                    self.assertEqual(len(p), 166 if mode == 1 else 2)
                    delta = (p[:, None]-center)/radius
                    w = np.maximum(1-(delta*delta).sum(axis=2), 0)**3
                    moved = m.points(*args, mode, controls=controls)
                    np.testing.assert_allclose(moved, p+w@offsets, atol=1e-5)
                for size in (25, MUSCLES):
                    old = np.linspace(-.1, .1, size)
                    new = np.pad(old, (0, CONTROLS-size))
                    np.testing.assert_array_equal(m.points(*args, controls=old),
                                                  m.points(*args, controls=new))
                with self.assertRaises(ValueError):
                    controls_vector(np.zeros((CONTROLS, 2)))
                with self.assertRaises(ValueError):
                    controls_vector(np.full(CONTROLS, np.nan))

    def test_opening(self):
        y, x = np.mgrid[:72, :72]+.5
        expected = np.array([32.7, 37.2])
        a = 190 - 130*np.exp(-(((x-expected[0])/5)**2+((y-expected[1])/2.3)**2))
        result = centre(np.repeat(a[:, :, None], 3, axis=2), [34, 36], 2.0)
        np.testing.assert_allclose(result[0], expected, atol=.1)
        self.assertIsNone(centre(np.full((72, 72, 3), 129), [34, 36], 1.7))

    def test_principal(self):
        # Both projection and colour passes must select the production
        # character. Reusing a session must leave the neutral basis intact.
        views = performance()
        self.assertEqual(len(views), 36)
        with engine('measure') as worker:
            plain = Measure(worker)
            measured = Measure(worker, principal=True)
            for key in ('j0', 'f1'):
                v = views[key]
                args = (v, v['camera'], v['expression'], True)
                before = plain.image(*args)
                actual = measured.image(*args)
                self.assertTrue(np.isfinite(actual).all())
                self.assertGreater(np.max(np.abs(actual - before)), .5)
                np.testing.assert_array_equal(plain.image(*args), before)
                with self.assertRaises(ValueError):
                    measured.points(v, [], controls=np.zeros(CONTROLS))
        with self.assertRaises(ValueError):
            with photographs(principal=True, styled=True):
                self.fail("Conflicting hair controls")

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
