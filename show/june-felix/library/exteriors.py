"""Two working exterior sets from the checked June and Felix street.

Each set keeps its part of the original shoot, including animated lenses
in both orientations. No renderer, scripts or external art are needed
when opening or appending the finished Blender files.
"""
from pathlib import Path
import json
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from crossing import crossroads
from portable import portable, restore_output
from props import control, drive
from repertory import preview

# Film coordinates are in millimetres, Y up. Here we stay in the
# exported space, metres with Z up. Frame numbers start at one.
FRAMES=3143
VIEWS=('Landscape','Portrait')
EDITS={'Avenue':(1,2003),'Harbour':(2110,3143)}
LIGHTS={
    'Sunlight':('First light','Along the avenue','Brick in the sun'),
    'Counter':('At the counter','Sign and door','Under the awning','Reflected shopfront'),
    'Branches':('At the boughs','Light on the avenue'),
    'Shopfront':('The opposite row','Light behind the blind','Across the street','Market light'),
    'Library':('Spines','Library sill','Morning at the desk','Glint on the leaves','Sun on the spines'),
    'Kitchen':('Cool ceiling','Above the settee','Firelight in the bay','Over the rug','Off the ceiling',
               'Off the door','From the courtyard'),
    'Pavement':('High cloud','Sun through the trees','Towards the river','From the river'),
    'Glint':('Sun on the waves',),
    'Steel':('Open sky',)
}
LAMPS={'Avenue':('Sunlight','Counter','Branches','Shopfront','Library','Kitchen','Pavement'),
       'Harbour':('Sunlight','Glint','Steel')}
FURNITURE=('Freezer','Front door','Walnut chair','Ochre chair','Hours','Minutes','Seconds','Kettle',
           'Coral mug','Teal mug','Plate','Switch','Laptop - closed','Letter - offer')
SETS={'Harbour':('Harbour','Boats and birds','Traffic','Weather'),
      'Avenue':('The block','Plane trees and leaves','Apartment','Windows and fittings')}


def child(group,title):
    c=bpy.data.collections.new(title)
    group.children.link(c)
    return c


def load(scene,source,name):
    street=name=='Avenue'
    lamps=[n for label in LAMPS[name] for n in LIGHTS[label]
           if n not in ('Towards the river','From the river') and (street or n not in ('Along the avenue','Brick in the sun'))]
    with bpy.data.libraries.load(str(source),link=False) as (src,dst):
        dst.worlds=['Outside']
        dst.actions=[v+' · Shutter' for v in VIEWS]
        dst.collections=list(SETS[name])
        dst.objects=lamps+list(VIEWS)+(list(FURNITURE) if street else [])
    scene.world=dst.worlds[0]
    root=child(scene.collection,'June and Felix · '+name)
    for c in dst.collections:
        root.children.link(c)
    lighting=child(root,'Working lights')
    props=child(root,'At breakfast') if street else None
    cameras=child(root,'Film cameras')
    for ob in dst.objects:
        if not ob:
            raise ValueError('Incomplete exterior')
        group=cameras if ob.type=='CAMERA' else lighting if ob.type=='LIGHT' else props
        group.objects.link(ob)
    # Light linking can pull in cast meshes or the other half of the city.
    # Remove every dependency outside the actual shot before packing.
    keep=set(root.all_objects)
    bpy.data.batch_remove(ids=[ob for ob in bpy.data.objects if ob not in keep])
    for clip in bpy.data.actions:
        clip.use_fake_user=clip in dst.actions
    bpy.data.orphans_purge(do_recursive=True)
    if street:
        bpy.data.objects['Along the avenue'].light_linking.blocker_collection=None
        bpy.data.objects['First light'].light_linking.receiver_collection=None
        crossroads(child(root,'Around the corner'))
        bpy.data.orphans_purge(do_recursive=True)
    return root


def scale_output(panel,label,socket,clamp):
    """Preserve all uses of a signal, including the second use in reflections."""
    tree=socket.id_data
    pins=[link.to_socket for link in socket.links]
    if not pins:
        raise ValueError('Unconnected control '+label)
    node=tree.nodes.new('ShaderNodeMath')
    node.operation='MULTIPLY'
    node.use_clamp=clamp
    node.name=node.label=label
    node.location=socket.node.location+Vector((208.,-114.))
    tree.links.new(socket,node.inputs[0])
    for pin in pins:
        tree.links.new(node.outputs[0],pin)
    drive(panel,label,node.inputs[1])


