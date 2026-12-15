"""Reusable pieces from the apartment, at their working scale in metres.

Append the actual meshes and packed materials. Remove the performance and
make the controls local to the individual asset. A prop never needs the
apartment, the sound strips or an external driver script to play.
"""

from pathlib import Path
from typing import NamedTuple

import bpy
from mathutils import Matrix, Vector
import numpy as np


class Piece(NamedTuple):
    name: str
    title: str
    group: str
    angle: float
    elevation: float
    description: str


PIECES=(
    Piece('Box from the office','Office box','Belongings',-31,26,
          'Packed cardboard box with a folded jumper, a succulent, pencils and a cut-out handle.'),
    Piece('Letter - offer','Offer letter','Belongings',-17,17,
          'The printed offer faces the reader. A faint watermark is visible on the reverse.'),
    Piece('Letter - title','Overture','Belongings',174,9,
          'Reveal the last clause and the title separately, then dissolve to the unprinted back.'),
    Piece('Letter - back','Reverse of the offer','Belongings',161,16,
          'The reverse side of the letter carried through the prologue.'),
    Piece('School bag','School bag','Belongings',-38,17,
          'Ada’s school bag with its straps, buckle and front pocket.'),
    Piece('Tumbler','Ice water','Drinks',19,16,
          'Tapered glass, moving meniscus, surface condensation and a floating ice cube.'),
    Piece('Kettle','Whistling kettle','Drinks',-24,22,
          'Enamel kettle with a sprung cap that lifts clear of the spout.'),
    Piece('Teal mug','Teal mug','Drinks',-26,37,
          'Raise the tea level and scrub through the 72 surface ripples of the pour.'),
    Piece('Coral mug','Coral mug','Drinks',24,30,
          'Felix’s glazed mug. Its handle faces left when seen from the front.'),
    Piece('Spoon','Teaspoon','Drinks',36,61,
          'A polished spoon with a portion of ice cream that recedes into the bowl.'),
    Piece('Ice cream','Vanilla','Table',-11,19,
          'Printed tub with a rolled rim, vanilla seeds and separate scoop, gloss and thaw controls.'),
    Piece('Sandwich','Sandwich','Table',-119,30,
          'Two layers of toast, sliced tomato and leaves. Press the bread or take the second bite.'),
    Piece('Plate','Breakfast plate','Table',14,40,
          'Small plate with a raised lip. The base is at the placement point.'),
    Piece('Laptop - open','Laptop','Table',-23,24,
          'The computer opens on a rigid hinge. The keys, ports, trackpad and mail artwork travel with it.'),
    Piece('Phone - message','Phone','Table',-163,63,
          'Select a message, the news or a reply on the same handset. Adjust the brightness independently.'),
    Piece('Dining table','Maple table','Kitchen',31,26,
          'Strip-built maple top, bevelled edges, apron and four legs.'),
    Piece('Walnut chair','Walnut chair','Kitchen',-32,21,
          'June’s chair with a curved back and turned spindles.'),
    Piece('Ochre chair','Ochre chair','Kitchen',31,21,
          'Felix’s chair in a lighter wood.'),
    Piece('Pendant','Pendant','Kitchen',-22,7,
          'Ceiling pendant with an adjustable bulb. Place by its top fitting.'),
    Piece('Swift 1','Swift','Kitchen',-32,31,
          'A single swift with a looping wingbeat. The origin follows the body in flight.'),
    Piece('Settee and throw','Settee and throw','Sitting room',-67,24,
          'The settee, its loose cushions and the folded throw.'),
    Piece('Sofa table','Side table','Sitting room',-47,27,
          'Side table with the props on its top.'),
    Piece('Reading lamp','Reading lamp','Sitting room',-39,16,
          'Floor lamp and shade. Its emitters share a dimmer.'),
    Piece('Record player and cabinet','Record cabinet','Sitting room',163,21,
          'Low cabinet, turntable, framed photograph and records.'),
    Piece('Ficus','Ficus','Sitting room',141,18,
          'Potted tree from the return window of the sitting room.'),
)
SOURCES=[piece.name for piece in PIECES]+['Ice','Laptop - closed','Phone - news','Phone - reply']


def points(mesh):
    p=np.empty((len(mesh.vertices),3),dtype='f4')
    mesh.vertices.foreach_get('co',p.ravel())
    return p


def reset(ob):
    ob.animation_data_clear()
    ob.parent=None
    ob.hide_render=ob.hide_viewport=False
    ob.rotation_mode='XYZ'
    ob.matrix_world=Matrix.Identity(4)
    keys=ob.data.shape_keys
    if keys:
        keys.animation_data_clear()
        for block in list(keys.key_blocks)[1:]:
            block.value=0.


