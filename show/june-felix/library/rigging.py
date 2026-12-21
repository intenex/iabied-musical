"""Blender equivalent of the book skeleton. One unit is one metre."""

from collections import OrderedDict
import bpy
from mathutils import Vector
import numpy as np

LIMBS = ('clavicle.L', 'upper_arm.L', 'forearm.L', 'hand.L',
         'clavicle.R', 'upper_arm.R', 'forearm.R', 'hand.R',
         'thigh.L', 'shin.L', 'foot.L', 'thigh.R', 'shin.R', 'foot.R')
BODY = ('hips','spine','chest','neck','head', *LIMBS)
DIGITS = ('index', 'middle', 'ring', 'pinky', 'thumb')
SIDES = ('.L','.R')
F32 = np.float32


def up(points, scale=.001):
    """Y-up book coordinates to Blender's Z-up convention, no reflection."""
    out = points[..., (0, 2, 1)].copy()
    out[...,1] *= -1
    return np.ascontiguousarray(out*scale,dtype=F32)


def basis(folder, stance):
    raw = np.fromfile(folder.parent/(folder.name+'-'+stance+'.rig'), dtype='<f4')
    if len(raw)!=388 or not np.isfinite(raw).all():
        raise ValueError('Bad rig file')
    body = raw[:228].reshape((19,4,3))
    digits = raw[228:].reshape((2,5,4,4))[:,:,:,:3]
    return up(body[:,0]), up(body[:,1:],1), up(digits)


def segment(finger, k, side):
    return f'{finger}.{k:02d}{side}'


def skeleton(folder, stance='bind'):
    p, axes, digits = basis(folder,stance)
    joints = OrderedDict()
    loc = dict(zip(BODY,p))
    def add(name, a, b, parent=None, normal=(0,1,0)):
        start = loc[a] if isinstance(a,str) else a
        end = loc[b] if isinstance(b,str) else b
        joints[name] = (Vector(start),Vector(end),parent,Vector(normal))
    add('root',(0,0,0),(0,0,.13))
    parts = ('hips','spine','chest','neck','head')
    for i,b in enumerate(parts):
        tip = parts[i+1] if i<4 else loc[b]+axes[4,1]*.175
        add(b,b,tip,parts[i-1] if i else 'root')
    for i,side in enumerate(SIDES):
        clav,upper,fore,wrist,hip,knee,ankle = (
            b+side for b in ('clavicle','upper_arm','forearm','hand','thigh','shin','foot'))
        hand = axes[BODY.index(wrist)]
        add(clav,clav,upper,'chest',(0,0,1))
        add(upper,upper,fore,clav,(0,1,0))
        add(fore,fore,wrist,upper,(0,1,0))
        add(wrist,wrist,digits[i,:4,0].mean(axis=0),fore,hand[1])
        for j,finger in enumerate(DIGITS):
            parent = wrist
            for k in range(3):
                label = segment(finger,k+1,side)
                normal = hand[1] if j!=4 else hand[1]+hand[0]*(1 if i else -1)
                add(label,digits[i,j,k],digits[i,j,k+1],parent,normal)
                parent = label
        add(hip,hip,knee,'hips')
        add(knee,knee,ankle,hip)
        add(ankle,ankle,loc[ankle]+axes[BODY.index(ankle),2]*.136,knee,(0,0,1))
    return joints


def armature(folder):
    name = folder.name.title()
    joints = skeleton(folder)
    data = bpy.data.armatures.new(name+' • Deformation')
    obj = bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.show_in_front = False
    data.display_type = 'OCTAHEDRAL'
    data.show_names = False
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    groups = {s:data.collections.new(s) for s in ('Centre','Legs','Arms','Fingers')}
    bpy.ops.object.mode_set(mode='EDIT')
    for key,(a,b,parent,normal) in joints.items():
        bone = data.edit_bones.new(key)
        bone.head, bone.tail = a,b
        bone.align_roll(normal)
        if parent:
            bone.parent = data.edit_bones[parent]
            bone.use_connect = (bone.parent.tail-bone.head).length<.000001
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in data.bones:
        base = b.name.split('.')[0]
        group = ('Fingers' if base in DIGITS else 'Legs' if base in {'thigh','shin','foot'}
                 else 'Arms' if b.name.endswith(SIDES) else 'Centre')
        groups[group].assign(b)
    obj['Original'] = 'June & Felix · '+name
    obj['Scale'] = 'Metres, 30 frames/second'
    obj['Performance'] = 'Face shape keys, armature pose controls and a relaxed stance in the Action Editor'
    if len(data.bones)!=50:
        raise ValueError('Expected 19 body and 30 finger segments plus root')
    return obj


