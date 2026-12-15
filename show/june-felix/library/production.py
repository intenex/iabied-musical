"""Assemble the book as an ordinary, self-contained Blender project.

One copy of each performer's mesh, one editable NLA strip per appearance.
The two scenes share the physical objects and choose separate cameras.
"""
from pathlib import Path
import argparse
import json
import subprocess
import sys
import time

import bpy
from mathutils import Matrix, Vector
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True
from actions import Curves
import crystal
import finishes
import photography
import exposure
from rigging import up
from set_design import LIGHT_SCALE, build, practical_lights, preview_eyes, material
from carpentry import parquet, PARQUET
from heat import make_volumes
from timeline import CAST, Timeline, VIEWS

REPO = HERE.parents[2]


def collection(scene,label):
    part=bpy.data.collections.new(label)
    scene.collection.children.link(part)
    return part


def apply(owner, curves):
    data=owner.animation_data_create()
    data.action=curves.action
    data.action_slot=curves.action.slots[0]


def visibility(obj, visible):
    hidden=(visible<.5).astype(np.float32)
    if np.all(hidden==hidden[0]):
        obj.hide_viewport=obj.hide_render=bool(hidden[0])
        return
    curves=Curves(obj,obj.name+' · Appearance')
    for path in ('hide_render','hide_viewport'):
        curves.add('On stage',path,hidden,0,step=True)
    apply(obj,curves)


def rotations(rows,camera=False):
    # The object vertices are also in Blender space. A camera instead
    # needs the film's right, up and back as its *own* three local axes.
    vectors=up(rows,1.)
    if not camera:
        vectors=vectors[:,[0,2,1]]
        vectors[:,1]*=-1
    bases=vectors.transpose(0,2,1)
    if np.max(np.abs(np.linalg.det(bases)-1))>.001:
        raise ValueError('Invalid prop or lens rotation')
    q=np.array([tuple(Matrix(m).to_quaternion()) for m in bases.tolist()],dtype=np.float32)
    reverse=(q[:-1]*q[1:]).sum(axis=1)<0
    q[1:]*=(1-2*(np.cumsum(reverse)%2))[:,None]
    return q


def motion(obj,timeline,camera=False):
    pose=timeline[obj.name]
    visible=pose[:,0]>.5
    if not visible.any():
        obj.hide_viewport=obj.hide_render=True
        return
    keyed=np.flatnonzero(visible)
    # Hold a prop where it was last seen while offstage. This avoids
    # interpolation back to the origin for unperformed spaces between cues.
    ix=np.maximum.accumulate(np.where(visible,np.arange(len(pose)),keyed[0]))
    coords=up(pose[ix,1:4])
    axes=pose[ix,4:].reshape(-1,3,3)
    obj.rotation_mode='QUATERNION'
    if np.array_equal(coords[0],coords[-1]) and (coords==coords[0]).all() and (axes==axes[0]).all():
        obj.location=coords[0]
        obj.rotation_quaternion=rotations(axes[:1],camera)[0]
        visibility(obj,visible)
        return
    curves=Curves(obj,obj.name+' · Blocking')
    q=rotations(axes,camera)
    curves.add('Path','location',coords,.000005 if camera else .000018)
    curves.add('Turn','rotation_quaternion',q,.000003 if camera else .000029)
    if obj.name=='Ice':
        scale=timeline['Ice scale']
        curves.add('Thaw','scale',np.repeat(scale[:,None],3,axis=1),.0002)
    if not visible.all():
        for path in ('hide_viewport','hide_render'):
            curves.add('On stage',path,(~visible).astype(np.float32),0,step=True)
    apply(obj,curves)


