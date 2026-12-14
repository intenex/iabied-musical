"""Finishes for close work on the portable apartment.

Use the film's point attributes for the varnish, bread and individual
glazed tiles. Keep moving detail on the prop, including the printed
sheets and the slice of bread as it compresses.
"""

import bpy
import numpy as np

from actions import Curves
from fields import Graph
from street import smooth


# The carton uses the same basic surface as the kettle, the ice cream
# on the spoon uses paint. Give both portions one material of their own.
VANILLA=-7


def record(name,mesh,v,q,faces):
    if name=='City':
        return
    def attribute(label,values):
        vector=values.ndim>1
        a=mesh.attributes.new(label,'FLOAT_VECTOR' if vector else 'FLOAT','POINT')
        a.data.foreach_set('vector' if vector else 'value',np.ascontiguousarray(values,dtype='f4').ravel())

    attribute('Lustre',v[:,7])
    if name=='Ice cream' or name=='Spoon':
        marks=v[q[:,0]]
        if name=='Ice cream':
            use=(marks[:,3]==11)&np.isclose(marks[:,7],.56)
        else:
            use=(marks[:,3]==0)&np.isclose(marks[:,7],.45)
        if not np.any(use):
            raise ValueError('No ice cream on '+name)
        faces[use]=(11,VANILLA,0)
    if name=='Sandwich':
        attribute('Crust',v[:,15])
        attribute('Baker',v[:,12:15])
    if np.any(v[:,3]==21):
        attribute('Kiln',v[:,12:15])
        attribute('Glaze',v[:,15])


class Finish(Graph):
    def __init__(self,mat):
        super().__init__(mat.node_tree)
        self.pins=self.tree.nodes['Principled BSDF'].inputs
        self.end=self.tree.nodes['Material Output']
        self.binder=self.pins['Base Color']
        self.colour=self.binder.links[0].from_socket

    def attr(self,label,slot='Fac'):
        out=self.node('ShaderNodeAttribute',title=label,attribute_name=label).outputs[slot]
        return self.signal(out) if slot=='Fac' else out

    def millimetres(self):
        coord=self.node('ShaderNodeTexCoord',title='On the prop').outputs['Object']
        return self.scale(coord,1000.)

    def bump(self,height,depth,label):
        n=self.node('ShaderNodeBump',title=label)
        n.inputs['Strength'].default_value=.54
        n.inputs['Distance'].default_value=depth
        self.link(height,n.inputs['Height'])
        if self.pins['Normal'].is_linked:
            self.link(self.pins['Normal'].links[0].from_socket,n.inputs['Normal'])
        self.link(n.outputs[0],self.pins['Normal'])

    def dye(self,colour):
        self.colour=self.vec('MULTIPLY',self.colour,colour)

    def finish(self,rough):
        self.link(self.colour,self.binder)
        self.link(rough,self.pins['Roughness'])
        self.arrange(self.end)


def paper(g,kind):
    if kind.startswith('Print'):
        # UV lives on the paper, even through the curl and the reverse.
        uv=g.node('ShaderNodeUVMap',uv_map='Artwork').outputs[0]
        coord=g.vec('MULTIPLY',uv,(210.,297.,1.))
    else:
        coord=g.millimetres()
    fine=g.noise(coord,.72,1.3)-.5
    flock=g.noise(coord,.12,1.1)-.5
    cloud=g.noise(coord,.02,2.)-.5
    thread=fine+.55*flock+.5*cloud
    g.colour=g.scale(g.colour,1.+.121*thread)
    g.bump(thread,.000108,'Fibre')
    rough=g.attr('Lustre')+.073*fine
    if kind in ('Print · Photo','Print · Sketch','Print · Class portrait','Print · Pier'):
        g.link(.14,g.pins['Coat Weight'])
        g.link(.37,g.pins['Coat Roughness'])
    g.finish(rough)