def load(file):
    with bpy.data.libraries.load(str(Path(file).resolve()),link=False) as (src,dst):
        missing=set(SOURCES)-set(src.objects)
        if missing:
            raise ValueError(f'Missing set pieces: {sorted(missing)}')
        dst.objects=SOURCES[:]
    objects={ob.name:ob for ob in dst.objects}
    for ob in dst.objects:
        reset(ob)
    for m in bpy.data.materials:
        if m.use_nodes:
            m.node_tree.animation_data_clear()
    return objects


def drive(owner,label,subject,channel='default_value',keys=None,index=-1,*,formula=None):
    """Map one custom property to an editable, piecewise linear F-curve."""
    curve=subject.driver_add(channel,index)
    while curve.modifiers:
        curve.modifiers.remove(curve.modifiers[0])
    driver=curve.driver
    driver.type='SCRIPTED' if formula else 'AVERAGE'
    for name in label.split():
        var=driver.variables.new()
        var.name=name.lower()
        var.type='SINGLE_PROP'
        var.targets[0].id=owner
        var.targets[0].data_path='["'+name+'"]'
    if formula:
        driver.expression=formula
        if not driver.is_simple_expression:
            raise ValueError('Expected a native driver')
    if keys:
        curve.extrapolation='CONSTANT'
        for x,y in keys:
            knot=curve.keyframe_points.insert(x,y,options={'FAST'})
            knot.interpolation='LINEAR'
        curve.update()
    return curve


def control(root,label,description,default=0.,lo=0.,hi=1.,*,integer=False):
    number=int if integer else float
    root[label]=number(default)
    root.id_properties_ui(label).update(
        min=number(lo),max=number(hi),default=number(default),description=description)
    root.property_overridable_library_set('["'+label+'"]',True)


def poses(root,ob,label,description,order,start=1,stop=None):
    blocks=ob.data.shape_keys.key_blocks
    last=len(order)+start-1
    control(root,label,description,start-1,start-1,stop if stop is not None else last)
    for k,name in enumerate(order,start):
        drive(root,label,blocks[name],'value',[(k-1.,0.),(float(k),1.),(k+1.,0.)])


def extra(group,name,at,radius=.02):
    ob=bpy.data.objects.new(name,None)
    ob.empty_display_size=radius
    ob.location=at
    group.objects.link(ob)
    return ob


def water(root,glass,group,objects):
    ice=objects['Ice']
    group.objects.link(ice)
    ice.parent=root
    ice.rotation_mode='XYZ'
    ice.rotation_euler.x=-.186
    blocks=glass.data.shape_keys.key_blocks
    nodes=ice.active_material.node_tree.nodes
    for axis,label,a,b,offset in (
        (0,'Door','towards door','towards hall',.00322),
        (1,'Window','towards window','away from window',.00268),
    ):
        control(root,label,'Tilt the water and let the ice drift towards the '+label.lower()+'.',0,-1,1)
        drive(root,label,blocks[a],'value',[(-1.,0.),(0.,0.),(1.,1.)])
        drive(root,label,blocks[b],'value',[(-1.,1.),(0.,0.),(1.,0.)])
        drive(root,label,nodes[label].outputs[0])
        drive(root,label,ice,'location',[(-1.,offset-.00486),(1.,offset+.00486)],axis)
    control(root,'Ice','Set the size of the cube and the amount of dew on the glass.',1.)
    for i in range(3):
        drive(root,'Ice',ice,'scale',[(0.,.001),(1.,1.)],i)
    # Keep the cube at the tilted waterline even if the artist dials
    # in both components at once. Keep roll and twist on separate axes.
    drive(root,'Ice Door Window',ice,'location',index=2,
          formula='.0784-.01139*ice+((.00322+.00486*door)*door+(.00268+.00486*window)*window)/6')
    drive(root,'Door',ice,'rotation_euler',[(-1.,-.019),(1.,-.523)],1)
    drive(root,'Door Window',ice,'rotation_euler',index=2,formula='.447+.378*(door-window)')
    for key in ('hide_viewport','hide_render'):
        drive(root,'Ice',ice,key,formula='ice<=.0001')
    crystal=glass.material_slots['Set · Crystal'].material.node_tree
    drive(root,'Ice',crystal.nodes['Chill'].outputs[0],keys=[(k/24.,(k/24.)**(1/.56)) for k in range(25)])
    control(root,'Reflection','Set the warm reflection from the pendant.',1.)
    drive(root,'Reflection',crystal.nodes['Pendant'].outputs[0])


