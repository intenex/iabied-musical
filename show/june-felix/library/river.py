"""Water, morning sky and aerial perspective for the outdoor Blender stage."""

import math

import bpy
from mathutils import Vector
import numpy as np

from actions import Curves
from daylight import Surface
from fields import Graph, Motion

SUN=np.array((-.47,1.,.256))
SUN=tuple(SUN/np.linalg.norm(SUN))


def clock(g,t):
    out=g.node('ShaderNodeValue',title='Film seconds').outputs[0]
    curves=Curves(g.tree,g.tree.name+' · Seconds')
    curves.add('Time',out.path_from_id('default_value'),t['Seconds in scene'],.00001)
    data=g.tree.animation_data_create()
    data.action=curves.action
    data.action_slot=curves.action.slots[0]
    return g.signal(out)


def bell(x):
    return 1./(1.+x*x)**2


def air():
    # One shared group for the aerial perspective of the distant
    # objects, including their reflections. Low layers hold more mist.
    tree=bpy.data.node_groups.new('Morning · River haze','ShaderNodeTree')
    for key in ('INPUT','OUTPUT'):
        tree.interface.new_socket(name='Surface',in_out=key,socket_type='NodeSocketShader')
    g=Graph(tree)
    base=g.node('NodeGroupInput').outputs[0]
    path=g.node('ShaderNodeLightPath')
    distance=g.signal(path.outputs['Ray Length'])
    view=g.node('ShaderNodeNewGeometry')
    h=g.split(view.outputs['Position'])[2]
    facing=g.vec('DISTANCE',g.scale(view.outputs['Incoming'],-1.),SUN)
    low=h.ramp(121.,9.)
    depth=.00119*distance*(1.+.394*low-.268*h.ramp(-9.,131.))
    trans=g.math('EXPONENT',-depth)
    pale=g.mix(bell(facing/.477),(.198,.144,.313,1.),(1.019,.358,.083,1.))
    blue=g.mix(bell(facing/.319),(.143,.103,.203,1.),(.689,.278,.079,1.))
    veil=g.mix(distance.ramp(0.,961.),blue,pale)
    shaft=g.scale((1.729,1.134,.146),bell(facing/.19)*(.351+low*.649))
    lit=g.node('ShaderNodeEmission',g.vec('ADD',veil,shaft),1.08)
    ray=g.signal(path.outputs['Is Camera Ray'])+g.signal(path.outputs['Is Glossy Ray'])
    mix=g.node('ShaderNodeMixShader',(1.-trans)*ray.min(1.),base,lit.outputs[0])
    end=g.node('NodeGroupOutput',mix.outputs[0])
    g.arrange(end)
    return tree


def veil(materials):
    tree=air()
    for m in materials:
        # Aerial perspective is only visible to eye and reflection rays.
        # Sampling the haze as millions of tiny lights starves the lamps.
        if m.name!='Morning · Window light':
            m.cycles.emission_sampling='NONE'
        g=Graph(m.node_tree)
        end=g.tree.nodes['Material Output']
        pin=end.inputs['Surface']
        shader=pin.links[0].from_socket
        fog=g.node('ShaderNodeGroup',shader,node_tree=tree)
        fog.location=end.location
        end.location.x+=300
        g.link(fog.outputs[0],pin)


def weather(scene,t):
    # Keep the visible sky and the energy in the shadows independently
    # adjustable. First light is the physical sun in this setup.
    world=scene.world
    g=Graph(world.node_tree)
    g.tree.nodes.clear()
    sec=clock(g,t)
    d=g.node('ShaderNodeTexCoord').outputs['Generated']
    x,y,z=g.split(d)
    h=z.max(0.)
    facing=g.vec('DISTANCE',d,SUN)
    sky=g.mix(h.ramp(-.071,.207),(2.792,1.126,.423,1.),(1.327,.52,.347,1.))
    sky=g.mix(h.ramp(.002,.491),sky,(.091,.291,.729,1.))
    sky=g.mix(facing.ramp(.483,1.37)*(.96-.62*h),sky,
              g.vec('MULTIPLY',sky,(.463,.728,.973)))
    for width,tint in ((.297,(1.443,.516,.069)),(.096,(2.77,1.32,.319))):
        sky=g.vec('ADD',sky,g.scale(tint,bell(facing/width)))
    disc=g.scale((45.,31.,11.),facing.ramp(.0169,.0155))
    glossy=g.signal(g.node('ShaderNodeLightPath').outputs['Is Glossy Ray'])
    sky=g.vec('ADD',sky,g.scale(disc,1.-.81*glossy))
    # Ice crystals above the moving cumulus volume.
    alt=h.max(.089)
    cirrus=g.xyz(x/alt-.0026*sec,3.52*y/alt+.0031*sec,.62)
    wisp=g.noise(cirrus,1.36,6.,.582,.476).ramp(.503,.683)*h.ramp(.124,.37)
    sky=g.mix(.129*wisp,sky,(2.05,1.432,1.171,1.),'Ice crystals')
    light=g.node('ShaderNodeLightPath')
    camera=g.signal(light.outputs['Is Camera Ray'])+g.signal(light.outputs['Is Glossy Ray'])
    bounce=g.mix(h,(.412,.298,.224,1.),(.209,.343,.619,1.))
    sky=grade(g,sky,facing)
    source=g.node('ShaderNodeBackground',g.mix(camera.min(1.),bounce,sky),.88)
    end=g.node('ShaderNodeOutputWorld',source.outputs[0])
    g.arrange(end)


