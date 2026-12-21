"""A performer per file and an illustrated, independent action library."""
from pathlib import Path
import json
import subprocess
import sys

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from portable import portable, restore_output
from transfer import ACTORS
from lip_fit import PREFIX
from lip_edges import PREFIX as EDGE
from actions import pack_detail


def preview(block,picture):
    with bpy.context.temp_override(id=block):
        if 'FINISHED' not in bpy.ops.ed.lib_id_load_custom_preview(filepath=str(picture)):
            raise ValueError('Missing asset preview for '+block.name)


def save(target):
    bpy.context.preferences.filepaths.save_version=0
    guide=bpy.data.texts.new('Cast and performances')
    guide.write((HERE/'REPERTORY.md').read_text())
    for scene in bpy.data.scenes:
        restore_output(scene,'//portraits/'+target.stem+'-')
        scene.render.fps=30
    portable(target.name)
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True,relative_remap=False):
        raise ValueError('Could not save '+target.name)


def vectors(face):
    """Store corrective shapes as offsets from an inactive zero key.

    Blender normally repeats the neutral vertex positions for every shape.
    Relative keys let the portable copy store actual displacement vectors
    instead. Preserve the signed, single-property drivers and verify each
    float32 displacement. The original expression targets stay absolute.
    """
    keys=face.data.shape_keys.key_blocks
    active=[k for k in keys if k.name.startswith((PREFIX,EDGE))]
    if not active:return
    points=np.empty(len(face.data.vertices)*3,dtype='f4')
    keys['Basis'].data.foreach_get('co',points)
    origin=face.shape_key_add(name='Lip reference',from_mix=False)
    origin.data.foreach_set('co',np.zeros_like(points))
    origin.mute=True
    scratch=np.empty_like(points)
    for key in active:
        if key.relative_key!=keys['Basis']:raise ValueError('Unexpected corrective reference')
        key.data.foreach_get('co',scratch)
        delta=scratch-points
        key.relative_key=origin
        key.data.foreach_set('co',delta)
        key.data.foreach_get('co',scratch)
        if not np.array_equal(delta,scratch):raise ValueError('Changed lip correction')


def actor(cast,folder,name):
    # Preserve the actual studio action, skin, morphs and packed material maps.
    # The performance copies already contain the face-to-armature drivers.
    source=cast/'performances'/(name+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=True,use_scripts=False)
    rig=bpy.data.objects[name]
    vectors(bpy.data.objects['Face'])
    take=rig.animation_data.action
    if take.get('Clip')!='study' or take['Actor']!=name.lower():
        raise ValueError('Expected the studio take on '+name)
    for previous in list(bpy.data.actions):
        if previous!=take:
            bpy.data.actions.remove(previous)
    for note in list(bpy.data.texts):
        bpy.data.texts.remove(note)
    scene=bpy.context.scene
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)
    for ob in list(scene.collection.objects):
        if ob!=rig and ob.parent!=rig:
            raise ValueError('Unexpected studio object '+ob.name)
        group.objects.link(ob)
        scene.collection.objects.unlink(ob)
    if rig.get('Detail')!='Standard':
        raise ValueError('Use the standard actor library')
    group.asset_mark()
    group.asset_data.description=f'{name} • body, hands, face and a 22-second studio performance'
    for tag in (name,'Cast'):
        group.asset_data.tags.new(tag)
    for asset in (group,take):
        preview(asset,cast/(name+'.png'))
    for screen in bpy.data.screens:
        for area in screen.areas:
            space=area.spaces.active
            if area.type=='VIEW_3D':
                space.shading.type='SOLID'
                space.shading.color_type='VERTEX'
                space.overlay.show_overlays=False
            elif area.type=='PROPERTIES':
                space.context='OBJECT'
    scene.frame_set(1)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    save(folder/source.name)


def still(screen,folder,row,name):
    # Use the actual film, even for actions which start outside the frame.
    board=row['media']['landscape']['board']
    def rank(shot):
        return (shot['lead']==name,not shot['lead'],shot['framing']!='Insert',
                shot['framing']=='Close',shot['framing']=='Single',shot['out']-shot['in'])
    shot=max(board['shots'],key=rank)
    # In the Overture, wait for the page to clear each face. Keep Ada's
    # smile after she rubs her eye and June's reactions between blinks.
    # Address the encoded frames from zero.
    beats={('Felix','00'):235,('June','00'):305,('June','16'):1463,
           ('June','18'):1734,('June','18~enforce'):467,('Felix','19'):1760,('Ada','19'):1824}
    index=beats.get((name,row['id']),(shot['in']+shot['out']-1)//2)
    if not 0<=index<row['frames']:
        raise ValueError('Check the picture cue for '+row['id'])
    movie=screen/row['media']['landscape']['file']
    file=folder/(name+'-'+row['id']+'.png')
    subprocess.run(['ffmpeg','-y','-nostdin','-v','error','-ss',f'{index/30:.9f}','-threads','2',
                    '-i',movie,'-map','0:v:0','-filter_threads','1','-vf',
                    'scale=352:198:flags=lanczos:in_color_matrix=bt709:out_range=pc,format=rgb24',
                    '-frames:v','1','-threads','1','-update','1',file],check=True)
    return file,index+1


def motions(screen,folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for actor_name in ACTORS:
        source=screen/'characters/performances'/(actor_name.title()+'.blend')
        with bpy.data.libraries.load(str(source),link=False) as (src,dst):
            dst.actions=[a for a in src.actions if a!=actor_name.title()+' · Studio']
    book={row['id']:row for row in json.loads((screen/'programme.json').read_text())['items']}
    present={(clip['Actor'],clip['Clip']) for clip in bpy.data.actions}
    expected={(actor_name,row) for actor_name in ('june','felix') for row in book}
    expected.update({('okafor','10'),('ada','19')})
    if present!=expected or len(present)!=len(bpy.data.actions):
        raise ValueError('Need every film performance from all four actors')
    for take in bpy.data.actions:
        pack_detail(take)
        who=take['Actor'].title()
        row=book[take['Clip']]
        if row['frames']!=take['Frames']:
            raise ValueError('Stale action '+take.name)
        take.use_fake_user=True
        if not take.asset_data:
            take.asset_mark()
        title=take['Title']=row['title']
        take.name=f'{who} · {row["id"]} · {title}'
        take.asset_data.description=f'{who} • {title} • {row["frames"]} frames at 30 fps'
        for tag in (who,'Acting','Side questions' if row['side'] else 'Interludes'):
            if tag not in {t.name for t in take.asset_data.tags}:
                take.asset_data.tags.new(tag)
        picture,take['Still']=still(screen,folder,row,who)
        preview(take,picture)
    save(folder/'Performances.blend')


if __name__=='__main__':
    screen,target,label=sys.argv[sys.argv.index('--')+1:]
    screen,target=Path(screen).resolve(),Path(target).resolve()
    target.mkdir(exist_ok=True,parents=True)
    if label=='Performances':
        motions(screen,target)
    elif label.lower() in ACTORS:
        actor(screen/'characters',target,label)
    else:
        raise ValueError('No such performer')