def shapes(obj,timeline):
    keys=obj.data.shape_keys
    if not keys:
        return
    curves=Curves(keys,obj.name+' · Detail')
    for block in list(keys.key_blocks)[1:]:
        if obj.name=='Pour':
            weights=np.maximum(0.,1-np.abs(timeline['Pour frame']-int(block.name)))
        elif obj.name=='Splash' or block.name.startswith('ripple '):
            phase=int(block.name.split()[-1])
            weights=np.maximum(0.,1-np.abs(timeline['Ripple frame']-phase))
        elif block.name=='curl':
            # One shape unit is a 32 mm bend. When the page lands, it
            # briefly goes beyond that bend and rebounds through flat.
            # Fit the slider to the take in whole mm so Blender can play
            # both extrema without clipping the authored curve.
            curl=timeline['curl']
            block.slider_min=min(0.,float(np.floor(curl.min()))/32.)
            block.slider_max=max(1.,float(np.ceil(curl.max()))/32.)
            weights=curl/32.
        else:
            weights=timeline[obj.name+'.'+block.name]
        curves.add(obj.name,block.path_from_id('value'),weights,.00015)
    apply(keys,curves)


def cameras(collection,timeline):
    for view in VIEWS:
        data=bpy.data.cameras.new(view)
        camera=bpy.data.objects.new(view,data)
        collection.objects.link(camera)
        data.display_size=.08
        data.clip_start=.012
        data.clip_end=130
        data.sensor_width=36
        data.sensor_fit='HORIZONTAL'
        data.dof.use_dof=True
        data.dof.aperture_blades=9
        motion(camera,timeline,camera=True)
        curves=Curves(data,view+' · Lens')
        lens=timeline[view+' lens']
        focus=timeline[view+' focus']
        radius=timeline[view+' radius']
        curves.add('Glass','lens',lens,.00022)
        curves.add('Glass','dof.focus_distance',focus,.00006)
        # Convert the native defocus radius at the subject to an entrance
        # pupil in mm. Blender and Metal use different disc filters.
        distance=timeline[view+' distance']
        aperture=2.*np.maximum(radius,.01)*np.maximum(focus*1000.-lens,1.)
        fstop=np.clip(lens*distance/aperture,.38,96.)
        curves.add('Glass','dof.aperture_fstop',fstop,.002)
        apply(data,curves)


def import_actor(scene,folder,name,timeline,recordings=None,*,library=None):
    if not np.max(timeline[name]):
        return
    prefixes=tuple(name+' · '+f['id']+' · ' for f in timeline.items)
    with bpy.data.libraries.load(str(folder/(name+'.blend')),link=False) as (source,dest):
        dest.objects=[obj for obj in source.objects if obj!='Portrait']
        if not library and not recordings:
            dest.actions=[a for a in source.actions if a.startswith(prefixes)]
    # The checkout shares a single collection of actions among the four
    # studio files. Append only the takes used on this timeline.
    actions=dest.actions
    if library and not recordings:
        with bpy.data.libraries.load(str(library/'Performances.blend'),link=False) as (src,clips):
            clips.actions=[a for a in src.actions if a.startswith(prefixes)]
        actions=clips.actions
    rig=bpy.data.objects[name]
    rig.animation_data_clear()
    rig.data.display_type='STICK'
    rig.show_in_front=False
    rig['Performance']='Open the NLA Editor and enter Tweak Mode on a strip to edit its keys.'
    group=collection(scene,name)
    group.objects.link(rig)
    # Actor files have a small portrait lighting setup too. Only take
    # skinned parts. Their facial drivers already refer to this armature.
    count=0
    for obj in dest.objects:
        if obj==rig:
            continue
        if obj.type!='MESH' or obj.parent!=rig:
            bpy.data.objects.remove(obj,do_unlink=True)
            continue
        group.objects.link(obj)
        obj.name=name+' · '+('Face' if obj.data.shape_keys else obj.name)
        visibility(obj,timeline[name])
        count+=1
        if obj.data.shape_keys:
            preview_eyes(obj.data)
            for fc in obj.data.shape_keys.animation_data.drivers:
                if fc.driver.variables[0].targets[0].id!=rig:
                    raise ValueError('Misdirected facial driver for '+name)
    if count<8:
        raise ValueError('Partial cast member '+name)
    track=rig.animation_data_create().nla_tracks.new()
    track.name=name+(' · Curtain call' if recordings else ' · Interludes')
    clips={a['Clip']:a for a in actions if a and a.get('Actor','').title()==name}
    for f in timeline.items:
        if not timeline[name][f['start']-1:f['end']].any():
            continue
        if recordings:
            from transfer import Clip
            from actions import build as act
            actor=name.lower()
            clip=Clip(actor,recordings/actor/(f['id']+'.jfa'),
                      studio=recordings.parent/'studio' if library else None)
            if clip.n!=f['frames'] or not np.array_equal(clip.visible,timeline[name][f['start']-1:f['end']]):
                raise ValueError('Motion disagrees with blocking for '+name)
            action=act(clip,rig,f['title'])
        else:
            action=clips[f['id']]
        strip=track.strips.new(action.name,f['start'],action)
        strip.extrapolation='NOTHING'
        strip.blend_type='REPLACE'
        if strip.frame_end!=f['end'] or strip.action_slot!=action.slots[0]:
            raise ValueError('NLA range mismatch on '+action.name)
    print(name,count,'meshes',len(track.strips),'actions',flush=True)


