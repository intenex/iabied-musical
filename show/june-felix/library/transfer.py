"""Map native character motion to ordinary Blender joints and morphs.

Rotations transfer in armature space. The local bone roll in a DCC depends
on the bone's rest direction and differs from the renderer's joint frame.
"""
from pathlib import Path
import struct

import numpy as np

from rigging import BODY, DIGITS, SIDES, basis, segment, up

ACTORS = ('june', 'felix', 'okafor', 'ada')
HERE = Path(__file__).resolve().parent
CACHE = HERE.parents[2] / 'out/june-felix'


class Clip:
    def __init__(self, name, path, *,studio=None):
        self.name, self.id = name, path.stem
        # The assembled send-off ships its bind poses alongside the motion.
        self.studio=studio or CACHE/'studio'
        with path.open('rb') as src:
            magic, actor, fps, self.n, fields, self.first, self.last = struct.unpack('<4s6I', src.read(28))
            if ((magic,fields) not in ((b'JFA1',420),(b'JFA2',630),(b'JFA3',795))
                    or ACTORS.index(name) != actor or fps != 30):
                raise ValueError(f'Wrong motion format or actor in {path}')
            values = np.fromfile(src, dtype='<f4').reshape(self.n, fields)
        if not np.isfinite(values).all() or not 0 <= self.first <= self.last < self.n:
            raise ValueError(f'Invalid animation in {path}')
        body = values[:, :228].reshape(self.n,19,4,3)
        hand = values[:, 228:388].reshape(self.n,2,5,4,4)
        self.points = up(body[:,:,0])
        self.axes = up(body[:,:,1:],1)
        self.digits = up(hand[:,:,:,:,:3])
        self.face = values[:,388:415]
        self.visible,self.focus,self.pupil,self.upper,self.lower = values[:,415:420].T
        self.measured = fields > 420
        self.edge = values[:,630:] if fields == 795 else None
        if self.measured:
            self.speech,self.hiss = values[:,420:422].T
            self.rings = values[:,422:630]
            if self.edge is not None:
                from lip_fit import opening
                if not np.allclose(self.edge[:,2::4], opening(self.rings), atol=1.e-5, rtol=0):
                    raise ValueError(f'Lip edge and fitting landmarks disagree in {path}')


def unit(x):
    return x / np.maximum(1e-9, np.linalg.norm(x, axis=-1, keepdims=True))


def swing(start, end, fallback):
    """Shortest rotation changing the long axis, preserving axial roll."""
    x, y, z = np.cross(start, end).T
    zeros = np.zeros_like(x)
    skew = np.stack([zeros,-z,y,z,zeros,-x,-y,x,zeros], axis=-1).reshape(-1,3,3)
    c = (1+np.sum(start*end,axis=1))[:,None,None]
    rot = np.eye(3) + skew + (skew @ skew)/np.maximum(c, 1.e-7)
    opposed = c[:,0,0]<1.e-7
    if opposed.any():
        axis = fallback[opposed]
        rot[opposed] = 2 * axis[:,:,None] * axis[:,None,:] - np.eye(3)
    return rot


def hinge(axis, lateral):
    """An oriented plane that stays continuous past a 90-degree knuckle bend."""
    y = unit(axis)
    z = unit(np.cross(lateral,y))
    return np.stack([np.cross(y,z),y,z],axis=-1)


def targets(clip, armature):
    """Return world matrices in metres. Each Y scale reaches its next joint.

    The root carries the floor path and turn. This lets an editor move the
    actor elsewhere or replace just the walk. Keep the height on the pelvis.
    """
    bases, rest_axes, hands = basis(clip.studio/clip.name,'bind')
    p = clip.points.astype('f8')
    axes = clip.axes.astype('f8')
    digit = clip.digits.astype('f8')
    roll = axes.swapaxes(2,3) @ rest_axes.astype('f8')
    frames = {}
    def place(name, origin, rotation, tail=None):
        rest = np.asarray(armature.data.bones[name].matrix_local, dtype='f8')[:3,:3]
        aim = rotation @ rest
        if tail is not None:
            delta = tail-origin
            aim = swing(aim[:,:,1], unit(delta), aim[:,:,0]) @ aim
            aim[:,:,1] = delta / armature.data.bones[name].length
        target = np.empty((clip.n,4,4), dtype='f8')
        target[:,:3,:3] = aim
        target[:,:3,3] = origin
        target[:,3] = [0,0,0,1]
        frames[name] = target
    root = p[:,0].copy()
    root[:,2] = 0
    left = roll[:,0,:,0].copy()
    left[:,2] = 0
    left = unit(left)
    vertical = np.zeros_like(left)
    vertical[:,2] = 1
    place('root',root,np.stack([left,np.cross(vertical,left),vertical],axis=-1))
    for i, name in enumerate(BODY):
        tail = None
        if i in (8,12):
            tail = digit[:,int(i==12),:4,0].mean(axis=1)
        elif i not in (4,15,18):
            tail = p[:,i+1]
        place(name,p[:,i],roll[:,i],tail)
    for s,side in enumerate(SIDES):
        hand = 8+4*s
        for j,finger in enumerate(DIGITS):
            # Use a separate hinge plane for the opposable thumb.
            lateral = rest_axes[hand,0].astype('f8')
            if j == 4:
                lateral += (.84 if s else -.84)*rest_axes[hand,1]
            side_axis = roll[:,hand] @ lateral
            for k in range(3):
                label = segment(finger,k+1,side)
                start,end = digit[:,s,j,k],digit[:,s,j,k+1]
                base = hinge(hands[s,j,k+1]-hands[s,j,k],lateral)
                rot = hinge(end-start,side_axis) @ base.T
                place(label,start,rot,end)
    return frames