def smooth(lo,hi,value):
    x = np.clip((value-lo)/(hi-lo),0,1)
    return x*x*(3-2*x)


def unit(v):
    return v/np.linalg.norm(v)


def skin(part, xyz, charts, pos, digits):
    """Assign weights on the authored panels, never by spatial proximity
    to another layer of clothing. Fingers use the original ring parameter.
    """
    base, _, suffix = part.partition('.')
    side = '.'+suffix
    names = dict(zip(BODY,pos))
    n = len(xyz)
    one = lambda: np.ones(n,dtype=F32)
    if base in {'Face','Groom'}:
        return {'head':one()}
    if base == 'Hips':
        return {'hips':one()}
    if base == 'Shoe':
        return {'foot'+side:one()}
    if base == 'Satchel':
        return {'chest':one()}
    z = xyz[:,2]
    if base == 'Jacket':
        low,mid,high = [names[b][2] for b in ('hips','spine','chest')]
        sp = smooth(low+.005,mid+.033,z)
        body = smooth(mid+.024,high+.02,z)
        weights = {'hips':1-sp, 'spine':sp*(1-body),'chest':sp*body}
        for d,sign in zip(SIDES,(1.,-1.)):
            pivot = names['upper_arm'+d]
            x = xyz[:,0]*sign
            shoulder = smooth(.038,abs(pivot[0]),x)*smooth(pivot[2]-.134,pivot[2]-.011,z)
            shoulder *= smooth(pivot[2]+.072,pivot[2]+.012,z)*body*.84
            sleeve = smooth(abs(pivot[0])-.041,abs(pivot[0])+.025,x)*.21
            weights['chest'] -= shoulder
            weights['clavicle'+d] = shoulder*(1-sleeve)
            weights['upper_arm'+d] = shoulder*sleeve
        return weights
    if base == 'Neck':
        neck = smooth(names['neck'][2]-.082,names['neck'][2]+.019,z)
        head = smooth(names['head'][2]-.032,names['head'][2]+.073,z)
        return {'chest':1-neck,'neck':neck*(1-head),'head':neck*head}
    if base in {'Leg','Sleeve'}:
        arm = base=='Sleeve'
        chain = ('clavicle','upper_arm','forearm','hand') if arm else ('hips','thigh','shin','foot')
        root,top,mid,end = [key+side if key!='hips' else key for key in chain]
        a,b,c = names[top],names[mid],names[end]
        width = .049 if arm else .063
        bend = smooth(-width,width,(xyz-b)@unit(c-a))
        if arm:
            root_share = .64*smooth(.065,-.056,(xyz-a)@unit(b-a))
            tip = np.zeros_like(z)
        else:
            root_share = smooth(.078,-.014,(xyz-a)@unit(b-a))
            tip = .47*smooth(-.073,-.008,(xyz-c)@unit(c-b))
        return {root:root_share, top:(1-bend)*(1-root_share),
                mid:(1-root_share)*bend*(1-tip),end:(1-root_share)*bend*tip}
    if base != 'Hand' or len(charts) not in (12,27):
        raise ValueError('Unknown skinning section '+part)
    fore,wrist = 'forearm'+side,'hand'+side
    ax = unit(names[wrist]-names[fore])
    flex = smooth(-.039,.023,(xyz-names[wrist])@ax)
    weights = {fore:1-flex,wrist:flex}
    # Chart 0 runs from inside the sleeve through the wrist to all
    # four knuckles. Chart 1 is the soft web across the thumb.
    # The high-resolution edition adds a cuticle and two lateral
    # folds to each nail. Bind all four patches to the distal joint.
    stride = (len(charts)-2)//len(DIGITS)
    joined_thumb = tuple(charts[1,1:]) == (24,4)
    for j,finger in enumerate(DIGITS):
        first = 2+stride*j
        start, nx, ny = charts[first]
        nail = charts[first+1,0]
        end = start
        for offset,u,v in charts[first:first+stride]:
            if offset!=end:
                raise ValueError('Non-contiguous nail or pad')
            end+=int(u+1)*int(v+1)
        if ny==60 and stride==2:
            s = np.linspace(0,6,61,dtype=F32)
        elif ny==140 and stride==5:
            # Match Hand::finger. The first 20 segments retain the
            # knuckle weld and the remaining 120 sample two joints.
            s = np.r_[np.linspace(0,2,21,dtype=F32),np.linspace(2,6,121,dtype=F32)[1:]]
        else:
            raise ValueError('Hand ring layout changed')
        s = np.repeat(s,nx+1)
        root = smooth(-.6,1.57,s) if joined_thumb and finger=='thumb' else smooth(.23,1.57,s)
        pip = smooth(1.58,2.47,s)
        dip = smooth(2.54,3.42,s)
        weights[fore][start:end]=0
        weights[wrist][start:nail]=1-root
        weights[wrist][nail:end]=0
        for k,w in enumerate([root*(1-pip),pip*(1-dip),dip]):
            field = np.zeros(n,dtype=F32)
            field[start:nail] = w
            if k==2:
                field[nail:end]=1
            weights[segment(finger,k+1,side)] = field
    start,nx,ny = charts[1]
    stop = start+(nx+1)*(ny+1)
    if joined_thumb:
        # Five rings sit between the palm's extra row and the first
        # section of the thumb. Continue the same weight across the
        # chart boundary, even as the thumb opens away from the palm.
        rows = np.linspace(-.5,-.1,ny+1,dtype=F32)
        influence = np.repeat(smooth(-.6,1.57,rows),nx+1)
    else:
        # Older JFM1 cast exports have a separate web across the palm.
        joints = digits[SIDES.index(side),4]
        d = np.linalg.norm(xyz[start:stop]-joints[1],axis=-1)
        influence = .82*smooth(.052,.013,d)
    weights[fore][start:stop]*=1-influence
    weights[wrist][start:stop]*=1-influence
    weights[segment('thumb',1,side)][start:stop]=influence
    return weights


