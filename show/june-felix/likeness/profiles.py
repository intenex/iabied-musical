"""Extra contour samples for the reference study, in source pixels."""
import json

import numpy as np
from scipy.ndimage import binary_erosion, gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree

from bench import distance_scale, HERE

APERTURES = json.loads((HERE/'apertures.json').read_text())
OUTLINES = json.loads((HERE/'outlines.json').read_text())


def samples(view, observed, predicted, valid=None):
    """Keep missed observations in the table instead of assigning zero error."""
    scale = distance_scale(view)
    origin = np.array(view['crop'][:2])
    if valid is None:
        valid = np.ones(len(observed), bool)
    return [{'observed': (origin+a*scale).tolist(),
             'projected': (origin+b*scale).tolist() if ok else None,
             'distance': float(np.linalg.norm(b-a)*scale) if ok else None}
            for a, b, ok in zip(observed, predicted, valid, strict=True)]


def nearest(curve, data):
    """Closest point on the piecewise-linear boundary, including endpoints."""
    seg = np.diff(curve, axis=0)
    delta = data[:, None] - curve[:-1]
    u = np.clip((delta*seg).sum(-1)/np.maximum((seg*seg).sum(1), 1.e-8), 0, 1)
    p = curve[:-1] + seg*u[..., None]
    best = np.square(p-data[:, None]).sum(-1).argmin(1)
    return p[np.arange(len(data)), best]


def lips(key, view, curves):
    marks = np.asarray([m[:3] for m in APERTURES[key]])
    result = {}
    for i, (label, curve) in enumerate(zip(('upper_lip', 'lower_lip'), curves, strict=True)):
        observed = marks[:, [0, i+1]]
        predicted = nearest(curve, observed)
        # Mouth corners have their own metrics. Match the two ends
        # anatomically even if one corner has turned away from the camera.
        predicted[[0, -1]] = curve[[0, -1]]
        result[label] = samples(view, observed, predicted)
    return result


def teeth(key, view, uv):
    marks = np.asarray([m for m in APERTURES[key] if len(m) == 4])
    if len(marks) == 0:
        return []
    # Bottom of exposed upper teeth, from at most four adjacent columns.
    top = (uv[..., 2] == 5) & (uv[..., 0] >= 0)
    x = np.flatnonzero(top.any(axis=0))
    y = len(top) - top[::-1, x].argmax(axis=0)
    observed = marks[:, [0, 3]]
    predicted = observed.copy()
    for i, point in enumerate(observed):
        edge = y[np.abs(x+.5-point[0]) < 2]
        predicted[i, 1] = np.median(edge) if len(edge) else np.nan
    return samples(view, observed, predicted, np.isfinite(predicted[:, 1]))


def hair_points(key, step=2.8):
    for polyline in OUTLINES.get(key, ()):
        xy = np.array(polyline).reshape(-1, 2)
        d = np.r_[0, np.linalg.norm(np.diff(xy, axis=0), axis=1).cumsum()]
        p = np.arange(0, d[-1]+.7, step)
        yield np.column_stack([np.interp(p, d, a) for a in xy.T])


def hair(key, view, uv):
    if key not in OUTLINES:
        return []
    # Isolated flyaways do not define the envelope of the groom.
    mask = (uv[..., 2] == 4) & (uv[..., 0] < .611)
    density = gaussian_filter(mask.astype('f'), 1.81)
    interior = density > .441
    y, x = np.where(interior & ~binary_erosion(interior, structure=np.ones((3, 3))))
    dy, dx = np.gradient(density)
    slope = np.hypot(dx[y, x], dy[y, x])
    good = (slope > .052) & (y > 2) & (y < len(mask)-3) & (x > 2) & (x < len(mask)-3)
    x, y, slope = x[good], y[good], slope[good]
    normal = -np.c_[dx[y, x], dy[y, x]] / slope[:, None]
    edge = np.c_[x+.5, y+.5] + normal*np.clip((density[y, x]-.441)/slope, 0, 1.51)[:, None]
    data = np.vstack(list(hair_points(key)))
    if not len(edge):
        return samples(view, data, data, np.zeros(len(data), bool))
    _, idx = cKDTree(edge).query(data)
    return samples(view, data, edge[idx])


def sample(image, x, y):
    return map_coordinates(image, [y-.5, x-.5], order=1, mode='mirror', output='f')


def intensity(rgb):
    return rgb.astype('f') @ np.array([.27, .61, .12], dtype='f')


