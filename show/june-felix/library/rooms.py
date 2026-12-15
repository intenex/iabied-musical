"""The furnished rooms, with working lights, dials and doors for new scenes."""
import json
from math import pi
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True

from portable import portable, restore_output
from props import control, drive, extra
from set_design import LIGHT_SCALE


FITTINGS=('Front door','Freezer','Casement','Switch','School bag','Hours','Minutes','Seconds',
          'Ochre chair','Walnut chair','Kettle')
SWITCHED=('Pendant bulb','Range hood','Under the cabinet','By the front door','Kitchen sconce',
          'Lamp by the settee','Table bounce','Returned practical',
          'Record sleeves','Parchment light','By the hooks')
WINDOWS=('Through the casement','Return window light','From the sofa','Past the lampshade')
MORNING=('First light','Catch on the door','East wall')
STAIRS=('Bedroom bounce','Bedroom sconce','Landing 1','Landing 2','Hall bounce')
VARIABLE=('Card bounce','Book light','Street return')
DOORS=('Freezer light','Threshold','Landing return')
LAMPS=SWITCHED+WINDOWS+MORNING+STAIRS+VARIABLE+DOORS
CLOCK=('Hours','Minutes','Seconds')


def bring_in(source):
    """Only the furniture and practicals. Studio lights can bring in the entire cast."""
    s=bpy.context.scene
    schedule=json.loads(source.with_suffix('.json').read_text())
    start={entry['id']:entry['start'] for entry in schedule['scenes']}
    with bpy.data.libraries.load(str(source.resolve()), link=False) as (src,dst):
        need=set(FITTINGS+LAMPS)-set(src.objects)
        if need:
            raise ValueError('Set missing '+str(need))
        dst.collections=['Apartment','City']
        dst.objects=list(FITTINGS+LAMPS)
        dst.worlds=['Outside']
    s.world=dst.worlds[0]
    root=bpy.data.collections.new('June and Felix · Rooms')
    s.collection.children.link(root)
    for col in dst.collections:
        root.children.link(col)
    groups=[]
    for title in ('Fittings','Working lights'):
        col=bpy.data.collections.new(title)
        root.children.link(col)
        groups.append(col)
    for ob in dst.objects:
        groups[int(ob.type=='LIGHT')].objects.link(ob)
    # Maple and the light-link receivers may refer to handheld props.
    # Unlink those as well so appending the set cannot bring them along.
    keep=set(root.all_objects)
    bpy.data.batch_remove(ids=[ob for ob in bpy.data.objects if ob not in keep])
    t=bpy.data.materials['Set · Timber · Maple'].node_tree
    t.animation_data_clear()
    t.nodes['Tumbler'].outputs[0].default_value=0.
    s.frame_set(start['03']+412)
    # Change the viewport flags on this snapshot of the collection.
    for ob in keep:
        ob.animation_data_clear()
        ob.hide_viewport=ob.hide_render=False
        if ob.type=='MESH':
            keys=ob.data.shape_keys
            if keys:
                keys.animation_data_clear()
                for k in list(keys.key_blocks)[1:]:
                    k.value=0.
    # No dialogue action, studio material or image outside the set should
    # survive the next file load, including actions with a fake user.
    for action in list(bpy.data.actions):
        action.use_fake_user=False
    bpy.data.orphans_purge(do_recursive=True)
    return root,start


def readings(starts):
    photos={}
    for label,scene,offset in [('lamp','03',412),('night','11',300),('sun','19',700),
                               ('cold','05',0),('landing','10',356)]:
        bpy.context.scene.frame_set(starts[scene]+offset)
        photos[label]={name:bpy.data.objects[name].data.energy for name in LAMPS}
    return photos


def ease(start,end,level):
    # Same travel as the door and fridge switches in kitchen.mm.
    return [(start+(end-start)*i/32.,level*(i/32.)**2*(3.-i/16.)) for i in range(33)]


def controls(panel):
    control(panel,'Lamps','Pendant, stove, table and other warm lamps',1.)
    control(panel,'Sky','Lift the sky and window light from night to daybreak')
    control(panel,'Sun','Direct morning sun through the open sky. Raise Sky first.')
    control(panel,'Front','Front door and light from the landing')
    control(panel,'Casement','Open the kitchen window')
    control(panel,'Freezer','Freezer door, light and spill. The front door can limit its travel.')
    control(panel,'Hour','Wall clock, hours since midnight',23.,0.,23.,integer=True)
    control(panel,'Minute','Minutes since the hour, including fractions',42.,0.,60.)
    control(panel,'Rate','Seconds on the dial per second at 30 fps. Set to zero to hold.',1.,0.,899.)


