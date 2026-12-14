"""Kitchen and prop surfaces for the editable Blender set.

The shader graphs use packed artwork and Blender's native nodes. Geometry,
colour and texture coordinates come directly from the book meshes.
"""

import bpy
import numpy as np

import finishes
from make_cast import part
from rigging import up
from surfaces import texture
from street import skyline, street_colours
from carpentry import wood, BUTCHER_BLOCK, PARQUET

HALLWAY, COLD, WET = -2, -3, -6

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
          'Class portrait','Pier','Inlet','Bakery and mailboxes')


def page_image(folder,page):
    # Share the company sheet between the reveal and the signed offer.
    for packed in bpy.data.images:
        if packed.get('JF sheet')==page:
            return packed
    # CoreGraphics starts the buffer at the top. Convert once when packing.
    pixels = np.fromfile(folder/'pages'/f'{page}.rgba',dtype=np.uint8).reshape(1792,1280,4)
    image = texture(folder/'pages',PRINTS[page],pixels[::-1,:,:3].astype(np.float32)/255,linear=True)
    image.colorspace_settings.name='sRGB'
    image['JF sheet']=page
    return image


def title_lines(tree,tex,folder):
    """Give each red or black line its own exposure before the reverse."""
    uv=tree.nodes.new('ShaderNodeTexCoord')
    uv.location=(-1660,121)
    split=tree.nodes.new('ShaderNodeSeparateXYZ')
    split.location=(-1440,121)
    tree.links.new(uv.outputs['UV'],split.inputs[0])
    def band(label,lo,hi,y):
        mark=tree.nodes.new('ShaderNodeMath')
        mark.operation='COMPARE'
        mark.inputs[1].default_value=(hi+lo)*.5
        mark.inputs[2].default_value=(hi-lo)*.5
        mark.location=(-1240,y)
        tree.links.new(split.outputs['Y'],mark.inputs[0])
        mask=tree.nodes.new('ShaderNodeMath')
        mask.operation='MULTIPLY'
        mask.location=(-1030,y)
        mask.name=mask.label=label
        tree.links.new(mark.outputs[0],mask.inputs[0])
        return mask.outputs[0]
    clause=band('Clause',.386,.526,243)
    title=band('Subtitle',.29,.386,-88)
    hidden=tree.nodes.new('ShaderNodeMath')
    hidden.location=(-819,221)
    hidden.operation='ADD'
    tree.links.new(clause,hidden.inputs[0])
    tree.links.new(title,hidden.inputs[1])
    paper=tree.nodes.new('ShaderNodeMixRGB')
    paper.location=(-601,393)
    paper.inputs[2].default_value=(1.,.956,.833,1.)
    tree.links.new(hidden.outputs[0],paper.inputs[0])
    tree.links.new(tex.outputs['Color'],paper.inputs[1])
    tex.location=(-950,657)
    reverse=tree.nodes.new('ShaderNodeTexImage')
    reverse.image=page_image(folder,13)
    reverse.extension='EXTEND'
    reverse.location=(-627,95)
    reveal=tree.nodes.new('ShaderNodeMixRGB')
    reveal.location=(-221,366)
    reveal.name=reveal.label='Cover'
    tree.links.new(paper.outputs['Color'],reveal.inputs[1])
    tree.links.new(reverse.outputs['Color'],reveal.inputs[2])
    return reveal.outputs['Color']


