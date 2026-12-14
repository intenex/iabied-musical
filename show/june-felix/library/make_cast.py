"""Build a portable, self-contained character library from the film mesh.

Invoked by cast.sh inside Blender's bundled Python, with factory settings.
Every file is an ordinary Blender asset without embedded scripts or drivers.
"""

from pathlib import Path
import argparse
import sys
import struct

import bpy
from mathutils import Vector
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode = True
import rigging as rig
import interchange
from surfaces import attributes,make_material

STUDIO = HERE.parents[2]/'out/june-felix/studio'


def part(file):
    with file.open('rb') as f:
        tag,n,idx,ncharts = struct.unpack('<4sIII',f.read(16))
        if tag not in (b'JFM1',b'JFT1') or idx%(3 if tag==b'JFT1' else 6):
            raise ValueError('Unknown part layout')
        v = np.fromfile(f,dtype='<f4',count=n*16).reshape(n,16)
        indices = np.fromfile(f,dtype='<i4',count=idx)
        # The plane trees have triangle fans at every leaf and stem.
        if tag==b'JFT1':
            faces = indices.reshape(-1,3)
        else:
            faces = indices.reshape(-1,6)[:,[0,1,2,5]].copy()
        charts = np.fromfile(f,dtype='<i4',count=ncharts*3).reshape(-1,3)
        if (not np.isfinite(v).all() or faces.max()>=n or faces.min()<0 or f.read(1)):
            raise ValueError('Invalid geometry '+file.name)
    return v,faces,charts


def shapes(obj,folder):
    names = (folder/'faces.txt').read_text().splitlines()
    n = len(obj.data.vertices)
    samples = np.memmap(folder/'faces.raw',dtype='<f4',mode='r',shape=(len(names),n,3))
    obj.shape_key_add(name='Basis',from_mix=False)
    for name,coords in zip(names,samples):
        target = obj.shape_key_add(name=name,from_mix=False)
        target.data.foreach_set('co',rig.up(coords).ravel())
        target.slider_min=0
        target.slider_max=1
    obj.data.shape_keys.name=folder.name.title()+' • Performance'
    obj.data.shape_keys.use_relative=True
    obj.active_shape_key_index=0
    obj['Speech']='Cross-fade the say_ keys. Each key includes its jaw movement.'
    obj['Eyes']='Use either the shared blink or the independent sides. Look controls include eyelid follow.'


def orient_groom(vertex, quads, charts):
    """Align the winding of each double-sided ribbon with its authored normals."""
    # Metal shades both sides with the supplied normal. Blender interprets
    # it relative to the face, so an inward ribbon can shade a curl black.
    # Turn an entire ribbon together, preserving all UVs and vertex indices.
    counts = charts[:,1]*charts[:,2]
    if counts.sum()!=len(quads) or (counts<=0).any():
        raise ValueError('Unexpected groom chart layout')
    a,b,c,d = vertex[quads,:3].transpose(1,0,2)
    n = vertex[quads[:,0],4:7]
    signed_area = np.einsum('ij,ij->i',np.cross(c-a,d-b),n)
    face = np.r_[0,np.cumsum(counts)[:-1]]
    reverse = np.add.reduceat(signed_area,face)<0
    flip = np.repeat(reverse,counts)
    quads[flip] = quads[flip][:,[0,3,2,1]]


def build(file,armature,rest,materials):
    name = file.stem
    folder = file.parent
    v,q,charts = part(file)
    if name=='Groom':
        orient_groom(v,q,charts)
    xyz = rig.up(v[:,:3])
    norm = rig.up(v[:,4:7],scale=1)
    n,f = len(xyz),len(q)
    mesh = bpy.data.meshes.new(armature.name+' • '+name)
    mesh.vertices.add(n)
    mesh.vertices.foreach_set('co',xyz.ravel())
    mesh.loops.add(4*f)
    mesh.loops.foreach_set('vertex_index',q.ravel())
    mesh.polygons.add(f)
    mesh.polygons.foreach_set('loop_start',np.arange(0,f*4,4,dtype=np.int32))
    mesh.polygons.foreach_set('use_smooth',np.ones(f,dtype=bool))
    mesh.update(calc_edges=True)
    if mesh.validate(verbose=False):
        raise ValueError('Invalid mesh '+mesh.name)
    if len(mesh.vertices)!=n or len(mesh.polygons)!=f:
        raise ValueError('Incomplete mesh '+mesh.name)
    # A patch is a quad strip with authored normals. In particular, the
    # upper and lower mouth loops intentionally meet without being welded.
    norm_length = np.linalg.norm(norm,axis=1)
    if np.min(norm_length)<.01:
        raise ValueError('Zero normal on '+mesh.name)
    norm /= norm_length[:,None]
    mesh.normals_split_custom_set_from_vertices(norm.tolist())
    ids,tint,tex = attributes(v)
    layer = mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    layer.data.foreach_set('color',tint.ravel())
    mesh.color_attributes.active_color_index=0
    mesh.color_attributes.render_color_index=0
    uv = mesh.uv_layers.new(name='Weave')
    uv.data.foreach_set('uv',tex[q].ravel())
    # Use the first swatch on a mixed strip. A face has one
    # material but a separate colour at each corner.
    keys,indices=np.unique(ids[q[:,0]],return_inverse=True)
    for k in keys:
        key = int(k)
        if key not in materials:
            materials[key] = make_material(folder,key)
        mesh.materials.append(materials[key])
    mesh.polygons.foreach_set('material_index',indices.astype(np.int32))
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    weights = rig.skin(name,xyz,charts,rest[0],rest[2])
    rig.attach(obj,armature,weights)
    if name=='Face':
        shapes(obj,folder)
    print(f'{name:10}  {n:>7} vertices   {f:>7} quads',flush=True)
    return obj


