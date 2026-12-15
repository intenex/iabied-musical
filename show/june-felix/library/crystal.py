"""The drinking glass and melting ice for the apartment close-ups.

All coordinates are local to the animated props. Shading works from
either lens, with no camera images or baked light.
"""
import math

import bpy
import numpy as np

from actions import Curves
from fields import Graph


def fall(x):
    return 1./(1.+x*x)**2.


class Surface(Graph):
    def __init__(self,m):
        super().__init__(m.node_tree)
        self.material=m
        self.end=self.tree.nodes['Material Output']
        self.shader=self.tree.nodes['Principled BSDF']
        self.pins=self.shader.inputs
        self.parameters=[]
        self.path=self.node('ShaderNodeLightPath')
        self.geometry=self.node('ShaderNodeNewGeometry')
        self.camera=self.signal(self.path.outputs['Is Camera Ray'])
        self.p=self.scale(self.node('ShaderNodeTexCoord').outputs['Object'],1000.)
        self.x,self.y,self.z=self.split(self.p)

    def control(self,name,values):
        out=self.node('ShaderNodeValue',title=name).outputs[0]
        self.parameters.append((out,values))
        return self.signal(out)

    def relief(self,detail,depth):
        bump=self.node('ShaderNodeBump',title='Polish')
        bump.inputs['Strength'].default_value=.71
        bump.inputs['Distance'].default_value=depth
        self.link(detail,bump.inputs['Height'])
        self.link(bump.outputs['Normal'],self.pins['Normal'])

    def colour(self,rgb,power):
        self.link(rgb,self.pins['Emission Color'])
        self.link(power,self.pins['Emission Strength'])
        self.material.cycles.emission_sampling='NONE'

    def finish(self):
        self.arrange(self.end)
        if self.parameters:
            curves=Curves(self.tree,self.material.name+' · Temperature')
            for out,values in self.parameters:
                curves.add('Tumbler',out.path_from_id('default_value'),values,.00012)
            tr=self.tree.animation_data_create()
            tr.action=curves.action
            tr.action_slot=curves.action.slots[0]