def grade(g,value,angle,visible=1.):
    # Hold the violet end of the sky while retaining the bright colour
    # in the higher order scattering around the sun, under AgX.
    light=g.signal(g.node('ShaderNodeRGBToBW',value).outputs[0])
    solar=g.math('EXPONENT',-(angle/.268)**2.)
    tint=g.mix(light.ramp(.421,2.861),(.617,.48,.536,1.),(1.048,1.126,.741,1.))
    tone=g.vec('MULTIPLY',value,tint)
    return g.vec('ADD',tone,g.scale((1.372,1.48,.183),solar*solar*visible))


def water_lights():
    # The indoor exposure needs a much brighter sun than the water.
    # Link the glints to the actual sun direction. The broad sky source
    # models the open hemisphere facing the painted steel and the ferry.
    sun=bpy.data.objects['First light']
    lamps=bpy.data.collections['Working lights']
    tide=bpy.data.objects['Tide']

    def receivers(lamp,name,bodies,state='INCLUDE'):
        targets=bpy.data.collections.new(name)
        for ob in bodies:
            targets.objects.link(ob)
            targets.collection_objects[-1].light_linking.link_state=state
        lamp.light_linking.receiver_collection=targets

    def add(label,power,col,angle,targets):
        data=bpy.data.lights.new(label,'SUN')
        ob=bpy.data.objects.new(label,data)
        lamps.objects.link(ob)
        data.angle=angle
        data.energy=power
        data.color=col
        receivers(ob,label+' · Receivers',targets)
        return ob

    receivers(sun,'Off the water',[tide],'EXCLUDE')
    glint=add('Sun on the waves',.283,(1.,.681,.202),.067,[tide])
    glint.parent=sun
    fill=add('Open sky',1.57,(.493,.691,.904),.821,
             [bpy.data.objects['Suspension bridge'],bpy.data.objects['Ferry']])
    fill.location=(0.,104.,35.)
    fill.rotation_euler=Vector((.375,1.,-.482)).to_track_quat('-Z','Y').to_euler()


def swell(obj):
    g=Motion(obj,'River · Long waves')
    x,y,_=g.split(g.point)
    lift=0.
    for dx,dy,k,i in directions(3):
        phase=k*(x*dx-y*dy)-math.sqrt(9.81*k)*(g.seconds-70.)+1.729*i
        lift+=.0173/k*phase.cos()
    g.finish(g.xyz(0.,0.,lift))


def directions(n):
    dx,dy=-.536,-.79
    mag=math.hypot(dx,dy)
    dx,dy=dx/mag,dy/mag
    k=.618
    for i in range(n):
        yield dx,dy,k,i
        dx,dy=-.73736888*dx-.67549029*dy,.67549029*dx-.73736888*dy
        k*=1.382