def light(name,collection,location,target,color,energy,width,height):
    lamp = bpy.data.lights.new(name,'AREA')
    item = bpy.data.objects.new(name,lamp)
    collection.objects.link(item)
    item.location = location
    item.rotation_euler = (Vector(target)-Vector(location)).to_track_quat('-Z','Y').to_euler()
    lamp.shape='RECTANGLE'
    lamp.size = width
    lamp.size_y = height
    lamp.color = color
    lamp.energy = energy
    if name in {'Book light','Soft key','Bounce'}:
        item.visible_glossy=False
    if name=='Eye light':
        lamp.shape='DISK'
        item.visible_glossy=True
        item.visible_diffuse=False
    return item


def aim(camera,target,pos,width):
    target,pos = Vector(target),Vector(pos)
    camera.location=pos
    camera.rotation_euler=(target-pos).to_track_quat('-Z','Y').to_euler()
    camera.data.lens = camera.data.sensor_width*(target-pos).length/width
    camera.data.dof.focus_distance = (target-pos).length
    camera.data.dof.use_dof = False


def set_up(scale):
    scene = bpy.context.scene
    scene.frame_start,scene.frame_end = 1,73
    scene.render.fps = 30
    scene.unit_settings.system='METRIC'
    scene.render.engine='CYCLES'
    scene.cycles.samples=64
    scene.cycles.max_bounces=6
    scene.cycles.use_denoising=True
    scene.cycles.use_adaptive_sampling=True
    scene.render.resolution_x,scene.render.resolution_y = 1440,1800
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=-.403
    scene.world=bpy.data.worlds.new('Dusk')
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.176,.224,.383,1)
    bg.inputs[1].default_value=.42
    studio = bpy.data.collections.new('Portrait lighting')
    scene.collection.children.link(studio)
    mark = (0,.02,.76*scale)
    light('Soft key',studio,(-1.47,-1.98,2.42),mark,(1,.769,.649),132,1.23,1.52)
    light('Window',studio,(1.43,.71,2.12),(0,0,1.12*scale),(.287,.516,1),82,1.08,1.76)
    light('Book light',studio,(1.22,-1.61,1.34),mark,(1,.822,.748),21,1.64,1.12)
    light('Bounce',studio,(0,-.41,.27),mark,(1,.574,.398),2.76,.91,.51)
    light('Hair edge',studio,(-.68,.942,2.29),mark,(1,.692,.449),43,.924,.656)
    light('Eye light',studio,(-.206,-1.46,1.94*scale),(0,0,1.31*scale),(1,.897,.796),18,.136,.136)
    light('Strip',studio,(.835,-1.64,1.795*scale),(0,0,1.339*scale),(.786,.876,1),1.26,.137,.231)
    camera = bpy.data.objects.new('Portrait',bpy.data.cameras.new('Portrait'))
    studio.objects.link(camera)
    camera.data.sensor_fit='HORIZONTAL'
    scene.camera=camera
    aim(camera,(0,0,.803*scale),(.781,-3.42,1.34),1.696*scale)
    # A curved sweep has no horizon cutting through the figure.
    points=[(-5,-.001),(1,-.001)]
    for a in np.linspace(0,np.pi/2,33)[1:]:
        points.append((1+1.24*np.sin(a),1.239-1.24*np.cos(a)))
    points.append((2.24,4))
    base = bpy.data.meshes.new('Paper sweep')
    xyz = [(x,y,z) for y,z in points for x in (-7,7)]
    base.from_pydata(xyz,[],[(i,i+1,i+3,i+2) for i in range(0,len(xyz)-2,2)])
    for poly in base.polygons:
        poly.use_smooth=True
    floor = bpy.data.objects.new('Paper sweep',base)
    studio.objects.link(floor)
    paint = bpy.data.materials.new('Ink')
    paint.use_nodes=True
    paint.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.064,.078,.114,1)
    paint.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.81
    base.materials.append(paint)
    studio.hide_select=True
    studio.hide_viewport=True
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.region_3d.view_location=(0,0,.793*scale)
                space.region_3d.view_distance=2.634*scale
                space.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
                space.overlay.show_bones=True
                space.overlay.show_extras=False
                space.shading.type='SOLID'
                space.shading.color_type='VERTEX'
                space.shading.type='MATERIAL'
            elif area.type=='PROPERTIES':
                area.spaces.active.context='DATA'
    return studio