def material(folder,key):
    kind,page,emission = key
    label,rough = FINISHES[kind]
    title = 'Set · '+label
    if page==finishes.VANILLA:
        title='Set · Vanilla'
    elif page>=0:
        title+=' · '+PRINTS[page]
    elif page in (BUTCHER_BLOCK,PARQUET):
        title+=' · Maple' if page==BUTCHER_BLOCK else ' · Parquet'
    elif page==WET:
        title+=' · Water interface'
    elif emission:
        title+={HALLWAY:' · Landing',COLD:' · Freezer'}.get(page,' · Flat')
        title+=' · '+str(emission)
    m=bpy.data.materials.new(title)
    m.use_nodes=True
    t=m.node_tree
    shader=t.nodes.get('Principled BSDF')
    shader.location=(100,260)
    t.nodes.get('Material Output').location=(450,260)
    if kind in (15,25,26):
        skyline(t,kind)
        return m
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
    if page in (BUTCHER_BLOCK,PARQUET):
        tex.location=(-1435,810)
        wood(t,shader,tex.outputs['Color'],page==BUTCHER_BLOCK)
        return m
    ink=title_lines(t,tex,folder) if page==1 else tex.outputs['Color']
    t.links.new(ink,pins['Base Color'])
    if kind in (10,22):
        pins['Metallic'].default_value=.83
    if kind in (11,21):
        pins['Coat Weight'].default_value=.23
        pins['Coat Roughness'].default_value=.27
    if kind in (8,16,29):
        pins['Sheen Weight'].default_value=.19
    if kind in (13,27,28):
        # Use the ratio at the actual boundary. The inside of the
        # tumbler under the meniscus contacts liquid instead of air.
        pins['Transmission Weight'].default_value=.83 if kind==28 else 1.
        pins['Roughness'].default_value={13:.024,27:.038,28:.127}[kind]
        pins['Specular IOR Level'].default_value=.5
        pins['IOR'].default_value=1.5/1.333 if page==WET else {13:1.5,27:1.333,28:1.31}[kind]
        # Let working-light samples reach the far side without spending
        # most of the Cycles budget on shadow caustics. Camera and glossy
        # rays still trace every interface.
        path=t.nodes.new('ShaderNodeLightPath')
        path.location=(-546,35)
        clear=t.nodes.new('ShaderNodeBsdfTransparent')
        clear.inputs[0].default_value=(.921,.956,.98,1.)
        clear.location=(98,533)
        mix=t.nodes.new('ShaderNodeMixShader')
        mix.location=(392,412)
        output=t.nodes.get('Material Output')
        output.location=(639,411)
        t.links.new(path.outputs['Is Shadow Ray'],mix.inputs[0])
        t.links.new(shader.outputs[0],mix.inputs[1])
        t.links.new(clear.outputs[0],mix.inputs[2])
        t.links.new(mix.outputs[0],output.inputs['Surface'])
    if kind in (12,19):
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
    # The permanent fixtures are in room coordinates. The landing stays
    # lit when June throws the switch, the freezer bulb has a door contact.
    sheet[(kind==13)&(v[:,15]<0)]=WET
    bulb=kind==12
    x,z=v[:,0],v[:,2]
    sheet[bulb&((x>2400)|((x< -2530)&(z<0)))]=HALLWAY
    sheet[bulb&(x>1650)&(z< -1670)]=COLD
    watts=np.select([bulb,kind==19],[np.round(3*v[:,7]),1.12])
    return np.column_stack((kind,sheet,watts))


def inset_enamel(v):
    """Seat the rear fridge shell just behind the side panels and lid.

    The body and the two compartments are separate rounded boxes. Their
    outer faces share a plane. A secondary ray in Cycles can then hit the
    adjacent panel at zero distance and leave a dark rectangle under
    Ada's drawing. Recess the long flat spans between the tangencies,
    keeping both flanges and the bevel normals on the original outline.
    """
    # Craft.box's local UVW survives the shortened corner on the outside
    # stage. On the tall case the first coordinate runs up the cabinet.
    distance=v[:,[13,12,14]]-(1950.,936.,-2087.)
    half=np.array((334.,927.5,205.))
    for axis in (0,1):
        extent=half-32.
        extent[axis]=half[axis]
        corners=np.all(abs(abs(distance)-extent)<.001,axis=1)
        if np.count_nonzero(corners)!=8:
            raise ValueError('Expected two tangency rectangles on the rear fridge casing')
        v[corners,axis]-=.36*np.sign(distance[corners,axis])


def leaf_winding(v,q):
    # The rosette is a rolled surface. Its analytical normals face out,
    # but increasing the two parameters winds each quad inwards. Cycles
    # treats these as back faces and flips the shading normals on the
    # near side. Keep the first corner and all of its attributes in place.
    if q.shape[1]!=4:
        return
    leaves=np.flatnonzero(v[q[:,0],3]==24)
    if not len(leaves):
        return
    corners=q[leaves]
    p=v[corners,:3]
    normal=np.cross(p[:,2]-p[:,0],p[:,3]-p[:,1])
    outward=v[corners,4:7].mean(axis=1)
    area=np.linalg.norm(normal,axis=1)
    back=(np.einsum('ij,ij->i',normal,outward)<-.28*area)&(area>1e-7)
    q[leaves[back]]=corners[back][:,(0,3,2,1)]