def controls(clip,heights=None):
    """Reconcile nonlinear film controls with relative blend shapes.

    A lip seal closes an existing jaw opening in the film. An additive
    slider alone cannot do that. Use the measured aperture at the centre
    to fit the residual jaw excursion after the other controls. Similarly
    remove the additive eyelid opening as the lids meet during a blink.
    """
    jaw,close,press,pucker,funnel,tuck,stretch,lift,lower,side,tongue,th,smile,wry,frown,pout,cheek, \
        blink,squint,wide,droop,inner,outer,knit,arch,gaze_x,gaze_y = clip.face.T
    def sat(a):
        return np.clip(a,0,1)
    def smooth(a,b,v):
        u = sat((v-a)/(b-a))
        return u*u*(3-2*u)
    lid = 1-sat(blink)
    gate = 1-smooth(.16,.88,close)
    tooth = 1-.585*sat(tuck)
    mouth = gate*tooth
    aperture = np.maximum(0,clip.upper-clip.lower)
    smirk = np.minimum(abs(wry)/.37,smile/.34)
    residual = jaw
    if heights is None:
        # Preserve the original driver curves in the silent studies.
        roundness = pucker*2.07+funnel*3.19
        effect = smile*4.66+lift*3.39+lower*2.76+roundness+2.35*th*(1-sat(tuck))
        opening = np.maximum(0,aperture-.054*gate)
        mouth = np.minimum(mouth,opening/np.maximum(.0001,effect))
        residual = sat((opening-mouth*effect)/18.26)
    values = {
        'jawOpen':residual, 'lipSeal':np.maximum(.82*press,1-gate),
        'lipPucker':pucker*mouth, 'lipFunnel':funnel*mouth,
        'lipTuck':tuck*gate, 'lipStretch':stretch/.88,
        'upperLipRaise':lift*mouth, 'lowerLipDown':lower*mouth,
        'mouthLeft':side/.61, 'mouthRight':-side/.61,
        'tongueUp':tongue*gate, 'tongueOut':th*mouth*(1-sat(tuck)),
        'smile':(smile-.34*smirk)*mouth/.91,
        'smirkLeft':smirk*mouth*(wry>0), 'smirkRight':smirk*mouth*(wry<0),
        'frown':frown, 'pout':pout, 'cheekRaise':cheek*(.18+.82*lid),
        'blink':blink, 'squint':squint*lid, 'eyesWide':wide*lid, 'heavyLids':droop*lid,
        'browInnerUp':inner, 'browOuterUp':outer, 'browKnit':knit,
        'archLeft':arch, 'archRight':-arch,
        'lookLeft':gaze_x/.303, 'lookRight':-gaze_x/.303,
        'lookUp':gaze_y*lid/.252, 'lookDown':-gaze_y*lid/.319
    }
    values = {name:sat(v) for name,v in values.items()}
    if heights is not None:
        # The two leads have different smiles and neutral apertures. Fit
        # these from the exported targets, preserving the corners and
        # letting the jaw supply the rest of the opening.
        moving = ('lipPucker','lipFunnel','upperLipRaise','lowerLipDown',
                  'smile','smirkLeft','smirkRight','tongueOut')
        fixed = heights['Basis'] + sum(heights[k]*v for k,v in values.items()
                                      if k not in moving and k!='jawOpen')
        effect = sum(heights[k]*values[k] for k in moving)
        opening = np.maximum(0,aperture-fixed)
        scale = sat(opening/np.maximum(.0001,effect))
        for key in moving:
            values[key] = values[key]*scale
        values['jawOpen'] = sat((opening-scale*effect)/heights['jawOpen'])
    return values


def face_values(clip,rig):
    from lip_fit import drive
    return drive(clip,rig,controls)
