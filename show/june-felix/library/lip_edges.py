"""Keep the two sides of a rounded lip in contact between fitting landmarks.

The 42 lipDetail shapes describe the face. A moving corner is sharper than
a linear blend of those shapes. Correct only the small remaining difference
along that meridian. The editable copy uses ordinary relative shapes driven
by one array on the armature. No Python runs when an actor is played.
"""
import json
import numpy as np
import lip_profile

FIELD = 'Lip edge calibration'
SLIDER = 'Lip edge'
PATH = '["'+SLIDER+'"]'
PREFIX = 'lipEdge'
COUNT = 165
STEP = 2.  # millimetres of separation at full weight
# These sample the widening inside the mouth only. The two corners of
# the visible seam are driven separately, even on an asymmetric smile.
ROLL = (9, 22, 31, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76)
PROFILE = COUNT + 1 + len(ROLL)


def size(cal):
    return PROFILE + (lip_profile.COUNT if 'profile' in cal else 0)


def label(i):
    return f'{PREFIX}{i:03d}'


def channel(name):
    if name.startswith(PREFIX):
        return PATH, int(name[len(PREFIX):])
    return f'["face_{name}"]', 0


def contacts(clip):
    """Only full pad pressure. A narrow vowel or a resting mouth can stay open."""
    return (clip.face[:,1] >= .85) & (clip.upper-clip.lower < .015)


def residual(target, actual, pressed=None):
    """Signed weight per pair. Let small errors pass without adding keys."""
    if target.ndim != 2 or target.shape != actual.shape or target.shape[1] != COUNT:
        raise ValueError('Expected a full lip boundary for each pose')
    # Allow a smaller tolerance on contact than inside an open vowel.
    tolerance = np.where(target < .13, .03125, .078125)
    delta = target-actual
    if pressed is not None:
        # The surface fit can leave a minute split after a full seal.
        # Close the actual slit across its entire width, even when the
        # skin above and below rolls to different depths.
        tolerance[pressed] = 1./256.
        delta[pressed] = -actual[pressed]
    change = np.sign(delta)*np.maximum(0., abs(delta)-tolerance)
    # Quantise these sparse corrections only, to 1/256 mm. The jaw, lip
    # roll and expression channels retain their original precision.
    result = np.rint(change*256.)/(256.*STEP)
    if not np.isfinite(result).all() or np.any(abs(result)>1.):
        raise ValueError('A lip edge correction exceeds the rig range')
    return result


