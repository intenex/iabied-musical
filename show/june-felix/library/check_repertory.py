"""Reopen, append, retarget and replay the portable Blender actors."""
from pathlib import Path
import json
import sys

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from check_actions import sample
from portable import check_paths
from transfer import ACTORS, Clip
from lip_fit import COUNT, FIELD, PREFIX
import lip_edges


def featured(item):
    if not item.asset_data or min(item.preview_ensure().image_size)<100:
        raise ValueError('Missing preview for '+item.name)


def surfaces(group,rig):
    meshes=[ob for ob in group.objects if ob.type=='MESH']
    if len(meshes)!=(14 if rig.name=='Ada' else 13) or len(group.objects)!=len(meshes)+1:
        raise ValueError('Expected only the actor, with no lights or camera')
    if len(rig.data.bones)!=50 or rig.get('Detail')!='Standard':
        raise ValueError('Invalid rig')
    for ob in meshes:
        if not any(m.type=='ARMATURE' and m.object==rig for m in ob.modifiers):
            raise ValueError('Mesh lost its skin binding on '+ob.name)
    face=next(ob for ob in meshes if ob.data.shape_keys)
    keys=face.data.shape_keys
    additions=0 if rig.name=='Ada' else COUNT
    if bool(rig.data.get(FIELD))!=bool(additions):
        raise ValueError('Missing speech calibration')
    ref=keys.key_blocks.get('Lip reference')
    detail=[k for k in keys.key_blocks if k.name.startswith(PREFIX)]
    if len(detail)!=additions or (ref is not None)!=bool(additions):
        raise ValueError('Missing lip shapes or reference')
    edge=[k for k in keys.key_blocks if k.name.startswith(lip_edges.PREFIX)]
    if edge:
        cal=json.loads(rig.data.get(lip_edges.FIELD,'{}'))
        if (not cal or len(rig[lip_edges.SLIDER])!=lip_edges.size(cal)
                or not ref or any(k.relative_key!=ref for k in edge)):
            raise ValueError('Invalid lip edge rig')
        if ('profile' in cal)!=(rig.name in ('June','Felix')):
            raise ValueError('Missing or unexpected profile controls')
        additions+=len(edge)
    if ref is not None and (not ref.mute or any(k.relative_key!=ref for k in detail)):
        raise ValueError('Invalid lip offsets')
    if len(keys.key_blocks)!=54+additions+bool(additions) or len(keys.animation_data.drivers)!=31+additions:
        raise ValueError('Missing facial controls')
    for curve in keys.animation_data.drivers:
        target=curve.driver.variables[0].targets[0]
        if target.id!=rig or not curve.is_valid:
            raise ValueError('Misdirected facial control on '+rig.name)
    return sum(len(m.data.vertices) for m in meshes)


def open_file(path):
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=True,use_scripts=False)
    check_paths()
    if bpy.data.libraries or 'Cast and performances' not in bpy.data.texts:
        raise ValueError('Library dependency or incomplete guide')
    if bpy.context.scene.render.fps!=30:
        raise ValueError('Unexpected frame rate')


def run(target,curves):
    actions=target/'Performances.blend'
    open_file(actions)
    if len(bpy.data.actions)!=74 or bpy.data.objects:
        raise ValueError('Expected the motion library on its own')
    for take in bpy.data.actions:
        featured(take)
        if not take.use_fake_user or not 1<=take['Still']<=take['Frames']:
            raise ValueError('Missing take or picture '+take.name)
    counts=[]
    total=0
    for actor in ACTORS:
        name=actor.title()
        source=target/(name+'.blend')
        open_file(source)
        scene=bpy.context.scene
        group=bpy.data.collections[name]
        featured(group)
        rig=group.objects[name]
        studio=rig.animation_data.action
        featured(studio)
        if (studio['Clip'],scene.frame_start,scene.frame_end)!=('study',1,660):
            raise ValueError('Expected the 22-second performance')
        if scene.camera.name!='Portrait' or len(bpy.data.actions)!=1:
            raise ValueError('Expected the actor and portrait studio')
        maps=[img for img in bpy.data.images if img.source=='FILE' and img.users]
        if len(maps)<9 or any(not img.packed_file or min(img.size)<1 for img in maps):
            raise ValueError('Missing textures on '+name)
        points=surfaces(group,rig)
        total+=points

        # Act in a new scene, without the portrait sweep, lamps or camera.
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene=bpy.context.scene
        scene.render.fps=30
        with bpy.data.libraries.load(str(source),link=False,assets_only=True) as (_,dst):
            dst.collections=[name]
        group=dst.collections[0]
        scene.collection.children.link(group)
        bpy.context.view_layer.update()
        rig=group.objects[name]
        if surfaces(group,rig)!=points:
            raise ValueError('Append changed the mesh count on '+name)
        with bpy.data.libraries.load(str(actions),link=False,assets_only=True) as (src,dst):
            dst.actions=[a for a in src.actions if a.startswith(name+' · ')]
        takes=list(dst.actions)+[rig.animation_data.action]
        folder=curves/actor
        if {a['Clip'] for a in takes}!={p.stem for p in folder.glob('*.jfa')}:
            raise ValueError('Unexpected clips for '+name)
        for take in takes:
            take.use_fake_user=True
            clip=Clip(actor,folder/(take['Clip']+'.jfa'))
            counts.append(sample(rig,take,clip,6))
        # Blender records a source library during append. Only a linked
        # dependency or an external texture would need it for playback.
        if any(lib.users_id for lib in bpy.data.libraries):
            raise ValueError('Linked dependency on '+name)
        if any(not img.packed_file for img in bpy.data.images if img.source=='FILE' and img.users):
            raise ValueError('Unpacked picture on '+name)
    result=np.stack(counts)
    pos,angle,face=result[:,1:].max(axis=0)
    if pos>.75 or angle>.35 or face>.0011 or len(counts)!=78:
        raise ValueError('Unexpected actor or motion drift')
    print(f'Cast library • {total} vertices • {len(counts)} takes on {int(result[:,0].sum())} frames • '
          f'max {pos:.4f} mm, {angle:.4f} deg, {face:.6f} facial weight',flush=True)


if __name__=='__main__':
    run(*(Path(f).resolve() for f in sys.argv[sys.argv.index('--')+1:]))
