"""Add editable 30 fps acting clips to copies of the clean cast rigs."""
from pathlib import Path
import argparse
import json
import sys
import time
import tempfile

import bpy
import numpy as np
from mathutils import Matrix

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from transfer import ACTORS, CACHE, Clip, face_values, targets
from lip_fit import PREFIX, sculpt
import lip_edges

LINEAR = bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items['LINEAR'].value
HOLD = bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items['CONSTANT'].value


def pack_detail(action):
    """Keep the complete library portable without decimating speech.

    Blender saves both Bezier handles even for linear curves. Co-locate
    unused automatic handles with their keys so they compress well.
    Leave the handle types intact so Blender recomputes them on edit.
    """
    automatic = bpy.types.Keyframe.bl_rna.properties['handle_left_type'].enum_items['AUTO_CLAMPED'].value
    bag = action.layers[0].strips[0].channelbag(action.slots[0])
    for curve in bag.fcurves:
        if not curve.group or curve.group.name != 'Lip detail':
            continue
        points = curve.keyframe_points
        modes = np.empty(len(points), 'i4')
        for field, expected in (('interpolation', LINEAR), ('handle_left_type', automatic),
                                ('handle_right_type', automatic)):
            points.foreach_get(field, modes)
            if np.any(modes != expected):
                break
        else:
            xy = np.empty(len(points)*2, 'f4')
            points.foreach_get('co', xy)
            points.foreach_set('handle_left', xy)
            points.foreach_set('handle_right', xy)


def knots(values, tolerance, pinned=None):
    """Fit linear curves to a group of channels with a shared time axis.

    Split a segment at the largest departure on any channel. Keeping
    quaternion components together avoids extra turns between key poses.
    Test every source sample against the result, including short closures.
    """
    n = len(values)
    if n == 1 or (np.max(np.abs(values-values[0])) < tolerance and
                  (pinned is None or np.all(values[pinned]==values[0]))):
        return np.array([0])
    x = np.arange(n)
    keep = np.array([0,n-1])
    if pinned is not None:
        keep = np.union1d(keep,pinned)
    for _ in range(28):
        if len(keep) == n:
            return x
        idx = np.searchsorted(keep[1:-1],x,side='right')
        left, right = keep[idx],keep[idx+1]
        u = ((x-left)/(right-left))[:,None]
        error = np.max(np.abs(values-(values[left]*(1-u)+values[right]*u)),axis=1)
        error[keep] = 0
        peak = np.maximum.reduceat(error,keep[:-1])
        insert = np.flatnonzero((error>tolerance)&(error>=peak[idx]))
        if not len(insert):
            return keep
        keep = np.sort(np.concatenate((insert,keep)))
    return x


class Curves:
    def __init__(self,rig,title):
        self.action = bpy.data.actions.new(title)
        self.action.use_fake_user = True
        slot = self.action.slots.new(rig.id_type,rig.name)
        strip = self.action.layers.new('Performance').strips.new(type='KEYFRAME')
        self.bag = strip.channelbag(slot,ensure=True)
        self.groups = {}
        self.total = 0

    def add(self, label, path, values, tolerance, index=0, step=False, pinned=None):
        if not np.isfinite(values).all():
            raise ValueError(f'Non-finite values in {path}')
        if label not in self.groups:
            self.groups[label] = self.bag.groups.new(label)
        values = values.reshape(len(values),-1)
        if step:
            keep = np.r_[0,1+np.flatnonzero(np.any(values[1:]!=values[:-1],axis=1))]
        else:
            keep = knots(values,tolerance,pinned)
            if label in ('Face','Lip detail') and len(keep)>2:
                # A whole hold can tie for the largest error in an
                # earlier fit. Its interior keys add nothing to a
                # linear curve. Retain both ends and every change.
                keys = values[keep].astype('f4')
                change = np.any(keys[1:]!=keys[:-1],axis=1)
                keep = keep[np.r_[True,change[:-1]|change[1:],True]]
        points = np.empty((len(keep),2),dtype='f4')
        points[:,0] = keep+1
        modes = np.full(len(keep),HOLD if step else LINEAR,dtype='i4')
        for j in range(values.shape[1]):
            f = self.bag.fcurves.new(data_path=path,index=j+index)
            f.group = self.groups[label]
            points[:,1] = values[keep,j]
            f.keyframe_points.add(len(points))
            f.keyframe_points.foreach_set('co',points.ravel())
            f.keyframe_points.foreach_set('interpolation',modes)
            f.update()
            self.total += len(points)


def bind_controls(rig,labels):
    """Bind sliders to the armature so one action drives the whole actor.

    Use plain single-property links. There is no Python expression or
    handler to register on opening the file.
    """
    keys = bpy.data.objects['Face'].data.shape_keys
    for label in labels:
        field = 'face_'+label
        rig[field] = 0.
        rig.id_properties_ui(field).update(min=float(keys.key_blocks[label].slider_min),
                                           max=1.,description=label+' facial weight')
        driver = keys.key_blocks[label].driver_add('value').driver
        driver.type='AVERAGE'
        var = driver.variables.new()
        var.name = 'weight'
        var.type = 'SINGLE_PROP'
        var.targets[0].id = rig
        var.targets[0].data_path = f'["{field}"]'
    rig['On stage'] = 1.
    rig.id_properties_ui('On stage').update(min=0.,max=1.,description='Visible in the source cast list')
    for b in rig.data.bones:
        b.inherit_scale = 'NONE'
    for bone in rig.pose.bones:
        bone.rotation_mode = 'QUATERNION'