def porcelain(g,kind):
    tile=kind=='Tile'
    metal=kind in ('Steel','Brass')
    wall=kind=='Plaster'
    if tile:
        # A separate origin for each tile keeps the glaze from flowing
        # across the grout. Preserve the roughness of the individual runs.
        u,v,batch=g.split(g.attr('Kiln','Vector'))
        point=g.xyz(.024*u+19.*batch,.024*v+19.*batch,0.)
        flow=g.noise(point,1.,2.,.51,.26,'Flow')
        g.bump(flow,.000602,'Fired glaze')
        g.colour=g.scale(g.colour,1.+.048*(flow-.5))
        g.finish((g.attr('Lustre')+.048*(flow-.5)+.027*g.attr('Glaze')).min(.383).max(.18))
        return
    position=g.millimetres()
    ground=g.noise(position,.017,2.,.57,.37,'Ground')-.5
    finish=g.noise(position,.082,2.)-.5
    dye=.134 if wall else .049
    g.colour=g.scale(g.colour,1.+dye*(ground+.51*finish))
    if metal:
        brush=g.vec('MULTIPLY',position,(.164,.39,2.24))
        scratch=g.noise(brush,1.,1.,.48,.03,'Brushing')-.5
        g.bump(scratch,.000029,'Brushed grain')
        g.link(.271,g.pins['Anisotropic'])
        finish=finish+.61*scratch
    elif wall:
        g.bump(.37*finish+ground,.00057,'Plaster')
    else:
        g.bump(finish+.57*ground,.00017,'Enamel')
    g.finish((g.attr('Lustre')+.039*finish+.016*ground).min(.948).max(.078))


def bread(g):
    x,y,z=g.split(g.attr('Baker','Vector'))
    q=g.xyz(x+.26*z,y+.46*z,0.)
    # The upper and lower slices carry different cuts through the crumb.
    coarse=g.noise(q,.083,1.,.53,.149)
    fleck=g.noise(q,.72,1.,.533)-.5
    crust=g.attr('Crust')
    pits=(g.noise(q,.612,1.,.51)+.066*fleck).ramp(.614,.819)*(1.-.77*crust)
    toast=.68*coarse+.32*g.noise(q,.269,1.)
    g.dye(g.mix(toast.ramp(.33,.813),(1.091,1.08,.979,1.),(.79,.619,.493,1.),'Toast'))
    g.colour=g.scale(g.colour,(1.+.423*fleck+.112*(coarse-.5))*(1.-.42*pits))
    g.bump(.21*fleck-.71*pits,.000812,'Crumb')
    g.link(.127,g.pins['Subsurface Weight'])
    g.link(.00193,g.pins['Subsurface Scale'])
    g.finish(.711+.153*pits-.11*crust)


def dessert(g,t):
    # The vanilla starts going glossy before it loses its shape. Match
    # the clock used by the native surface, independent of the scoop key.
    value=g.node('ShaderNodeValue',title='Softening').outputs[0]
    curves=Curves(g.tree,'Vanilla · Thaw')
    curves.add('Temperature',value.path_from_id('default_value'),smooth(.99,1.87,t['Clock']),.00004)
    data=g.tree.animation_data_create()
    data.action=curves.action
    data.action_slot=curves.action.slots[0]
    soft=g.signal(value)
    crystal=g.noise(g.millimetres(),1.31,1.7,.61,.086,'Milk ice')
    g.dye(g.mix(soft,(1.,1.,1.,1.),(1.,1.068,1.084,1.),'Melt'))
    g.bump((1.-soft)*crystal,.000147,'Cold crystals')
    g.link(.21+.116*soft,g.pins['Subsurface Weight'])
    g.link(.00284,g.pins['Subsurface Scale'])
    g.link(.071+.129*soft,g.pins['Coat Weight'])
    g.link(.267-.119*soft,g.pins['Coat Roughness'])
    g.finish(.56-.37*soft+.073*(crystal-.5)*(1.-soft))


def fit(t):
    for mat in bpy.data.materials:
        if not mat.name.startswith('Set · '):
            continue
        kind=mat.name[6:]
        if kind.startswith('Print · ') or kind=='Paper':
            paper(Finish(mat),kind)
        elif kind in ('Steel','Brass','Ceramic','Paint','Tile','Plaster'):
            porcelain(Finish(mat),kind)
        elif kind=='Bread':
            bread(Finish(mat))
        elif kind=='Vanilla':
            dessert(Finish(mat),t)
