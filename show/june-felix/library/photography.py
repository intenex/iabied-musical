"""Shoot the apartment in Cycles with both of the film's lenses.

The camera scene determines focus and the finish. The sources, their links,
the actual air and the physical window are common to the two views.
"""

import bpy
import numpy as np

from actions import Curves
from fields import Graph
from heat import domain
from timeline import CAST


# Reflected light in the rooms beyond the table. Keep these local to
# the furnishings so they do not change exposures on the actors.
SITTING=('Record player and cabinet','Sitting room','Ficus','Sofa table','Settee and throw')
RETURNS=(
    ('Record sleeves',(.78,-3.611,1.404),(-.509,-4.354,.753),
     (1.,.684,.372),(.378,.702),15.2,SITTING,True,'lamp'),
    ('From the sofa',(1.657,-3.239,1.329),(-.81,-4.344,.829),
     (.482,.666,1.),(.444,.991),10.56,('Record player and cabinet','Ficus','Sitting room'),True,'sky'),
    ('Parchment light',(1.226,-4.106,1.45),(1.672,-3.594,.514),
     (1.,.654,.373),(.421,.581),5.76,('Settee and throw','Sofa table'),False,'lamp'),
    ('Past the lampshade',(-1.142,-2.281,1.476),(.03,-3.932,1.223),
     (.456,.558,1.),(1.846,1.36),17.35,SITTING,False,'window'),
    ('Hall bounce',(-3.587,.524,1.922),(-4.41,.757,1.124),
     (1.,.676,.417),(.856,.783),5.37,('Hall',),False,'hall'),
    ('By the hooks',(1.508,-.834,2.015),(2.202,-.497,1.13),
     (1.,.744,.472),(.581,.378),4.06,('Entry','School bag','Hours','Minutes','Seconds'),True,'lamp'),
)


def receivers(name,objects):
    """Link to existing objects. Keep duplicates out of the visible scene."""
    rc=bpy.data.collections.new(name)
    for obj in objects:
        rc.objects.link(obj)
    return rc


def lights(t,fixed):
    """Register the returns on the same light tracks as the practicals."""
    def group(label,*names):
        return receivers(label,[bpy.data.objects[n] for n in names])

    people=receivers('Performers',[
        ob for name in CAST if name in bpy.data.collections
        for ob in bpy.data.collections[name].objects if ob.type=='MESH'
    ])
    heads=receivers('Heads',[ob for ob in people.objects
                    if any(m.name.endswith((' · Hair',' · Eyes',' · Glaze')) for m in ob.material_slots)])
    letters=receivers('Cast and letter',list(people.objects)+[
        ob for ob in bpy.data.objects if ob.name.startswith('Letter -')])
    table=group('Maple and card','Dining table','Box from the office','Teal mug','Coral mug',
                'Ice cream','Plate','Sandwich','Kettle','Laptop - open','Laptop - closed')
    ledges=group('Window recess','Bay window and plants','Kitchen','Casement','Rooms and rug')
    wall=group('Blue room','Bay window and plants','Rooms and rug','Sitting room','Kitchen',
               'Casement','Entry','Reading lamp','Return window','Ficus','Settee and throw')
    bpy.data.objects['Softbox'].light_linking.receiver_collection=letters
    bpy.data.objects['Window edge'].light_linking.receiver_collection=people
    for name,stops in {
        'Softbox':.007,'Window edge':.482,'Card bounce':.118,
        'Kitchen sconce':-.8,'By the front door':-.368,'Under the cabinet':-.171,
        'Pendant bulb':-1.112,'Range hood':.216,'Through the casement':.577,
        'First light':1.163,
    }.items():
        bpy.data.lights[name].exposure=stops
    bpy.data.lights['Pendant bulb'].spread=2.149
    bpy.data.lights['Range hood'].spread=1.812
    bpy.data.lights['Under the cabinet'].spread=1.153
    bpy.data.lights['Card bounce'].color=(.846,.826,.887)

    field=t['Landscape lighting']
    lit=1.-t['Blackout']
    dim=lit*np.clip(field[:,19]/.6,.003,1.8)
    flat=field[:,20]*lit
    sun=t['Landscape sun']
    moon=(1.-flat)*(1.-sun)*lit
    def fill(name,position,aim,color,size,energy,receiver=None,glossy=True):
        ob=fixed(name,position,aim,color,size[0],energy,height=size[1])
        if receiver:
            ob.light_linking.receiver_collection=receiver
        ob.visible_glossy=glossy

    # Morning washes the far wall. Keep this warm card off the actors.
    doorway=group('Entry at dawn','Entry','Front door','Kitchen','Freezer')
    fill('East wall',(.658,.11,1.61),(2.096,.757,1.26),(1.,.681,.362),
         (1.417,1.36),28.44*sun,doorway,False)
    fill('Catch on the door',(.751,.43,1.688),(2.193,.21,1.228),(1.,.747,.531),
         (.824,.786),18.22*sun,group('Door panel','Front door'),False)
    # Keep a distinguishable cool edge in the dark hair against the dark sash.
    fill('Blue return',(-1.599,1.137,1.943),(.136,-.317,.865),(.248,.536,1.),
         (1.137,.616),32.55*dim*(1.-.48*sun),people)
    fill('High strip',(1.59,-.54,1.963),(.31,.163,1.171),(.593,.753,1.),
         (1.17,.257),11.28*dim*(1.-.58*moon-.44*sun),heads)
    fill('Book light',(-1.42,-1.26,1.632),(-.55,.51,1.133),(.483,.563,.937),
         (1.86,1.53),31.35*dim*(1.-.396*moon-.613*sun),glossy=False)
    fill('Table bounce',(-.46,-.52,1.857),(.1,.027,.61),(.667,.808,1.),
         (.93,.68),13.41*flat,table)
    fill('Returned practical',(-.317,.127,1.52),(.271,1.911,.787),(1.,.746,.571),
         (1.874,.667),8.22*flat,ledges)
    # A warmer low card at Felix's end fills the sockets in his reverses.
    shift=np.clip((field[:,0]-48.)/401.,0.,1.)
    fill('Paper return',(.576,-.799,1.142),(.717,-.068,1.061),(1.,.633,.381),
         (.657,.462),5.46*flat*(.427+.58*shift),letters,False)
    fill('Street return',(-.452,.841,1.69),(-2.156,.77,1.13),(.093,.267,.996),
         (1.787,.993),16.38*(1.33*moon+.56*flat),wall)
    fill('From the street',(.121,-.336,1.59),(-.462,-.069,.914),(.311,.572,1.),
         (.993,.727),8.29*moon,people,False)
    levels={'lamp':flat,'hall':lit,'sky':lit*(1.+field[:,18]),'window':lit*(1.+1.4*field[:,18])}
    for name,at,aim,col,size,power,parts,glossy,kind in RETURNS:
        fill(name,at,aim,col,size,power*levels[kind],group(name+' · Return',*parts),glossy)