def build(folder, name, materials, collection, *, design=None):
    file=folder/'objects'/(name+'.jfm')
    v,q,_=part(file)
    if design:
        design.prepare(name,v)
    if name=='Kitchen':
        inset_enamel(v)
    leaf_winding(v,q)
    n,f=len(v),len(q)
    corners=q.shape[1]
    mesh=bpy.data.meshes.new(name)
    mesh.vertices.add(n)
    mesh.vertices.foreach_set('co',up(v[:,:3]).ravel())
    mesh.loops.add(corners*f)
    mesh.loops.foreach_set('vertex_index',q.ravel())
    mesh.polygons.add(f)
    mesh.polygons.foreach_set('loop_start',np.arange(0,corners*f,corners,dtype=np.int32))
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
    if name=='City':
        lit=v[:,3]==26
        pigment[lit,:3]*=np.clip(.031+v[lit,7:8]*1.74,.031,1.)
    layer.data.foreach_set('color',pigment.ravel())
    mesh.color_attributes.active_color_index=mesh.color_attributes.render_color_index=0
    if np.any(np.isin(v[:,3],(18,19))):
        mesh.uv_layers.new(name='Artwork').data.foreach_set('uv',v[q,12:14].ravel())
    if name=='City':
        street_colours(mesh,v,pigment[:,:3])
    surface=finish(v[q[:,0]])
    if design:
        design.surfaces(name,mesh,v,q,surface)
    else:
        finishes.record(name,mesh,v,q,surface)
    if name=='Dining table':
        surface[(surface[:,0]==9)&(v[q[:,0],15]>.51),1]=BUTCHER_BLOCK
        wood_uv=v[:,12:14].copy()
        wood_uv[:,1]+=.01155*wood_uv[:,0]
        wood_uv=wood_uv*.001+[2.,0.]
        mesh.uv_layers.new(name='Grain').data.foreach_set('uv',wood_uv[q].astype('f4').ravel())
    keys,indices=np.unique(surface,axis=0,return_inverse=True)
    for kind,page,power in keys:
        key=(int(kind),int(page),float(power))
        if key not in materials:
            materials[key]=design.material(folder,key) if design else material(folder,key)
        mesh.materials.append(materials[key])
    mesh.polygons.foreach_set('material_index',indices.astype(np.int32).ravel())
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    collection.objects.link(obj)
    if name=='City':
        # The forced-perspective skyline is behind the light entering the sash.
        obj.visible_shadow=False
        obj.visible_diffuse=False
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
    field=timeline['Landscape lighting']
    dawn=field[:,18]
    for (kind,page,power),m in materials.items():
        if kind not in (12,15,19,25,26) and page!=1:
            continue
        t=m.node_tree
        curves=Curves(t,m.name+' · Practical')
        def key(pin,amount):
            curves.add('Light',pin.path_from_id('default_value'),amount,.0003)
        if kind in (15,25,26):
            key(t.nodes['Daybreak'].inputs[0],dawn)
            key(t.nodes['Direct sun'].inputs[0],timeline['Landscape sun'])
        elif page==1:
            for label in ('Clause','Subtitle'):
                key(t.nodes[label].inputs[1],1.-timeline[label])
            key(t.nodes['Cover'].inputs[0],timeline['Cover'])
        else:
            pin=t.nodes['Principled BSDF'].inputs['Emission Strength']
            if kind==12:
                switch=field[:,20]
                if page==HALLWAY:
                    switch=np.ones_like(switch)
                elif page==COLD:
                    switch=timeline['Cold bulb']
                amount=power*switch*(1.-timeline['Blackout'])
            else:
                amount=.017+power*(timeline['Mail'] if page==6 else timeline['Backlight'])
            key(pin,amount*LIGHT_SCALE)
        data=t.animation_data_create()
        data.action=curves.action
        data.action_slot=curves.action.slots[0]