def tumbler(g,t):
    x,y,z=g.x,g.y,g.z
    # Keep the seam on the back. Whole cells around the circumference
    # give every bead a fixed position as the glass is picked up.
    turn=g.math('ARCTAN2',x,-y)
    u=(turn/(2.*math.pi)+.5)*68.
    v=z*.312
    cell=g.xyz(u.floor(),v.floor(),7.)
    seed=g.node('ShaderNodeTexWhiteNoise',cell,title='Dew points')
    r,a,b=g.split(seed.outputs['Color'])
    radius=.037+.216*r*r
    dx=(u.fract()-(.31+.38*r))/radius
    dy=(v.fract()-(.31+.38*a))/radius
    distance=(dx*dx+dy*dy).sqrt()
    melt=np.power(t['Ice scale'],1./.56)
    cold=g.control('Chill',melt)
    wet=cold.ramp(.0,.58)*z.ramp(5.,17.)*z.ramp(88.,72.)
    bead=distance.ramp(1.06,.78)*wet*b.ramp(.45,.74)
    spark=fall(((dx+.29)**2.+(dy-.44)**2.).sqrt()/.33)
    pearl=bead*(.111+1.619*spark+.271*fall((distance-.78)/.129))
    g.relief(.004*(g.noise(g.p,.76)-.5)+bead*.68,.000237)
    # The corneal card and the return are long strips. Restrict the
    # two bright reflections to the first surface visible to the lens.
    n=g.geometry.outputs['Normal']
    camera=g.node('ShaderNodeVectorTransform',n,vector_type='NORMAL',convert_from='WORLD',convert_to='CAMERA')
    side=g.split(camera.outputs[0])[0]
    key=fall((side+.591+.00024*z)/.032)
    hair=fall((side+.479)/.012)
    fill=fall((side-.754+.0002*z)/.061)
    line=fall((side-.64)/.014)
    panel=z.ramp(2.,18.)*z.ramp(115.,111.)
    rim=fall((z-113.7)/.886)*(.071+1.73*key+2.88*fill)
    foot=fall((z-6.91)/2.54)*(.12+1.09*fill+.88*hair)
    dusk=g.control('Pendant',t['Landscape lighting'][:,20]*(1.-t['Blackout']))
    warm=panel*(.427*key+.261*hair)*(.416+.584*z.ramp(0.,107.))
    blue=panel*(.247*fill+.172*line)*(.36+.64*z.ramp(7.,21.))
    light=g.scale((1.,.899,.726),(.34+.66*dusk)*(warm+rim+foot))
    light=g.vec('ADD',light,g.scale((.861,.942,1.18),blue+pearl))
    haze=panel*(.027+.054*abs(side)**2.+.068*z.ramp(107.,52.)*z.ramp(9.,24.))
    light=g.vec('ADD',light,g.scale((.331,.563,.767),haze))
    # Low rays return through the maple. The foot and the face below
    # the cube see most of this reflection from the pendant.
    golden=dusk*fall((z-23.)/46.)*z.ramp(.1,6.)*(1.-.841*abs(side))
    light=g.vec('ADD',light,g.scale((.119,.057,.021),golden))
    g.colour(light,g.camera)
    shade=1.-.33*bead-.446*fall((abs(side)-.858)/.067)-.59*fall((z-4.46)/4.49)
    shade*=1.-.386*abs(side).ramp(.46,.9)
    dye=g.mix(g.camera,(.946,.978,.997,1.),g.scale((.794,.876,.985),shade))
    g.link(dye,g.pins['Base Color'])
    g.link(.043+.046*bead,g.pins['Roughness'])
    g.link(1.51,g.pins['IOR'])
    # The bottom of the glass is in contact with the maple. Give the
    # thick foot a much smaller shadow transmission than the side.
    clear=next(n for n in g.tree.nodes if n.type=='BSDF_TRANSPARENT')
    g.link(g.mix(z.ramp(.01,7.5),(.196,.201,.226,1.),(.853,.91,.964,1.)),clear.inputs[0])


def water(g,_t):
    radius=(g.x*g.x+g.y*g.y).sqrt()
    edge=fall((radius-33.67)/.939)
    g.colour((.664,.747,.939,1.),.058+.321*edge)
    g.link((.939,.962,.997,1.),g.pins['Base Color'])


def frost(g,t):
    # Scale the grain in the cube's coordinates, so rotation, slosh
    # and the disappearance of the ice carry its inclusions with it.
    p=g.p
    cloud=g.noise(p,.173,2.,.531)
    ridge=g.noise(p,.319,1.,.53,.413)
    ripple=g.noise(p,.531,1.,.5)
    frost=.56*cloud+.28*ridge+.16*ripple
    fissure=fall((ridge-.517)/.019)*ripple.ramp(.19,.519)+.78*fall((ripple-.584)/.032)*cloud.ramp(.48,.84)
    cells=g.node('ShaderNodeTexVoronoi',p,title='Captured air')
    cells.inputs['Scale'].default_value=.492
    gap=g.signal(cells.outputs['Distance'])
    size,_,mask=g.split(cells.outputs['Color'])
    air=fall((gap-(.037+.153*size*size))/.048)*mask.ramp(.31,.68)
    # Change the index at the moving waterline. The immersion of
    # each face depends on the same four tilts that drive the glass.
    cup=g.node('ShaderNodeTexCoord',object=bpy.data.objects['Tumbler'],title='Glass frame')
    x,y,z=g.split(g.scale(cup.outputs['Object'],1000.))
    hx=g.control('Door',t['Tumbler.towards door']-t['Tumbler.towards hall'])
    hy=g.control('Window',t['Tumbler.towards window']-t['Tumbler.away from window'])
    # A full tilt rises 6 mm in 36. Blender +Y is the window side.
    height=78.4+(hx*x+hy*y)/6.
    exposed=(z-height).ramp(-.34,.34)
    # A relative index below unity describes the ice-water interface.
    # The glass shader permits this even where the Principled slot clamps.
    ior=(1.31/1.333)*(1.-exposed)+1.31*exposed
    micro=.024+.089*frost+.075*fissure
    g.relief(.49*cloud+.31*ripple+.19*fissure,.00043)
    edge=g.signal(g.node('ShaderNodeLayerWeight').outputs['Facing'])**2.34
    colour=g.mix(frost.ramp(.161,.809),(.063,.178,.364,1.),(.811,.924,1.044,1.),'Frost')
    g.link(colour,g.pins['Base Color'])
    g.link(.427+micro,g.pins['Roughness'])
    g.link(0.,g.pins['Transmission Weight'])
    g.colour((.943,.976,1.09,1.),.087+.739*air+.209*fissure+.49*edge)
    clear=g.node('ShaderNodeBsdfGlass',(.932,.964,.999,1.),micro,ior,title='Immersion')
    g.link(g.pins['Normal'].links[0].from_socket,clear.inputs['Normal'])
    patch=.067+.111*frost+.803*edge+.553*air+.307*fissure
    blend=g.node('ShaderNodeMixShader',patch.min(1.),clear.outputs[0],g.shader.outputs[0])
    link=next(n for n in g.tree.nodes if n.type=='MIX_SHADER' and n!=blend)
    g.link(blend.outputs[0],link.inputs[1])