def moulding(name,blocks,tint,bevel):
    """Make a run of rebated stops or door gaskets. Dimensions in mm."""
    vertices=[]
    faces=[]
    for left,right,front,back,low,high in blocks:
        n=len(vertices)
        vertices.extend((x*.001,y*.001,z*.001) for z in (low,high)
                        for y in (front,back) for x in (left,right))
        for loop in [(0,2,3,1),(4,5,7,6),(0,1,5,4),(3,2,6,7),(2,0,4,6),(1,3,7,5)]:
            faces.append(tuple(n+i for i in loop))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    trim=bpy.data.objects.new(name,mesh)
    bpy.data.collections['Fittings'].objects.link(trim)
    paint=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    paint.data.foreach_set('color',np.tile((*tint,1.),len(vertices)).astype('f4'))
    mesh.color_attributes.active_color_index=mesh.color_attributes.render_color_index=0
    mesh.materials.append(bpy.data.materials['Set · Ceramic'])
    edge=trim.modifiers.new('Roundover','BEVEL')
    edge.width=bevel*.001
    edge.segments=4
    edge.harden_normals=True


def stops():
    # Prevent light leaking around the newly moving leaf without closing
    # off the landing. The lip sits just behind the latch-side edge.
    moulding('Door stop',[(2338,2356,247,297,0,1998),(2338,2356,1092,1142,0,1998),
                          (2338,2356,247,1142,1998,2058),
                          (2314,2345,241,266,0,2036),(2314,2345,1133,1157,0,2036),
                          (2314,2345,241,1157,2040,2074)],(.746,.612,.498),1.6)
    # The gasket has three narrow ridges and a broader ceramic shoulder.
    def seal(label,y,back,margin,tint,radius):
        x1,x2=1628+margin,2272-margin
        z1,z2=1318+margin,1845-margin
        inner_left,inner_right=1653-margin,2247+margin
        moulding(label,[(x1,inner_left,y,back,z1,z2),(inner_right,x2,y,back,z1,z2),
                        (inner_left,inner_right,y,back,z1,1340-margin),
                        (inner_left,inner_right,y,back,1816+margin,z2)],tint,radius)

    seal('Enamel surround',1674,1748,0,(.74,.654,.48),3.2)
    seal('Bellows',1656,1676,2,(.28,.26,.244),1.9)
    for n,y in enumerate((1654,1661,1668)):
        seal('Gasket '+str(n+1),y,y+4,1,(.423,.396,.34),1.6)


def millwork():
    """Fit the leaves for unrestricted staging, including both doors at once.

    The film uses its original, oversized overlapping edges in the reveal.
    On the reusable copy, allow clearance for the doormat, turn the three
    hinge barrels on their own centreline and seat the sash within the stops.
    """
    entry=bpy.data.objects['Front door']
    entry.location=(2.28,1.117,.014)
    entry.scale=(.938,1.,.977)
    for v in entry.data.vertices:
        x,y,z=v.co
        if x<.024 and y<.012 and any(-.002<z-base<.134 for base in (.211,1.037,1.830)):
            v.co=(x-.009,y+.003,z)
    entry.data.update()
    window=bpy.data.objects['Casement']
    window.location=(-1.018,2.328,.958)
    window.scale=(.892,1.,.977)
    for v in window.data.vertices:
        v.co.y-=.024
    window.data.update()
    # Move the freezer hinge forward to clear the right wall. Keep the
    # visible artwork rigid. Shorter door pockets and inner shelves now
    # nest behind the seal, even when both shelves are stocked.
    door=bpy.data.objects['Freezer']
    door.location.y=1.591
    for ob in (door,bpy.data.objects['Kitchen']):
        mesh=ob.data
        xyz=np.empty((len(mesh.vertices),3),dtype='f4')
        mesh.vertices.foreach_get('co',xyz.ravel())
        x,y,z=xyz.T
        if ob==door:
            mask=y>-.037
            y[mask]=-.037+.56*(y[mask]+.037)
            y+=.088
        else:
            mask=(x>1.607)&(x<2.292)&(z>1.304)&(z<1.868)&(y<1.870)&(y>1.64)
            y[mask]=1.870+.83*(y[mask]-1.870)
        mesh.vertices.foreach_set('co',xyz.ravel())
        mesh.update()
    stops()
    bpy.context.view_layer.update()