def import_cast(scene,screening,source,timeline,fine,*,curtain=False,library=None):
    edition='Close-up' if fine else 'Standard'
    if (source/'edition').read_text()!=edition:
        raise ValueError('Compile the stage for the same detail as its cast')
    folder=screening/'characters'
    if fine:folder=folder/'detail'
    for name in CAST:
        if not np.any(timeline[name]):continue
        import_actor(scene,library or folder/'performances',name,timeline,
                     source/'curves' if curtain else None,library=library)
        if bpy.data.objects[name].get('Detail')!=edition:
            raise ValueError('Mismatched cast detail for '+name)


def soundtrack(scene, timeline, folder, *,relative=False):
    # One video frame equals exactly 1,470 samples. Decode AAC priming for
    # each scene independently. Never accumulate a short frame as drift.
    folder.mkdir(parents=True,exist_ok=True)
    scene.render.fps=30
    scene.render.fps_base=1.
    scene.render.ffmpeg.audio_mixrate=44100
    strips=scene.sequence_editor_create().strips
    for film in timeline.items:
        src=REPO/'public/show/audio'/(film['key']+'.m4a')
        path=folder/(film['key']+'.wav')
        samples=1470*film['frames']
        filters=f'aresample=44100,apad=whole_len={samples},atrim=end_sample={samples}'
        subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-threads','2','-y',
                        '-i',str(src),'-map','0:a:0','-af',filters,'-ac','2',
                        '-c:a','pcm_s16le',str(path)],check=True)
        ref='//sound/'+path.name if relative else str(path)
        strip=strips.new_sound(film['key'],ref,1,film['start'])
        if strip.frame_final_duration!=film['frames']:
            raise ValueError(f"{film['id']} has {strip.frame_final_duration} sound frames, expected {film['frames']}")
    bpy.ops.file.pack_all()
    if any(not strip.sound.packed_file for strip in strips):
        raise RuntimeError('An audio file could not be packed')