def balance():
    """Compensate for AgX and the low-angle reflections in the room."""
    # This works on the copies appended to the apartment. The clean cast
    # library and the exterior set have their own lighting.
    stain={
        'Set · Paint':(1.079,1.221,1.007),
        'Set · Steel':(1.91,1.49,1.29),
        'Set · Paper':(1.18,1.293,1.182),
        'Set · Timber':(1.19,1.287,1.379),
        'Set · Plaster':(1.122,1.084,.969),
        'Set · Tile':(1.09,1.061,.952),
        'Set · Print · Offer':(1.154,1.142,.557),
        'Set · Print · Overture':(1.069,1.032,.789),
        'Set · Ceramic':(.633,.922,1.493),
        'June · Cardigan':(1.007,.943,.769),
        'Felix · Denim':(.968,1.063,1.179),
    }
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        tree=mat.node_tree
        shader=tree.nodes.get('Principled BSDF')
        if not shader:
            continue
        pins=shader.inputs
        if mat.name.endswith(' · Denim'):
            pins['Sheen Weight'].default_value=.069
        if mat.name.endswith(' · Hair'):
            pins['Roughness'].default_value=.408
            pins['Anisotropic'].default_value=.67
            pins['Specular IOR Level'].default_value=.436
            pins['Coat Weight'].default_value=.236
            pins['Coat Roughness'].default_value=.293
        if mat.name.endswith(' · Complexion'):
            pins['Roughness'].default_value=.467
            pins['Specular IOR Level'].default_value=.337
        if mat.name in ('Set · Print · Offer','Set · Print · Company','Set · Print · Overture'):
            pins['Specular IOR Level'].default_value=.23
        if mat.name in stain:
            g=Graph(tree)
            base=pins['Base Color']
            colour=g.vec('MULTIPLY',base.links[0].from_socket,stain[mat.name])
            colour.node.label='In the room'
            g.link(colour,base)
            g.arrange(tree.nodes['Material Output'])

    tree=bpy.data.materials['Set · Timber · Maple'].node_tree
    maple=tree.nodes['Maple strips'].inputs
    maple['Color1'].default_value=(.592,.474,.521,1.)
    maple['Color2'].default_value=(.813,.833,.821,1.)
    pins=tree.nodes['Principled BSDF'].inputs
    pins['Roughness'].default_value=.512
    pins['Coat Weight'].default_value=.086

    # A touch of city light in the unlit masonry. Keep the existing
    # dawn and sun keys attached to the two other colour layers.
    sky=bpy.data.materials['Set · Sky'].node_tree.nodes['Sodium haze']
    sky.inputs[1].default_value=(.013,.018,.058,1.)
    sky.inputs[2].default_value=(.053,.091,.208,1.)
    for name in ('Masonry','Apartments'):
        g=Graph(bpy.data.materials['Set · '+name].node_tree)
        night=g.tree.nodes['Daybreak'].inputs[1]
        tint=g.vec('ADD',night.links[0].from_socket,(.03,.019,.033))
        g.link(tint,night)
        g.arrange(g.tree.nodes['Material Output'])


