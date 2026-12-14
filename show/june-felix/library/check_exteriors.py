"""Compare the two portable exteriors with the checked camera negative."""
from hashlib import sha256
import json
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from exteriors import EDITS, FRAMES, LENSES, VIEWS
from portable import check_paths


def signature(clip):
    """Compare every key, including step and linear interpolation."""
    h=sha256()
    n=0
    for curve in clip.fcurves:
        h.update(str((curve.data_path,curve.array_index,curve.extrapolation)).encode())
        keys=curve.keyframe_points
        pair=np.empty(2*len(keys),np.float32)
        keys.foreach_get('co',pair)
        mode=np.empty(len(keys),np.int32)
        keys.foreach_get('interpolation',mode)
        h.update(pair.tobytes())
        h.update(mode.tobytes())
        n+=len(keys)
    return h.hexdigest(),n


def exercise(scene,meta):
    """Keep all the dials live when a collection is appended into a new file."""
    data=bpy.data
    owners=[*data.lights,*data.node_groups,*(m.node_tree for m in data.materials if m.node_tree)]
    panel=data.objects[meta['panel']]
    settings={label:panel[label] for label in meta['controls']}
    tests=[]
    for owner in owners:
        anim=owner.animation_data
        if not anim:
            continue
        for f in anim.drivers:
            var,=f.driver.variables
            target=var.targets[0]
            if (target.id!=panel or f.driver.type not in ('AVERAGE','SCRIPTED')
                    or (f.driver.type=='SCRIPTED' and not f.driver.is_simple_expression)):
                raise ValueError('Lost a driver on '+owner.name)
            name=json.loads(target.data_path[1:-1])
            base=float(owner.path_resolve(f.data_path))
            tests.append((name,owner,f,base-settings[name]))
    if {x[0] for x in tests}!=set(settings) or len(tests)!=len(data.lights)+len(settings)-len(meta['lights']):
        raise ValueError('Missing controls in '+meta['name'])
    for level in ('min','max','default'):
        for name in settings:
            panel[name]=panel.id_properties_ui(name).as_dict()[level]
        panel.update_tag()
        bpy.context.view_layer.update()
        for name,owner,f,trim in tests:
            measured=owner.path_resolve(f.data_path)
            if (not f.is_valid or not f.driver.is_valid or not np.isfinite(measured)
                    or abs(measured-panel[name]-trim)>1.e-5):
                raise ValueError(f'{owner.name}: {name} expected {panel[name]+trim}, found {measured}')
    if any(panel[n]!=v for n,v in settings.items()):
        raise ValueError('A control did not return to the original value')
    return len(tests)


def images():
    active=[i for i in bpy.data.images if i.source=='FILE' and i.users]
    if not active or any(not i.packed_file for i in active):
        raise ValueError('The exterior relies on an external image')
    return len(active)


