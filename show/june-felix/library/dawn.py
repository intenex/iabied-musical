"""Soft morning returns for the three storeys of the send-off."""

import bpy
from mathutils import Vector

from fields import Graph
from photography import receivers


def low_sun():
    # The film projects nearby shadows separately from the distant city.
    # A building in the skyline, 44 m along the ray, would otherwise
    # put the entire crossing in shade. All the local occluders, including
    # Ada, the traffic and the plane trees, still cast moving shadows.
    sun=bpy.data.objects['First light']
    sky=bpy.data.lights.new('Along the avenue','SUN')
    ob=bpy.data.objects.new(sky.name,sky)
    bpy.data.collections['Working lights'].objects.link(ob)
    ob.parent=sun
    sky.color=(1.,.692,.372)
    sky.energy=5.207
    sky.angle=.017
    ob.visible_volume_scatter=False
    targets=['Pavement','Parked cars','Bakery','Bicycle','Ada facing']
    below=[bpy.data.objects[n] for n in targets]
    below.extend(ob for ob in bpy.data.collections['Ada'].objects if ob.type=='MESH')
    below.extend(ob for ob in bpy.data.collections['Plane trees and leaves'].objects
                 if ob.name.startswith('Plane leaf '))
    link=ob.light_linking
    link.receiver_collection=receivers('The bakery steps',below)
    far=receivers('Distant skyline',[bpy.data.objects['City and quays']])
    far.collection_objects[0].light_linking.link_state='EXCLUDE'
    link.blocker_collection=far

    # A slightly broader return on the brick. Align both shafts of
    # sunlight with the glint on the river as the crane turns.
    bays=[obj for obj in bpy.data.collections['The block'].objects if obj.name.startswith('Bay ')]
    stone=bpy.data.lights.new('Brick in the sun','SUN')
    front=bpy.data.objects.new(stone.name,stone)
    front.parent=sun
    bpy.data.collections['Working lights'].objects.link(front)
    stone.energy=1.22
    stone.angle=.028
    stone.color=(1.,.773,.389)
    front.visible_volume_scatter=False
    front.light_linking.receiver_collection=receivers('Windows and surrounds',
                                                     bays+[bpy.data.objects['Oriel']])
    return bays