def opening_columns(view, ref, image):
    """Measure 11 parallel sections across each visible nostril.

    Compare local centres of darkness and the width of the shadow. This
    samples an intensity profile, not the anatomical depth of the opening.
    """
    columns = []
    scale = view['camera'][0]
    for side, mark in enumerate(view['nostrils']):
        if mark is None:
            continue
        x, y = np.array(view['landmarks'][6])+mark
        for off in np.linspace(-3, 3, 11):
            columns.append((x+(1 if side else -1)*off*scale, y-.246*off*scale, side))
    if not columns:
        return []
    x, y, side = np.array(columns).T
    step = np.arange(-28, 29)*.218
    yy = y[:, None]+scale*step
    xx = np.broadcast_to(x[:, None], yy.shape)

    def scan(rgb):
        field = gaussian_filter(intensity(rgb), .349*scale)
        value = sample(field, xx, yy)
        dark = np.maximum(0, gaussian_filter1d(value, 11.3, axis=1, radius=27, mode='mirror') - value)
        weight = dark*np.exp(-.5*(step/2.1)**2)
        w = (weight+.469)**2.1
        w /= w.sum(1, keepdims=True)
        mu = (step*w).sum(1)
        spread = np.sqrt((w*(step-mu[:, None])**2).sum(1))
        return np.c_[x, y+scale*mu], scale*distance_scale(view)*spread, weight.max(1)

    a, sa, ca = scan(ref)
    b, sb, cb = scan(image)
    data = samples(view, a, b, (ca > 5) & (cb > 5))
    for i, row in enumerate(data):
        row.update(side=int(side[i]), observed_sigma=float(sa[i]), projected_sigma=float(sb[i]),
                   observed_contrast=float(ca[i]), projected_contrast=float(cb[i]))
    return data


def limbus(view, ref, image, uv):
    """Radial transitions from dark iris to white sclera, every six degrees.

    Ignore a ray for the distance metric if the ring is behind a lid or if
    the transition is not resolved in both images. Keep the coverage count.
    """
    scale = view['camera'][0]
    theta = np.radians(np.arange(0, 360, 6))
    directions = np.column_stack((np.cos(theta), np.sin(theta)))
    step = .28
    d = np.arange(157)*step
    radii = np.hypot(uv[..., 0], uv[..., 1])
    cap = (uv[..., 2] == 3).astype('f')
    rows = np.arange(len(theta))
    result = []

    def scan(light, red, x, y, origin):
        luma = gaussian_filter1d(sample(light, x, y), .52*scale/step, axis=1)
        slope = np.maximum(0, np.gradient(luma, axis=1)/step)
        offset = abs(d-origin[:, None])
        score = slope*np.exp(-.5*(offset/(3.41*scale))**2)
        low = np.roll(luma, 4, axis=1)
        high = np.roll(luma, -5, axis=1)
        score[(high < 78) | (low > 91)] = 0
        score[:, :8] = 0
        score[:, -9:] = 0
        peak = np.argmax(score, axis=1)
        weight = slope*np.exp(-.5*((d-d[peak, None])/(1.31*scale))**2)
        centre = (weight*d).sum(1)/np.maximum(weight.sum(1), 1.e-5)
        visible = ((score[rows, peak] > 10) &
                   (np.maximum(luma[rows, peak+5], luma[rows, peak+7]) > 97) &
                   (luma[rows, peak+8] > 78) & (sample(red, x, y)[rows, peak+4] > 99) &
                   (low[rows, peak] < 72) & (high[rows, peak]-low[rows, peak] > 35) &
                   (offset[rows, peak] < 4.75*scale))
        return centre, visible

    for side, point in enumerate(view['eyes'][:2]):
        if point is None:
            continue
        xy = point+directions[:, None, :]*d[None, :, None]
        x, y = xy.transpose(2, 0, 1)
        radius = sample(radii, x, y)
        eye = sample(cap, x, y)
        envelope = np.where((eye > .68) & (radius < 1.05), d, 0).max(axis=1)
        expected = np.clip(envelope, 3*scale, 13.5*scale)
        a, va = scan(intensity(ref), ref[..., 0], x, y, expected)
        b, vb = scan(intensity(image), image[..., 0], x, y, expected)
        inside = eye[rows, np.minimum(len(d)-1, ((b+1.41*scale)/step).astype(int))] > .57
        ring = radius[rows, np.clip(((b-.74)/step).astype(int), 0, len(d)-1)]
        va &= a > 3.55*scale
        vb &= inside & (envelope > 2.9*scale) & (ring > .693) & (ring < 1.14) & (b > 4.2*scale)
        rays = samples(view, point+directions*a[:, None], point+directions*b[:, None], va & vb)
        for j in rows[va]:
            rays[j].update(side=side, degrees=int(j)*6)
            result.append(rays[j])
    return result


def rendered(key, view, ref, image, uv):
    return {'upper_teeth': teeth(key, view, uv), 'hair_edge': hair(key, view, uv),
            'nostril_column': opening_columns(view, ref, image), 'iris_ring': limbus(view, ref, image, uv)}
