"""Reopen the room set with scripts off. Also test a clean collection append."""

from hashlib import sha256
from itertools import chain
import json
from math import pi
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils.bvhtree import BVHTree
import numpy as np

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))

from check_props import require, update
from portable import check_paths
from props import points
from rooms import ANGLES, LAMPS, catalogue


def tree(ob,graph):
    # Include the rounded trim and the seal as seen through the lens.
    evaluated=ob.evaluated_get(graph)
    mesh=evaluated.data
    world=evaluated.matrix_world
    return BVHTree.FromPolygons([world@v.co for v in mesh.vertices],
                                [f.vertices[:] for f in mesh.polygons])


def clearance(group,panel,steps=160):
    """Sweep the three leaves, then try the two doors together.

    Cache each rigid pose once. Between stops the doors are independent.
    Beyond the stop there is only one pose of the freezer per front angle.
    """
    leaves={'Freezer':'Freezer','Front':'Front door','Casement':'Casement'}
    graph=bpy.context.evaluated_depsgraph_get()
    live=bpy.data.objects['Circuits']
    static={o.name:tree(o,graph) for o in group.all_objects
            if o.type=='MESH' and o.name not in leaves.values() and o.name not in ('Window air','City')}
    values=[i/steps for i in range(steps+1)]
    checks=joint=contacts=0

    def pose(label):
        nonlocal checks
        name=leaves[label]
        moving=tree(bpy.data.objects[name],graph)
        for obstacle,mesh in static.items():
            require(not moving.overlap(mesh),name+' strikes '+obstacle+' at '+str(live[label]))
            checks+=1
        return moving

    rest=dict.fromkeys(leaves,0.)
    update(panel,**rest)
    freezer=[]
    for weight in values:
        update(panel,Freezer=weight,Casement=weight)
        freezer.append(pose('Freezer'))
        pose('Casement')
    update(panel,**rest)
    for weight in values:
        # Push the freezer to its mechanical stop, then try every
        # intermediate swing through which it would pass.
        update(panel,Front=weight,Freezer=1.)
        front=pose('Front')
        limit=live['Freezer']
        require(.51999<=limit<=1. and (weight>.72 or limit>.99999),'Erratic door stop')
        if limit<1.:
            require(not front.overlap(pose('Freezer')),'Door stop misses the handle')
            contacts+=1
        for u,cold in zip(values,freezer):
            if u>limit:
                break
            require(not front.overlap(cold),f'Door contact at {weight}, {u}')
            joint+=1
    update(panel,**rest)
    require(contacts>0,'Both doors open through each other')
    return dict(fixed=checks,combinations=joint,stops=contacts,positions=len(values))


def assets(file):
    bpy.ops.wm.open_mainfile(filepath=str(file),load_ui=True,use_scripts=False)
    s=bpy.context.scene
    check_paths()
    panel=bpy.data.objects['At home']
    group=bpy.data.collections['June and Felix · Rooms']
    require(group.asset_data and group.preview.is_image_custom,'Missing asset or custom preview')
    require(len(bpy.data.texts)==1 and not bpy.data.texts[0].use_module,'Missing guide')
    require(s.camera.name==ANGLES[0][0] and s.frame_current==1,'Opening view')
    require(s.render.engine=='CYCLES' and s.render.use_motion_blur and s.world.name=='Outside',
            'Lighting setup')
    require(s.render.fps==30 and s.frame_end==1201 and s.render.resolution_percentage==100,
            'Timeline or resolution')
    require(s.render.resolution_x==3840 and s.render.resolution_y==2160,'Wrong camera gate')
    require(s.use_nodes and len(s.view_layers[0].aovs)==2,'City compositor')
    require([m.frame for m in sorted(s.timeline_markers,key=lambda t:t.frame)]==
            [1,601,929,1201],'Missing lighting cues')
    require(not panel['Sunrise'] and panel['Lamps']==1.,'Panel reset')
    for name,eye,point,lens,stop in ANGLES:
        ob=bpy.data.objects[name]
        cam=ob.data
        need=np.array(point)-np.array(eye)
        direction=np.array(ob.matrix_world)[:3,2]
        require(ob in bpy.data.collections['Angles'].objects[:] and cam.dof.use_dof and
                cam.dof.focus_distance>.2 and cam.dof.aperture_blades==9 and
                np.linalg.norm(np.array(ob.location)-eye)<1e-5 and
                np.linalg.norm(direction+need/np.linalg.norm(need))<1e-5 and
                abs(cam.lens-lens)<1e-4 and abs(cam.dof.aperture_fstop-stop)<1e-5,
                'Incorrect lens on '+name)
    data=json.loads(file.with_suffix('.json').read_text())
    require(catalogue(group,bpy.data.collections['Angles'])==data,'Mismatched plate list')
    return s,group,panel


def pictures():
    return {im.name:sha256(im.packed_file.data).digest() for im in bpy.data.images
            if im.type=='IMAGE' and im.packed_file}