def field_lights(scene,timeline,*,exterior=False):
    # Soft, local sources for a readable working render. The two camera
    # scenes share the lighting of the horizontal setup so a shot can be
    # reframed without moving a highlight over the other actor's eyes.
    group=collection(scene,'Working lights')
    field=timeline['Landscape lighting']
    center=up(field[:,:3])
    dusk=np.clip(1.-timeline['Blackout'],.01,1.)
    dim=dusk*np.clip(field[:,19]/.6,.003,1.8)
    def lamp(name,vec,rgb,weight,distance,size):
        data=bpy.data.lights.new(name,'AREA')
        item=bpy.data.objects.new(name,data)
        group.objects.link(item)
        data.shape='DISK'
        item.visible_glossy=name!='Softbox'
        data.size=size
        item.rotation_mode='QUATERNION'
        axis=up(field[:,vec:vec+3],1)
        location=center+distance*axis
        # Keep the lamp low enough to remain inside the ceiling.
        inside=timeline['Seconds in scene']<9. if exterior else slice(None)
        location[inside,2]=np.minimum(location[inside,2],2.46)
        location[inside,0]=np.clip(location[inside,0],-2.03,2.22)
        aim=location-center
        aim/=np.maximum(1.e-6,np.linalg.norm(aim,axis=1,keepdims=True))
        x=np.cross(aim,[0.,0.,1.])
        x/=np.maximum(1.e-6,np.linalg.norm(x,axis=1,keepdims=True))
        bases=np.stack([-x,np.cross(aim,-x),aim],axis=1)
        # Convert to the film basis only for the common quaternion routine.
        film=bases[:,:,(0,2,1)].copy()
        film[:,:,2]*=-1
        curves=Curves(item,name+' · Track')
        curves.add('Placement','location',location,.0005)
        curves.add('Placement','rotation_quaternion',rotations(film,True),.00045)
        apply(item,curves)
        colour=field[:,rgb:rgb+3]
        energy=np.maximum(np.max(colour,axis=1),.001)
        curves=Curves(data,name+' · Power')
        curves.add('Light','color',np.clip(colour/energy[:,None],0.,1.),.0009)
        curves.add('Light','energy',energy*weight*dim*LIGHT_SCALE,.006)
        apply(data,curves)
    # As the crane leaves the group, let the practical lights take
    # over. The tracking lamps must not paint a moving hot spot up
    # the wall between the two households or across the rooftops.
    strength=1.
    if exterior:
        from street import smooth
        strength=(1.-smooth(55.84,56.427,timeline['Seconds in scene']))*.84
    lamp('Softbox',3,9,38.*strength,1.24,1.53)
    lamp('Window edge',6,12,24.*strength,1.24,.92)
    flat=field[:,20]*(1.-timeline['Blackout'])
    dawn=field[:,18]
    sun=timeline['Landscape sun']
    def fixed(name,position,aim,color,size,watts,*,height=None,parent=None):
        data=bpy.data.lights.new(name,'AREA')
        ob=bpy.data.objects.new(name,data)
        group.objects.link(ob)
        if parent:
            ob.parent=bpy.data.objects[parent]
        ob.location=position
        ob.rotation_euler=(Vector(aim)-Vector(position)).to_track_quat('-Z','Y').to_euler()
        data.size=size
        if height is not None:
            data.shape='RECTANGLE'
            data.size_y=height
        else:
            data.shape='DISK'
        data.color=color
        ob.visible_glossy=name not in ('Card bounce','Through the casement','Return window light')
        curves=Curves(data,name+' · Power')
        curves.add('Light','energy',watts*LIGHT_SCALE,.003)
        apply(data,curves)
        return ob
    # The fixture meshes emit too. Place the area sources just beyond
    # the shades to keep shadows soft and avoid a second bright core.
    fixed('Pendant bulb',(0,0,1.72),(0,0,.62),(1.,.64,.38),.36,19.*flat)
    fixed('Through the casement',(-.77,3.786 if exterior else 2.21,1.841 if exterior else 1.69),
          (0,0,1.),(.59,.72,1.),1.64,22.+dawn*(54. if exterior else 112.),height=1.22)
    fixed('Return window light',(2.14,-3.33,1.64),(.46,-3.25,.93),(.49,.63,1.),1.44,
          14.+dawn*78.,height=1.17)
    fixed('Card bounce',(0,-2.25,1.49),(0,0,1.14),(.89,.83,.76),2.55,5.5+dim*28.)
    fixed('Range hood',(1.27,1.89,1.563),(1.23,1.84,.92),(1.,.68,.39),.523,3.8*flat,height=.17)
    fixed('Under the cabinet',(.58,1.942,1.56),(.59,1.98,.94),(1.,.581,.314),.59,2.3*flat,height=.058)
    fixed('By the front door',(2.051,.169,1.93),(1.22,.12,.86),(1.,.59,.32),.24,5.2*flat)
    fixed('Kitchen sconce',(-1.825,.08,1.666),(-1.34,.13,1.08),(1.,.634,.394),.207,4.8*flat)
    fixed('Lamp by the settee',(1.69,-4.415,1.25),(1.62,-4.36,.24),(1.,.597,.276),.344,8.2*flat)
    fixed('Bedroom sconce',(-4.484,.352,1.65),(-2.59,1.12,.93),(1.,.708,.493),.25,9.2*dusk)
    fixed('Bedroom bounce',(-2.42,.66,2.),(-3.72,1.14,1.19),(.58,.75,1.),.91,13.6*dusk)
    for i,y in enumerate((.52,-.79)):
        where=(3.657,.297,1.808) if exterior and i==0 else (3.657 if exterior else 4.034,y,1.69)
        fixed('Landing '+str(i+1),where,(2.81,y,1.19),(1.,.531,.272),.197,8.87*dusk)
    fixed('Threshold',(2.561,.511,1.76),(1.873,.193,1.26),(1.,.738,.537),.534,
          18.6*timeline['Light through door'])
    fixed('Landing return',(2.466,.423,1.911),(3.02,.751,1.217),(1.,.671,.477),.48,
          8.73*timeline['Light through door'])
    fixed('Freezer light',(1.954,1.712,1.748),(1.93,1.36,1.46),(.474,.727,1.),.481,
          2.77*timeline['Cold spill'],height=.046)
    # The blue cast stays attached to the moving laptop even if it is
    # repositioned in a new scene. Only the open screen throws light.
    screen=timeline['Mail']*timeline['Laptop - open'][:,0]
    fixed('Laptop bounce',(0,.129,.131),(0,-.35,.36),(.428,.66,1.),.282,
          screen*(.677+1.539*(1.-flat)*(1.-sun)),height=.177,parent='Laptop - open')
    data=bpy.data.lights.new('First light','SUN')
    ob=bpy.data.objects.new(data.name,data)
    group.objects.link(ob)
    ob.location=(-1.18,2.54,1.78)
    ob.rotation_euler=Vector((.47,-1.,-.256)).to_track_quat('-Z','Y').to_euler()
    data.color=(1.,.563,.278)
    data.angle=.047
    curves=Curves(data,'First light · Through the kitchen window')
    curves.add('Light','energy',sun*6.86*LIGHT_SCALE,.0007)
    apply(data,curves)
    if not exterior:
        photography.lights(timeline,fixed)
    # A small reflection high on the lens gives the cornea a travelling
    # catchlight without adding diffuse light to the face.
    for label,offset,power,width,colour in (
        ('Eye light',(-.21,.34,-.087),21.,.138,(1.,.916,.814)),
        ('Cool strip',(.47,.29,-.19),5.,.074,(.701,.828,1.)),
    ):
        data=bpy.data.lights.new(label,'AREA')
        item=bpy.data.objects.new(label,data)
        group.objects.link(item)
        item.parent=bpy.data.objects['Landscape']
        item.visible_diffuse=False
        item.visible_volume_scatter=False
        item.location=offset
        item.rotation_euler=(Vector((0,0,-1.45))-Vector(offset)).to_track_quat('-Z','Y').to_euler()
        data.shape='DISK'
        data.size=width
        data.color=colour
        curves=Curves(data,label+' · Response')
        curves.add('Light','energy',power*dim*LIGHT_SCALE,.005)
        apply(data,curves)
    world=bpy.data.worlds.new('Outside')
    world.use_nodes=True
    world.node_tree.nodes['Background'].inputs['Color'].default_value=(.076,.126,.23,1.)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value=LIGHT_SCALE
    scene.world=world


