"""Open one matched pair of camera moves in an empty Blender studio.

The paths come from the checked world-space tracks. The optional clean
movies stay beside the screening folder and are referenced relatively.
"""

from collections import namedtuple
import csv
from hashlib import sha256
import io
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZipFile

import bpy
from mathutils import Matrix
import numpy as np

from actions import Curves
from check_tracks import camera_errors
import exposure
from movies import sha
from portable import portable, check_paths
from production import apply
from timeline import VIEWS
from tracks import FIELDS


class Move(dict):
    """One film or cut, rebased to frame one for both views."""
    def __init__(self,book,key,shot):
        super().__init__()
        self.key=key.removeprefix('book-')
        self.source={}
        self.sha={}
        with ZipFile(book) as z:
            guide=list(csv.DictReader(io.StringIO(z.read('Shots.csv').decode())))
            for view in VIEWS:
                shots=[s for s in guide if s['film']==self.key and s['camera']==view.lower()]
                selected=[s for s in shots if shot is None or int(s['shot'])==shot]
                if not selected:
                    raise ValueError(f'No such shot for {key}. See Shots.csv in Cameras.zip.')
                start=int(selected[0]['first'])
                stop=int(selected[-1]['last'])+1
                count=int(shots[-1]['last'])+1
                if self.source and (self.count,self.first,self.n)!=(count,start,stop-start):
                    raise ValueError('Mismatched edits')
                self.count,self.first,self.n=count,start,stop-start
                self.title=selected[0]['title']
                body=z.read(view.lower()+'/book-'+self.key+'.csv')
                self.sha[view]=sha256(body).hexdigest()
                data=io.StringIO(body.decode())
                if tuple(next(csv.reader(data)))!=FIELDS:
                    raise ValueError('Unknown camera format')
                rows=np.loadtxt(data,delimiter=',',ndmin=2)
                if (rows.shape!=(count,len(FIELDS)) or not np.isfinite(rows).all() or
                        not np.array_equal(rows[:,0],np.arange(count))):
                    raise ValueError('Incomplete camera track')
                for s in selected:
                    section=rows[int(s['first']):int(s['last'])+1]
                    if not len(section) or not (section[:,2]==int(s['shot'])).all():
                        raise ValueError('Wrong shot boundaries')
                self.source[view]=r=rows[start:stop]
                length=np.linalg.norm(r[:,3:6]-r[:,6:9],axis=1)
                back=(r[:,3:6]-r[:,6:9])/length[:,None]
                side=np.cross([0.,0.,1.],back)
                side/=np.linalg.norm(side,axis=1)[:,None]
                angle=r[:,9:10]
                right=side*np.cos(angle)+np.cross(back,side)*np.sin(angle)
                self[view]=np.column_stack([np.ones(self.n),r[:,3:6]*1000.,right,
                                            np.cross(back,right),back])
                self[view+' lens']=r[:,11]
                self[view+' distance']=length*1000.
                self['Seconds in scene']=r[:,0]/30
            if not np.array_equal(self.source[VIEWS[0]][:,2],self.source[VIEWS[1]][:,2]):
                raise ValueError('The two angles have different cuts')

    def cuts(self,view):
        return np.r_[0,1+np.flatnonzero(np.diff(self.source[view][:,2]))]

    def ranges(self,view):
        cuts=self.cuts(view)
        for a,b in zip(cuts,np.r_[cuts[1:],self.n]):
            yield dict(first=int(a+1),last=int(b))


def camera(scene,move):
    view=scene.name
    data=bpy.data.cameras.new(view)
    ob=bpy.data.objects.new(view,data)
    scene.collection.objects.link(ob)
    scene.camera=ob
    data.display_size=.08
    data.clip_start=.012
    data.clip_end=4000 if move.key=='20' else 130
    data.sensor_fit='HORIZONTAL'
    data.sensor_width=36
    data.dof.use_dof=True
    data.dof.aperture_blades=9
    ob.rotation_mode='QUATERNION'
    rows=move.source[view]
    bases=move[view][:,4:].reshape(-1,3,3).transpose(0,2,1)
    q=np.array([Matrix(m).to_quaternion()[:] for m in bases.tolist()])
    reverse=(q[:-1]*q[1:]).sum(axis=1)<0
    q[1:]*=(1-2*(np.cumsum(reverse)%2))[:,None]
    motion=Curves(ob,view+' · Camera path')
    motion.add('Eye','location',rows[:,3:6],0.)
    motion.add('Aim','rotation_quaternion',q,0.)
    apply(ob,motion)
    lens=Curves(data,view+' · Focus and aperture')
    for path,j in (('lens',11),('dof.focus_distance',12),('dof.aperture_fstop',13)):
        lens.add('Glass',path,rows[:,j],0.)
    for name,j in (('Film frame',0),('Blender frame',1),('Clock hours',14),('Light gain',15)):
        data[name]=float(rows[0,j])
        lens.add('Source','["'+name+'"]',rows[:,j],0.)
    apply(data,lens)
    for i in move.cuts(view):
        first=rows[i]
        scene.timeline_markers.new(f"{move.key} · Shot {int(first[2]):02} · Frame {int(first[0])}",
                                   frame=int(i+1))


