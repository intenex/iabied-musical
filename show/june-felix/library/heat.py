"""Local volumes for the moving kettle, the tea and the blue gas ring.

Cycles evaluates these in 3D. Moving the camera or putting a hand in front
changes the depth of visible mist without any compositor masks. No smoke
cache or per-frame handler is required.
"""

import bpy
import numpy as np

from actions import Curves
from set_design import LIGHT_SCALE


def domain(name,limits,group):
    x,y,z=limits
    points=[(i,j,k) for k in z for i,j in ((x[0],y[0]),(x[1],y[0]),(x[1],y[1]),(x[0],y[1]))]
    faces=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    obj=bpy.data.objects.new(name,mesh)
    obj.display_type='WIRE'
    obj.visible_shadow=False
    obj.visible_diffuse=False
    group.objects.link(obj)
    return obj


class Volume:
    """Build named, editable shader controls and lay them out by dependency."""
    def __init__(self,obj,step):
        m=bpy.data.materials.new('Set · '+obj.name)
        m.use_nodes=True
        obj.data.materials.append(m)
        m.cycles.volume_step_rate=step
        self.tree=m.node_tree
        self.tree.nodes.clear()
        self.curves=Curves(self.tree,obj.name+' · Heat')
        self.p=self.node('TexCoord','From source').outputs['Object']
        self.x,self.y,self.z=self.node('SeparateXYZ','Metres',self.p).outputs

    def node(self,kind,title,*args):
        n=self.tree.nodes.new('ShaderNode'+kind)
        if title:
            n.label=n.name=title
        for pin,source in zip(n.inputs,args):
            if isinstance(source,bpy.types.NodeSocket):
                self.tree.links.new(source,pin)
            else:
                pin.default_value=source
        return n

    def key(self,label,values):
        out=self.node('Value',label).outputs[0]
        self.curves.add('Heat',out.path_from_id('default_value'),values,.00003)
        return out

    def math(self,op,*args):
        n=self.node('Math','',*args)
        n.operation=op
        return n.outputs[0]

    def ramp(self,x,low,high,a=0.,b=1.):
        n=self.node('MapRange','',x,low,high,a,b)
        n.interpolation_type='SMOOTHSTEP'
        return n.outputs[0]

    def vector(self,x,y,z):
        return self.node('CombineXYZ','',x,y,z).outputs[0]

    def finish(self,density,emit,colour):
        mist=self.node('VolumePrincipled','Medium')
        mist.inputs['Density Attribute'].default_value=''
        mist.inputs['Color'].default_value=(.911,.944,.992,1.)
        mist.inputs['Emission Color'].default_value=(*colour,1.)
        for pin,value in [('Density',density),('Emission Strength',emit)]:
            if isinstance(value,bpy.types.NodeSocket):
                self.tree.links.new(value,mist.inputs[pin])
            else:
                mist.inputs[pin].default_value=value
        end=self.node('OutputMaterial','Volume')
        self.tree.links.new(mist.outputs[0],end.inputs['Volume'])
        levels={}
        def level(n):
            if n not in levels:
                levels[n]=1+max((level(e.from_node) for pin in n.inputs for e in pin.links),default=-1)
            return levels[n]
        level(end)
        for rank in set(levels.values()):
            nodes=[n for n in levels if levels[n]==rank]
            for i,n in enumerate(nodes):
                n.location=(238*(rank-levels[end]),(len(nodes)*.5-i)*375)
                if n.type in ('MATH','COMBXYZ'):
                    n.hide=True
        data=self.tree.animation_data_create()
        data.action=self.curves.action
        data.action_slot=self.curves.action.slots[0]


