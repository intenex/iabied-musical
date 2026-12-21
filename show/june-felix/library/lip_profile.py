"""Retain the path of the lip pads in profile on an editable rig.

A gap alone cannot tell whether the lower lip slid behind the upper
incisors. Fit each pad's depth and the height they share. The corrections
are constrained to preserve the opening, even on the frame of release.
"""
import numpy as np

from lip_fit import POINTS, project

COUNT = 24
TRAVEL = 4.  # maximum component of a profile key, in mm
COLUMNS = np.arange(POINTS)*4 - 2*(POINTS-1)


def features(rings):
    """The first two bands in a JFA recording are lower, then upper."""
    pair = rings[:,:4*POINTS].reshape(-1,2,POINTS,2)
    return np.column_stack((pair[:,0,:,1], pair[:,1,:,1], pair[:,:,:,0].mean(axis=1)))


def field(keys, labels, poles, directions, neutral):
    """Native rest position and each saved key's motion in that frame."""
    ids = poles[:,None]+COLUMNS
    data = np.empty((len(keys['Basis'].data),3),'f4')

    def read(key):
        key.data.foreach_get('co',data.ravel())
        return project(data[ids].astype('f8').reshape(-1,3),directions).ravel()

    rest = read(keys['Basis'])
    offsets = []
    for name in labels:
        key = keys[name]
        ref = rest if key.relative_key == keys['Basis'] else read(key.relative_key)
        offsets.append(read(key)-ref)
    return features(np.vstack([neutral[:4*POINTS],*offsets]))


def error(clip, poses, base, motion, centre):
    # Raising and lowering the lip pads need not move them by equal
    # amounts. Remove the centre motion already supplied by the gap keys.
    diff = features(clip.rings)-project(poses,base)
    diff[:,2*POINTS:] -= centre*motion[:,2::4]
    return diff


def fit(rows):
    """Learn the shared corrections once, including infrequent deep tucks."""
    prominence = np.tile(1.+1.7*np.exp(-np.square(COLUMNS/24.)),3)
    gram = np.zeros((len(prominence),len(prominence)))
    for diff in rows:
        focus = 1.+np.square(3.*abs(diff).max(axis=1))
        data = diff*prominence
        gram += project(data.T,data*focus[:,None])
    _,vectors = np.linalg.eigh(gram)
    vectors = vectors[:,-COUNT:][:,::-1]
    modes = vectors.T/prominence
    peak = modes[np.arange(COUNT),abs(modes).argmax(axis=1)]
    modes *= (TRAVEL/peak)[:,None]
    projection = prominence[:,None]*vectors*(peak/TRAVEL)
    return modes, projection


def weights(clip, poses, motion, calibration):
    if clip.edge is None:
        return np.zeros((clip.n,COUNT))
    diff = error(clip,poses,calibration['base'],motion,calibration['centre'])
    mm = project(diff,calibration['projection'])*TRAVEL
    # Keep small fluctuations out of a held syllable. Quantise the
    # remaining distance to 1/128 mm for sparse, editable curves.
    amount = np.rint(np.sign(mm)*np.maximum(0.,abs(mm)-.016)*128.)/(128.*TRAVEL)
    if not np.isfinite(amount).all() or np.any(abs(amount)>1.):
        raise ValueError('Profile exceeds the calibrated range on '+clip.name)
    return amount


def interpolate(mode):
    """Cubic interpolation through the measured points, fading into the cheek."""
    columns = np.arange(-93,94)
    x = np.clip((columns-COLUMNS[0])/4.,0.,POINTS-1)
    i = x.astype(int)
    t = x-i
    padded = np.pad(mode.reshape(3,POINTS),((0,0),(1,2)),mode='edge')
    a,b,c,d = (padded[:,i+j] for j in range(4))
    height = b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    u = np.clip((93.-abs(columns))/11.,0.,1.)
    return height*u*u*(3.-2.*u)


def sculpt(modes, poles, roll, radii, up, front, scale, first, add):
    """Distribute the motion across the skin and the inner surface together."""
    columns = np.arange(-93,94)
    rows, gain = [], []
    for pole,stride,radius in zip(poles,(-329,329),radii):
        u = np.arange(radius)/radius
        rows.append(pole+np.arange(radius)[:,None]*stride+columns)
        gain.append(1.-u*u*(3.-2.*u))
    strip = roll[:,None,None]+187*np.arange(13)[None,:,None]+columns
    indices = np.concatenate([r.ravel() for r in (*rows,strip)])
    v = np.arange(13)/12.
    t = .41*v+.59*v*v
    # Match the turn towards the back wall in Head::oral. Hand off
    # smoothly to the existing wall before the last row of the roll.
    u = np.clip(t/.28,0.,1.)
    blend = (u*u*(3.-2.*u))[:,None]
    u = np.clip((t-.08)/.67,0.,1.)
    inward = (1.-u*u*(3.-2.*u))[:,None]
    for j,mode in enumerate(modes):
        pad = interpolate(mode)
        z, y = pad[:2], pad[2]
        depth = (1.-blend)*z[:,None,:]+blend*z.mean(axis=0)
        into = depth*inward
        level = np.broadcast_to(y*inward,into.shape)
        def spread(surface, inner):
            skin = [(g[:,None]*s).ravel() for g,s in zip(gain,surface)]
            return np.rint(np.concatenate([*skin,inner.ravel()])*2048.)/2048.
        dy = spread((y,y),level)
        dz = spread(z,into)
        change = scale*(dy[:,None]*up+dz[:,None]*front)
        active = (dy!=0.) | (dz!=0.)
        add(first+j,indices[active],change[active])
