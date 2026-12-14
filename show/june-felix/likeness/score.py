"""Measure projected landmarks, silhouettes and corresponding visible materials."""
import numpy as np
from scipy.ndimage import binary_dilation, gaussian_filter
from scipy.spatial import cKDTree

from bench import project, targets, distance_scale, NAMES
from profiles import lips

# Indices are screen left to right. Report distances in the original clip
# pixels, never in resampled 512 crops or normalized device coordinates.
GROUPS = {
    'structure': slice(16), 'canthi': slice(4), 'nose': slice(4, 8),
    'mouth': slice(8, 11), 'chin': slice(11, 12), 'ear_poles': slice(12, 16),
    'pupil': slice(16, 18), 'lid_y': slice(18, 22), 'brow': slice(22, 30),
    'lip_y': slice(30, 32),
}


def describe(values):
    a = np.array(values)
    if not len(a):
        return {'n': 0}
    return dict(n=len(a), median=float(np.median(a)), mean=float(a.mean()),
                p90=float(np.percentile(a, 90)), maximum=float(a.max()))


def scalar(v):
    return round(float(v), 5) if np.isfinite(v) else None


def landmark_rows(view, predicted):
    scale = distance_scale(view)
    measured = targets(view)
    origin = np.array(view['crop'][:2])
    result = {}
    for key, target, p in zip(NAMES, measured, predicted):
        axes = np.isfinite(target)
        if not axes.any():
            continue
        error = (p - target)*scale
        result[key] = {
            'observed': list(map(scalar, origin+target*scale)),
            'projected': list(map(scalar, origin+p*scale)),
            'offset': list(map(scalar, error)),
            'distance': float(np.linalg.norm(error[axes])),
        }
    return result


def signed_edge(cloud, marks, key, ear):
    """Distance along the normal of a traced contour. Positive means outside."""
    tree = cKDTree(cloud)
    data = np.array(marks, dtype=float)
    for i, ref in enumerate(data):
        # The start of June's contour is behind her temple curl. In the
        # two extreme profiles Felix's upper trace ends in the sideburn.
        if not ear and ((key[0] == 'j' and i < 2) or
                        (key in ('f3', 'fd0') and i == len(data)-1)):
            continue
        a = i-1 if i and np.linalg.norm(data[i-1]-ref) < 62 else i
        b = i+1 if i+1 < len(data) and np.linalg.norm(data[i+1]-ref) < 62 else i
        sign = 1 if not ear or key[0] == 'j' or ref[0] < 256 else -1
        normal = (data[b]-data[a])[::-1] * [-1, 1] * sign
        if not np.linalg.norm(normal):
            continue
        normal /= np.linalg.norm(normal)
        picks = tree.query_ball_point(ref, 38.4)
        if not picks:
            continue
        offsets = cloud[picks]-ref
        along = offsets @ normal
        side = offsets @ (normal[::-1]*[-1, 1])
        score = along-.103*side**2
        # Smooth maximum on a narrow transverse section of the skin.
        weights = np.exp((score-score.max())/.414)
        yield i, float(np.average(along, weights=weights))


def measure_frame(key, view, m):
    cam, expr = view['camera'], view['expression']
    p = m.image(view, cam, expr, curves=True)
    rows = landmark_rows(view, p)
    profiles = lips(key, view, p[32:98].reshape(2, 33, 2))
    result = {'landmarks': rows, 'profiles': profiles, 'camera': cam, 'expression': expr}
    if 'jaw' in view:
        p = project(m.points(view, expr, mode=2), cam)
        split = 164*324
        for name, cloud in [('jaw', p[:split]), ('ears', p[split:])]:
            edge = signed_edge(cloud, view[name], key, name == 'ears')
            result[name] = {i: px*distance_scale(view) for i, px in edge}
    return result


def centre(rgb, seed, scale):
    """Local centroid of a dark nasal opening. Use identical rulers for both."""
    b = 25
    x, y = np.rint(seed).astype(int)-b
    frame = rgb[y:y+2*b, x:x+2*b].astype(float)
    if frame.shape != (2*b, 2*b, 3):
        return None
    v, u = np.mgrid[:2*b, :2*b] + .5
    u += x
    v += y
    lum = frame @ [.25, .611, .139]
    inner = gaussian_filter(lum, scale*.59, mode='mirror')
    outer = gaussian_filter(lum, scale*2.52, mode='mirror')
    q = np.maximum(0., outer-inner)
    x0, y0 = seed
    score = q**1.76 * np.exp(-(((u-x0)/6.22)**2+((v-y0)/5.14)**2)*.5)
    if score.max() < 39:
        return None
    j, i = np.unravel_index(np.argmax(score), score.shape)
    x1, y1 = u[j, i], v[j, i]
    for _ in range(4):
        d = ((u-x1)/9.66)**2+((v-y1)/6.91)**2
        w = np.maximum(q-.128*q[j, i], 0)**1.68 * np.exp(-d) * (d < 1.88)
        w /= max(w.sum(), .01)
        x1, y1 = (u*w).sum(), (v*w).sum()
    z = np.stack([u-x1, v-y1]).reshape(2, -1)
    eigen = np.linalg.eigvalsh((z*w.ravel()[None])@z.T)
    return np.array([x1, y1]), 4*np.sqrt(np.maximum(eigen[::-1], 0))