Footage=namedtuple('Footage','file width height count offset render')


def guides(review,move):
    """Read the chapter data as JSON. The reference stays out of F12."""
    source=(review/'chapters.js').read_text()
    films=json.loads(source.split('const programme=',1)[1].strip().removesuffix(';'))['films']
    (part,chapter),=[(f,c) for f in films.values() for c in f['chapters'] if c['id']==move.key]
    count=sum(row['frames'] for row in part['chapters'])
    if chapter['frames']!=move.count or chapter['start']+move.count>count:
        raise ValueError('The guide and camera edits differ')
    clips={}
    for view in VIEWS:
        clip=part['files'].get(view.lower())
        if not clip:
            print('Guide not yet printed for '+view,flush=True)
            continue
        if clip!=Path(clip).name or not clip.endswith('.mp4'):
            raise ValueError('Unknown reference film')
        width,height=(1280,720) if view==VIEWS[0] else (720,1280)
        clips[view]=Footage(review/clip,width,height,count,chapter['start']+move.first,False)
    if not clips:
        raise ValueError('No camera guide available')
    return clips


def plate_file(root,move,view,hd):
    key='book-'+move.key
    path=Path(view.lower())/key
    check=json.loads((root/'checks/empty'/path.with_suffix('.json')).read_text())
    rel=Path('stage/empty')/path.with_suffix('.mp4')
    if not hd:
        rel=Path('uhd')/rel
    if (check['id']!=move.key or check['view']!=view.lower() or
            check['match']['path']!=move.sha[view]):
        raise ValueError('This movie uses a different camera track')
    file=next((m for m in check['files'] if m['file']==rel.as_posix()),None)
    if not file or file['frames']!=move.count or file['mp4_sha256']!=sha(root/rel):
        raise ValueError('Missing or changed plate '+str(rel))
    return Footage(root/rel,file['width'],file['height'],move.count,move.first,True)


def set_frames(user,move,clip):
    user.frame_duration=move.n
    user.frame_start=1
    user.frame_offset=clip.offset
    user.use_cyclic=False
    user.use_auto_refresh=True


def background(scene,clip,output,move):
    # The viewport and the compositor use the same frames. The plate
    # already includes its own focus and shutter response.
    image=bpy.data.images.load(str(clip.file))
    expected=(clip.width,clip.height)
    if clip.render and expected!=(scene.render.resolution_x,scene.render.resolution_y):
        raise ValueError('Mismatched background dimensions')
    if image.source!='MOVIE' or tuple(image.size)!=expected or image.frame_duration!=clip.count:
        raise ValueError('Bad plate geometry or timing')
    image.filepath_raw='//'+Path(os.path.relpath(clip.file,output.parent)).as_posix()
    data=scene.camera.data
    data.show_background_images=True
    bg=data.background_images.new()
    bg.image=image
    bg.alpha=1
    bg.frame_method='FIT'
    set_frames(bg.image_user,move,clip)
    if not clip.render:
        return
    scene.use_nodes=True
    nodes=scene.node_tree.nodes
    link=scene.node_tree.links.new
    nodes.clear()
    source=nodes.new('CompositorNodeImage')
    source.label='Empty set'
    source.location=(-370,220)
    source.image=image
    set_frames(source,move,clip)
    actors=nodes.new('CompositorNodeRLayers')
    actors.location=(-370,-90)
    actors.scene=scene
    over=nodes.new('CompositorNodeAlphaOver')
    over.location=(-60,220)
    target=nodes.new('CompositorNodeComposite')
    target.location=(210,220)
    link(source.outputs['Image'],over.inputs[1])
    link(actors.outputs['Image'],over.inputs[2])
    link(over.outputs['Image'],target.inputs['Image'])