def metadata(timeline):
    # Both sets of edits have their own exact source indices. The first
    # sample in a local MP4 is zero, and the first Blender frame is one.
    return {
        'fps':30,'frames':timeline.n,
        'scenes':[{k:f[k] for k in ('id','title','start','end','frames')} for f in timeline.items],
        'edits':{view:list(timeline.ranges(view)) for view in VIEWS},
    }


def setup(scene,timeline):
    scene.name=VIEWS[0]
    scene.frame_start=1
    scene.frame_end=timeline.n
    scene.sync_mode='AUDIO_SYNC'
    scene.use_audio_scrub=True
    scene.render.fps=30
    scene.render.fps_base=1
    scene.render.engine='CYCLES'
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=0.
    # Keep the preview at a normal exposure even when switching out of
    # Cycles. The physical lamps and emitters carry the film compensation.
    scene.display.shading.color_type='VERTEX'
    scene.display.shading.show_cavity=False
    scene.display.shading.show_specular_highlight=False
    scene.cycles.samples=64
    scene.cycles.use_denoising=True
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.max_bounces=14
    scene.cycles.transmission_bounces=12
    scene.render.use_sequencer=False
    scene.render.resolution_percentage=100
    scene.render.resolution_x=1920
    scene.render.resolution_y=1080
    scene.render.filepath='//preview/landscape/'
    scene.camera=bpy.data.objects[VIEWS[0]]
    scene.unit_settings.system='METRIC'
    for f in timeline.items:
        label=f['id']+' · '+f['title']
        scene.timeline_markers.new(label[:55],frame=f['start'])
    other=scene.copy()
    other.name=VIEWS[1]
    other.use_fake_user=True
    other.camera=bpy.data.objects[VIEWS[1]]
    other.render.resolution_x,other.render.resolution_y=1080,1920
    other.render.filepath='//preview/portrait/'
    # Open on the reading shot. The full timeline stays reachable.
    first=next((s for s in timeline.items if s['id']=='01'),timeline.items[0])
    start,end=first['start'],first['end']
    for current in (scene,other):
        current.frame_preview_start=start
        current.frame_preview_end=end
        current.use_preview_range=False
        current.frame_set(min(end,start+368))
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type!='VIEW_3D':
                continue
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.clip_start=.012
            space.clip_end=160
            space.shading.type='SOLID'
            space.shading.color_type='VERTEX'
            space.shading.show_cavity=False
            space.shading.show_specular_highlight=False
            space.region_3d.view_perspective='CAMERA'
            space.region_3d.view_camera_zoom=7.


