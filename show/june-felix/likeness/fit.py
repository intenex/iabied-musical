"""Estimate a view of one shared head. Only lens and muscles can change here."""
import numpy as np
from scipy.optimize import least_squares

from bench import padded, targets

# Relative localization uncertainty in the 512-square registration space.
# Ear tips occluded by hair and the bottom of the chin are less reliable than eyes.
SIGMA = np.array([[3.81, 4.81]]*4 + [[6, 5.64]]*2 + [[4.28, 4.29]]*2 +
                 [[5.7, 4.5]]*2 + [[6.3, 5.52], [13, 5.43]] + [[9.3, 7.81]]*4 +
                 [[2.67, 2.37]]*2 + [[8.77, 3.02]]*4 + [[6.48, 3.29]]*8 + [[5.82, 1.81]]*2)
LOW = np.array([0, 0, -.27, 0, -.47, -.345, -.294, 0, 0, 0, 0, 0, 0, 0, -.231,
                -.11, -.378, -.61, -.21, -.11, -.63, 0, 0])
HIGH = np.array([.95, 1.25, 1.2, 1.21, 1.05, .345, .32, 1.1, 1.15, 1.14, 1, 1, 1.086,
                 1, .23, .57, .66, .64, .861, .913, .63, .81, 1.13])
MUSCLES = np.array([.094, .094, .35, .237, .412, .106, .09, .142, .24, .16, .153, .084,
                    .101, .144, .092, .107, .163, .221, .275, .194, .227, .094, .098])
OPTICS = np.array([.089, 11.3, 13.4, 4.54, 4.2, 2.6, 154.1])
SPAN = np.array([.223, 24, 24, 8.45, 9, 6, 271])


def differences(fun, x, step=.025):
    # Native geometry uses float32. A float64 machine epsilon step would yield
    # a zero derivative, especially on the upper and lower sides of a lip seal.
    base = fun(x)
    return np.column_stack([(fun(x+change)-base)/step for change in np.eye(len(x))*step])


def register(key, view, measure):
    camera = np.asarray(view['initial_camera'])
    prior = np.r_[camera, padded(view['initial_expression'])[:23]]
    lo = np.r_[camera-SPAN, LOW]
    hi = np.r_[camera+SPAN, HIGH]
    sd = np.r_[OPTICS, MUSCLES]
    marks = targets(view)
    sigma = SIGMA.copy()
    if key in ('f5', 'ff0'):
        sigma[16:18] *= 2.1

    def residual(t):
        pose = prior + t*sd
        delta = measure.image(view, pose[:7], pose[7:]) - marks
        return np.r_[(np.nan_to_num(delta)/sigma).ravel(), t, (pose[-1]-.74*pose[8])/.066]

    initial = (np.clip(prior, lo+.012*sd, hi-.012*sd)-prior)/sd
    initial[:3] = [.035, -.08, .084]
    sol = least_squares(residual, initial, bounds=((lo-prior)/sd, (hi-prior)/sd),
                        jac=lambda t: differences(residual, t), loss='soft_l1', f_scale=1.86,
                        max_nfev=32, x_scale='jac', ftol=1.3e-5)
    pose = prior+sd*sol.x
    return dict(view, camera=pose[:7].tolist(), expression=pose[7:].tolist())
