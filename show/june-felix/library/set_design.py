"""Kitchen and prop surfaces for the editable Blender set.

The shader graphs use packed artwork and Blender's native nodes. Geometry,
colour and texture coordinates come directly from the book meshes.
"""

import bpy
import numpy as np

from make_cast import part
from rigging import up
from surfaces import texture

LIGHT_SCALE=2.**-1.14
FINISHES = {
    0:('Paint',.59), 8:('Cotton',.75), 9:('Timber',.48), 10:('Brass',.33),
    11:('Ceramic',.29), 12:('Practical',.41), 13:('Crystal',.07), 14:('Paper',.74),
    15:('Sky',1.), 16:('Fleece',.87), 18:('Print',.67), 19:('Display',.25),
    20:('Plaster',.88), 21:('Tile',.32), 22:('Steel',.28), 23:('Bread',.77),
    24:('Foliage',.51), 25:('Masonry',.86), 26:('Apartments',.75),
    27:('Water',.081), 28:('Ice',.23), 29:('Cloth',.87), 31:('Feathers',.79),
}
PRINTS = ('Offer','Overture','School','Ada','Postcard','Chat','Mail','Carton',
          'Calendar','Cookbook','Photo','Sketch','Feed','Company','Reply',
          'Back','Peas','Berries','Waffles','Landscape','Number 4B','Keyboard',
          'Class portrait','Pier','Inlet')


def page_image(folder,page):
    # CoreGraphics starts the buffer at the top. Convert once when packing.
    pixels = np.fromfile(folder/'pages'/f'{page}.rgba',dtype=np.uint8).reshape(1792,1280,4)
    image = texture(folder/'pages',PRINTS[page],pixels[::-1,:,:3].astype(np.float32)/255,linear=True)
    image.colorspace_settings.name='sRGB'
    return image


def material(folder,key):
    kind,page,emission = key
    label,rough = FINISHES[kind]
    title = 'Set · '+label
    if page>=0:
        title+=' · '+PRINTS[page]
    elif emission:
        title+=' · '+str(emission)
    m=bpy.data.materials.new(title)
    m.use_nodes=True
    t=m.node_tree
    shader=t.nodes.get('Principled BSDF')
    shader.location=(100,260)
    t.nodes.get('Material Output').location=(450,260)
    pins=shader.inputs
    pins['Roughness'].default_value=rough
    pins['Specular IOR Level'].default_value=.33
    if page>=0:
        tex=t.nodes.new('ShaderNodeTexImage')
        tex.image=page_image(folder,page)
        tex.extension='REPEAT' if page==7 else 'EXTEND'
    else:
        tex=t.nodes.new('ShaderNodeVertexColor')
        tex.layer_name='Pigment'
    tex.location=(-520,420)
    t.links.new(tex.outputs['Color'],pins['Base Color'])
    if kind in (10,22):
        pins['Metallic'].default_value=.83
    if kind in (11,21):
        pins['Coat Weight'].default_value=.23
        pins['Coat Roughness'].default_value=.27
    if kind in (8,16,29):
        pins['Sheen Weight'].default_value=.19
    if kind in (13,27,28):
        pins['Transmission Weight'].default_value=.96
        pins['IOR'].default_value={13:1.5,27:1.333,28:1.31}[kind]
    if kind in (12,15,19,26):
        t.links.new(tex.outputs['Color'],pins['Emission Color'])
        pins['Emission Strength'].default_value=emission
    if kind in (8,9,14,16,20,23,24,25,29):
        # Anchor the grain to the object's own coordinate frame. Changing
        # the pose of the chair or the camera never slides the detail.
        coords=t.nodes.new('ShaderNodeTexCoord')
        coords.location=(-1170,-20)
        direction=t.nodes.new('ShaderNodeVectorMath')
        direction.operation='MULTIPLY'
        direction.inputs[1].default_value=(2.,.14,2.) if kind==9 else (1.,1.,1.)
        direction.location=(-951,-20)
        noise=t.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=124 if kind==9 else 79 if kind in (20,25) else 530
        noise.inputs['Detail'].default_value=3.
        noise.location=(-716,-20)
        bump=t.nodes.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value=.00063 if kind!=25 else .003
        bump.inputs['Strength'].default_value=.27
        bump.location=(-178,-40)
        t.links.new(coords.outputs['Object'],direction.inputs[0])
        t.links.new(direction.outputs[0],noise.inputs['Vector'])
        t.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        t.links.new(bump.outputs['Normal'],pins['Normal'])
    return m


def finish(v):
    kind=v[:,3].astype(np.int32)
    sheet=np.where(np.isin(kind,(18,19)),np.rint(v[:,14]),-1).astype(np.int32)
    # The per-window power is continuous in Metal. Keep a handful of
    # energy levels in the editable file so the whole city stays compact.
    watts=np.select([kind==26,kind==12,kind==15,kind==19],
                    [np.round(np.clip(v[:,7],0,12)*1.5),np.round(3*v[:,7]),.32,1.12])
    return np.column_stack((kind,sheet,watts))


