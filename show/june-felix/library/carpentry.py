"""The herringbone floor and the strips of the kitchen table in Cycles."""

import math
import random

import bpy
import numpy as np

from rigging import up

BUTCHER_BLOCK=-4
PARQUET=-5


def wood(tree,bsdf,colour,top):
    """Follow each stave's own grain, including the quarter-turn in the floor."""
    def add(kind,title,x,y):
        n=tree.nodes.new('ShaderNode'+kind)
        n.name=n.label=title
        n.location=(x,y)
        return n
    link=tree.links.new
    uv=add('UVMap','Mill coordinates',-1790,134)
    uv.uv_map='Grain'
    source=uv.outputs[0]
    if top:
        # The butcher block runs across the short axis of the table.
        boards=add('TexBrick','Maple strips',-1411,550)
        link(source,boards.inputs['Vector'])
        boards.offset=0.
        for label,value in {'Scale':1.,'Row Height':.086,'Brick Width':4.,
                'Mortar Size':.00048,'Mortar Smooth':1.,'Bias':.18,
                'Color1':(.787,.619,.532,1.),'Color2':(1.,.971,.927,1.),
                'Mortar':(.371,.275,.159,1.)}.items():
            boards.inputs[label].default_value=value
        stain=add('MixRGB','Strip colour',-985,488)
        stain.blend_type='MULTIPLY'
        stain.inputs[0].default_value=1.
        link(colour,stain.inputs[1])
        link(boards.outputs['Color'],stain.inputs[2])
        colour=stain.outputs[0]
    tone=add('VectorMath','Lengthwise cut',-1411,-63)
    tone.operation='MULTIPLY'
    tone.inputs[1].default_value=(5.71,58.,1.)
    link(source,tone.inputs[0])
    noise=add('TexNoise','Figure',-1160,-63)
    for key,v in {'Scale':1.,'Detail':4.,'Distortion':.31,'Roughness':.511}.items():
        noise.inputs[key].default_value=v
    link(tone.outputs[0],noise.inputs['Vector'])
    figure=add('ValToRGB','Heartwood',-862,29)
    link(noise.outputs['Fac'],figure.inputs[0])
    a,b=figure.color_ramp.elements
    a.position=.235
    a.color=(.719,.632,.563,1.)
    b.position=.738
    b.color=(1.12,1.088,1.051,1.)
    rings=add('MixRGB','Oil finish',-373,430)
    rings.blend_type='MULTIPLY'
    rings.inputs[0].default_value=.88
    link(colour,rings.inputs[1])
    link(figure.outputs[0],rings.inputs[2])
    link(rings.outputs[0],bsdf.inputs['Base Color'])
    pores=add('TexNoise','Open pores',-861,-234)
    pores.inputs['Scale'].default_value=9.38
    pores.inputs['Detail'].default_value=2.
    link(tone.outputs[0],pores.inputs['Vector'])
    bump=add('Bump','Pores',-353,-98)
    bump.inputs['Distance'].default_value=.00036
    bump.inputs['Strength'].default_value=.231
    link(pores.outputs['Fac'],bump.inputs['Height'])
    link(bump.outputs[0],bsdf.inputs['Normal'])
    bsdf.inputs['Roughness'].default_value=.368 if top else .484
    bsdf.inputs['Coat Weight'].default_value=.19 if top else .13


def clip(path,index,bound,sign):
    """Clip one board to a wall, keeping the bevel off the hall floor."""
    out=[]
    for a,b in zip(path[-1:]+path[:-1],path):
        inside=(a[index]-bound)*sign>=0
        keep=(b[index]-bound)*sign>=0
        if inside!=keep:
            t=(bound-a[index])/(b[index]-a[index])
            out.append(tuple(x+t*(y-x) for x,y in zip(a,b)))
        if keep:
            out.append(b)
    return out


def parquet(collection,material):
    # The same 45 degree 4:1 cut and phase as the Metal parquet. Make
    # disconnected boards so an animator can lift one or change its stain.
    rng=random.Random(217319)
    verts,faces,coords,colors=[],[],[],[]
    step=1/(2*5.37)
    pitch=math.sqrt(2)*step
    gap=.00034/pitch
    for i in range(-41,42):
        for j in range(-41,42):
            if (i+j)%4:
                continue
            turn=(i+j)%8==0
            w,h=(1,4) if turn else (4,1)
            outline=[(gap,gap),(w-gap,gap),(w-gap,h-gap),(gap,h-gap)]
            path=[((i+s+j+t)*step,(i+s-j-t)*step) for s,t in outline]
            for axis,a,b in [(0,-2.135,2.34),(1,-2.336,4.723)]:
                path=clip(clip(path,axis,a,1),axis,b,-1)
            if len(path)<3:
                continue
            shade=rng.random()
            pigment=tuple((c/255.)**2.2*s for c,s in zip((174,115,81),
                          (.81+.311*shade,.68+.393*shade,.65+.511*shade)))+(1.,)
            shift=rng.uniform(-3,3)
            faces.append(tuple(range(len(verts),len(verts)+len(path))))
            for x,z in path:
                verts.append((x,-.00117,z))
                u=(x+z)*5.37-i
                v=(x-z)*5.37-j
                along,across=(v,u) if turn else (u,v)
                coords.append((shift+pitch*along,pitch*across))
                colors.append(pigment)
    v=np.array(verts,dtype=np.float32)
    mesh=bpy.data.meshes.new('Parquet')
    mesh.from_pydata(up(v,1.),[],faces)
    mesh.update()
    if mesh.validate() or len(mesh.polygons)!=len(faces):
        raise ValueError('Invalid floor boards')
    mesh.uv_layers.new(name='Grain').data.foreach_set('uv',np.asarray(coords,dtype='f4').ravel())
    layer=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    layer.data.foreach_set('color',np.array(colors,dtype='f4').ravel())
    mesh.materials.append(material)
    obj=bpy.data.objects.new(mesh.name,mesh)
    collection.objects.link(obj)
    backing=obj.modifiers.new('Thickness','SOLIDIFY')
    backing.thickness=.003
    bevel=obj.modifiers.new('Planed edges','BEVEL')
    bevel.width=.000616
    bevel.segments=2
    bevel.limit_method='ANGLE'
    bevel.angle_limit=.48
    return obj
