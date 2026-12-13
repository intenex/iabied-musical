"""Reopen the saved assets in a fresh Blender process and exercise the rig."""

from pathlib import Path
import sys
import json
import math
import gc

import numpy as np
import bpy
from mathutils import Quaternion


def positions(o):
    view=bpy.context.view_layer
    view.update()
    dep=bpy.context.evaluated_depsgraph_get()
    tmp=o.evaluated_get(dep)
    xyz=np.empty(len(tmp.data.vertices)*3,dtype=np.float32)
    tmp.data.vertices.foreach_get('co',xyz)
    xyz=xyz.reshape(-1,3)
    if not np.isfinite(xyz).all():
        raise ValueError('Non-finite vertices on '+o.name)
    return xyz


def check(path):
    glb=path.suffix.lower()=='.glb'
    if glb:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if 'FINISHED' not in bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=False):
            raise ValueError('Could not import GLB')
    else:
        bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
    if len(rigs)!=1 or len(rigs[0].data.bones)!=50:
        raise ValueError('Invalid armature on '+path.name)
    rig=rigs[0]
    models=[o for o in bpy.context.scene.objects if o.type=='MESH'
            and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)]
    if len(models)!=(14 if path.stem.lower()=='ada' else 13):
        raise ValueError('Unexpected number of skinned surfaces on '+path.name)
    faces=[o for o in models if o.data.shape_keys]
    if len(faces)!=1:
        raise ValueError('Missing facial controls on '+path.name)
    face=faces[0]
    keys=face.data.shape_keys
    if len(keys.key_blocks)!=54:
        raise ValueError('Incomplete shape library')
    names={o.name:o for o in models}
    left,right=names['Hand.L'],names['Hand.R']
    before=positions(face)
    displacements={}
    for label in ('blink','say_AA','lookRight','browKnit','laugh'):
        key=keys.key_blocks[label]
        key.value=1
        delta=np.linalg.norm(positions(face)-before,axis=1)
        peak=float(delta.max())
        if not .001 < peak < .11:
            raise ValueError(f'{label} moved by {peak} m in {path.name}')
        displacements[label]=round(peak*1000,3)
        key.value=0
    hand=positions(left)
    stationary=positions(right)
    for bone,axis,minimum in (
        ('upper_arm.L',(1,0,0),.035),
        ('middle.01.L',(1,0,0),.004),
        ('index.03.L',(1,0,0),.002),
        ('thumb.03.L',(1,0,0),.002)
    ):
        ctrl=rig.pose.bones[bone]
        ctrl.rotation_mode='QUATERNION'
        q=ctrl.rotation_quaternion.copy()
        ctrl.rotation_quaternion=q @ Quaternion(axis,.32)
        movement=np.linalg.norm(positions(left)-hand,axis=1)
        distance=float(movement.max())
        if distance<minimum:
            raise ValueError(f'{bone} failed to move the hand, delta {distance}')
        if np.linalg.norm(positions(right)-stationary,axis=1).max()>.00005:
            raise ValueError('Opposite hand moved')
        displacements[bone]=round(distance*1000,3)
        ctrl.rotation_quaternion=q
    texture_count=0
    for img in bpy.data.images:
        if img.source!='FILE' or not img.users:
            continue
        if not img.packed_file or not min(img.size)>0:
            raise ValueError('Missing image data '+img.name)
        texture_count+=1
    if texture_count<9:
        raise ValueError('Missing textures')
    if not glb:
        action=bpy.data.actions.get(path.stem+' • Relax')
        if not action or not action.use_fake_user:
            raise ValueError('Missing editable stance')
        rig.animation_data_create()
        rig.animation_data.action=action
        bpy.context.scene.frame_set(30)
        displacement=float(np.linalg.norm(positions(left)-hand,axis=1).max())
        if not .053<displacement<.435:
            raise ValueError(f'Stance action did not move wrist as expected: {displacement}')
        displacements['stance']=round(1000*displacement,3)
        for obj in models:
            if not np.all(np.abs(positions(obj))<3):
                raise ValueError('Surface escaped stage')
    info=dict(name=path.name,bones=len(rig.data.bones),meshes=len(models),
              polygons=sum(len(o.data.polygons) for o in models),
              vertices=sum(len(o.data.vertices) for o in models),
              images=texture_count,targets=len(keys.key_blocks)-1,peak_mm=displacements)
    print('Verified '+json.dumps(info,ensure_ascii=False),flush=True)
    return info


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    if not args:
        raise ValueError('Expected a .blend or .glb file')
    for file in args:
        check(Path(file).resolve())
        gc.collect()