def roll_shapes():
    """Positive linear interpolation between samples of the inner lip roll."""
    distance = abs(np.arange(COUNT)-COUNT//2)
    return np.array([np.interp(distance, ROLL, row, right=0.) for row in np.eye(len(ROLL))])


def roll_weights(aperture):
    # Head::oral uses the local gap divided by 2.6 mm, saturating at
    # one. A linear combination of the expression targets can instead
    # go negative on a seal. Solve for the broad, shared roll, leaving
    # the individual meridians on the outside of the lip untouched.
    from lip_fit import project
    shapes = roll_shapes()
    inverse = np.linalg.solve(project(shapes,shapes.T), shapes).T
    amount = project(np.clip(abs(aperture)/2.6, 0., 1.), inverse)
    return np.rint(np.clip(amount, 0., 1.)*32.)/32.


def corrections(clip, rig, values):
    from lip_fit import project
    info = rig.data.get(FIELD)
    if not info:
        return {}
    cal = json.loads(info)
    if list(values)!=cal['labels']:
        raise ValueError('Lip drivers have changed on '+clip.name)
    pose = np.column_stack((np.ones(clip.n), *values.values()))
    actual = project(pose, cal['field'])
    if clip.edge is None:
        # Portrait studies, the silent send-off and earlier motion files
        # keep the opening of the original expression shapes.
        target, motion = actual, np.zeros_like(actual)
    else:
        pressed = contacts(clip)
        target = np.where(pressed[:,None], 0., clip.edge)
        motion = residual(target, actual, pressed)
        # A new line can pull a corner further than any of the takes
        # used to build the sparse rig. Detect it before saving an
        # action that would silently drop the new contact. Allow one
        # quantisation step for round-off on a different machine.
        needed = np.flatnonzero(np.any(abs(motion)*STEP > 1./256., axis=0))
        if np.setdiff1d(needed, cal['active']).size:
            raise ValueError('Rebuild the lip edge shapes for '+clip.name+' before adding '+clip.id)
    result = {label(i):motion[:,i] for i in cal['active']}
    if 'roll' in cal:
        if tuple(cal['roll']) != ROLL:
            raise ValueError('Different inner lip calibration')
        result[label(COUNT)] = np.ones(clip.n)
        for i, amount in enumerate(roll_weights(target).T):
            result[label(COUNT+1+i)] = amount
    if 'profile' in cal:
        weights = lip_profile.weights(clip,pose,motion,cal['profile'])
        for i, amount in enumerate(weights.T):
            result[label(PROFILE+i)] = amount
    return result


def geometry(keys, labels, direction):
    """Measure the saved shape offsets, including the two inner lip rolls."""
    n = len(keys['Basis'].data)
    data = np.empty((n,3),'f4')

    def read(key):
        key.data.foreach_get('co',data.ravel())
        return data

    rest = read(keys['Basis']).copy()
    # Both resolutions start with two bands of 328 spans plus the weld.
    poles = np.array([54,55])*329+164
    columns = np.arange(COUNT)-COUNT//2
    ids = poles[:,None]+columns
    # The inner lip rolls repeat the outer edge. The ear and eye vertex
    # counts can vary by character, so locate the repeated centre pair.
    roll = []
    for pole in poles:
        hits = np.flatnonzero(np.linalg.norm(rest-rest[pole],axis=1)<1.e-5)
        if len(hits)!=2 or hits[0]!=pole:
            raise ValueError('Missing inner lip boundary')
        roll.append(hits[1])
    roll = np.array(roll)
    if roll[1]-roll[0]!=13*187:
        raise ValueError('Unexpected lip roll topology')

    def gap(key):
        pair = read(key)[ids].astype('f8')
        return (pair[1]-pair[0])@direction

    basis = gap(keys['Basis'])
    offsets = [gap(keys[k])-gap(keys[k].relative_key) for k in labels]
    return np.vstack([basis,*offsets]), poles, roll


def roll_profile(rest, rim):
    """Split each inner gap into a scaled outer gap and a nonnegative flare.

    The bite is different for each character. Retain its centre line,
    reducing the flare where the enamel is close to the skin. A negative
    offset must shrink with the gap as the lips meet. The back wall shares
    the last pair of vertices with the roll.
    """
    v = np.arange(13)/12.
    t = .41*v+.59*v*v
    ramp = np.minimum(1.,t/.28)
    kernel = 2*(.34*ramp*ramp*(3.-2.*ramp)+2.69*t*t-.14*np.sin(9*t))
    gap = rim[1]-rim[0]
    bite = rest[1]-rest[0]-gap
    extra = bite+kernel[:,None]*(1.-np.minimum(1.,abs(gap)/2.6))
    extra[0] = 0.
    scale = np.clip(1.+extra/5.8, .5, 1.)
    return scale, np.maximum(0.,extra)


def rim_offsets(delta, axis):
    """Match the lip in depth and width without changing its opening.

    Head::oral recesses the ends of its strip into the cheeks. The
    corner moves across those vertices as the face changes expression.
    Blending individually recessed keys can separate a newly exposed
    mouth corner from the skin, even if the vertical gap is exact.
    """
    def smooth(u):
        u = np.clip(u, 0., 1.)
        return u*u*(3.-2.*u)

    shift = delta-(delta@axis)[...,None]*axis
    # The same 165 meridians as the measured lip, then blend out to
    # the recessed cheek. Keep the original back wall and bite.
    edge = smooth((93-abs(np.arange(187)-93))/11.)
    v = np.arange(13)/12.
    depth = .41*v+.59*v*v
    inward = smooth(depth/.28)[None,:,None,None]
    taper = 1.-smooth((depth-.08)/.67)
    common = shift.mean(axis=0)
    follow = shift[:,None]*(1.-inward)+common*inward
    return follow*(taper[:,None]*edge)[None,:,:,None]


def inside(keys, names, poles, roll, axis, scale, add):
    """Keep pairs ordered through all twelve intervals behind the vermilion."""
    # The three rows immediately before the two rolls form the back wall.
    columns = np.arange(187)-93
    rim = poles[:,None]+columns
    strip = roll[:,None,None]+187*np.arange(13)[None,:,None]+columns
    wall = roll[0]+187*np.arange(-3,0)[:,None]+columns
    selected = np.concatenate((strip.ravel(),wall.ravel()))
    rest = np.empty((len(keys['Basis'].data),3),'f4')
    keys['Basis'].data.foreach_get('co',rest.ravel())
    direction = axis/scale
    basis = rest[strip].astype('f8')@direction
    outer = rest[rim].astype('f8')@direction
    if np.max(abs(basis[:,0]-outer))>.15 or np.max(abs(basis[:,-1]-
            rest[wall[::2]].astype('f8')@direction))>.05:
        raise ValueError('Unexpected inner mouth topology')
    slope, flare = roll_profile(basis,outer)
    side = np.array([-.5,.5])[:,None,None]

    def shifts(geometry):
        surface = geometry[rim].astype('f8')@direction
        inside = geometry[strip].astype('f8')@direction
        middle = inside.mean(axis=0)
        result = middle+side*slope*(surface[1]-surface[0])
        result[:,0] = surface
        back = np.stack((result[0,-1],middle[-1],result[1,-1]))
        diff = np.concatenate(((result-inside).ravel(),
                               (back-geometry[wall].astype('f8')@direction).ravel()))
        change = diff[:,None]*(scale*axis)
        delta = geometry[rim].astype('f8')-geometry[strip[:,0]]
        change[:strip.size] += rim_offsets(delta,axis).reshape(-1,3)
        return change

    # Work with signed deltas so this also applies to the portable rigs,
    # which store the detail shapes relative to a muted zero shape.
    work = np.empty_like(rest)
    for name in names:
        key = keys[name]
        key.data.foreach_get('co',work.ravel())
        if key.relative_key == keys['Basis']:
            delta = shifts(work-rest)
        elif key.relative_key.name == 'Lip reference' and key.relative_key.mute:
            delta = shifts(work)
        else:
            raise ValueError('Unexpected lip shape reference on '+name)
        if np.any(delta):
            work[selected] += delta
            key.data.foreach_set('co',work.ravel())
    # The constant part lives on its own key. Leave Basis and the
    # underlying mesh in the original neutral pose.
    add(COUNT, selected, shifts(rest))
    for i, shape in enumerate(roll_shapes()):
        amount = side*flare*np.pad(shape,11)
        back = np.stack((amount[0,-1],np.zeros(187),amount[1,-1]))
        delta = np.concatenate((amount.ravel(),back.ravel()))
        add(COUNT+1+i,selected,delta[:,None]*(scale*axis))


def equip(rig, face, folder):
    """Add only meridians needed by this actor's actual performances."""
    from rigging import basis
    from transfer import Clip, face_values
    from lip_fit import FIELD as FIT, project, table
    if FIT not in rig.data:
        return []
    if FIELD in rig.data:
        raise ValueError('Rig already has edge shapes')
    actor = folder.name
    studio = Clip(actor,folder/'study.jfa').studio
    _, axes, _ = basis(studio/actor,'bind')
    scale = .001*(1.22 if actor=='june' else 1.26)
    axis = axes[4,1].astype('f8')
    axis /= np.linalg.norm(axis)
    front = axes[4,2].astype('f8')
    front -= (front@axis)*axis
    front /= np.linalg.norm(front)
    share = .52 if actor=='june' else .58
    radii = (14,20) if actor=='june' else (15,18)
    centre = (.5-share)*STEP
    samples = []
    keys = face.data.shape_keys.key_blocks
    active = np.zeros(COUNT, dtype=bool)
    labels = None
    for path in sorted(folder.glob('*.jfa')):
        clip = Clip(actor,path)
        if clip.edge is None:
            continue
        values = face_values(clip,rig)
        if labels is None:
            labels = list(values)
            field, poles, roll = geometry(keys,labels,axis/scale)
            if actor in ('june','felix'):
                studio = studio/'detail' if rig.get('Detail')=='Close-up' else studio
                neutral = table(studio/actor)[1]['Basis']
                direction = np.column_stack((axis,front))/scale
                base = lip_profile.field(keys,labels,poles,direction,neutral)
        if labels!=list(values):
            raise ValueError('Inconsistent facial controls')
        pose = np.column_stack((np.ones(clip.n), *values.values()))
        motion = residual(clip.edge, project(pose,field), contacts(clip))
        active |= np.any(motion!=0, axis=0)
        if actor in ('june','felix'):
            samples.append(lip_profile.error(clip,pose,base,motion,centre)[clip.visible>0])
    indices = np.flatnonzero(active).tolist()
    if not indices:
        return []
    cal = dict(labels=labels, active=indices, field=field.tolist(), roll=ROLL)
    if samples:
        modes, projection = lip_profile.fit(samples)
        cal['profile'] = dict(base=base.tolist(),centre=centre,projection=projection.tolist())
    rig.data[FIELD] = json.dumps(cal,separators=(',',':'))
    rig[SLIDER] = [0.]*size(cal)
    rig.id_properties_ui(SLIDER).update(min=-1.,max=1.,description='Lip detail between the sampled landmarks')
    ref = keys.get('Lip reference') or keys['Basis']
    origin = np.empty((len(ref.data),3),'f4')
    ref.data.foreach_get('co',origin.ravel())
    # Taper into the cheek over the same span as the corner movement in
    # Head::skin. The upper band is more densely sampled than the lower.
    rows, delta = [], []
    for side,amount in enumerate((-share,1.-share)):
        radius = radii[side]
        for start,stride,height in ((poles[side],329 if side else -329,radius),
                                    (roll[side],187,12)):
            for row in range(height):
                u = row/height
                rows.append(start+row*stride)
                delta.append(axis*(STEP*scale*amount*(1.-u*u*(3.-2.*u))))
    rows = np.array(rows)
    delta = np.array(delta)
    xyz = origin.copy()
    def add(i,selected,delta):
        name = label(i)
        key = face.shape_key_add(name=name, from_mix=False)
        key.slider_min = -1.
        key.slider_max = 1.
        key.relative_key = ref
        xyz[selected] = origin[selected]+delta
        key.data.foreach_set('co',xyz.ravel())
        xyz[selected] = origin[selected]
        driver = key.driver_add('value').driver
        driver.type = 'AVERAGE'
        variable = driver.variables.new()
        variable.name, variable.type = 'edge', 'SINGLE_PROP'
        variable.targets[0].id = rig
        variable.targets[0].data_path = f'{PATH}[{i}]'
    for i in indices:
        add(i,rows+(i-COUNT//2),delta)
    inside(keys,labels+[label(i) for i in indices],poles,roll,axis,scale,add)
    if samples:
        lip_profile.sculpt(modes,poles,roll,radii,axis,front,scale,PROFILE,add)
        print(f'{actor} • {len(modes)} lip profile controls',flush=True)
    print(f'{actor} • {len(indices)} sparse lip edge controls, {len(ROLL)} inner roll controls',flush=True)
    return indices
