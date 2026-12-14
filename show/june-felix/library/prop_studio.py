"""A scale-aware Cycles catalogue for the working prop collection."""

import json
import sys
from math import cos, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True

from portable import portable, restore_output
from props import PIECES, assemble, points


# Tint the seamless paper, not the light. Two white cards make the
# contents of the glass legible and put a fine edge on the kettle.
PAPER={
    'Belongings':(.034,.074,.091),
    'Drinks':(.045,.072,.129),
    'Table':(.119,.069,.045),
    'Kitchen':(.073,.112,.171),
    'Sitting room':(.115,.068,.068),
}
Z=Vector((0.,0.,1.))


def add(collection,kind,label):
    if kind=='AREA':
        data=bpy.data.lights.new(label,kind)
    elif kind=='CAMERA':
        data=bpy.data.cameras.new(label)
    elif kind=='PLANE':
        data=bpy.data.meshes.new(label)
        data.from_pydata([(-30.,-30.,0.),(30.,-30.,0.),(30.,30.,0.),(-30.,30.,0.)],[],[(0,1,2,3)])
        data.update()
    else:
        raise ValueError(kind)
    ob=bpy.data.objects.new(label,data)
    collection.objects.link(ob)
    return ob


def studio(scene,samples):
    scene.name='Props'
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.samples=samples
    scene.cycles.use_denoising=True
    scene.cycles.use_adaptive_sampling=False
    scene.cycles.max_bounces=14
    scene.cycles.transparent_max_bounces=14
    scene.cycles.transmission_bounces=12
    scene.cycles.diffuse_bounces=4
    scene.cycles.glossy_bounces=6
    scene.cycles.sample_clamp_indirect=7.
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.image_settings.color_depth='8'
    scene.render.film_transparent=False
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=-1.28
    scene.world=bpy.data.worlds.new('Sky return')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.218,.284,.41,1.)
    space=bpy.data.collections.new('Photo studio')
    scene.collection.children.link(space)
    scene.camera=add(space,'CAMERA','Catalogue')
    scene.camera.data.type='ORTHO'
    scene.camera.data.clip_start=.001
    scene.camera.data.clip_end=200.
    floor=add(space,'PLANE','Seamless')
    mat=bpy.data.materials.new('Paper sweep')
    mat.use_nodes=True
    mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.789
    floor.data.materials.append(mat)
    for name in ('Muslin','Top edge','Bounce','Catch'):
        add(space,'AREA',name)
    return space


def geometry(obj,graph):
    ob=obj.evaluated_get(graph)
    mat=np.array(ob.matrix_world)
    return points(ob.data)@mat[:3,:3].T+mat[:3,3]


def size_and_fit(scene,space,piece,group):
    bpy.context.view_layer.update()
    graph=bpy.context.evaluated_depsgraph_get()
    def vertices():
        return np.vstack([geometry(ob,graph) for ob in group.objects if ob.type=='MESH'])
    start=vertices()
    poses=[start]
    root=bpy.data.objects[group['Controller']]
    defaults=dict(root.items())
    for _,values in OPTIONS.get(piece.title,[]):
        set_pose(root,defaults,values)
        poses.append(vertices())
    set_pose(root,defaults,{})
    photograph(scene,space,np.vstack(poses),piece.angle,piece.elevation,PAPER[piece.group],
               hanging=piece.title in ('Swift','Pendant'))
    return [round(float(x),6) for x in np.ptp(start,axis=0)]


def photograph(scene,space,p,angle,elevation,colour,*,hanging=False,pad=1.213):
    lo,hi=p.min(axis=0),p.max(axis=0)
    az,el=radians(angle),radians(elevation)
    front=Vector((sin(az),-cos(az),0.))
    right=Vector((cos(az),sin(az),0.))
    camera=scene.camera
    outward=front*cos(el)+Z*sin(el)
    rot=(-outward).to_track_quat('-Z','Y')
    a=np.array(rot.to_matrix())
    q=p@a
    start,end=q.min(axis=0),q.max(axis=0)
    mid=Vector(a@((end+start)*.5))
    aspect=scene.render.resolution_x/scene.render.resolution_y
    width=max(end[0]-start[0],(end[1]-start[1])*aspect)*pad
    depth=max(width/aspect,width,hi[2]-lo[2])
    camera.data.ortho_scale=width
    camera.rotation_euler=rot.to_euler()
    camera.location=mid+outward*(4.*depth)
    paper=space.objects['Seamless']
    paper.location=Vector((mid.x,mid.y,lo[2]-width*(.394 if hanging else .00018)))
    paper.scale=(depth,)*3
    paper.active_material.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(*colour,1.)
    paper.active_material.diffuse_color=(*colour,1.)

    def box(name,xyz,wh,tint,energy):
        x,y,z=xyz
        ob=space.objects[name]
        delta=(x*right+y*front+z*Z)*depth
        ob.location=mid+delta
        ob.rotation_euler=(-delta).to_track_quat('-Z','Y').to_euler()
        card=ob.data
        card.shape='RECTANGLE'
        card.size,card.size_y=wh[0]*depth,wh[1]*depth
        card.color=tint
        card.energy=energy*depth*depth
    box('Muslin',(-.99,.91,1.33),(1.33,1.15),(1.,.807,.641),119.)
    box('Top edge',(.67,-1.09,.72),(1.24,.313),(1.,.73,.477),108.4)
    box('Bounce',(1.13,.51,.51),(1.19,1.31),(.46,.686,1.),34.8)
    box('Catch',(-1.01,-.44,.375),(.089,1.27),(.517,.737,1.),18.4)