def wind(panel,name,label):
    graph=bpy.data.objects[name].modifiers[0].node_group
    pin=next(n for n in graph.nodes if n.type=='SET_POSITION').inputs['Offset']
    old=pin.links[0].from_socket
    op=graph.nodes.new('ShaderNodeVectorMath')
    op.name=op.label=label
    op.operation='SCALE'
    op.location=pin.node.location+Vector((-216.,-238.))
    graph.links.new(old,op.inputs[0])
    graph.links.new(op.outputs['Vector'],pin)
    drive(panel,label,op.inputs['Scale'])


def controls(root,name):
    port=name=='Harbour'
    panel=bpy.data.objects.new('Over the river' if port else 'At the bakery',None)
    root.objects.link(panel)
    panel.location=(0.,71.,30.) if port else (-1.,4.2,-7.2)
    panel.empty_display_size=.17
    panel.show_name=True
    panel.show_in_front=True
    for channel in LAMPS[name]:
        control(panel,channel,channel+' light in stops',0.,-4.,3.)
        for lamp in LIGHTS[channel]:
            data=bpy.data.objects.get(lamp)
            if not data:
                if port and lamp in ('Along the avenue','Brick in the sun'):
                    continue
                raise ValueError('Missing light '+lamp)
            drive(panel,channel,data.data,'exposure',formula=channel.lower()+'+'+str(data.data.exposure))
    control(panel,'Wind','Bend and flutter of the trees',1.,0.,1.75)
    wind(panel,'Embankment' if port else 'Plane trees','Wind')
    if port:
        control(panel,'Swell','Height of long waves about mean water level',1.,0.,1.5)
        wind(panel,'Tide','Swell')
        control(panel,'Clouds','Water vapour in the moving cumulus layer',1.,0.,2.)
        clouds=bpy.data.materials['Morning · Volumetric clouds'].node_tree
        opacity=next(n for n in clouds.nodes if n.label=='Extinction per metre')
        scale_output(panel,'Clouds',opacity.outputs[0],False)
        control(panel,'Mist','Atmospheric falloff over the quays',1.,0.,1.53)
        haze=bpy.data.node_groups['Morning · River haze']
        mix=next(n for n in haze.nodes if n.type=='MIX_SHADER')
        scale_output(panel,'Mist',mix.inputs[0].links[0].from_socket,True)
        control(panel,'Foam','Aeration of the bow and propeller wash',1.,0.,1.6)
        tide=bpy.data.materials['Morning · Tide'].node_tree
        foam=next(n for n in tide.nodes if n.label=='Foam')
        scale_output(panel,'Foam',foam.inputs[0].links[0].from_socket,True)
    else:
        control(panel,'Rain','Standing water and the darkened surface beneath it',1.,0.,1.31)
        road=bpy.data.materials['Morning · Wet asphalt'].node_tree
        wet=next(n for n in road.nodes if n.label=='Puddles at the kerb')
        scale_output(panel,'Rain',wet.outputs[0],True)
    root['Controls']=panel.name
    return panel


# Eight additional lenses on each half of the location. Each mark pairs a
# shooting frame with a physical camera position and measured focus target.
LENSES={
    'Avenue':(
        ('The upstairs window',1113,(-.78,5.657,1.08),(-.766,1.61,1.404),51.95,4.94),
        ('The bookshelf',1570,(-.6094,4.4845,-1.5101),(-.72,.37,-2.281),49.45,5.43),
        ('At the bakery window',1511,(-4.71,5.56,-8.19),(-3.99,2.26,-8.317),48.4,4.11),
        ('The basket',1601,(-3.32,4.6,-8.47),(-2.043,3.62,-8.53),46.,3.5),
        ('On the way to school',1840,(3.5,6.3,-7.85),(-5.15,3.41,-8.31),34.,5.7),
        ('The crossing',1731,(4.314,4.519,-8.074),(-2.066,4.787,-8.477),36.4,4.51),
        ('Red brick',1889,(-3.472,9.1,-5.41),(1.72,2.1,.046),33.,7.),
        ('The bay',1820,(-.963,12.926,.142),(-.638,2.737,-.305),26.16,6.12)),
    'Harbour':(
        ('Along the water',2635,(10.,128.,-9.3),(-96.,337.,18.),39.,6.3),
        ('The first crossing',2632,(-79.,197.,1.9),(-54.,234.,-9.),39.,5.6),
        ('Over the bridge',2440,(86.,104.,24.),(-36.,353.,33.),33.,8.),
        ('Clock tower',2790,(-9.03,282.,19.24),(-61.6,358.,22.18),45.,7.8),
        ('River bus',2300,(54.,164.,-9.6),(17.,230.,-6.9),51.,7.),
        ('Mooring lines',2628,(-358.8,292.,-4.6),(-286.,333.6,-7.15),47.3,5.6),
        ('The wharves',2900,(-193.,130.,-6.7),(-293.,332.,20.),26.,9.),
        ('First light',3143,(10.218,50.83,30.91),(-50.,300.,63.9),26.18,9.72))
}


