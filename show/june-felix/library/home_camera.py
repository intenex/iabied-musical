"""Follow both Home camera negatives with ordinary Blender keyframes."""
import json
from pathlib import Path
import sys

import bpy
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
import exposure
from production import cameras, collection
from portable import check_paths, portable, restore_output
from timeline import VIEWS
from rigging import up

MARKS=('Home','The record','Ada’s room','Lights out','The drawing','Across the city','Three swifts','Two chairs')


def normal(rows):
    return rows/np.linalg.norm(rows,axis=1)[:,None]


class Moves(dict):
    """Translate the renderer's eye, aim and gate width to the stage format."""
    n=1201

    def __init__(self,folder):
        super().__init__()
        for view in VIEWS:
            data=np.loadtxt(folder/(view+'.csv'),delimiter=',',skiprows=1)
            if data.shape!=(self.n,13) or not np.isfinite(data).all():
                raise ValueError('Incomplete track for '+view)
            if (not np.array_equal(data[:,0],np.arange(self.n)) or
                    not np.array_equal(data[:,3],np.arange(self.n)<445) or
                    np.max(np.abs(data[:,2]*3600.-(np.arange(self.n)*20.8-1080)))>.01):
                raise ValueError('Lighting cue differs from the camera clock')
            eye,target=data[:,4:7],data[:,7:10]
            distance=np.linalg.norm(eye-target,axis=1)
            back=normal(eye-target)
            right=normal(np.cross([0.,1.,0.],back))
            self[view]=np.column_stack((np.ones(self.n),eye,right,np.cross(back,right),back))
            self[view+' shot']=data[:,1]
            self[view+' distance']=distance
            self[view+' lens']=36.*distance/data[:,10]
            self[view+' focus']=data[:,11]/1000.
            self[view+' radius']=data[:,12]
            if (len(self.cuts(view))!=len(MARKS) or
                    not np.array_equal(data[self.cuts(view),1],np.arange(len(MARKS)))):
                raise ValueError('Unexpected camera order')
        if not np.array_equal(self.cuts(VIEWS[0]),self.cuts(VIEWS[1])):
            raise ValueError('Unmatched edits')

    def cuts(self,view):
        return np.r_[0,np.flatnonzero(np.diff(self[view+' shot']))+1]

    def ranges(self,view):
        marks=self.cuts(view)
        for i,(a,b) in enumerate(zip(marks,np.r_[marks[1:],self.n])):
            yield dict(first=int(a)+1,last=int(b),title=MARKS[i])


def flock(apartment,scene):
    """Bring the original bank, fold and downstroke across from The Plan."""
    group=collection(scene,'Over the rooftops')
    order=json.loads(apartment.with_suffix('.json').read_text())
    start=next(s['start'] for s in order['scenes'] if s['id']=='18')
    offset=849-start
    with bpy.data.libraries.load(str(apartment),link=False) as (_,dst):
        dst.objects=['Swift '+str(i+1) for i in range(3)]
    for bird in dst.objects:
        group.objects.link(bird)
        for owner in (bird,bird.data.shape_keys):
            a=owner.animation_data.action
            channels=a.layers[0].strips[0].channelbag(a.slots[0])
            for f in channels.fcurves:
                # Keep the exit key on a visibility curve. Only the
                # continuous channels have a final key at the end of the book.
                keys=f.keyframe_points
                style=keys[0].interpolation
                samples=[(1.,f.evaluate(1-offset))]
                samples.extend((x+offset,y) for x,y in (key.co[:] for key in keys)
                               if 1<x+offset<1201)
                samples.append((1201.,f.evaluate(1201-offset)))
                keys.clear()
                keys.add(len(samples))
                for key,point in zip(keys,samples):
                    key.co=point
                    key.interpolation=style
                f.update()


def vertical(main):
    # Keep the two compositor graphs independent. Each sees its own render
    # layer, defocus pass, exposure and camera, with the same set and light rig.
    from photography import optics
    from rooms import drive
    other=bpy.data.scenes.new(VIEWS[1])
    other.use_fake_user=True
    other.world=main.world
    for group in main.collection.children:
        other.collection.children.link(group)
    other.frame_end=main.frame_end
    for mark in main.timeline_markers:
        other.timeline_markers.new(mark.name,frame=mark.frame)
    other.unit_settings.system='METRIC'
    other.render.engine='CYCLES'
    other.render.fps=30
    other.render.resolution_x=2160
    other.render.resolution_y=3840
    other.render.resolution_percentage=100
    other.view_settings.view_transform=main.view_settings.view_transform
    other.view_settings.look=main.view_settings.look
    for key in ('samples','use_denoising','use_adaptive_sampling','max_bounces','transmission_bounces'):
        setattr(other.cycles,key,getattr(main.cycles,key))
    other.render.image_settings.file_format='PNG'
    other.render.image_settings.color_mode='RGB'
    other.render.image_settings.color_depth='16'
    angle,dimmer=optics(other)
    drive(bpy.data.objects['At home'],'Bokeh',angle)
    drive(bpy.data.objects['Circuits'],'Sky Sun',dimmer,formula='1-.117*sun*sky')
    return other