def examine(scene,meta):
    d=bpy.data
    name=meta['name']
    root=d.collections['June and Felix · '+name]
    if (not root.asset_data or min(root.preview_ensure().image_size)<100 or
            set(root.all_objects)!=set(scene.objects) or
            set(d.objects)!=set(scene.objects) or d.armatures or d.sounds or
            'Outside · A guide' not in d.texts or d.libraries):
        raise ValueError('Check the packed set in '+name)
    if len(meta['angles'])!=8 or len(d.cameras)!=10 or len(d.scenes)!=2:
        raise ValueError('Missing a camera in '+name)
    for shot,mark in zip(meta['angles'],LENSES[name]):
        title,frame,eye,aim,glass,iris=mark
        ob=d.objects[shot['camera']]
        focus=Vector(eye)+ob.data.dof.focus_distance*(ob.rotation_euler.to_matrix()@Vector((0.,0.,-1.)))
        if (ob['Frame']!=frame or (ob.location-Vector(eye)).length>.0001
                or (focus-Vector(aim)).length>.00025 or abs(ob.data.lens-glass)>.0001
                or abs(ob.data.dof.aperture_fstop-iris)>.00001):
            raise ValueError('Check focus and framing at '+title)
    for view,size in zip(VIEWS,((3840,2160),(2160,3840))):
        s=d.scenes[view]
        bpy.context.window.scene=s
        if (s.camera.name!=view or s.camera.data.clip_end!=32000. or
                s.animation_data.action.name!=view+' · Shutter' or
                s.camera.animation_data.action.name!=view+' · Blocking' or
                s.camera.data.animation_data.action.name!=view+' · Lens' or
                (s.render.resolution_x,s.render.resolution_y)!=size or s.render.fps!=30 or
                (s.frame_preview_start,s.frame_preview_end)!=EDITS[name] or
                not s.use_preview_range or not s.render.use_motion_blur or
                s.frame_start!=1 or s.frame_end!=FRAMES or
                len(s.timeline_markers)!=8 or s.world!=scene.world):
            raise ValueError('Check the '+view+' camera or shutter')
        for frame in (*EDITS[name],*[row['frame'] for row in meta['angles']]):
            s.frame_set(frame)
            if not (s.camera.data.lens>0 and s.camera.data.dof.focus_distance>0):
                raise ValueError('Missing camera key')
    bpy.context.window.scene=scene
    if name=='Harbour':
        if (len(d.collections['Traffic'].objects)!=32 or
                len(d.objects['Tide'].data.polygons)!=233280 or
                len(d.objects['Ferry'].modifiers)!=1 or
                d.objects['Sun on the waves'].parent!=d.objects['First light']):
            raise ValueError('Missing boats, traffic or water')
        for field,n in (('Density and optical depth',512),('Cloud turbulence',96)):
            if (d.images[field]['Slices']!=96 or d.images[field]['Period']!=n or
                    d.images[field].alpha_mode!='CHANNEL_PACKED'):
                raise ValueError('Cloud field lost its shape')
    else:
        if (sum(len(o.data.polygons) for o in scene.objects if o.name.startswith('Glass in '))!=168
                or len(d.objects['Shop glazing'].data.polygons)!=5
                or sum(o.name.startswith('Plane leaf ') for o in scene.objects)!=20):
            raise ValueError('Check leaves and windows')
        # The trunk and finer branches come in on separate material slots.
        wood=[m for m in d.objects['Plane trees'].data.materials if 'Plane bark' in m.name]
        if len(wood)!=2 or len(set(wood))!=1 or 'Peeling plates' not in wood[0].node_tree.nodes:
            raise ValueError('Check both bark surfaces')
        # At either end of the wet road the cross street is backed by a
        # row of houses. Check rays from both sides of the carriageway.
        scene.frame_set(1731)
        graph=bpy.context.evaluated_depsgraph_get()
        corner=d.collections['Around the corner'].objects
        houses=[o for o in corner if o.type=='MESH' and 'Curtain light' in o.data.attributes]
        if len(houses)!=14 or sum(o.name.startswith('Geraniums ') for o in corner)!=15:
            raise ValueError('Check the houses and gardens at the crossing')
        for facade in {ob.data for ob in houses}:
            clay=next(m for m in facade.materials if 'Fired clay' in m.name)
            node=clay.node_tree.nodes.get('Normal in wall coordinates')
            if not node or node.vector_type!='NORMAL' or node.convert_to!='OBJECT' or not node.outputs[0].is_linked:
                raise ValueError('The brick courses must turn with '+facade.name)
        for side in (-1,1):
            for y in (6.92,9.89,12.84):
                hit,at,_,_,wall,_=scene.ray_cast(graph,Vector((side*38.1,y,-6.1)),Vector((side,0.,0.)),distance=16.)
                if not hit or wall.name not in corner or not 46.<side*at[0]<51.:
                    raise ValueError('Open street end at '+str((side,y)))
    return exercise(scene,meta)


def check(file,original):
    d=bpy.data
    bpy.ops.wm.open_mainfile(filepath=str(file),load_ui=True,use_scripts=False)
    check_paths()
    meta=json.loads(file.with_suffix('.json').read_text())
    count=images()
    scene=bpy.context.scene
    drivers=examine(scene,meta)
    keys=0
    for action in d.actions:
        actual=signature(action)
        if not actual[1] or actual!=original.get(action.name):
            raise ValueError('Motion changed on '+action.name)
        keys+=actual[1]
    report=dict(frames=FRAMES,actions=len(d.actions),keys=keys,images=count,
                controls=len(meta['controls']),drivers=drivers,views=len(d.cameras),
                objects=len(d.objects),vertices=sum(len(m.vertices) for m in d.meshes))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    with d.libraries.load(str(file),link=False,assets_only=True) as (src,dst):
        dst.collections=['June and Felix · '+meta['name']]
    scene.collection.children.link(dst.collections[0])
    scene.frame_set(1731 if meta['name']=='Avenue' else 2643)
    if (any(lib.users_id for lib in d.libraries) or
            len(scene.objects)!=report['objects'] or
            images()!=count or exercise(scene,meta)!=drivers):
        raise ValueError('Could not append '+file.name+' into an empty scene')
    return report


def verify(source,folder):
    bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False,use_scripts=False)
    original={a.name:signature(a) for a in bpy.data.actions if not a.get('Actor')}
    report={}
    for name in EDITS:
        report[name]=check(folder/(name+'.blend'),original)
        print('Location',name,report[name],flush=True)
    (folder/'outside-check.json').write_text(json.dumps(report,indent=2)+'\n')


if __name__=='__main__':
    verify(*(Path(path).resolve() for path in sys.argv[sys.argv.index('--')+1:]))