def lights():
    lamps=bpy.data.collections['Working lights']

    def targets(*names):
        return [bpy.data.objects[n] for n in names]

    def actor(name):
        return [ob for ob in bpy.data.collections[name].objects if ob.type=='MESH']

    family=actor('June')+actor('Felix')+targets('Felix nape')
    ada=actor('Ada')+targets('Ada facing')
    cast=family+ada+actor('Okafor')
    performers=receivers('Morning cast',cast+targets('Coffee'))
    pair=receivers('At the window',family)
    hair=receivers('Loose hairs',[ob for ob in family
         if ob.name=='Felix nape' or ob.name.endswith(' · Groom')])
    child=receivers('On the pavement',ada)
    neighbour=receivers('At the desk',actor('Okafor')+targets('Coffee'))
    study=receivers('Downstairs room',targets('Downstairs'))
    flat=receivers('Studio return',list(bpy.data.collections['Apartment'].objects)+
                   list(bpy.data.collections['Breakfast and furniture'].objects))
    block=receivers('Sandstone and brick',[ob for ob in bpy.data.collections['The block'].objects
                    if not ob.name.startswith('Glass in ')])
    foliage=receivers('Plane leaves',list(bpy.data.collections['Plane trees and leaves'].objects))
    bakery=receivers('Bread and signs',targets('Bakery','Bicycle','Pavement'))
    for name in ('Softbox','Window edge'):
        bpy.data.objects[name].light_linking.receiver_collection=performers

    def card(name,where,at,size,watts,rgb,link,*,shadows=True,glossy=False):
        data=bpy.data.lights.new(name,'AREA')
        ob=bpy.data.objects.new(name,data)
        lamps.objects.link(ob)
        data.color=rgb
        if isinstance(size,tuple):
            data.shape='RECTANGLE'
            data.size,data.size_y=size
        else:
            data.size=size
        data.energy=watts
        data.use_shadow=shadows
        ob.visible_glossy=glossy
        if link:
            ob.visible_volume_scatter=False
            ob.light_linking.receiver_collection=link
        ob.location=where
        ob.rotation_euler=(Vector(at)-Vector(where)).to_track_quat('-Z','Y').to_euler()

    # Preserve the motion and exposure curves of the five tracked
    # sources. Softbox and Window edge also have animated colour.
    bpy.data.lights['Softbox'].exposure=.0828
    bpy.data.lights['Window edge'].exposure=-.9969
    for label,stops,rgb in (
        ('Through the casement',-3.3793,(.6701,.72,1.)),
        ('Return window light',-1.3734,(.9538,1.,.9929)),
        ('Card bounce',-1.7567,(.2912,.548,1.)),
    ):
        light=bpy.data.lights[label]
        light.exposure=stops
        light.color=rgb

    # Local sources below the bay reach both people and walls.
    card('Reading light',(-1.971,.089,-1.652),(-.716,1.742,-1.611),.183,
         7.2384,(.962,.852,.432),None)
    card('Bakery window',(-.847,3.594,-7.911),(.3,5.6,-8.04),1.73,
         5.2262,(1.,.571,.2412),None)
    card('Light through the trees',(-1.86,5.412,.785),(-.732,2.359,-.04),4.82,
         29.9524,(.2508,.7539,1.),None)
    card('Reflected morning',(-.173,3.968,-1.451),(-.746,1.391,-1.884),1.96,
         5.5389,(.4149,.5788,1.),None)

    # At the window, keep the reflections in the hair off the eyelids,
    # hands and clothing as the two turn to each other.
    card('Morning silk',(.127,1.629,2.322),(-.629,2.604,1.24),(.431,1.416),27.6718,
         (1.,.7611,.443),hair,glossy=True)
    card('Break in the clouds',(-1.478,2.375,2.166),(-.797,2.689,1.523),(.253,.961),10.6626,
         (1.,.7798,.4424),hair,glossy=True)
    card('Sill reflected',(-.644,3.462,2.182),(-.524,2.571,1.571),(.439,.373),20.7703,
         (.769,1.,.9724),hair,glossy=True)
    card('Curtain edge',(.432,3.358,1.964),(-.714,2.693,1.292),(.49,1.114),10.993,
         (1.,.8362,.6189),pair,glossy=True)
    card('Kitchen strip',(-.358,.93,2.069),(-.777,-.183,1.138),(1.587,.431),62.3429,
         (.7679,1.,.9506),hair,glossy=True)
    card('Strip of sunlight',(-.56,1.914,1.799),(-.706,-.538,1.169),(.846,.204),45.6317,
         (1.,.7534,.4173),hair,glossy=True)

    # Let the hall, Felix’s jacket and his curls pick up different reflections.
    entry=receivers('Morning coats',targets('Entry','Front door','Kitchen','Hall'))
    card('By the coats',(.46,.736,2.201),(2.034,.163,1.601),(1.139,.782),6.3,
         (1.,.797,.642),entry)
    denim=receivers('Felix at the door',actor('Felix')+targets('Felix nape'))
    card('By the latch',(.518,1.022,1.848),(1.871,.402,1.179),(.874,1.422),7.6,
         (.558,.692,1.),denim,glossy=True)
    card('Between the curtains',(-1.27,2.844,1.857),(-1.231,1.586,1.203),(.563,.729),4.7,
         (1.,.851,.67),denim,glossy=True)

    # The rooms in the apartment stay in view during the move outside.
    card('Off the ceiling',(-.587,-2.071,2.379),(-.247,-4.71,1.712),(2.79,1.222),3.9808,
         (1.,.9199,.931),flat)
    card('Cool ceiling',(.327,2.371,2.362),(.099,.061,1.382),(1.49,.539),66.8771,
         (.6041,.7754,1.),flat)
    card('Over the rug',(.735,-1.484,2.281),(.238,-3.638,.483),(1.986,1.653),29.5555,
         (.8069,.8037,1.),flat)
    card('Off the door',(-1.708,1.498,1.78),(1.173,-.228,1.328),(2.077,1.388),30.8791,
         (.708,.73,1.),flat)
    card('From the courtyard',(.596,.045,1.638),(-.577,-.327,1.47),(1.694,1.419),7.6054,
         (.3182,.7087,1.),flat,glossy=False)
    card('Above the settee',(1.248,-3.679,2.009),(1.428,-4.241,.861),(1.114,.336),3.834,
         (1.,.5699,.3807),flat)
    card('Firelight in the bay',(-.821,.973,1.051),(-.629,2.287,1.311),(1.361,1.116),14.2448,
         (1.,.538,.2735),flat)

    # One floor down. Keep the cup and dressing gown separate from the
    # light passing over the books and the plants on the sill.
    card('Off the books',(-1.69,1.197,-1.571),(-.73,1.868,-2.197),(.819,.622),4.2579,
         (1.,.7091,.5747),neighbour,glossy=True)
    card('Shade under the bay',(-.144,3.528,-1.483),(-.825,2.156,-1.929),(1.373,1.692),1.9839,
         (.3661,.5153,1.),neighbour)
    card('Spines',(.005,1.749,-1.398),(.636,.752,-1.936),(.67,.934),8.0007,
         (.3212,.4285,1.),study)
    card('Library sill',(.276,3.713,-1.935),(.075,2.49,-2.213),(.293,.719),2.2261,
         (1.,.5555,.4199),study)
    card('Morning at the desk',(-.26,.568,-1.756),(.473,-.36,-1.67),(.824,1.736),.4403,
         (1.,.9222,.7743),study,glossy=False)
    card('Glint on the leaves',(.143,2.556,-1.929),(-.095,2.432,-2.142),(.328,.366),.8235,
         (1.,.8146,.6029),study)
    card('Sun on the spines',(.027,1.351,-1.783),(.406,-.221,-1.87),(.177,.543),12.7935,
         (1.,.9124,.6855),study)

    # On the way to school. Ada walks through light reflected by the
    # glass, the road and the sunlit wall.
    card('Glancing sun',(2.293,6.764,-7.591),(1.198,6.193,-8.584),(.321,.751),12.078,
         (1.,.8845,.9284),child,glossy=True)
    card('Pavement return',(.139,4.325,-7.729),(1.274,6.317,-8.793),(1.737,1.271),20.449,
         (.7363,.7592,1.),child)
    card('Sky over the bakery',(1.912,8.549,-6.341),(1.196,6.184,-8.587),(2.16,1.471),26.138,
         (.3638,.5418,1.),child)

    # Bakery, traffic shadows, foliage and the upper storeys.
    bays=low_sun()
    card('The opposite row',(.377,10.362,-1.387),(-.76,2.441,-.318),(14.36,15.1),343.,
         (1.,.883,.793),receivers('Inside the bays',bays))
    card('Light behind the blind',(-1.323,3.794,-4.128),(-.773,2.356,-4.93),(1.645,.827),19.62,
         (.966,.71,.63),receivers('Top of the shop',targets('Bay 1C')),glossy=True)
    card('Reflected shopfront',(2.471,8.486,-6.92),(-.227,2.827,-8.819),(5.183,2.978),33.9935,
         (1.,.7029,.487),bakery)
    card('Sign and door',(-.475,5.614,-6.383),(-2.671,3.473,-7.346),(6.267,2.172),58.14,
         (.3134,.5354,1.),bakery,glossy=True)
    card('At the counter',(-3.979,2.092,-7.327),(-4.173,1.811,-8.42),(6.918,.539),25.09,
         (1.,.8966,.8339),bakery)
    card('Under the awning',(-3.66,3.953,-7.65),(-3.449,1.817,-8.42),(6.71,.273),35.23,
         (1.,.8505,.4759),bakery)
    card('Light on the avenue',(-4.673,12.586,1.83),(.586,6.971,-4.86),(6.487,4.048),6114.,
         (.405,.5,.958),foliage,shadows=False)
    card('At the boughs',(-6.047,9.751,6.422),(-3.78,7.263,-1.19),(5.134,3.29),2433.,
         (1.,.9556,.4437),foliage)
    card('Across the street',(1.953,10.81,1.74),(-.257,3.54,-2.81),(12.111,9.338),121.1831,
         (.2324,.7509,1.),block)
    card('Sun through the trees',(-1.638,10.142,-6.854),(1.267,6.014,-9.45),(.123,.147),11.4014,
         (1.,.6317,.3886),receivers('At the curb',targets('Pavement')))
    card('Market light',(-3.787,8.071,-1.716),(-1.887,2.728,-5.132),(5.518,7.121),123.4252,
         (.2368,.5809,1.),block)
    card('High cloud',(.69,9.121,-4.294),(-.288,8.993,-9.596),(5.811,4.326),4.7247,
         (1.,.8206,.7173),receivers('Near the grate',targets('Pavement')),glossy=False)


