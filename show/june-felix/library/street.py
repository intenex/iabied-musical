"""Distant windows, haze and changing sky on the portable apartment stage.

The native renderer shades the miniature street after it shades the interior.
Give the same geometry three lighting states in Cycles. The roofline and the
loose balcony pieces can still be moved without repainting a backdrop.
"""

import bpy
import numpy as np

STATES = ('Night', 'Daybreak', 'Direct sun')


def smooth(a,b,value):
    u=np.clip((value-a)/(b-a),0.,1.)
    return u*u*(3.-2.*u)


def street_colours(mesh,v,base):
    # Bake the far field into editable colour layers on the actual blocks.
    # All coordinates here are still in the stage's millimetres.
    p=v[:,:3]*.001
    x,y,z=p.T
    nx,ny,nz=v[:,4:7].T
    east=(z>1.8)&(x>3.)
    distance=np.where(east,x,-z)
    horizon=smooth(.173,-.081,(y-1.4)/np.maximum(distance,1))
    haze=smooth(6,44,distance)*(.772+.232*horizon)
    facing=np.clip(-.72*nx+.45*ny+.56*nz,0,1)
    brick=np.clip(15*base[:,0],0,1)[:,None]
    stone=(1-brick)*[.53,.643,.955]+brick*[1.28,1.033,.882]
    panes=v[:,3]==26
    blind=v[:,14]
    strength=v[:,7]*np.where(blind>0,1.-.845*blind,1.)
    for i,state in enumerate(STATES):
        if i==0:
            fog=np.array([.031,.096,.233])
            wall=(base*.33+[.003,.011,.024])*(.55+.62*facing[:,None])
            window=[.008,.017,.046]+base*strength[:,None]
        else:
            fog=np.array([1.21,1.18,1.24])
            early=[.49,.589,.835]
            glass=np.array([.22,.363,.536])
            if i==2:
                early=[.618,.476,.425]
                fog=fog*.34+np.array([2.41,1.19,.489])*.66
                fog=fog+.51*horizon[:,None]*[.961,.397,.113]
                glint=smooth(.04,.68,nx+.46)*(.54+.46*horizon)
                glass=glass+glint[:,None]*[1.3,.41,-.262]
            wall=early*stone*(.42+.463*facing[:,None])
            if i==2:
                wall+=smooth(.082,.68,ny-.66*nx)[:,None]*[1.365,.613,.206]*(.74+.26*brick)
            window=[.167,.249,.371]+.669*glass*(.28+.58*base)+base*(strength*.027)[:,None]
        factor=haze[:,None]*np.where(panes[:,None],.571,.617)
        pigment=(1.-factor)*np.where(panes[:,None],window,wall)+factor*fog
        rgba=np.ones((len(v),4),dtype=np.float32)
        rgba[:,:3]=np.maximum(0,pigment)
        layer=mesh.color_attributes.new(name=state,type='FLOAT_COLOR',domain='POINT')
        layer.data.foreach_set('color',rgba.ravel())


def skyline(tree,kind):
    """Build native node graphs. The two mix factors receive timeline keys."""
    nodes=tree.nodes
    def add(kind,label,x,y):
        n=nodes.new('ShaderNode'+kind)
        n.name=n.label=label
        n.location=(x,y)
        return n
    def plug(value,pin):
        if isinstance(value,bpy.types.NodeSocket):
            tree.links.new(value,pin)
        else:
            pin.default_value=(*value,1.) if isinstance(value,tuple) else value
    def mix(label,x,y,one,two,weight=0.,mode='MIX'):
        node=add('MixRGB',label,x,y)
        node.blend_type=mode
        plug(weight,node.inputs[0])
        plug(one,node.inputs[1])
        plug(two,node.inputs[2])
        return node.outputs[0]
    def ramp(label,x,y,source,lo,hi):
        n=add('MapRange',label,x,y)
        n.interpolation_type='SMOOTHSTEP'
        plug(source,n.inputs[0])
        n.inputs[1].default_value=lo
        n.inputs[2].default_value=hi
        return n.outputs[0]
    def vector(label,x,y,source,axis,op='DOT_PRODUCT'):
        n=add('VectorMath',label,x,y)
        n.operation=op
        plug(source,n.inputs[0])
        n.inputs[1].default_value=axis
        return n.outputs['Value' if op in ('DOT_PRODUCT','DISTANCE') else 'Vector']
    if kind==15:
        # Incoming points from a visible patch towards the camera. Work
        # in angles so clouds and the star hold still during a dolly.
        incoming=add('NewGeometry','Ray to camera',-2040,130).outputs['Incoming']
        slope=vector('Down',-1820,310,incoming,(0.,0.,-1.))
        low=ramp('Horizon',-1600,310,slope,.31,-.062)
        direction=vector('High cirrus',-1820,-85,incoming,(3.4,3.4,16.),'MULTIPLY')
        noise=add('TexNoise','Clouds',-1590,-80)
        noise.inputs['Scale'].default_value=1.
        noise.inputs['Detail'].default_value=4.
        plug(direction,noise.inputs['Vector'])
        haze=ramp('Haze',-1370,-80,noise.outputs['Fac'],.31,.72)
        star=vector('Star direction',-1790,826,incoming,(.091935,-.988555,-.119615),'DISTANCE')
        pin=ramp('Pinpoint',-1566,818,star,.00384,0.)
        night=mix('Sodium haze',-1110,800,(.002,.006,.031),(.013,.057,.161),low)
        night=mix('One star',-873,800,night,(16.,19.,24.),pin,'ADD')
        blue=mix('Morning',-1100,490,(.39,.82,1.49),(1.68,1.58,1.62),low)
        blue=mix('Layer',-873,490,blue,(.236,.29,.48),haze,'ADD')
        sun=vector('Solar direction',-1578,-407,incoming,(.41442,-.88175,-.22573),'DISTANCE')
        glow=ramp('Aureole',-1290,-447,sun,.43,0.)
        amber=mix('Warm horizon',-1100,177,(.522,.869,1.43),(3.82,1.95,.93),low)
        amber=mix('Lower edges',-873,177,amber,(.61,.384,.167),haze,'ADD')
        amber=mix('Early sun',-652,176,amber,(2.42,1.34,.65),glow,'ADD')
    else:
        def layer(name,y):
            n=add('VertexColor',name+' colour',-733,y)
            n.layer_name=name
            return n.outputs['Color']
        night,blue,amber=[layer(name,670-225*i) for i,name in enumerate(STATES)]
    day=mix('Daybreak',-418,630,night,blue)
    colour=mix('Direct sun',-175,462,day,amber)
    shader=nodes.get('Principled BSDF')
    nodes.remove(shader)
    n=add('Emission','Street',80,398)
    plug(colour,n.inputs['Color'])
    n.inputs['Strength'].default_value={15:1.17,25:.89,26:.99}[kind]
    tree.links.new(n.outputs[0],nodes['Material Output'].inputs['Surface'])