def local_motion(clip, rig, curves):
    """Convert exact world endpoints to pose-space quaternion channels."""
    targets_by_bone = targets(clip,rig)
    world = {}
    for name,bone in rig.data.bones.items():
        arrays = targets_by_bone.pop(name)
        frames = world[name] = [Matrix(a) for a in arrays.tolist()]
        parent = bone.parent
        rest = bone.matrix_local.copy()
        if parent:
            matrices = world[parent.name]
            base = parent.matrix_local.copy()
        data = np.empty((clip.n,10),dtype='f4')
        for i,m in enumerate(frames):
            if parent:
                rel = bone.convert_local_to_pose(m,rest,parent_matrix=matrices[i],
                                                  parent_matrix_local=base,invert=True)
            else:
                rel = bone.convert_local_to_pose(m,rest,invert=True)
            xyz,quat,scale = rel.decompose()
            data[i] = (*xyz,*quat,*scale)
        path = rig.pose.bones[name].path_from_id()
        loc,quat,scale = data[:,:3],data[:,3:7],data[:,7:10]
        if bone.use_connect:
            if abs(loc).max()>.00005:
                raise ValueError(f'{clip.id} {name} disconnected by {abs(loc).max()*1000:.3f} mm')
        else:
            curves.add(name,path+'.location',loc,.000018)
        if np.min(scale) < .02 or np.max(scale)>2.5:
            raise ValueError(f'{clip.id} {name} scale {np.min(scale)} to {np.max(scale)}')
        if np.max(abs(scale[:,[0,2]]-1))>.0001:
            raise ValueError(f'{clip.id} {name} unexpected shear')
        curves.add(name,path+'.scale',scale[:,1],.00012,index=1)
        flip = (quat[:-1]*quat[1:]).sum(axis=1)<0
        quat[1:] *= (1-2*(np.cumsum(flip)%2))[:,None]
        curves.add(name,path+'.rotation_quaternion',quat,.000075 if name.count('.')<2 else .0004)


def build(clip,rig,title):
    start = time.monotonic()
    name = rig.name+' · '+('Studio' if clip.id=='study' else clip.id+' · '+title)
    curves = Curves(rig,name)
    local_motion(clip,rig,curves)
    # The seal is the sum of the jaw, expression, and local contact
    # shapes. Even when each channel is within tolerance on its own,
    # simplification can part the lips. Anchor the fit at those frames.
    pinned=np.flatnonzero(lip_edges.contacts(clip)) if clip.edge is not None else None
    for label,value in face_values(clip,rig).items():
        group='Lip detail' if label.startswith((PREFIX,lip_edges.PREFIX)) else 'Face'
        path,index=lip_edges.channel(label)
        curves.add(group,path,value,.001,index=index,pinned=pinned)
    curves.add('Performance','["On stage"]',clip.visible,0,step=True)
    action = curves.action
    action['Clip'] = clip.id
    action['Actor'] = clip.name
    action['Title'] = title
    action['Frames'] = clip.n
    action['Entrance'] = clip.first+1
    action['Exit'] = clip.last+1
    action.use_frame_range=True
    action.frame_start = 1
    action.frame_end = clip.n
    action.asset_mark()
    action.asset_data.description = f'{rig.name} • {title} • {clip.n} frames at 30 fps'
    action.asset_data.tags.new(rig.name)
    action.asset_data.tags.new('Acting')
    print(f'{name}  {clip.n} frames  {curves.total:,} keys  {time.monotonic()-start:.1f} s',flush=True)
    return action


def choose(rig, action):
    data = rig.animation_data_create()
    data.action = action
    data.action_slot = action.slots[0]
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, int(action['Frames'])
    scene.frame_set(1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('actor',choices=ACTORS)
    parser.add_argument('--cast',type=Path,required=True)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--takes',type=Path,default=CACHE/'actions')
    parser.add_argument('--ids',nargs='*')
    parser.add_argument('--programme',type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    actor = args.actor
    title = actor.title()
    source = (args.cast/(title+'.blend')).resolve()
    dest = (args.output/(title+'.blend')).resolve()
    if source==dest:
        raise ValueError('Choose an output folder for the acting copies')
    dest.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False,use_scripts=False)
    bpy.context.preferences.filepaths.save_version=0
    rig = bpy.data.objects[title]
    rig.animation_data_clear()
    # In the acting copy all choices must reset the same channels. The
    # original relaxation exercise stays available in the clean file.
    for previous in list(bpy.data.actions):
        if previous.name==title+' • Relax':
            bpy.data.actions.remove(previous)
    folder = args.takes/actor
    labels = {'study':'Character study'}
    if args.programme:
        labels.update({m['id']:m['title'] for m in json.loads(args.programme.read_text())['items']})
    ids = args.ids or sorted(f.stem for f in folder.glob('*.jfa'))
    studio = Clip(actor,folder/'study.jfa')
    sampler=CACHE/('cast-fine' if rig.get('Detail')=='Close-up' else 'cast')
    with tempfile.TemporaryDirectory(dir=args.output) as work:
        sculpt(bpy.data.objects['Face'],rig,folder,Path(work),sampler)
    bind_controls(rig,face_values(studio,rig))
    lip_edges.equip(rig,bpy.data.objects['Face'],folder)
    current = build(studio,rig,labels['study'])
    for key in ids:
        if key=='study':
            continue
        clip = Clip(actor,folder/(key+'.jfa'))
        build(clip,rig,labels.get(key,'Book'))
    choose(rig,current)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    for scene in bpy.data.scenes:
        scene.render.fps = 30
    note = bpy.data.texts.new('Acting clips.txt')
    note.write((HERE/'ACTING.md').read_text())
    rig['Performance']='Change clip in the Action Editor. Pose the face with the face_ properties on this armature.'
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,relative_remap=False):
        raise RuntimeError('Could not save '+str(dest))


if __name__ == '__main__':
    main()