def picture(scene,path):
    restore_output(scene,str(path))
    bpy.ops.render.render(write_still=True,scene=scene.name)


# A second pose is always a new exposure through the same camera.
# The file itself opens on the first pose.
OPTIONS={
    'Office box':[('Pressed',dict(Press=1.))],
    'Offer letter':[('Curl',dict(Curl=1.))],
    'Overture':[('First clause',dict(Clause=0.,Subtitle=0.)),('Cover',dict(Cover=1.))],
    'Reverse of the offer':[('Flat',dict(Curl=0.))],
    'Ice water':[('Tilt',dict(Window=.81,Door=-.88,Ice=.72)),('Melted',dict(Ice=0.,Reflection=.5))],
    'Whistling kettle':[('Open',dict(Cap=4.))],
    'Teal mug':[('Low',dict(Fill=.14,Ripple=13.)),('Full',dict(Fill=1.,Ripple=43.))],
    'Teaspoon':[('Empty',dict(Empty=1.))],
    'Vanilla':[('Scoop',dict(Scoop=1.)),('Thaw',dict(Softening=1.,Scoop=1.,Thaw=1.))],
    'Sandwich':[('Bite',dict(Bite=1.)),('Held',dict(Press=1.))],
    'Laptop':[('Half open',dict(Open=.5,Display=.3)),('Shut',dict(Open=0.,Display=0.))],
    'Phone':[('News',dict(Page=1)),('Reply',dict(Page=2))],
    'Pendant':[('Off',dict(Bulb=0.))],
    'Swift':[('Stroke',dict(Flight=5.)),('Down',dict(Flight=10.))],
    'Reading lamp':[('Off',dict(Bulb=0.))],
}


def set_pose(root,defaults,params):
    if set(params)-defaults.keys():
        raise ValueError('Unknown control on '+root.name)
    for name,value in defaults.items():
        root[name]=params.get(name,value)
    root.update_tag()
    bpy.context.view_layer.update()


def alternatives(scene,group,piece,path):
    root=bpy.data.objects[group['Controller']]
    defaults=dict(root.items())
    result=[]
    for i,(title,values) in enumerate(OPTIONS.get(piece.title,[]),1):
        set_pose(root,defaults,values)
        view=path.with_stem(path.stem+'-'+str(i))
        picture(scene,view)
        result.append(dict(title=title,values=values,image='props/'+view.name))
    set_pose(root,defaults,{})
    return result


def snapshot(scene,space,piece,group,path):
    scene.collection.children.link(group)
    try:
        dimensions=size_and_fit(scene,space,piece,group)
        picture(scene,path)
        with bpy.context.temp_override(id=group):
            if 'FINISHED' not in bpy.ops.ed.lib_id_load_custom_preview(filepath=str(path)):
                raise ValueError(f'Cannot attach thumbnail to {piece.title}')
        return dimensions,alternatives(scene,group,piece,path)
    finally:
        scene.collection.children.unlink(group)


def details(group):
    root=bpy.data.objects[group['Controller']]
    result=[]
    for label in root.keys():
        meta=root.id_properties_ui(label).as_dict()
        result.append(dict(label=label,**{k:meta[k] for k in ('min','max','default','description')}))
    return result