def make(folder,rooms,apartment):
    t=Moves(folder)
    bpy.ops.wm.open_mainfile(filepath=str(rooms),load_ui=True,use_scripts=False)
    primary=bpy.context.scene
    primary.name=VIEWS[0]
    bpy.data.objects['At home']['Sunrise']=1
    cameras(collection(primary,'Tracking cameras'),t)
    flock(apartment,primary)
    primary.timeline_markers.clear()
    for item in t.ranges(primary.name):
        primary.timeline_markers.new(item['title'],frame=item['first'])
    other=vertical(primary)
    for scene in (primary,other):
        view=scene.name
        scene.camera=bpy.data.objects[view]
        restore_output(scene,'//home/'+view.lower()+'/')
        scene.frame_set(1)
    exposure.expose(t)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
    note=bpy.data.texts.new('A night at home')
    note.write((HERE/'HOME.md').read_text())
    portable('Home.blend')
    bpy.context.preferences.filepaths.save_version=0
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Home.blend'),compress=True,relative_remap=False):
        raise ValueError('Could not save the night cue')


def check(folder):
    t=Moves(folder)
    bpy.ops.wm.open_mainfile(filepath=str(folder/'Home.blend'),load_ui=False,use_scripts=False)
    check_paths()
    if bpy.data.libraries or any(im.users and im.source=='FILE' and not im.packed_file for im in bpy.data.images):
        raise ValueError('External dependency in Home')
    counts={}
    exposure.check(t,counts)
    flight=np.zeros((2,3,t.n),dtype=bool)
    peak=np.zeros(5)
    for view in VIEWS:
        scene=bpy.data.scenes[view]
        bpy.context.window.scene=scene
        # Activate the graph on both scene switches in background Blender.
        bpy.context.evaluated_depsgraph_get()
        size=(scene.render.resolution_x,scene.render.resolution_y)
        if (size!=((3840,2160) if view==VIEWS[0] else (2160,3840)) or
                scene.render.fps!=30 or scene.frame_start!=1 or scene.frame_end!=t.n or
                scene.node_tree.nodes['Negative'].scene!=scene or scene.camera.name!=view):
            raise ValueError('Unexpected framing on '+view)
        for i,row in enumerate(t[view]):
            scene.frame_set(i+1)
            graph=bpy.context.evaluated_depsgraph_get()
            ob=scene.camera.evaluated_get(graph)
            cam=ob.data
            lamp=bpy.data.objects['Circuits'].evaluated_get(graph)['Lamps']
            bulb=bpy.data.objects['Pendant bulb'].evaluated_get(graph).data.energy
            if abs(lamp-float(i<445))>1e-5 or (bulb>1.)!=(i<445):
                raise ValueError(f'Check the {view} switch at frame {i+1}')
            for j in range(3):
                bird=bpy.data.objects['Swift '+str(j+1)]
                if bird.hide_viewport!=bird.hide_render:
                    raise ValueError('Check the swifts in the viewport')
                if not bird.hide_render:
                    flight[VIEWS.index(view),j,i]=True
                    if t[view+' shot'][i]!=6:
                        raise ValueError('Unexpected bird outside the shot')
            lens=t[view+' lens'][i]
            plane=np.array(cam.view_frame(scene=scene))
            peak=np.maximum(peak,[
                np.linalg.norm(np.asarray(ob.location)-up(row[1:4]))*1000,
                np.max(np.abs(np.array(ob.matrix_world)[:3,:3]-up(row[4:].reshape(3,3),1.).T)),
                abs(cam.lens-lens),
                abs(cam.dof.focus_distance-t[view+' focus'][i])*1000,
                abs((np.ptp(plane[:,0])/abs(plane[0,2]))/(36./lens)-1)])
    if not np.array_equal(flight[0],flight[1]):
        raise ValueError('The birds have different cues in the two cameras')
    flight=flight[0]
    print('Camera errors',peak,'flight frames',flight.sum(axis=1),flush=True)
    if not np.all(peak<np.array([.04,.00004,.001,.15,.0001])) or flight.sum(axis=1).min()<90:
        raise ValueError('Check the camera transfer and wingbeats')
    counts.update(frames=t.n,shots=list(t.ranges(VIEWS[0])),flight=flight.sum(axis=1).tolist(),
                  maxima=dict(zip(('position_mm','basis','lens_mm','focus_mm','angle_ratio'),peak.tolist())))
    (folder/'home-check.json').write_text(json.dumps(counts,indent=2)+'\n')


if __name__=='__main__':
    args=[Path(x).resolve() for x in sys.argv[sys.argv.index('--')+1:]]
    if len(args)==1:
        check(*args)
    else:
        make(*args)