def brushed():
    # Carry the broad red and dark bands around the rolled cuffs and belt.
    # The UV chart is the one used for the individual threads.
    g=Graph(bpy.data.materials['Okafor · Flannel'].node_tree)
    base=g.tree.nodes['Principled BSDF'].inputs['Base Color']
    uv=g.node('ShaderNodeTexCoord').outputs['UV']
    u,v,_=g.split(uv)
    x,y=[((q-.5)*(151.*.083)).cos() for q in (u,v)]
    check=.51*x.ramp(-.04,.1)+.47*y.ramp(-.04,.1)
    fine=x.ramp(.941,.982)+y.ramp(.941,.982)
    line=(-x).ramp(.73,.85)*.54+(-y).ramp(.73,.85)*.6
    red=g.scale(base.links[0].from_socket,.35+.946*check+.19*fine)
    red.node.label='Brushed flannel'
    g.link(g.vec('ADD',red,g.scale((.035,.021,.019),line)),base)
    g.tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value=.069
    g.arrange(g.tree.nodes['Material Output'])


def finish():
    brushed()
    for m in bpy.data.materials:
        if not m.use_nodes or 'Principled BSDF' not in m.node_tree.nodes:
            continue
        p=m.node_tree.nodes['Principled BSDF'].inputs
        if m.name in ('June · Hair','Felix · Hair'):
            p['Roughness'].default_value=.393
            p['Anisotropic'].default_value=.648
            p['Specular IOR Level'].default_value=.449
            p['Coat Weight'].default_value=.255
            p['Coat Roughness'].default_value=.287
        elif m.name.endswith(' · Complexion'):
            p['Roughness'].default_value=.462
            p['Specular IOR Level'].default_value=.334
        elif m.name.endswith(' · Denim'):
            p['Sheen Weight'].default_value=.069