def laptop(root,deck,group,objects):
    # Select the lid by comparing the film's two versions. Only the
    # vertices that cross the hinge move. This also selects the display
    # and the small fittings on both faces of the lid.
    start=points(deck.data)
    end=points(objects['Laptop - closed'].data)
    joint=Vector((0,.108,.021))
    movable=np.linalg.norm(start-end,axis=1)>.00001
    if not np.any(movable) or not np.any(~movable):
        raise ValueError('Cannot identify the screen')
    rot=np.array(Matrix.Rotation(1.92,3,'X'))
    if np.max(abs((start[movable]-joint[:])@rot.T+joint[:]-end[movable]))>.000001:
        raise ValueError('The laptop hinge is off the axle')
    hinge=extra(group,'Display hinge',deck.location+joint,.006)
    hinge.parent=root
    hinge.hide_select=True
    link=deck.vertex_groups.new(name='Lid')
    link.add(np.flatnonzero(movable).tolist(),1.,'REPLACE')
    pivot=deck.modifiers.new('Screen hinge','HOOK')
    pivot.object=hinge
    pivot.vertex_group=link.name
    pivot.falloff_type='NONE'
    pivot.center=joint
    pivot.matrix_inverse=Matrix.Translation(-joint)
    control(root,'Open','Rotate the display from shut to the reading position.',1.)
    drive(root,'Open',hinge,'rotation_euler',[(0.,1.92),(1.,0.)],0)
    light=deck.material_slots['Set · Display · Mail'].material.node_tree.nodes['Principled BSDF']
    control(root,'Display','Screen brightness.',.84,0.,2.)
    drive(root,'Display',light.inputs['Emission Strength'])


def phone(root,ob,objects):
    from fields import Graph
    g=Graph(ob.material_slots['Set · Display · Chat'].material.node_tree)
    shader=g.tree.nodes['Principled BSDF']
    screen=shader.inputs['Base Color'].links[0].from_socket
    control(root,'Page','0 shows the message, 1 the news feed, 2 the reply.',0,0,2,integer=True)
    for index,label,title in [(1,'news','Feed'),(2,'reply','Reply')]:
        other=objects['Phone - '+label]
        if not np.array_equal(points(ob.data),points(other.data)):
            raise ValueError('Expected three screens on a common handset')
        tree=other.material_slots['Set · Display · '+title].material.node_tree
        image=next(n.image for n in tree.nodes if n.type=='TEX_IMAGE')
        picture=g.node('ShaderNodeTexImage',title=title,image=image,extension='EXTEND')
        screen=g.mix(0.,screen,picture.outputs['Color'],'Show '+title)
        drive(root,'Page',screen.node.inputs[0],keys=[(index-1,0.),(index,1.)])
    for name in ('Base Color','Emission Color'):
        g.link(screen,shader.inputs[name])
    control(root,'Display','Screen brightness.',.95,0.,2.)
    drive(root,'Display',shader.inputs['Emission Strength'])
    g.arrange(g.tree.nodes['Material Output'])


def dimmer(root,ob):
    control(root,'Bulb','Switch on or dim the filament and its reflected glow.',1.,0.,1.5)
    for slot in ob.material_slots:
        if not slot.name.startswith('Set · Practical · '):
            continue
        # The two fixtures have an emitter of the same wattage. Give
        # each its own copy so appending one never pulls in the other.
        power=float(slot.name.split(' · ')[-1])*(2.**-1.14)
        slot.material=slot.material.copy()
        slot.material.name=ob.name+' · Bulb · '+str(round(power,3))
        lamp=slot.material.node_tree.nodes['Principled BSDF']
        drive(root,'Bulb',lamp.inputs['Emission Strength'],keys=[(0.,0.),(1.5,power*1.5)])