def focus(g,t):
    # Follow the real tumbler's footprint in the grain. Its rotation
    # remains vertical in the take and the water surface sloshes inside.
    obj=bpy.data.objects['Tumbler']
    coord=g.node('ShaderNodeTexCoord',object=obj,title='Glass above the maple')
    x,y,z=g.split(g.scale(coord.outputs['Object'],1000.))
    center=g.xyz(g.x-x+.001,g.y-y-.001,0.)
    dx,dy,_=g.split(g.vec('NORMALIZE',center))
    h=(g.z-z-630.).max(0.)
    d=(x*x+y*y).sqrt()
    along=x*dx+y*dy
    across=x*dy-y*dx
    cast=(((along-.34*(h+51.))*.67)**2.+across*across).sqrt()
    live=g.control('Tumbler',t['Tumbler'][:,0])*g.z.ramp(623.,630.)
    contact=d.ramp(43.,30.)*fall(h/9.)
    weight=1.-.54*fall(cast/(38.+.083*h))*fall(h/185.)
    weight*=1.-.772*contact-.244*fall((d-33.)/3.2)*fall(h/6.)
    arc=fall((cast-29.)/(4.+.089*h))*along.ramp(-16.,32.)
    cusp=fall((abs(across)-9.-.077*along)/4.2)*fall((along-52.)/19.)
    shaft=fall((((along-43.)*.5)**2.+(across+19.)**2.).sqrt()/7.9)
    lamp=g.control('Pendant',t['Landscape lighting'][:,20]*(1.-t['Blackout']))
    base=g.pins['Base Color']
    wood=base.links[0].from_socket
    dark=(1.-(1.-weight)*live).max(.015).named('Contact')
    g.link(g.scale(wood,dark),base)
    warm=g.scale((1.186,.776,.341),lamp*(.579*arc+.39*cusp))
    cool=g.scale((.214,.32,.634),shaft)
    g.colour(g.vec('ADD',warm,cool),live*fall(h/64.)*.739)


def dress(t):
    """Only the water enclosed by the tumbler has the bright meniscus."""
    cup=bpy.data.objects['Tumbler']
    ice=bpy.data.objects['Ice']
    water_slot=cup.material_slots['Set · Water']
    if water_slot.material.users>1:
        water_slot.material=water_slot.material.copy()
        water_slot.material.name='Set · Water · Meniscus'
    for mat,method in ((cup.material_slots['Set · Crystal'].material,tumbler),
                       (water_slot.material,water),(ice.active_material,frost),
                       (bpy.data.materials['Set · Timber · Maple'],focus)):
        g=Surface(mat)
        method(g,t)
        g.finish()