def build(folder, name, materials, collection):
    file=folder/'objects'/(name+'.jfm')
    v,q,_=part(file)
    n,f=len(v),len(q)
    mesh=bpy.data.meshes.new(name)
    mesh.vertices.add(n)
    mesh.vertices.foreach_set('co',up(v[:,:3]).ravel())
    mesh.loops.add(4*f)
    mesh.loops.foreach_set('vertex_index',q.ravel())
    mesh.polygons.add(f)
    mesh.polygons.foreach_set('loop_start',np.arange(0,4*f,4,dtype=np.int32))
    mesh.polygons.foreach_set('use_smooth',np.ones(f,dtype=bool))
    mesh.update(calc_edges=True)
    if mesh.validate() or len(mesh.polygons)!=f:
        raise ValueError('Invalid mesh '+name)
    norms=up(v[:,4:7],scale=1)
    norms/=np.maximum(.00001,np.linalg.norm(norms,axis=1,keepdims=True))
    mesh.normals_split_custom_set_from_vertices(norms.tolist())
    layer=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    pigment=np.ones((n,4),dtype=np.float32)
    pigment[:,:3]=np.maximum(v[:,8:11],0)**2.2
    # Emissive bulbs and lit windows retain their relative brightness
    # when viewing the whole apartment in solid mode.
    lit=v[:,3]==26
    pigment[lit,:3]*=np.clip(.031+v[lit,7:8]*1.74,.031,1.)
    layer.data.foreach_set('color',pigment.ravel())
    mesh.color_attributes.active_color_index=mesh.color_attributes.render_color_index=0
    if np.any(np.isin(v[:,3],(18,19))):
        mesh.uv_layers.new(name='Artwork').data.foreach_set('uv',v[q,12:14].ravel())
    keys,indices=np.unique(finish(v[q[:,0]]),axis=0,return_inverse=True)
    for kind,page,power in keys:
        key=(int(kind),int(page),float(power))
        if key not in materials:
            materials[key]=material(folder,key)
        mesh.materials.append(materials[key])
    mesh.polygons.foreach_set('material_index',indices.astype(np.int32).ravel())
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    collection.objects.link(obj)
    # The two faces of the letter and the envelope use their original
    # lower edge as pivot. Their curvature is a single continuous weight.
    def target(label,xyz):
        if not mesh.shape_keys:
            obj.shape_key_add(name='Basis',from_mix=False)
        shape=obj.shape_key_add(name=label,from_mix=False)
        shape.data.foreach_set('co',up(xyz).ravel())
    if name.startswith('Letter -'):
        x,y=v[:,12],v[:,13]
        curl=np.clip((y-.193)/.807,0.,1.)
        xyz=v[:,:3].copy()
        xyz[:,2]+=32*(curl*curl*(3-2*curl))**2*(.45+.55*(2*x-1)**2)
        target('curl',xyz)
    for other in sorted(file.parent.glob(name+'.*.jfm')):
        vertices,faces,_=part(other)
        if vertices.shape!=v.shape or not np.array_equal(q,faces):
            raise ValueError('Mismatched topology '+other.name)
        target(other.stem[len(name)+1:],vertices[:,:3])
    return obj


def preview_eyes(mesh):
    """In solid mode node graphs do not run. Sample the packed iris tile
    at the corneal vertices and leave the real material inputs untouched.
    """
    n=len(mesh.vertices)
    base=mesh.color_attributes['Pigment']
    colour=np.empty((n,4),dtype=np.float32)
    base.data.foreach_get('color',colour.ravel())
    count=len(mesh.loops)
    points=np.empty(count,dtype=np.int32)
    mesh.loops.foreach_get('vertex_index',points)
    uv=np.empty((count,2),dtype=np.float32)
    mesh.uv_layers.active.data.foreach_get('uv',uv.ravel())
    polygons=np.empty(len(mesh.polygons),dtype=np.int32)
    mesh.polygons.foreach_get('material_index',polygons)
    if count!=len(polygons)*4:
        raise ValueError('Expected the cast surfaces in quads')
    for i,m in enumerate(mesh.materials):
        if not m.name.endswith(' · Eyes'):
            continue
        image=next(node.image for node in m.node_tree.nodes if node.type=='TEX_IMAGE')
        w,h=image.size
        pixels=np.empty((h,w,4),dtype=np.float32)
        image.pixels.foreach_get(pixels.ravel())
        use=(polygons==i).repeat(4)
        x,y=(np.mod(uv[use],1.)*[w,h]).astype(np.int32).T
        colour[points[use]]=pixels[y,x]
        if np.ptp(colour[points[use],0])<.1:
            raise ValueError('Solid view iris failed on '+mesh.name)
        layer=mesh.color_attributes.new(name='Preview',type='BYTE_COLOR',domain='POINT')
        layer.data.foreach_set('color',colour.ravel())
        # Blender groups byte colours ahead of floats. Always select
        # by name, or the face will open with the plain white corneas.
        mesh.color_attributes.active_color=layer
        mesh.color_attributes.render_color_index=mesh.color_attributes.find('Preview')
        mesh.update()
        return
    raise ValueError('Missing irises on '+mesh.name)


def practical_lights(materials,timeline):
    from actions import Curves
    for (kind,page,power),m in materials.items():
        if kind not in (12,15,19,26):
            continue
        dawn=timeline['Landscape lighting'][:,18]
        t=m.node_tree
        pin=t.nodes['Principled BSDF'].inputs['Emission Strength']
        if kind==12:
            amount=power*(1.-timeline['Blackout'])
        elif kind==15:
            amount=.29+3.4*dawn
        elif kind==26:
            amount=power*(1.-.91*dawn)
        else:
            amount=.017+power*(timeline['Mail'] if page==6 else timeline['Backlight'])
        curves=Curves(t,m.name+' · Practical')
        curves.add('Light',pin.path_from_id('default_value'),amount*LIGHT_SCALE,.0003)
        data=t.animation_data_create()
        data.action=curves.action
        data.action_slot=curves.action.slots[0]