def fittings(panel):
    for name,label,index,closed,opened in (
          ('Front door','Front',2,-pi/2.,-pi/2.-1.75),('Freezer','Freezer',2,0.,.965),
          ('Casement','Casement',2,0.,1.07),('Switch','Lamps',0,.224,-.224)):
        part=bpy.data.objects[name]
        orientation=part.matrix_world.to_euler('XYZ')
        part.rotation_mode='XYZ'
        part.rotation_euler=orientation
        drive(panel,label,part,'rotation_euler',[(0.,closed),(1.,opened)],index)
    for name,period in zip(CLOCK,(43200.,3600.,60.),strict=True):
        hand=bpy.data.objects[name]
        hand.rotation_mode='XYZ'
        hand.rotation_euler=(0.,0.,-pi/2.)
        # Hands are built in the plane of the wall before the last quarter turn.
        terms='hour*3600+' if name=='Hours' else ''
        drive(panel,'Hour Minute Rate',hand,'rotation_euler',index=1,
              formula=f'({terms}minute*60+(frame-1)*rate/30)*{2.*pi/period:.13g}')


def electricity(panel,photos):
    lit,night,sun=(photos[key] for key in ('lamp','night','sun'))
    for name in LAMPS:
        light=bpy.data.objects[name].data
        light.animation_data_clear()
        if name in SWITCHED:
            drive(panel,'Lamps',light,'energy',[(0,0.),(1,lit[name])])
        elif name in WINDOWS:
            drive(panel,'Sky',light,'energy',[(0,night[name]),(1,sun[name])])
        elif name in MORNING:
            drive(panel,'Sky Sun',light,'energy',formula=f'sky*sun*{sun[name]:.9g}')
        elif name in STAIRS:
            light.energy=night[name]
        elif name in VARIABLE:
            # The bounce at the table and the city returns vary with the dimmer.
            # Use the measured ends of all three lighting cues.
            drive(panel,'Lamps Sky',light,'energy',
                  formula=f'({night[name]:.9g}+lamps*({lit[name]-night[name]:.9g}))*(1-sky)+sky*{sun[name]:.9g}')
        elif name=='Freezer light':
            drive(panel,'Freezer',light,'energy',ease(.012,.57,photos['cold'][name]))
        else:
            drive(panel,'Front',light,'energy',ease(.054,.563,photos['landing'][name]))

    def sun_control(pin):
        drive(panel,'Sky Sun',pin,formula='sky*sun')

    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        tree=mat.node_tree
        tree.animation_data_clear()
        nodes=tree.nodes
        if mat.name.startswith('Set · Practical · '):
            _,_,where,amount=mat.name.split(' · ')
            watts=float(amount)*LIGHT_SCALE
            pin=nodes['Principled BSDF'].inputs['Emission Strength']
            if where=='Flat':
                drive(panel,'Lamps',pin,keys=[(0.,0.),(1.,watts)])
            elif where=='Freezer':
                drive(panel,'Freezer',pin,keys=ease(.012,.11,watts))
            elif where=='Landing':
                pin.default_value=watts
            else:
                raise ValueError(mat.name)
        elif mat.name in ('Set · Sky','Set · Apartments','Set · Masonry'):
            drive(panel,'Sky',nodes['Daybreak'].inputs[0])
            sun_control(nodes['Direct sun'].inputs[0])
        elif mat.name=='Set · Window air':
            drive(panel,'Sky',nodes['Dawn'].outputs[0])
            sun_control(nodes['Sun'].outputs[0])
            drive(panel,'Lamps',nodes['Practical'].outputs[0])
        elif mat.name=='Set · Timber · Maple':
            nodes['Tumbler'].outputs[0].default_value=0.
            drive(panel,'Lamps',nodes['Pendant'].outputs[0])


def furnished(source):
    root,start=bring_in(source)
    photos=readings(start)
    panel=extra(root,'At home',(0.,0.,0.),.072)
    controls(panel)
    live=sweep(panel,bpy.data.collections['Fittings'])
    millwork()
    fittings(live)
    electricity(live,photos)
    bpy.data.orphans_purge(do_recursive=True)
    return root,panel