def vapour(g,t):
    # Local X follows the nozzle. The older end of the plume trails the
    # last 307 ms of kettle travel. Tea starts a shorter vertical plume.
    m=g.math
    z=g.z
    fresh=t['Cup steam']
    heat=t['Boil']
    push=g.key('Jet',(.063+.066*heat)*(1.-fresh))
    tail=g.ramp(z,0.,.136)
    along=m('MULTIPLY_ADD',tail,g.key('Along',t['Drift along']),
            m('MULTIPLY',push,m('SUBTRACT',1.,m('EXPONENT',m('MULTIPLY',z,-1/.066)))))
    along=m('MULTIPLY_ADD',z,g.key('Slope',.053+.018*fresh),along)
    across=m('MULTIPLY',tail,g.key('Across',t['Drift across']))
    radius=m('MULTIPLY_ADD',z,g.key('Spread',.186-.037*fresh),g.key('Lip',.0047+.0073*fresh))
    # Roll the eddies up through the column. 4D noise changes their
    # silhouette as they rise. Keep the outlet locked to the source.
    seconds=t['Seconds in scene']*t['Steam'][:,0]
    phase=g.key('Rise',-.212*seconds)
    travel=m('ADD',z,phase)
    coords=g.vector(m('SUBTRACT',g.x,along),m('SUBTRACT',g.y,across),0.)
    noise=g.node('TexNoise','Eddies')
    noise.noise_dimensions='4D'
    pos=g.vector(m('MULTIPLY',g.x,.41),m('MULTIPLY',g.y,.41),travel)
    g.tree.links.new(pos,noise.inputs['Vector'])
    g.tree.links.new(g.key('Curl',.643*seconds),noise.inputs['W'])
    noise.inputs['Scale'].default_value=11.3
    noise.inputs['Detail'].default_value=3.25
    noise.inputs['Distortion'].default_value=.76
    bend=g.node('VectorMath','Centre line',noise.outputs['Color'],(.5,.5,.5))
    bend.operation='SUBTRACT'
    tilt=m('MULTIPLY',radius,g.ramp(z,0.,.044,0.,4.6))
    curl=g.node('VectorMath','Turbulence',bend.outputs[0],g.vector(tilt,tilt,0.),coords)
    curl.operation='MULTIPLY_ADD'
    distance=g.node('VectorMath','Distance',curl.outputs[0])
    distance.operation='LENGTH'
    x=m('DIVIDE',distance.outputs['Value'],radius)
    gaussian=m('EXPONENT',m('MULTIPLY',-1.21,m('MULTIPLY',x,x)))
    fade=g.ramp(m('DIVIDE',z,g.key('Height',.432-.196*fresh)),1.,.0)
    fall=m('MULTIPLY',g.ramp(z,.001,.011),m('MULTIPLY',fade,fade))
    power=(.116+.56*heat)*np.clip(heat/.25,0.,1.)*(1.-.45*fresh)
    folds=m('MULTIPLY',gaussian,g.ramp(noise.outputs['Fac'],.27,.74))
    density=m('DIVIDE',m('MULTIPLY',folds,m('MULTIPLY',fall,g.key('Steam',power))),
              m('ADD',radius,.002))
    g.finish(density,m('MULTIPLY',density,2.74*LIGHT_SCALE),(.92,.924,.998))


def flame(g,t):
    # The same 46 ports, direction of lean and two moving pressure
    # waves as the film. Emission is integrated per metre in Cycles.
    m=g.math
    a=m('ARCTAN2',g.x,m('MULTIPLY',g.y,-1.))
    h=m('DIVIDE',g.z,.023)
    time=g.key('Burner time',t['Seconds in scene']*t['Burner'][:,0])
    sine=m('SINE',m('MULTIPLY_ADD',a,13.,m('MULTIPLY',time,24.)))
    cosine=m('COSINE',m('MULTIPLY_ADD',a,-7.,m('MULTIPLY',time,17.)))
    flicker=m('MULTIPLY',m('ADD',sine,cosine),.5)
    height=m('MULTIPLY_ADD',flicker,.19,1.02)
    radial=m('SQRT',m('MULTIPLY_ADD',g.x,g.x,m('MULTIPLY',g.y,g.y)))
    width=m('MULTIPLY_ADD',h,m('MULTIPLY_ADD',flicker,.0022,.019),.084)
    radius=m('ABSOLUTE',m('SUBTRACT',radial,width))
    cone=m('COSINE',m('MULTIPLY_ADD',a,46.,m('MULTIPLY',h,.81)))
    core=m('MULTIPLY',g.ramp(cone,.13,.91),g.ramp(h,height,.13))
    blue=m('MULTIPLY',core,g.ramp(radius,.0051,0.))
    outer=m('MULTIPLY',g.ramp(h,1.42,-.32),g.ramp(radius,.011,0.))
    strength=m('MULTIPLY_ADD',blue,636.,m('MULTIPLY',outer,82.))
    g.finish(0.,m('MULTIPLY',strength,g.key('Gas',t['Flame']*LIGHT_SCALE)),(.061,.406,1.43))


def make_volumes(group,t,motion):
    for name,box,step,build in (
        ('Steam',((-.166,.501),(-.251,.271),(0.,.432)),.60,vapour),
        ('Burner',((-.123,.123),(-.123,.123),(-.001,.034)),.17,flame),
    ):
        if np.any(t[name][:,0]):
            obj=domain(name,box,group)
            motion(obj,t)
            build(Volume(obj,step),t)