def opening(scene,space,groups,width=1920):
    """Lay out the things left on the table, in metres. Instances keep
    this shot independent of the clean transforms on each asset."""
    by_name={piece.title:group for piece,group in zip(PIECES,groups)}
    still=bpy.data.collections.new('After breakfast')
    scene.collection.children.link(still)
    def place(title,x=0.,y=0.,z=0.,turn=0.,pitch=0.):
        ob=bpy.data.objects.new('Set · '+title,None)
        ob.instance_type='COLLECTION'
        ob.instance_collection=by_name[title]
        ob.empty_display_size=.027
        ob.location=(x,y,z)
        ob.rotation_euler=(radians(pitch),0,radians(turn))
        still.objects.link(ob)
        return ob
    table=bpy.data.objects['Dining table']
    surface=float(points(table.data)[:,2].max()+table.location.z)
    place('Maple table',0.,0.,-surface)
    place('Laptop',.279,.164,0,-11)
    place('Offer letter',-.107,-.256,.00155,-14,-90)
    place('Office box',-.341,.223,0,3)
    place('Vanilla',.132,-.111,0,-8)
    place('Teaspoon',.239,-.194,0,-51)
    place('Ice water',-.347,-.174)
    place('Coral mug',.336,-.057,0,149)
    place('Teal mug',-.243,-.052,0,22)
    place('Phone',-.006,.159,0,142)
    place('Walnut chair',-.372,.698,-surface,18)
    place('Ochre chair',.183,.674,-surface,-8)
    scene.render.resolution_x=width
    scene.render.resolution_y=width//2
    scene.render.fps=30
    camera=scene.camera
    photograph(scene,space,np.array([(-.46,0.,-.04),(.46,0.,.04)]),
               -6.,41.,(.04,.09,.12),pad=1.011)
    camera.data.type='PERSP'
    camera.data.lens=64.
    camera.data.sensor_width=36.
    distance=1.81
    middle=Vector((0.,-.045,.059))
    camera.location=middle+(camera.rotation_euler.to_quaternion()@Z)*distance
    camera.data.dof.use_dof=True
    camera.data.dof.focus_distance=distance-.101
    camera.data.dof.aperture_fstop=2.97
    camera.data.dof.aperture_blades=9
    space.objects['Seamless'].location.z=-surface-.001
    scene.view_settings.exposure=-1.734
    space.objects['Muslin'].data.color=(1.,.658,.391)
    space.objects['Muslin'].data.energy*=.971
    space.objects['Top edge'].data.color=(.411,.636,1.)
    space.objects['Bounce'].data.color=(.677,.712,1.)
    space.objects['Top edge'].data.energy*=.734
    space.objects['Catch'].data.energy*=1.29
    space.objects['Muslin'].data.size*=.306
    space.objects['Muslin'].data.size_y*=.421
    space.objects['Bounce'].data.energy*=.83
    space.objects['Catch'].data.color=(.293,.563,1.)
    space.objects['Muslin'].location.x=-1.15
    space.objects['Muslin'].location.y=.024
    space.objects['Muslin'].location.z=.781
    space.objects['Muslin'].rotation_euler=(-space.objects['Muslin'].location).to_track_quat('-Z','Y').to_euler()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                view=area.spaces.active
                view.region_3d.view_perspective='CAMERA'
                view.overlay.show_overlays=False
                view.shading.color_type='VERTEX'
                view.clip_start=.001
                view.clip_end=180.
    bpy.context.view_layer.update()


def catalogue(folder,source,size=672,samples=56):
    directory=folder/'props'
    directory.mkdir(exist_ok=True)
    groups=assemble(source)
    for im in bpy.data.images:
        if im.packed_file:
            im.filepath_raw='//artwork/'+im.name+'.png'
            for packed in im.packed_files:
                packed.filepath=im.filepath_raw
    scene=bpy.context.scene
    space=studio(scene,samples)
    scene.render.resolution_x=scene.render.resolution_y=size
    rows=[]
    for i,(piece,group) in enumerate(zip(PIECES,groups)):
        image='props/'+piece.title.lower().replace(' ','-')+'.png'
        dimensions,views=snapshot(scene,space,piece,group,folder/image)
        rows.append(dict(name=group.name,title=piece.title,group=piece.group,source=piece.name,
                         description=piece.description,controller=group['Controller'],
                         metres=dimensions,image=image,controls=details(group),views=views))
        print(f'Prop {i+1} of {len(groups)}   {piece.title}',flush=True)
    opening(scene,space,groups)
    scene.cycles.samples=2*samples
    picture(scene,directory/'table.png')
    restore_output(scene,'//preview/props-')
    portable('Props.blend')
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.adaptive_threshold=.013
    scene.cycles.samples=256
    note=bpy.data.texts.new('Using the props')
    note.write((Path(__file__).resolve().parent/'PROPS.md').read_text())
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Props.blend'),compress=True,relative_remap=False)
    data=dict(items=rows,size=size,samples=samples,cover='props/table.png')
    (folder/'Props.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')


if __name__=='__main__':
    source,folder=sys.argv[sys.argv.index('--')+1:]
    catalogue(Path(folder).resolve(),Path(source).resolve())