def attach(obj, rig, weights):
    if not weights or not np.allclose(sum(weights.values()),1,atol=.0002):
        raise ValueError('Unnormalized skinning on '+obj.name)
    count = 0
    # Quantize to 12 bits to limit DCC API calls. Renormalize after
    # rounding before both export and animation.
    fields = np.stack(list(weights.values()),axis=0)
    groups = np.rint(fields*4095).astype(np.int32)
    indices = np.arange(fields.shape[1])
    groups[fields.argmax(axis=0),indices] += 4095-groups.sum(axis=0,dtype=np.int32)
    for label,q in zip(weights,groups):
        if not np.any(q):
            continue
        if q.min()<0 or q.max()>4095 or label not in rig.data.bones:
            raise ValueError('Bad group '+label)
        group = obj.vertex_groups.new(name=label)
        order = np.argsort(q)
        values, begin = np.unique(q[order],return_index=True)
        for v,idx in zip(values,np.split(order,begin[1:])):
            if v:
                group.add(idx.tolist(),float(v)/4095,'REPLACE')
        count += np.where(q>0,1,0)
    if count.min()<1 or count.max()>4:
        raise ValueError('Invalid bone influences on '+obj.name)
    obj.parent = rig
    modifier = obj.modifiers.new('Skin','ARMATURE')
    modifier.object = rig
    modifier.use_deform_preserve_volume = True


def relaxed_action(folder,rig):
    """Store an alternate stance as an ordinary, editable Action.

    Compute pose-space transforms from the same target joint positions as
    the native turn. The two-bone solver can shorten a near-straight limb
    slightly, so only use rotations on connected bones.
    """
    from mathutils import Matrix
    target = skeleton(folder,'stand')
    bpy.context.view_layer.objects.active=rig
    bpy.context.scene.frame_set(1)
    def frame(start,end,parent,z):
        y = (end-start).normalized()
        x = y.cross(z).normalized()
        m = Matrix((x,y,x.cross(y))).transposed().to_4x4()
        m.translation = start
        return m
    world = {name:frame(*v) for name,v in target.items()}
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
        m = world[b.name]
        if b.parent:
            m = b.parent.bone.matrix_local @ world[b.parent.name].inverted() @ m
        rel = b.bone.matrix_local.inverted() @ m
        b.rotation_quaternion.identity()
        b.keyframe_insert('rotation_quaternion',frame=1,group=b.name)
        b.keyframe_insert('rotation_quaternion',frame=73,group=b.name)
        q = rel.to_quaternion()
        if q.w<0:
            q.negate()
        b.rotation_quaternion = q
        b.keyframe_insert('rotation_quaternion',frame=25,group=b.name)
        b.keyframe_insert('rotation_quaternion',frame=49,group=b.name)
    action=rig.animation_data.action
    action.name=rig.name+' • Relax'
    action.use_fake_user=True
    rig.animation_data.action=None
    for b in rig.pose.bones:
        b.matrix_basis = Matrix.Identity(4)
    bpy.context.scene.frame_set(1)
    return action