def lenses(root,name):
    group=child(root,'Angles')
    listing=[]
    for i,(title,frame,eye,look,glass,iris) in enumerate(LENSES[name],1):
        label=f'{i:02d} · {title}'
        cam=bpy.data.cameras.new(label)
        cam.clip_start=.026
        cam.clip_end=32000.
        cam.sensor_fit='HORIZONTAL'
        cam.lens=glass
        cam.dof.use_dof=True
        cam.dof.aperture_fstop=iris
        cam.dof.aperture_blades=9
        cam.display_size=.12 if name=='Avenue' else .7
        body=bpy.data.objects.new(label,cam)
        group.objects.link(body)
        body.location=eye
        delta=Vector(look)-body.location
        cam.dof.focus_distance=delta.length
        body.rotation_euler=delta.to_track_quat('-Z','Y').to_euler()
        body['Frame']=frame
        listing.append(dict(title=title,camera=label,frame=frame,lens=glass,
                            focus=round(delta.length,4),fstop=iris))
    return listing


def view(scene,orientation,name,marks):
    scene.name=orientation
    scene.camera=bpy.data.objects[orientation]
    scene.render.resolution_x,scene.render.resolution_y=(
        (3840,2160) if orientation==VIEWS[0] else (2160,3840))
    scene.render.resolution_percentage=100
    restore_output(scene,'//preview/'+name.lower()+'/'+orientation.lower()+'/')
    scene.frame_start,scene.frame_end=1,FRAMES
    scene.use_preview_range=True
    scene.frame_preview_end=EDITS[name][1]
    scene.frame_preview_start=EDITS[name][0]
    scene.render.use_motion_blur=True
    data=scene.animation_data_create()
    clip=bpy.data.actions[orientation+' · Shutter']
    data.action=clip
    data.action_slot=clip.slots[0]
    clip.use_fake_user=False
    for item in marks:
        scene.timeline_markers.new(item['title'],frame=item['frame'])
    scene.frame_set(1820 if name=='Avenue' else 2643)


def make(source,dest,name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    root=load(scene,source,name)
    panel=controls(root,name)
    marks=lenses(root,name)
    root.asset_mark()
    preview(root,HERE.parent/'review'/(name.lower()+'.jpg'))
    root.asset_data.description=('The block with the bakery, apartment, desk, crossings and trees'
                                 if name=='Avenue' else
                                 'The river at first light with the tide, ferry, swifts, bridge and clouds')
    for tag in ('June and Felix','Exterior','Location',name):
        root.asset_data.tags.new(tag)
    scene.render.engine='CYCLES'
    scene.render.fps=30
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.display.shading.color_type='VERTEX'
    scene.display.shading.show_specular_highlight=False
    scene.cycles.max_bounces=14
    scene.cycles.transmission_bounces=12
    scene.cycles.volume_preview_step_rate=3.
    scene.cycles.samples=96
    scene.cycles.use_denoising=True
    scene.cycles.use_adaptive_sampling=True
    vertical=scene.copy()
    vertical.use_fake_user=True
    for s,orientation in zip((scene,vertical),VIEWS):
        bpy.context.window.scene=s
        view(s,orientation,name,marks)
        bpy.context.evaluated_depsgraph_get()
    bpy.context.window.scene=scene
    bpy.context.view_layer.objects.active=panel
    panel.select_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.overlay.show_overlays=False
                space.shading.color_type='VERTEX'
                space.shading.show_specular_highlight=False
                space.clip_end=32000.
                space.region_3d.view_perspective='CAMERA'
    note=bpy.data.texts.new('Outside · A guide')
    note.write((HERE/'OUTSIDE.md').read_text())
    dest.mkdir(exist_ok=True,parents=True)
    meta=dict(name=name,views=VIEWS,range=EDITS[name],angles=marks,panel=panel.name,
              lights=list(LAMPS[name]),controls=list(panel.keys()))
    file=dest/(name+'.blend')
    portable(file.name)
    file.with_suffix('.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(file),compress=True,relative_remap=False):
        raise ValueError('Could not save '+name)


if __name__=='__main__':
    source,folder,edition=sys.argv[sys.argv.index('--')+1:]
    make(Path(source).resolve(),Path(folder).resolve(),edition)