def surface(g,t):
    sec=clock(g,t)
    p=g.node('ShaderNodeNewGeometry').outputs['Position']
    x,y,_=g.split(p)
    # Evaluate short-wave normals at the shading point. Differencing
    # a height texture over a large pixel loses the light on the crests
    # in the distant half of the river, especially during the high crane.
    seconds=sec-70.
    wind=g.xyz(x+.291*seconds,-y+.214*seconds,0.)
    sx=x+.286*g.variance(wind,.176,1.)
    sy=-y+.286*g.variance(g.vec('ADD',g.scale(wind,.226),(.249,.249,.249)),1.,1.)
    variation=g.vec('MULTIPLY',wind,(.171,.741,1.))
    chop=2.*g.variance(variation,1.)
    length=g.signal(g.node('ShaderNodeLightPath').outputs['Ray Length'])
    nx=.043*chop
    ny=.072*g.variance(wind,.719)
    for dx,dy,k,i in directions(16):
        phase=k*(sx*dx+sy*dy)-math.sqrt(9.81*k)*seconds+1.729*i
        variance=1.+.469*(.377*phase+2.51*i).sin()
        slope=.0214*variance*(k*length).ramp(21111.,2370.)*(phase.sin()+.243*(2.*phase).sin())
        nx+=slope*dx
        ny+=slope*dy
    normal=g.vec('NORMALIZE',g.xyz(nx*(1.+.617*chop),-ny*(1.+.617*chop),1.))
    height=.00039*g.variance(wind,6.51)
    # The coordinates of the wash follow the editable vessel. Curve
    # the earlier path of the swell as the ferry turns across the river.
    ferry=g.node('ShaderNodeTexCoord',object=bpy.data.objects['Ferry'],title='Ferry course')
    u,v,_=g.split(ferry.outputs['Object'])
    theta=.12*(sec-72.)
    drift=-.546+.2532*theta.cos()
    speed=(6.132**2+drift*drift).sqrt()
    age=(-u-13.38).max(0.)/speed
    arc=.12*age
    across=abs(v+2.11*(theta.sin()-(theta-arc).sin()-arc*theta.cos()))
    advect=g.xyz(x+.73*sec,y-.27*sec,0.)
    grit=g.variance(advect,1.617)
    churn=g.variance(advect,3.11)
    foam=0.
    for bow,width,reach in ((13.83,.036,58.3),(-13.38,2.612,45.7)):
        back=bow-u
        run=back.max(0.)
        cross=across-(width+.3535534*run)
        offset=.13+.081*run.sqrt()
        crest=cross+offset*grit+.132*churn
        scale=back.ramp(-.46,3.1)*g.math('EXPONENT',-run/reach)*run.ramp(179.,131.)
        s=offset+.307+.0196*run
        phase=crest*(2.311/(1.+.017*run))+run*.321
        wave=(phase.sin()+.264*(phase*1.913+.926).sin())*bell(crest/(s*3.628))
        spray=bell(crest/(s*.876))+.378*bell((crest+1.24*s)/s)
        ripple=(crest*6.312+2.719*grit+.623*run).sin()*bell((crest+.517)/(s*2.47))
        # Cross waves between the two breaking arms, deep-water phase
        # speed following the hull, with a small capillary fringe.
        distance=run+.407*(across-width)**2./run.max(1.)
        cross_phase=9.81/(speed*speed)*distance+(0. if bow>0. else 1.69)
        inside=run.ramp(0.,12.)*(across/run.max(1.)).ramp(.467,.329)
        cross_wave=inside*(cross_phase.sin()+.118*(3.*cross_phase).sin())
        height+=scale*(.079*wave+.009*ripple+.059*cross_wave+.014*spray*grit)
        foam+=scale*spray
    trail=(-13.38-u).max(0.)
    # The propeller jets spread out from the stern as the
    # hull turns. Keep them distinct from the breaking bow waves.
    width=1.021+.131*trail
    jet=(across-1.149-.047*trail+grit*(.619+.053*trail))/width
    ribbon=bell(jet)+.39*bell((across-.091*trail)/width)
    wash=(-u).ramp(12.28,14.08)*g.math('EXPONENT',-trail*.0271)*trail.ramp(179.,136.)*ribbon
    suds=((1.53*foam+wash*(1.39+1.371*churn))*(1.23+2.12*grit+.67*churn)).max(0.).min(1.)
    water=g.mix(.5+.38*grit,(.076,.098,.118,1.),(.125,.184,.164,1.))
    g.set('Base Color',g.mix(suds,water,(.803,.881,.922,1.),'Foam'))
    g.set('Roughness',.121+.483*suds)
    # Warm transmitted light returning from suspended sediment and
    # from the air trapped in the white water along the two ridges.
    g.set('Emission Color',(1.,.56,.247,1.))
    g.set('Emission Strength',.022+.134*suds)
    g.set('IOR',1.333)
    g.set('Specular IOR Level',.376)
    relief=g.node('ShaderNodeBump',title='Ferry wash')
    relief.inputs['Distance'].default_value=1.363
    relief.inputs['Strength'].default_value=.94
    g.link(normal,relief.inputs['Normal'])
    g.link(height+.023*wash*churn,relief.inputs['Height'])
    g.set('Normal',relief.outputs[0])


def river(group,t):
    # Shallow enough for tidal reflections, with quay walls extending
    # below the waterline. Use the same global axes as the street.
    x=np.linspace(-1660.,1660.,1081,dtype='f4')
    y=np.linspace(87.,397.,217,dtype='f4')
    xx,yy=np.meshgrid(x,y)
    vertices=np.column_stack((xx.ravel(),yy.ravel(),np.full(xx.size,-11.82,'f4')))
    grid=np.arange(xx.size,dtype='i4').reshape(xx.shape)
    first=grid[:-1,:-1].ravel()
    q=first[:,None]+np.array([0,1,len(x)+1,len(x)],'i4')
    mesh=bpy.data.meshes.new('Tide')
    mesh.vertices.add(len(vertices))
    mesh.vertices.foreach_set('co',vertices.ravel())
    mesh.loops.add(q.size)
    mesh.loops.foreach_set('vertex_index',q.ravel())
    mesh.polygons.add(len(q))
    mesh.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype='i4'))
    mesh.polygons.foreach_set('use_smooth',np.ones(len(q),bool))
    mesh.update(calc_edges=True)
    if mesh.validate():raise ValueError('Water topology')
    obj=bpy.data.objects.new('Tide',mesh)
    group.objects.link(obj)
    shade=Surface('Tide')
    surface(shade,t)
    mat=shade.finish()
    mat.diffuse_color=(.107,.303,.451,1.)
    mesh.materials.append(mat)
    layer=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    colours=np.tile(np.array(mat.diffuse_color,'f4'),(len(vertices),1))
    layer.data.foreach_set('color',colours.ravel())
    swell(obj)
    return mat