def scene_setup(move,hd):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    main=bpy.context.scene
    main.name=VIEWS[0]
    foreground=bpy.data.collections.new('Foreground')
    world=bpy.data.worlds.new('Fill light')
    world.color=(.25,.25,.25)
    for scene in (main,bpy.data.scenes.new(VIEWS[1])):
        scene.collection.children.link(foreground)
        layer=scene.view_layers[0]
        layer.active_layer_collection=layer.layer_collection.children[foreground.name]
        scene.world=world
        scene.frame_start=1
        scene.frame_end=move.n
        scene.unit_settings.system='METRIC'
        scene.view_settings.view_transform='Standard'
        scene.view_settings.look='None'
        render=scene.render
        render.engine='CYCLES'
        scene.cycles.samples=64
        scene.cycles.use_denoising=True
        render.film_transparent=True
        render.fps=30
        render.fps_base=1.
        w,h=(1920,1080) if hd else (3840,2160)
        render.resolution_x,render.resolution_y=(w,h) if scene==main else (h,w)
        render.resolution_percentage=100
        render.image_settings.file_format='PNG'
        render.image_settings.color_mode='RGBA'
        render.image_settings.color_depth='16'
        render.filepath='//frames/'+scene.name+'/frame-'
        camera(scene,move)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
    exposure.expose(move,exterior=move.key=='20')
    for view in VIEWS:
        bpy.data.scenes[view].frame_set(1)
    info=bpy.data.texts.new('Camera report')
    info.write(move.title+'\n\n30 fps · frame 1 is film frame '+str(move.first)+'.\n'
               'Place the subject in Foreground to see it from both cameras.\n'
               'Lens and focus are animated on the camera data. The custom properties\n'
               'record the film, stage and clock positions at the current frame.\n'
               'Set lights and any occlusion geometry to suit the new foreground.\n')


def check(path,move,files):
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    check_paths()
    exposure.check(move,{},exterior=move.key=='20')
    if bpy.data.libraries or len(bpy.data.scenes)!=2:
        raise ValueError('Unexpected external reference or missing camera')
    for view in VIEWS:
        scene=bpy.data.scenes[view]
        bpy.context.window.scene=scene
        bpy.context.evaluated_depsgraph_get()
        data=scene.camera.data
        if view in files:
            clip=files[view]
            bg,=data.background_images
            users=[bg.image_user]
            file=Path(bpy.path.abspath(bg.image.filepath)).resolve()
            if (file!=clip.file.resolve() or bg.image.frame_duration!=clip.count or
                    not data.show_background_images or scene.use_nodes!=clip.render):
                raise ValueError('Check linked background '+str(file))
            if clip.render:
                img,=[n for n in scene.node_tree.nodes if n.type=='IMAGE']
                if img.image!=bg.image:
                    raise ValueError('Different footage on the camera and in the render')
                users.append(img)
            for user in users:
                if (user.frame_start,user.frame_offset,user.frame_duration)!=(1,clip.offset,move.n):
                    raise ValueError('Image alignment changed')
        if scene.view_layers[0].active_layer_collection.name!='Foreground':
            raise ValueError('New objects must go into the shared collection')
        for i,r in enumerate(move.source[view],1):
            scene.frame_set(i)
            if not np.all(np.asarray(camera_errors(scene,r))<[.04,.00004,.001,.15,.0001,.003]):
                raise ValueError(f'Camera drift in {view} at {i}')
            if (data['Film frame'],data['Blender frame'])!=tuple(r[:2]):
                raise ValueError('Lost source frame')
            if view in files and bg.image_user.frame_current!=i+clip.offset:
                raise ValueError(f'Background drift in {view} at frame {i}')
    print(move.title,move.n,'frames checked in both cameras',flush=True)


def make(path,book,key,shot=None,plates=None,hd=False,*,guide=False):
    path=path.resolve()
    if path.suffix!='.blend' or path.exists():
        raise ValueError('Choose an unused .blend path')
    move=Move(book,key,shot)
    files={view:plate_file(plates.resolve(),move,view,hd) for view in VIEWS} if plates else {}
    if guide:
        if plates:
            raise ValueError('Choose either the filmed guide or the empty motion plates')
        files=guides(book.parent,move)
    scene_setup(move,hd)
    for view,clip in files.items():
        background(bpy.data.scenes[view],clip,path,move)
    if files:
        note=bpy.data.texts['Camera report']
        note.write('Movies are linked relative to this project.\n')
        if guide:
            note.write('In Camera View the original performance is visible behind the subject.\n'
                       'Toggle Background Images on the camera to hide it. F12 omits the guide.\n')
    portable(path.name)
    bpy.context.preferences.filepaths.save_version=0
    path.parent.mkdir(parents=True,exist_ok=True)
    with NamedTemporaryFile(dir=path.parent,suffix='.blend',delete=False) as temp:
        target=Path(temp.name)
    try:
        if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(
                filepath=str(target),compress=True,relative_remap=False):
            raise ValueError('Camera save failed')
        check(target,move,files)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if path.exists():
            raise ValueError('The output path is no longer free')
        target.replace(path)
    finally:
        target.unlink(missing_ok=True)
    print('Ready at',path,flush=True)