def animate(root,ob,group,objects):
    keys=ob.data.shape_keys
    def shape(name,label,text,start=0.):
        control(root,label,text,start)
        drive(root,label,keys.key_blocks[name],'value')
    if ob.name=='Tumbler':
        water(root,ob,group,objects)
    elif ob.name=='Laptop - open':
        laptop(root,ob,group,objects)
    elif ob.name=='Phone - message':
        phone(root,ob,objects)
    elif ob.name in ('Pendant','Reading lamp'):
        dimmer(root,ob)
    elif ob.name=='Teal mug':
        shape('full','Fill','Raise the surface of the tea.',.86)
        poses(root,ob,'Ripple','Set the ripple frame. Minus one gives a still surface.',
              ['ripple '+str(i) for i in range(72)],start=0)
    elif ob.name=='Sandwich':
        shape('bite','Bite','Take the second bite from the exposed corner.')
        shape('press','Press','Compress the upper slice under the fingers.')
    elif ob.name=='Kettle':
        poses(root,ob,'Cap','Open the whistle along its hinge.',['crack','half','raised','open'])
    elif ob.name=='Swift 1':
        poses(root,ob,'Flight','One wingbeat, starting and ending in the same pose.',
              [str(k) for k in range(1,16)],stop=16)
    elif ob.name=='Box from the office':
        shape('press','Press','Compress the folded fabric.')
    elif ob.name in ('Spoon','Ice cream'):
        slot=ob.material_slots['Set · Vanilla']
        if ob.name=='Ice cream':
            control(root,'Scoop','Scrape a furrow in the surface.')
            shape('thaw','Thaw','Lower the remaining ice cream as it melts.')
            drive(root,'Scoop Thaw',keys.key_blocks['scoop'],'value',formula='scoop*(1-thaw)')
        else:
            slot.material=slot.material.copy()
            slot.material.name='Set · Spoonful'
            # Copying after the carton has been built may also copy its
            # material driver. The two pieces must travel independently.
            slot.material.node_tree.animation_data_clear()
            shape('empty','Empty','Retract the portion into the bowl.')
        control(root,'Softening','Increase the sheen as the ice cream softens.')
        drive(root,'Softening',slot.material.node_tree.nodes['Softening'].outputs[0])
    elif ob.name.startswith('Letter -'):
        # Match the film shape key, including the bend beyond a full curl
        # and the brief spring through flat as the page hits the table.
        bend=keys.key_blocks['curl']
        control(root,'Curl','One unit bends the free edge by 32 mm. Negative values reverse the bend.',
                .76 if ob.name=='Letter - back' else 0.,bend.slider_min,bend.slider_max)
        drive(root,'Curl',bend,'value')
        if ob.name=='Letter - title':
            art=ob.material_slots['Set · Print · Overture'].material.node_tree
            for key in ('Clause','Subtitle'):
                control(root,key,'Bring up the '+key.lower()+'.',1.)
                drive(root,key,art.nodes[key].inputs[1],keys=[(0.,1.),(1.,0.)])
            control(root,'Cover','Dissolve the title to the back of the sheet.')
            drive(root,'Cover',art.nodes['Cover'].inputs[0])
    elif ob.name=='Dining table':
        # No permanent link from the empty table to a particular drink.
        # Retain the light graph so an artist can choose a glass later.
        tree=ob.material_slots['Set · Timber · Maple'].material.node_tree
        tree.nodes['Glass above the maple'].object=None
        tree.nodes['Tumbler'].outputs[0].default_value=0.
        tree.nodes['Pendant'].outputs[0].default_value=1.


def prepare(piece,objects):
    ob=objects[piece.name]
    mesh=ob.data
    p=points(mesh)
    lo=p.min(0)
    hi=p.max(0)
    size=hi-lo
    anchor=.5*(lo+hi)
    anchor[2]=lo[2]
    if piece.name in ('Tumbler','Teal mug','Coral mug','Kettle','Laptop - open','Dining table'):
        anchor[:2]=0.
    if piece.name=='Pendant':
        anchor[2]=hi[2]
    if piece.name=='Swift 1':
        anchor[:]=0.
    if piece.name.startswith('Letter -'):
        anchor[:]=0.
    group=bpy.data.collections.new('JF · '+piece.title)
    group.objects.link(ob)
    root=extra(group,piece.title+' · Move',(0,0,0),float(np.max(size))*.18)
    ob.parent=root
    ob.location=-Vector(anchor)
    animate(root,ob,group,objects)
    group['Source']=piece.name
    group['Controller']=root.name
    group.asset_mark()
    group.asset_data.description=piece.description
    for label in ('June and Felix',piece.group,piece.title):
        group.asset_data.tags.new(label)
    if root.keys():
        group.asset_data.tags.new('Controls')
    return group


def assemble(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    objects=load(path)
    groups=[prepare(piece,objects) for piece in PIECES]
    bpy.data.orphans_purge(do_recursive=True)
    if len(groups)!=len(PIECES) or any(ob.animation_data and ob.animation_data.action for ob in bpy.data.objects):
        raise ValueError('A prop retained timeline data')
    return groups