# Each lens has its own foreground, subject and focal plane. Cameras stay
# outside the Rooms collection when it travels to a new file.
ANGLES=(
    ('01 · Across the table',(-.889,-3.306,1.397),(-.057,.529,.957),33.,4.6),
    ('02 · At the stove',(-.296,.243,1.553),(1.127,1.824,1.256),42.,3.7),
    ('03 · By the window',(.526,.286,1.204),(-.713,2.188,1.285),51.,3.3),
    ('04 · On the landing',(3.428,.615,1.367),(.207,.694,1.145),38.,4.3),
    ('05 · Ada’s door',(-1.206,.918,1.359),(-4.044,.734,1.236),44.,4.),
    ('06 · The sitting room',(-1.511,-1.26,1.26),(.302,-3.746,1.003),29.,4.6),
    ('07 · The record player',(.528,-3.112,1.335),(-.336,-4.327,.849),46.,3.9),
    ('08 · Home',(-.73,.996,1.39),(2.19,.203,1.473),36.,4.),
    ('09 · Kitchen clock',(1.178,-1.106,1.806),(2.237,-.373,2.087),58.,3.4),
    ('10 · The kettle',(.609,1.022,1.262),(1.278,1.839,1.157),39.75,4.35),
    ('11 · In the frame',(.434,-3.69,.963),(-.164,-4.349,.815),50.8,3.15),
    ('12 · Behind the magnets',(.919,.455,1.508),(1.78,1.666,1.464),42.,4.9),
    ('13 · The blue hour',(-1.913,-2.981,1.139),(.53,-3.956,.981),36.,3.7),
)


def cameras(s,panel,live):
    from photography import optics
    s.name='At home'
    s.render.engine='CYCLES'
    s.render.fps=30
    s.render.resolution_x=3840
    s.render.resolution_y=2160
    s.render.resolution_percentage=100
    s.unit_settings.system='METRIC'
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    s.cycles.samples=128
    s.cycles.use_denoising=True
    s.cycles.use_adaptive_sampling=True
    s.cycles.max_bounces=14
    s.cycles.transmission_bounces=12
    s.render.use_motion_blur=True
    bpy.data.objects['Seconds'].cycles.motion_steps=3
    s.render.motion_blur_shutter=.42
    s.frame_start=1
    s.frame_end=1201
    s.render.filepath='//home/'
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGB'
    s.render.image_settings.color_depth='16'
    s.display.shading.color_type='VERTEX'
    s.display.shading.show_specular_highlight=False
    s.display.shading.show_cavity=False
    s.frame_set(1)
    views=bpy.data.collections.new('Angles')
    s.collection.children.link(views)
    for label,eye,point,lens,stop in ANGLES:
        glass=bpy.data.cameras.new(label)
        glass.display_size=.071
        glass.sensor_width=36
        glass.lens=lens
        glass.clip_start=.012
        glass.clip_end=150
        glass.dof.use_dof=True
        glass.dof.aperture_fstop=stop
        glass.dof.aperture_blades=9
        ob=bpy.data.objects.new(label,glass)
        views.objects.link(ob)
        ob.location=eye
        axis=Vector(point)-ob.location
        ob.rotation_euler=axis.to_track_quat('-Z','Y').to_euler()
        if label.startswith('11'):
            # Hold focus on the print, slightly to the left of centre.
            axis_to_photo=Vector((-.038,-4.337,.833))-ob.location
            glass.dof.focus_distance=axis_to_photo.dot(axis.normalized())
        else:
            glass.dof.focus_distance=axis.length
    s.camera=views.objects[0]
    angle,factor=optics(s)
    control(panel,'Bokeh','Extra defocus for the forced-perspective city lights',.51,0.,1.7)
    drive(panel,'Bokeh',angle)
    drive(live,'Sky Sun',factor,formula='1-.117*sun*sky')
    s.frame_set(1)
    bpy.context.view_layer.objects.active=panel
    panel.select_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            space=area.spaces.active
            if area.type=='PROPERTIES':
                space.context='OBJECT'
            if area.type=='VIEW_3D':
                space.overlay.show_overlays=False
                space.clip_start=.01
                space.clip_end=165
                space.shading.type='SOLID'
                space.shading.color_type='VERTEX'
                space.shading.show_cavity=False
                space.shading.show_specular_highlight=False
                space.region_3d.view_perspective='CAMERA'
                space.region_3d.view_camera_zoom=7.
    return views



