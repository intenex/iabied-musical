"""Small helpers for building editable Geometry Nodes and Cycles graphs.

The Python code only runs in the exporter. Every expression it constructs
becomes ordinary nodes in the file, including the clock and the random fields.
"""

from collections import defaultdict

import bpy
import numpy as np


class Signal:
    """A scalar node output, with operators in the order used by the film."""
    def __init__(self,graph,pin):
        self.g=graph
        self.pin=pin

    def __add__(self,b):return self.g.math('ADD',self,b)
    def __radd__(self,b):return self+b
    def __sub__(self,b):return self.g.math('SUBTRACT',self,b)
    def __rsub__(self,b):return self.g.math('SUBTRACT',b,self)
    def __mul__(self,b):return self.g.math('MULTIPLY',self,b)
    def __rmul__(self,b):return self*b
    def __truediv__(self,b):return self.g.math('DIVIDE',self,b)
    def __rtruediv__(self,b):return self.g.math('DIVIDE',b,self)
    def __abs__(self):return self.g.math('ABSOLUTE',self)
    def __neg__(self):return self*(-1.)
    def __pow__(self,b):return self.g.math('POWER',self,b)
    def sin(self):return self.g.math('SINE',self)
    def cos(self):return self.g.math('COSINE',self)
    def floor(self):return self.g.math('FLOOR',self)
    def fract(self):return self.g.math('FRACT',self)
    def sqrt(self):return self.g.math('SQRT',self)
    def min(self,b):return self.g.math('MINIMUM',self,b)
    def max(self,b):return self.g.math('MAXIMUM',self,b)
    def mad(self,scale,add):return self.g.math('MULTIPLY_ADD',self,scale,add)

    def ramp(self,a,b,low=0.,high=1.,smooth=True):
        n=self.g.node('ShaderNodeMapRange',self,a,b,low,high)
        n.clamp=True
        n.interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR'
        return Signal(self.g,n.outputs[0])

    def named(self,label):
        self.pin.node.label=label
        return self


class Graph:
    def __init__(self,tree):
        self.tree=tree

    def link(self,value,pin):
        if isinstance(value,Signal):
            value=value.pin
        if isinstance(value,bpy.types.NodeSocket):
            self.tree.links.new(value,pin)
        elif value is not None:
            pin.default_value=value

    def node(self,kind,*args,title=None,**kwargs):
        n=self.tree.nodes.new(kind)
        if title:
            n.label=n.name=title
        for attr,value in kwargs.items():
            setattr(n,attr,value)
        for pin,arg in zip(n.inputs,args):
            self.link(arg,pin)
        return n

    def math(self,op,*args):
        return Signal(self,self.node('ShaderNodeMath',*args,operation=op).outputs[0])

    def signal(self,socket):
        return Signal(self,socket)

    def xyz(self,*values):
        return self.node('ShaderNodeCombineXYZ',*values).outputs[0]

    def split(self,xyz,label=None):
        return tuple(self.signal(out) for out in self.node('ShaderNodeSeparateXYZ',xyz,title=label).outputs)

    def vec(self,op,*args):
        n=self.node('ShaderNodeVectorMath',*args,operation=op)
        if op in ('DOT_PRODUCT','DISTANCE','LENGTH'):
            return self.signal(n.outputs['Value'])
        return n.outputs['Vector']

    def scale(self,v,k):
        return self.vec('SCALE',v,None,None,k)

    def mix(self,weight,first,last,label=None):
        return self.node('ShaderNodeMixRGB',weight,first,last,title=label).outputs[0]

    def noise(self,coord,scale,detail=3.,roughness=.55,distortion=0.,title=None):
        n=self.node('ShaderNodeTexNoise',coord,title=title)
        for key,value in [('Scale',scale),('Detail',detail),('Roughness',roughness),('Distortion',distortion)]:
            self.link(value,n.inputs[key])
        return self.signal(n.outputs['Fac'])

    def arrange(self,end):
        # Lay out in dependency order. Work backwards from the output
        # and keep closely related inputs together. Collapsed arithmetic
        # leaves room for the editable simulation and material controls.
        inputs=defaultdict(list)
        for e in self.tree.links:
            inputs[e.to_node].append(e.from_node)
        depth={}
        def assign(n,d):
            if depth.get(n,-1)>=d:return
            depth[n]=d
            for other in inputs[n]:assign(other,d+1)
        assign(end,0)
        levels=defaultdict(list)
        for n,rank in depth.items():levels[rank].append(n)
        x=450
        for i in range(len(levels)):
            stack=levels[i]
            y=0.
            for n in stack:
                if n.type in ('MATH','VECT_MATH','SEPXYZ','COMBXYZ','MAP_RANGE') and not n.label:
                    n.hide=True
                n.location=x,-y
                y+=92 if n.hide else 795 if n.type=='BSDF_PRINCIPLED' else 511 if n.type in (
                    'TEX_NOISE','TEX_BRICK','TEX_SKY') else 354
            for n in stack:n.location.y+=y*.5
            x-=max(266,max(n.width for n in stack)+100)


class Motion(Graph):
    def __init__(self,obj,title):
        self.obj=obj
        mod=obj.modifiers.new(title,'NODES')
        mod.node_group=bpy.data.node_groups.new(title,'GeometryNodeTree')
        super().__init__(mod.node_group)
        for use in ('INPUT','OUTPUT'):
            self.tree.interface.new_socket(name='Geometry',in_out=use,socket_type='NodeSocketGeometry')
        self.shape=self.node('NodeGroupInput').outputs['Geometry']
        self.point=self.node('GeometryNodeInputPosition').outputs[0]
        self.seconds=((self.signal(self.node('GeometryNodeInputSceneTime').outputs['Frame'])-1.)/30.).named('Film seconds')

    def attribute(self,label,values):
        mesh=self.obj.data
        vector=values.ndim==2
        kind='FLOAT_VECTOR' if vector else 'FLOAT'
        layer=mesh.attributes.new(label,kind,'POINT')
        layer.data.foreach_set('vector' if vector else 'value',np.ascontiguousarray(values,'f4').ravel())
        out=self.node('GeometryNodeInputNamedAttribute',label,title=label,data_type=kind).outputs['Attribute']
        return out if vector else self.signal(out)

    def reference(self,obj):
        return self.node('GeometryNodeObjectInfo',obj,title=obj.name,transform_space='RELATIVE').outputs

    def finish(self,offset,selection=None):
        result=self.node('GeometryNodeSetPosition',self.shape,selection,None,offset)
        end=self.node('NodeGroupOutput',result.outputs[0])
        self.arrange(end)