def openings(view, ref, photo):
    origin = np.array(view['crop'][:2])
    scale = distance_scale(view)
    result = []
    for side, mark in enumerate(view['nostrils']):
        if mark is None:
            continue
        seed = np.array(view['landmarks'][6])+mark
        observed = centre(ref, seed, view['camera'][0])
        modeled = centre(photo, seed, view['camera'][0])
        if observed is None or modeled is None:
            result.append(dict(side=side, distance=None))
            continue
        a, b = observed[0]*scale, modeled[0]*scale
        result.append(dict(side=side, observed=(origin+a).tolist(), projected=(origin+b).tolist(),
                           distance=float(np.linalg.norm(b-a)),
                           observed_axes=(observed[1]*scale).tolist(),
                           projected_axes=(modeled[1]*scale).tolist()))
    return result


def regions(view, uv):
    x, y, material, _ = uv.transpose(2, 0, 1)
    man = view['role'] == 'Felix'
    skin = material == 255
    ax = np.abs(x)
    ny = y + (34.78 if man else 29.95)
    my = y + (62.79 if man else 54.85)
    brow = (material == 4) & binary_dilation(skin & (y > 16) & (y < 32) & (ax < 53), iterations=7)
    eyes = (material == 3) | (material == 30)
    facial_hair = material == 17
    mouth = (material == 5) | ((material == 2) & (np.arange(len(y))[:, None] > view['landmarks'][10][1]-45))
    return {
        'eyes': eyes, 'brows': brow, 'nose': skin & (ax < (26 if man else 22)) & (np.abs(ny) < 14),
        'tip': skin & (ax < 10) & (np.abs(ny) < 5),
        'lips': mouth | (skin & (ax < (37 if man else 26)) & (np.abs(my) < 9)),
        'cheek': skin & (ax > 30) & (ax < 50) & (y < -21) & (y > -42),
        'beard': facial_hair, 'hair': (material == 4) & ~brow,
        'face': (skin & (ax < 66) & (np.abs(y) < 87)) | eyes | mouth | brow | facial_hair,
    }


def compare(view, reference, image, uv):
    delta = image.astype(float)-reference
    stats = {}
    for name, mask in regions(view, uv).items():
        if mask.sum() < 19:
            continue
        diff = delta[mask]
        stats[name] = dict(pixels=len(diff), mae=float(np.mean(np.abs(diff))),
                           observed_rgb=np.median(reference[mask], axis=0).tolist(),
                           projected_rgb=np.median(image[mask], axis=0).tolist(),
                           offset_rgb=np.median(diff, axis=0).tolist())
    return {'nostrils': openings(view, reference, image), 'regions': stats}


def summarize(results):
    summary = {}
    for role in ('June', 'Felix'):
        rows = [row for row in results.values() if row['role'] == role]
        metrics = {name: describe([row['landmarks'][k]['distance'] for row in rows
                                   for k in NAMES[group] if k in row['landmarks']])
                   for name, group in GROUPS.items()}
        for name in ('jaw', 'ears'):
            metrics[name] = describe([abs(v) for row in rows for v in row.get(name, {}).values()])
        boundaries = sorted({name for row in rows for name in row.get('profiles', {})})
        for name in boundaries:
            all_marks = [v for row in rows for v in row['profiles'][name]]
            errors = [v['distance'] for v in all_marks if v['distance'] is not None]
            metrics[name] = dict(describe(errors), marked=len(all_marks))
            if name == 'nostril_column':
                metrics['nostril_sigma'] = describe([abs(v['projected_sigma']-v['observed_sigma'])
                                                      for v in all_marks if v['distance'] is not None])
        if any('regions' in row for row in rows):
            all_marks = [v for row in rows for v in row['nostrils']]
            metrics['nostril'] = describe([v['distance'] for v in all_marks if v['distance'] is not None])
            metrics['nostril']['marked'] = len(all_marks)
            regions_seen = sorted(set(k for row in rows for k in row['regions']))
            for region in regions_seen:
                values = [row['regions'][region] for row in rows if region in row['regions']]
                metrics[region+'_rgb'] = dict(views=len(values), mae=np.mean([v['mae'] for v in values]),
                                               median_offset=np.median([v['offset_rgb'] for v in values], axis=0).tolist())
        summary[role] = metrics
    return summary