def sweep(panel,group):
    """A removable lighting cue for the set. All controls start unkeyed."""
    # 6h 56 min in forty seconds. At 624x, the second hand still turns
    # less than half a revolution per frame, so it won't spin backwards.
    keys={'Rate':[(1,624.),(1201,624.)],
          'Lamps':[(1,1.),(445,1.),(446,0.),(1201,0.)],
          'Sky':[(1,0.),(749,0.),(1097,1.),(1201,1.)],
          'Sun':[(1,0.),(1019,0.),(1109,.134),(1201,1.)]}
    control(panel,'Sunrise','Use the lighting and clock on the timeline. Zero restores the manual settings.',
            0,0,1,integer=True)
    s=bpy.context.scene
    cue=extra(group,'Light cues',(0.,0.,0.),.021)
    live=extra(group,'Circuits',(0.,0.,0.),.017)
    for channel,samples in keys.items():
        for frame,value in samples:
            cue[channel]=value
            cue.keyframe_insert(data_path=f'["{channel}"]',frame=frame,group='Lighting')
    cue.animation_data.action.name='A night at home'
    # Leave the artist's values completely untouched when playing the cue.
    for channel in ('Lamps','Sky','Sun','Front','Casement','Freezer','Hour','Minute','Rate'):
        live[channel]=float(panel[channel])
        if channel=='Freezer':
            # The front door pushes the freezer back at the end of its
            # swing. The lamp contact and geometry share the effective angle.
            drive(panel,'Freezer Front',live,'["Freezer"]',
                  formula='min(freezer, .52+1.76*(1-front))')
            continue
        if channel not in keys:
            drive(panel,channel,live,f'["{channel}"]')
            continue
        d=drive(panel,channel+' Sunrise',live,f'["{channel}"]').driver
        choice=d.variables.new()
        choice.type='SINGLE_PROP'
        choice.name='automatic'
        choice.targets[0].id=cue
        choice.targets[0].data_path=f'["{channel}"]'
        d.type='SCRIPTED'
        d.expression='automatic if sunrise else '+channel.lower()
        if not d.is_simple_expression:
            raise ValueError('Lighting cue requires a simple driver')
    for frame,label in [(1,'Lamplight'),(601,'After midnight'),(929,'First blue'),(1201,'Morning')]:
        s.timeline_markers.new(label,frame=frame)
    s.frame_set(1)
    return live


def build(source):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    s=bpy.context.scene
    group,panel=furnished(source)
    live=bpy.data.objects['Circuits']
    views=cameras(s,panel,live)
    group['Controller']=panel.name
    group.asset_mark()
    asset=group.asset_data
    asset.description='Furnished apartment with a city view, dimmers, opening doors and a working clock.'
    for tag in ('June and Felix','Interior','Lighting','Kitchen','City','Apartment'):
        asset.tags.new(tag)
    return s,group,panel,views



# The switches stay live, independently of the time of day.
PLATES=(('lamplight','Lamplight',1),('night','After midnight',601),('morning','Morning',1201))
OPENINGS={'04':{'Front':.84},'12':{'Freezer':.954}}
SIZE=(1920,1080)
SAMPLES=96


def catalogue(group,views):
    from prop_studio import details
    records=[]
    for cam in views.objects:
        short,title=cam.name.split(' · ',1)
        door=OPENINGS.get(short,{})
        images=[dict(frame=frame,image=f'rooms/{short}-{key}.png',key=key,light=light)
                for key,light,frame in PLATES]
        records.append(dict(id=short,title=title,camera=cam.name,lens=cam.data.lens,
                            focus=cam.data.dof.focus_distance,fstop=cam.data.dof.aperture_fstop,
                            set=door,images=images))
    return dict(angles=records,width=SIZE[0],height=SIZE[1],samples=SAMPLES,
                controls=details(group),asset=group.name)


def save(source,folder):
    """Render a preview from the actual room for the Asset Browser."""
    s,group,panel,views=build(source)
    s.render.resolution_percentage=20
    s.cycles.samples=24
    preview=folder/'home.png'
    s.render.filepath=str(preview)
    bpy.ops.render.render(write_still=True,scene=s.name)
    with bpy.context.temp_override(id=group):
        if 'FINISHED' not in bpy.ops.ed.lib_id_load_custom_preview(filepath=str(preview)):
            raise ValueError('Cannot attach the room preview')
    s.render.resolution_percentage=100
    restore_output(s,'//home/')
    portable('Rooms.blend')
    s.cycles.samples=128
    bpy.context.view_layer.objects.active=panel
    panel.select_set(True)
    s.frame_set(1)
    note=bpy.data.texts.new('At home')
    note.write((HERE/'ROOMS.md').read_text())
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Rooms.blend'),compress=True,relative_remap=False)
    data=catalogue(group,views)
    (folder/'Rooms.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')


if __name__=='__main__':
    source,folder=sys.argv[sys.argv.index('--')+1:]
    save(Path(source).resolve(),Path(folder).resolve())