def assemble(args,*,library=None):
    start=time.monotonic()
    folder=args.source.resolve()
    timeline=Timeline(folder,args.screening/'programme.json',args.ids)
    print('Preparing',len(timeline.items),'scenes,',timeline.n,'frames',flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    if library:
        # Give Blender a relative base before creating the first strip.
        # The sequencer keeps a second path even for a packed Sound.
        result=bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Start.blend'),relative_remap=False)
        if 'FINISHED' not in result:
            raise ValueError('Could not prepare the dialogue folder')
    import_cast(scene,args.screening,folder,timeline,args.fine,library=library)
    static=collection(scene,'Apartment')
    moving=collection(scene,'Props and furniture')
    skyline=collection(scene,'City')
    materials={}
    for file in sorted((folder/'objects').glob('*.jfm')):
        name=file.stem
        if '.' in name:
            continue
        animated=name in timeline.data
        group=moving if animated else skyline if name=='City' else static
        obj=build(folder,name,materials,group)
        if animated:
            motion(obj,timeline)
            shapes(obj,timeline)
    make_volumes(moving,timeline,motion)
    flooring=(9,PARQUET,0.)
    materials[flooring]=material(folder,flooring)
    parquet(static,materials[flooring])
    print('Fitted the set,',len(materials),'materials',flush=True)
    cameras(collection(scene,'Cameras'),timeline)
    field_lights(scene,timeline)
    practical_lights(materials,timeline)
    photography.balance()
    finishes.fit(timeline)
    photography.passes()
    photography.air(timeline)
    crystal.dress(timeline)
    soundtrack(scene,timeline,folder/'sound',relative=bool(library))
    setup(scene,timeline)
    for view in VIEWS:
        photography.process(bpy.data.scenes[view],timeline)
    exposure.expose(timeline)
    notes=bpy.data.texts.new('About this stage.txt')
    notes.write((HERE/'STAGE.md').read_text())
    data=metadata(timeline)
    sheet=bpy.data.texts.new('Scene list.txt')
    for film in data['scenes']:
        sheet.write(f"{film['start']:5d} – {film['end']:5d}    {film['id']}  {film['title']}\n")
    path=args.output.resolve()
    if library:
        from portable import portable
        portable(path.name)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.with_suffix('.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print('Saving',path,flush=True)
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True,relative_remap=False):
        raise RuntimeError('Could not save '+str(path))
    print(f'{len(timeline.items)} scenes in {time.monotonic()-start:.1f} s',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('source',type=Path)
    p.add_argument('screening',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--ids',nargs='+')
    p.add_argument('--fine',action='store_true')
    assemble(p.parse_args(sys.argv[sys.argv.index('--')+1:]))
