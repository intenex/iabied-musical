"""Water, morning sky and aerial perspective for the outdoor Blender stage."""

import math

import bpy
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
    depth=.00138*distance*(1.+.257*low-.146*h.ramp(-9.,131.))
    trans=g.math('EXPONENT',-depth)
    pale=g.mix(bell(facing/.477),(.361,.292,.461,1.),(1.329,.601,.22,1.))
    blue=g.mix(bell(facing/.319),(.241,.234,.402,1.),(.967,.509,.334,1.))
    veil=g.mix(distance.ramp(0.,961.),blue,pale)
    shaft=g.scale((1.671,.782,.177),bell(facing/.191)*(.234+low*.766))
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
    # Two cloud strata drift at different speeds. A displaced sample
    # on the sunward side gives the nearer clouds a warm edge.
    alt=h.max(.089)
    cirrus=g.xyz(x/alt-.0026*sec,3.52*y/alt+.0031*sec,.62)
    wisp=g.noise(cirrus,1.36,6.,.582,.476).ramp(.503,.683)*h.ramp(.059,.23)
    sky=g.mix(.227*wisp,sky,(1.136,.784,.671,1.),'Ice crystals')
    bank=g.xyz(x/alt-.0081*sec,y/alt+.0037*sec,.8+.00049*sec)
    cloud=g.noise(bank,1.75,7.,.566,.276,title='Lower cloud bank')
    edge=g.noise(g.vec('ADD',bank,(-.056,.087,.042)),1.75,7.,.566,.276)
    amount=cloud.ramp(.491,.579)*h.ramp(.046,.176)
    fluff=g.mix(edge.ramp(.479,.61),(1.824,1.168,.831,1.),(.391,.297,.426,1.))
    scatter=g.scale((3.7,1.921,.633),bell(facing/.264)*(1.-amount*.651))
    sky=g.mix(amount*.894,sky,g.vec('ADD',scatter,fluff),'Illuminated edge')
    light=g.node('ShaderNodeLightPath')
    camera=g.signal(light.outputs['Is Camera Ray'])+g.signal(light.outputs['Is Glossy Ray'])
    bounce=g.mix(h,(.412,.298,.224,1.),(.209,.343,.619,1.))
    source=g.node('ShaderNodeBackground',g.mix(camera.min(1.),bounce,sky),.88)
    end=g.node('ShaderNodeOutputWorld',source.outputs[0])
    g.arrange(end)


def swell(obj):
    g=Motion(obj,'River · Long waves')
    x,y,_=g.split(g.point)
    lift=0.
    for dx,dy,k,i in directions(3):
        phase=k*(x*dx-y*dy)-math.sqrt(9.81*k)*g.seconds+1.729*i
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
    # Deep-water dispersion. The first three wave trains also move
    # the vertices. The shorter ones break up the reflected skyline.
    height=0.
    for dx,dy,k,i in list(directions(13))[3:]:
        phase=k*(x*dx-y*dy)-math.sqrt(9.81*k)*sec+1.729*i
        variance=1.+.469*(.377*phase+2.51*i).sin()
        height+=.0173/k*variance*(phase.cos()+.1215*(2.*phase).cos())
    wind=g.xyz(x-.261*sec,y+.047*sec,.32)
    height+=.000653*g.variance(wind,6.51)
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
        height+=scale*(.069*wave+.012*spray*grit)
        foam+=scale*spray
    trail=(-13.38-u).max(0.)
    wash=(-u).ramp(12.,16.)*g.math('EXPONENT',-trail/43.)*bell(across/(3.36+trail*.082))
    suds=(foam+wash*(.72+.711*churn))*(.87+1.38*grit+.41*churn)
    water=g.mix(.5+.38*grit,(.019,.082,.129,1.),(.039,.163,.191,1.))
    g.set('Base Color',g.mix(suds,water,(.738,.827,.879,1.),'Foam'))
    g.set('Roughness',.156+.384*suds.min(1.))
    g.set('IOR',1.333)
    g.set('Specular IOR Level',.59)
    g.set('Coat Weight',.114)
    g.set('Coat Roughness',.076)
    g.bump(height+.023*wash*churn,1.79,.963)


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