def air(t):
    # Actual illuminated air in the volume between the two doors.
    # A hand, the moving letter and the window mullions interrupt the
    # beam before it reaches either camera.
    obj=domain('Window air',((-2.237,2.282),(-2.316,2.303),(.003,2.562)),
               bpy.data.collections['Apartment'])
    obj.visible_glossy=False
    obj.visible_transmission=False
    obj.visible_volume_scatter=False
    medium=bpy.data.materials.new('Set · '+obj.name)
    medium.use_nodes=True
    medium.cycles.volume_step_rate=1.16
    medium.cycles.emission_sampling='NONE'
    obj.data.materials.append(medium)
    g=Graph(medium.node_tree)
    g.tree.nodes.clear()
    curves=Curves(g.tree,'Light in the apartment')
    def key(label,values):
        out=g.node('ShaderNodeValue',title=label).outputs[0]
        curves.add('Windows',out.path_from_id('default_value'),values,.00003)
        return g.signal(out)
    p=g.node('ShaderNodeTexCoord').outputs['Object']
    def cloud(name,centre,scale):
        d=g.vec('MULTIPLY',g.vec('SUBTRACT',p,centre),scale)
        k=g.vec('DOT_PRODUCT',d,d)
        return g.math('EXPONENT',-k).named(name)
    glass=cloud('Sash',(-.731,2.149,1.577),(.905,2.051,1.399))
    glow=cloud('Pendant',(0.,0.,1.74),(2.82,2.82,3.47))
    beam=cloud('Over the table',(0.,0.,1.473),(1.64,1.64,1.95))
    edge=cloud('Doorway',(2.08,.163,1.981),(2.17,2.26,2.32))
    tile=cloud('Hood',(.83,2.052,1.378),(1.272,2.51,3.34))
    field=t['Landscape lighting']
    lamp=key('Practical',field[:,20]*(1.-t['Blackout']))
    dawn=key('Dawn',field[:,18])
    sun=key('Sun',t['Landscape sun'])
    gold=g.scale((1.,.604,.292),(.049*glow+.009*beam+.039*edge+.018*tile)*lamp)
    blue=g.mix(dawn,(.0011,.0081,.029,1.),(.056,.067,.073,1.))
    haze=g.vec('ADD',blue,g.scale((.127,.063,.016),sun))
    dye=g.vec('ADD',gold,g.scale(haze,glass))
    scatter=g.node('ShaderNodeVolumePrincipled',title='In the light')
    scatter.inputs['Density Attribute'].default_value=''
    scatter.inputs['Anisotropy'].default_value=.526
    scatter.inputs['Color'].default_value=(1.,.666,.39,1.)
    g.link(sun*.0189,scatter.inputs['Density'])
    g.link(dye,scatter.inputs['Emission Color'])
    g.link(.556,scatter.inputs['Emission Strength'])
    out=g.node('ShaderNodeOutputMaterial',None,scatter.outputs[0])
    g.arrange(out)
    tr=g.tree.animation_data_create()
    tr.action=curves.action
    tr.action_slot=tr.action.slots[0]


def passes():
    """The two city passes follow the current lens through the actual set."""
    for kind in ('Sky','Masonry','Apartments'):
        mat=bpy.data.materials['Set · '+kind]
        g=Graph(mat.node_tree)
        light=g.tree.nodes['Street']
        rgb=light.inputs['Color'].links[0].from_socket
        rgb=g.scale(rgb,light.inputs['Strength'].default_value)
        n=g.node('ShaderNodeOutputAOV',rgb,title='Distant light',aov_name='Distant light')
        v=g.node('ShaderNodeOutputAOV',None,1.,title='Distance gate',aov_name='Distance gate')
        rgb.node.location=230,-25
        n.location=560,-45
        v.location=560,-302