def preview(root,folder,label,scale,action,actor,size,samples):
    scene=bpy.context.scene
    scene.render.resolution_x=size
    scene.render.resolution_y=round(size*1.10)
    scene.cycles.samples=samples
    scene.render.threads_mode='FIXED'
    scene.render.threads=4
    pose=label.split(':')[0]
    expression=label.split(':')[1] if ':' in label else ''
    if pose!='bind':
        actor.animation_data_create()
        actor.animation_data.action=action
        scene.frame_set(30)
    if pose in {'face','side','close'}:
        eye=rig.basis(folder,'stand')[0][4]+(0,-.07,.106*scale)
        look=Vector(eye)
        direction=Vector((.25,-1,.085) if pose=='face' else (-.75,-.73,.047) if pose=='side' else (.03,-1,.021))
        aim(scene.camera,look,look+direction,.367 if pose!='close' else .227)
    obj=bpy.data.objects['Face']
    if expression:
        for entry in expression.split(','):
            name,_,amount=entry.partition('=')
            obj.data.shape_keys.key_blocks[name].value=float(amount or 1)
    scene.render.filepath=str(root/(folder.name+'-'+label.replace(':','-')+'.png'))
    bpy.ops.render.render(write_still=True)


def export(path,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    result = bpy.ops.export_scene.gltf(
        filepath=str(path),export_format='GLB',use_selection=True,
        export_apply=False,export_animations=False,export_cameras=False,export_lights=False,
        export_skins=True,export_def_bones=False,export_leaf_bone=False,
        export_yup=True,export_morph=True,export_morph_normal=True,
        export_try_sparse_sk=True,export_try_omit_sparse_sk=True,
        export_normals=True,export_tangents=True,export_texcoords=True,
        export_influence_nb=4,export_all_influences=False,
        export_vertex_color='MATERIAL',export_materials='EXPORT',export_extras=True)
    if 'FINISHED' not in result:
        raise RuntimeError('glTF export failed')
    interchange.finish(path)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('name',choices=['june','felix','ada','okafor'])
    parser.add_argument('--studio',type=Path,default=STUDIO)
    parser.add_argument('--output',type=Path,default=STUDIO)
    parser.add_argument('--preview',default='')
    parser.add_argument('--size',type=int,default=560)
    parser.add_argument('--samples',type=int,default=10)
    parser.add_argument('--glb',action='store_true')
    parser.add_argument('--test',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    root=args.output.resolve()
    root.mkdir(parents=True,exist_ok=True)
    folder=args.studio.resolve()/args.name
    bpy.ops.wm.read_factory_settings(use_empty=True)
    armature=rig.armature(folder)
    armature["Detail"] = 'Close-up' if folder.parent.name == 'detail' else 'Standard'
    rest=rig.basis(folder,'bind')
    action=rig.relaxed_action(folder,armature)
    materials={}
    objects=[armature]
    for file in sorted(folder.glob('*.jfm')):
        objects.append(build(file,armature,rest,materials))
    pieces={'Hips','Neck','Face','Groom','Jacket'}|{p+s for p in ('Leg','Shoe','Hand','Sleeve') for s in rig.SIDES}
    if args.name=='ada':
        pieces.add('Satchel')
    if {o.name for o in objects[1:]}!=pieces:
        raise ValueError('Missing meshes at '+str(folder))
    bpy.context.view_layer.update()
    scale=max(v.bound_box[6][2] for v in objects[1:])/1.609
    if not .5<scale<1.32:
        raise ValueError('Invalid asset height')
    studio=set_up(scale)
    bpy.ops.object.select_all(action='DESELECT')
    face=bpy.data.objects['Face']
    face.select_set(True)
    bpy.context.view_layer.objects.active=face
    notes=bpy.data.texts.new('About '+armature.name+'.txt')
    notes.write((HERE/'CAST.md').read_text(encoding='utf8'))
    bpy.context.preferences.filepaths.save_version=0
    path=root/(args.name.title()+'.blend')
    if not args.test:
        print('Saving',path,flush=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True,relative_remap=True)
    if args.glb:
        export(path.with_suffix('.glb'),objects)
    if args.preview:
        studio.hide_viewport=False
        bpy.context.view_layer.update()
        preview(root,folder,args.preview,scale,action,armature,args.size,args.samples)
    print('Complete',args.name,flush=True)


if __name__=='__main__':
    main()