def check_graph(s,group,panel,original=None):
    require(not bpy.data.libraries and not bpy.data.sounds and len(bpy.data.actions)==1,
            'Unexpected external library, performance or sound')
    require(bpy.data.actions[0].name=='A night at home','Wrong action')
    images=[im for im in bpy.data.images if im.type=='IMAGE']
    require(len(images)==14 and all(im.packed_file and im.size[0]>0 for im in images),
            'Missing or external artwork')
    if original is None:
        require(all(im.filepath.startswith('//artwork/') and all(p.filepath==im.filepath
                    for p in im.packed_files) for im in images),'Non-portable texture path')
    else:
        # Blender rebases paths on append, including on packed textures.
        # Check the actual bytes after saving in a different directory.
        require(pictures()==original,'Packed art changed during append')
    objects=set(group.all_objects)
    require(not any(o.type=='CAMERA' or o.type=='ARMATURE' or o.hide_render for o in objects),
            'Set includes a camera, rig or hidden piece')
    require({o.name for o in objects if o.type=='LIGHT'}==set(LAMPS),'Missing fixtures')
    vertices=0
    for ob in objects:
        if ob.type=='MESH':
            require(len(ob.data.vertices)>0 and np.isfinite(points(ob.data)).all(),ob.name)
            vertices+=len(ob.data.vertices)
    require(vertices>660000,'Missing furniture')
    drivers=0
    targets=(panel,bpy.data.objects['Light cues'],bpy.data.objects['Circuits'])
    trees=[m.node_tree for m in bpy.data.materials if m.use_nodes]
    if s.use_nodes:
        trees.append(s.node_tree)
    for owner in chain(objects,trees,bpy.data.lights,bpy.data.shape_keys):
        if not owner.animation_data:
            continue
        for curve in owner.animation_data.drivers:
            driver=curve.driver
            require(curve.is_valid and driver.is_valid,owner.name+' invalid driver')
            require(driver.type=='AVERAGE' or (driver.type=='SCRIPTED' and driver.is_simple_expression),
                    owner.name+' requires Python')
            for var in driver.variables:
                ref=var.targets[0]
                require(var.type=='SINGLE_PROP' and ref.id in targets,'Unexpected driver dependency')
                require(ref.id.path_resolve(ref.data_path) is not None,'Unreadable target')
            drivers+=1
    return dict(images=len(images),vertices=vertices,drivers=drivers,objects=len(objects),
                lights=len(LAMPS),controls=len(panel.keys()))


def playback(s,panel):
    """Check the actual dial, dimmers and practicals throughout the cue."""
    def light(name):
        return bpy.data.objects[name].data.energy
    def dial(seconds):
        # Compare the three hands directly, before any rotation wrapping.
        return max(abs(bpy.data.objects[hand].rotation_euler.y-2*pi*t/period)
                   for hand,period,t in [('Hours',43200,seconds),('Minutes',3600,seconds-23*3600),
                                         ('Seconds',60,seconds-23*3600)])
    s.frame_set(1)
    live=bpy.data.objects['Circuits']
    update(panel,Lamps=.374,Sky=.206,Sun=.312,Rate=1.25)
    manual=tuple(live[k] for k in ('Lamps','Sky','Sun','Rate'))
    require(np.allclose(manual,(.374,.206,.312,1.25)),'Manual control')
    update(panel,Sunrise=1)
    maximum=0.
    last=[0.,0.]
    seconds=23*3600+42*60
    for n in range(1,1202):
        s.frame_set(n)
        d=float(n<446)
        require(abs(live['Lamps']-d)<1e-6 and abs(live['Rate']-624.)<.001,'Cue timing')
        require((light('Pendant bulb')>1.)==bool(d) and
                (light('Record sleeves')>1.)==bool(d),'Practical timing')
        phases=[live['Sky'],live['Sun']]
        require(all(a-.00001<=b<=1.00001 for a,b in zip(last,phases)),'Daylight reversal')
        require((n>1019 or light('First light')==0.) and
                (n<1201 or light('First light')>1.),'Sunlight timing')
        last=phases
        maximum=max(maximum,dial(seconds+(n-1)*624./30.))
    require(maximum<.001 and min(last)>.9999,'Clock or final light')
    update(panel,Sunrise=0)
    require(np.allclose([live[k] for k in ('Lamps','Sky','Sun','Rate')],manual),
            'Automatic cue destroyed an animator value')
    update(panel,Rate=0,Hour=23,Minute=42.)
    require(dial(seconds)<.0002,'Clock hold')
    update(panel,Rate=1)
    require(dial(seconds+40)<.0002,'Real time')
    s.frame_set(1)
    update(panel,Lamps=1,Sky=0,Sun=0,Freezer=1,Front=1,Casement=1)
    require(light('Threshold')>0 and light('Freezer light')>0 and light('First light')==0,
            'Open door spill')
    update(panel,Freezer=0,Front=0,Casement=0)
    require(light('Threshold')==light('Freezer light')==0,'Closed door spill')
    return dict(frames=1201,max_dial_error_rad=maximum)


def check(file):
    s,group,panel=assets(file)
    result=check_graph(s,group,panel)
    original=pictures()
    result['cameras']=len(ANGLES)
    result['cue']=playback(s,panel)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(file),link=False) as (_,dst):
        dst.collections=['June and Felix · Rooms']
    s=bpy.context.scene
    group=dst.collections[0]
    s.collection.children.link(group)
    panel=bpy.data.objects['At home']
    bpy.context.view_layer.update()
    require(set(group.all_objects)==set(bpy.data.objects),'External dependencies')
    # A fresh append retains an unused source Library until the next load.
    # Save the new project, reopen it, then check for linked dependencies.
    with TemporaryDirectory() as scratch:
        again=str(Path(scratch)/'Second scene.blend')
        bpy.ops.wm.save_as_mainfile(filepath=again)
        bpy.ops.wm.open_mainfile(filepath=again,load_ui=False,use_scripts=False)
        s=bpy.context.scene
        group=bpy.data.collections['June and Felix · Rooms']
        panel=bpy.data.objects['At home']
        result['append']=check_graph(s,group,panel,original)
    require(result['drivers']==result['append']['drivers']+2,'Lost set drivers')
    result['append']['cue']=playback(s,panel)
    result['clearance']=clearance(group,panel)
    return result


if __name__=='__main__':
    file,report=sys.argv[sys.argv.index('--')+1:]
    result=check(Path(file).resolve())
    Path(report).write_text(json.dumps(result,indent=2)+'\n')
    print('Set checks',result,flush=True)