def optics(s):
    """Set up the shared city defocus, diffusion and finishing controls."""
    # Contain isolated caustic samples from the plates and the kettle
    # without clipping the luminous city and sun on primary rays.
    s.cycles.sample_clamp_indirect=3.68
    s.cycles.sample_clamp_direct=18.
    s.cycles.adaptive_threshold=.009
    layer=s.view_layers[0]
    for name,kind in [('Distant light','COLOR'),('Distance gate','VALUE')]:
        channel=layer.aovs.add()
        channel.name=name
        channel.type=kind
    layer.update_render_passes()
    s.use_nodes=True
    tree=s.node_tree
    tree.nodes.clear()
    g=Graph(tree)
    src=g.node('CompositorNodeRLayers',scene=s,title='Negative')
    def mix(a,b,mode='MIX',weight=1.,title=None):
        return g.node('CompositorNodeMixRGB',weight,a,b,blend_type=mode,title=title).outputs[0]
    def math_node(mode,a,b):
        return g.node('CompositorNodeMath',a,b,operation=mode).outputs[0]
    pupil=g.node('CompositorNodeBokehImage',9,.1,.696,title='Aperture').outputs[0]
    angle=g.node('CompositorNodeValue',title='Street defocus').outputs[0]
    def blur(name):
        return g.node('CompositorNodeBokehBlur',src.outputs[name],pupil,angle,title=name).outputs[0]
    light=blur('Distant light')
    weight=blur('Distance gate')
    coverage=src.outputs['Distance gate']
    # Use the denoised source at silhouettes. Subtracting a raw light
    # pass from a denoised image leaves black pinholes at these edges.
    inv=math_node('DIVIDE',.856,math_node('MAXIMUM',weight,.089))
    spread=mix(light,inv,'MULTIPLY',title='Window light')
    soft=g.node('CompositorNodeBlur',coverage,(1.4,1.4),filter_type='GAUSS',title='Edge').outputs[0]
    edge=math_node('MINIMUM',soft,math_node('ADD',coverage,.018))
    # Once the physical aperture is sufficient, let Cycles' denoiser
    # handle the windows. A zero-radius blur would otherwise put raw,
    # unfiltered lens samples back on top of the denoised street.
    blend=math_node('MULTIPLY',angle,3.96)
    blend=math_node('SUBTRACT',blend,.32)
    blend=math_node('MAXIMUM',0.,math_node('MINIMUM',.983,blend))
    edge=math_node('MULTIPLY',edge,blend)
    film=mix(src.outputs['Image'],spread,'MIX',edge,'Street')
    glow=g.node('CompositorNodeGlare',film,title='Diffusion',quality='HIGH',glare_type='BLOOM')
    glow.inputs['Threshold'].default_value=.62
    glow.inputs['Smoothness'].default_value=.24
    glow.inputs['Strength'].default_value=.134
    glow.inputs['Size'].default_value=.57
    dimmer=g.node('CompositorNodeValue',title='Fade').outputs[0]
    f=mix(glow.outputs[0],dimmer,'MULTIPLY',title='Finish')
    out=g.node('CompositorNodeComposite',f)
    g.arrange(out)
    for node in tree.nodes:
        if node.type=='MATH':
            node.hide=True
    return angle,dimmer


def process(s,t):
    """Build a self-contained finishing graph with a separate aperture per cut."""
    angle,dimmer=optics(s)
    tree=s.node_tree
    view=s.name
    # Only the forced-perspective miniature needs the larger light discs.
    radius=t[view+' radius']*t[view+' lens']/(36.*t[view+' distance'])
    limit=np.minimum(radius*2.61,np.maximum(radius,.00871))
    width=100.*np.sqrt(np.maximum(limit*limit-radius*radius,0.))
    width*=.926 if view=='Landscape' else 9./16.
    curves=Curves(tree,view+' · Distant focus')
    curves.add('Lens',angle.path_from_id('default_value'),width,.00013)
    stop=t[view+' lighting'][:,19]
    # The overture rises from complete black. The windows and the live
    # light in the hallway must fade along with the foreground.
    factor=np.minimum(np.minimum(stop/.51,1.),1.-t['Blackout'])*(1.-.117*t['Landscape sun'])
    curves.add('Exposure',dimmer.path_from_id('default_value'),factor,.00007)
    tr=tree.animation_data_create()
    tr.action=curves.action
    tr.action_slot=tr.action.slots[0]
