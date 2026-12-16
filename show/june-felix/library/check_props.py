"""Exercise every prop on its own, with automatic script execution off."""

from itertools import chain
import json
import sys
from pathlib import Path

import bpy
from mathutils import Matrix
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True

from portable import check_paths
from props import PIECES, points
from prop_studio import details


def require(test,message):
    if not test:
        raise ValueError(message)


def assets(file):
    bpy.ops.wm.open_mainfile(filepath=str(file),load_ui=True,use_scripts=False)
    scene=bpy.context.scene
    check_paths()
    require(scene.camera and scene.camera.data.dof.use_dof,'Missing opening shot')
    require(len(bpy.data.libraries)==0,'External library reference')
    require(len(bpy.data.sounds)==len(bpy.data.actions)==0,'Timeline data')
    require(len(bpy.data.texts)==1 and not bpy.data.texts[0].use_module,'Missing guide')
    groups={g.name:g for g in bpy.data.collections if g.asset_data}
    require(set(groups)=={'JF · '+p.title for p in PIECES},'Unexpected asset list')
    for obj in bpy.data.collections['After breakfast'].objects:
        require(obj.instance_type=='COLLECTION' and obj.instance_collection in groups.values(),
                'Expected a prop instance')
    images=[im for im in bpy.data.images if im.type=='IMAGE']
    require(len(images)==11 and all(im.packed_file and im.size[0]>0 for im in images),
            'Missing packed image')
    require(all(im.filepath.startswith('//artwork/') and
                all(p.filepath==im.filepath for p in im.packed_files) for im in images),
            'Non-portable paths')
    data=json.loads(file.with_suffix('.json').read_text())
    rows=data['items']
    require(len(rows)==len(groups),'Incomplete catalogue')
    for piece,row in zip(PIECES,rows):
        group=groups[row['name']]
        require(row['title']==piece.title and group['Source']==piece.name and
                row['controls']==details(group),'Catalogue does not match '+piece.title)
        prev=group.preview
        require(prev and prev.is_image_custom and min(prev.image_size)>=128,
                'Missing preview on '+piece.title)
        for view in [row,*row['views']]:
            im=bpy.data.images.load(str(file.parent/view['image']),check_existing=False)
            require(tuple(im.size)==(data['size'],)*2 and im.channels in (3,4),'Bad picture')
            bpy.data.images.remove(im)
    return rows,len(images)


def append(file,name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(file),link=False) as (_,dst):
        dst.collections=[name]
    group=dst.collections[0]
    scene=bpy.context.scene
    scene.collection.children.link(group)
    bpy.context.view_layer.update()
    require(set(group.objects)==set(bpy.data.objects),'Cross-asset dependency on '+name)
    require(not bpy.data.actions and not bpy.data.sounds and not bpy.data.texts,'Unexpected contents')
    for im in bpy.data.images:
        require(im.type!='IMAGE' or (im.packed_file and im.size[0]),'External texture on '+name)
    root=bpy.data.objects[group['Controller']]
    require(not root.parent and root.location.length<.00001,'Non-local origin')
    for ob in group.objects:
        require(not ob.library and (ob==root or ob.parent==root),'Broken hierarchy on '+name)
        if ob.type=='MESH':
            require(not ob.hide_render and not ob.hide_viewport and len(ob.data.vertices)>0,
                    'Invisible '+ob.name)
            require(np.isfinite(points(ob.data)).all(),'Invalid mesh')
    return root,bpy.data.objects[group['Source']]


def channels(root):
    trees=[m.node_tree for m in bpy.data.materials if m.use_nodes]
    for ob in chain(bpy.data.objects,bpy.data.shape_keys,trees):
        if not ob.animation_data:
            continue
        for curve in ob.animation_data.drivers:
            driver=curve.driver
            require(curve.is_valid and driver.is_valid,'Invalid driver on '+ob.name)
            require(driver.type=='AVERAGE' or
                    (driver.type=='SCRIPTED' and driver.is_simple_expression),'Needs Python')
            for var in driver.variables:
                require(var.targets[0].id==root and var.type=='SINGLE_PROP','Unexpected target')
            yield ob,curve


def update(root,**values):
    for key,value in values.items():
        root[key]=type(root[key])(value)
    root.update_tag()
    bpy.context.view_layer.update()


def read(ob,curve):
    v=ob.path_resolve(curve.data_path)
    return float(v[curve.array_index] if hasattr(v,'__len__') else v)


def check_controls(root):
    """Every driver must be reachable after appending. Sample the centre
    and flanks of every ripple, each lid stop and every wing position."""
    drivers=list(channels(root))
    defaults=dict(root.items())
    changed=set()
    tests=0
    for key in defaults:
        ui=root.id_properties_ui(key).as_dict()
        lo,hi=ui['min'],ui['max']
        require(np.isclose(ui['default'],defaults[key]) and lo<=defaults[key]<=hi,'Wrong default')
        positions=(range(lo,hi+1) if type(lo) is int else
                   np.linspace(lo,hi,max(5,round(hi-lo)*2+1)))
        samples=[]
        for value in positions:
            update(root,**{key:value})
            samples.append([read(owner,c) for owner,c in drivers])
            tests+=1
        update(root,**{key:defaults[key]})
        variations=np.ptp(samples,axis=0)
        require(np.isfinite(variations).all() and np.any(variations>1e-6),
                'No response to '+root.name+' / '+key)
        changed.update(np.flatnonzero(variations>1e-6).tolist())
    require(len(changed)==len(drivers),'Unresponsive driver on '+root.name)
    return len(drivers),tests


def contact():
    """Check the playable example. Test the actual transformed instances,
    including the lid, ice, hardware and box contents."""
    from itertools import combinations
    from mathutils.bvhtree import BVHTree
    outlines={}
    low={}
    graph=bpy.context.evaluated_depsgraph_get()
    for part in graph.object_instances:
        if not part.is_instance or part.object.type!='MESH':
            continue
        name=part.parent.name
        mesh=part.object.data
        mat=np.array(part.matrix_world)
        p=points(mesh)@mat[:3,:3].T+mat[:3,3]
        level=float(p[:,2].min())
        low[name]=min(level,low.get(name,level))
        mesh.calc_loop_triangles()
        faces=np.empty((len(mesh.loop_triangles),3),dtype='i4')
        mesh.loop_triangles.foreach_get('vertices',faces.ravel())
        outlines.setdefault(name,[]).append(BVHTree.FromPolygons(p.tolist(),faces.tolist(),all_triangles=True))
    table='Set · Maple table'
    require(len(outlines)==len(bpy.data.collections['After breakfast'].objects) and table in outlines,
            'Missing pieces from the table')
    for name,minimum in low.items():
        if name==table or name.endswith('chair'):
            require(abs(minimum-low[table])<.0001,'Fitting error on '+name)
        else:
            require(-.0001<=minimum<=.001,'Not seated on the table: '+name+' '+str(minimum))
    # Feet and the underside of the paper can touch the table.
    pairs=0
    for a,b in combinations(outlines,2):
        if table in (a,b) and not (a.endswith('chair') or b.endswith('chair')):
            continue
        for x in outlines[a]:
            for y in outlines[b]:
                require(not x.overlap(y),a+' intersects '+b)
        pairs+=1
    return pairs


def special(root,ob,shut,report):
    if ob.name=='Laptop - open':
        deck=points(ob.data)
        joint=np.array((0.,.108,.021))
        lid=np.linalg.norm(deck-shut,axis=1)>.00001
        error=0.
        for value in np.linspace(0.,1.,21):
            update(root,Open=value)
            graph=bpy.context.evaluated_depsgraph_get()
            p=points(ob.evaluated_get(graph).data)
            target=deck.copy()
            rot=np.array(Matrix.Rotation(1.92*(1.-value),3,'X'))
            target[lid]=(deck[lid]-joint)@rot.T+joint
            if value==0.:
                target=shut
            error=max(error,float(np.linalg.norm(p-target,axis=1).max()))
        require(error<.000001,'Display drift')
        report.update(hinge_error_mm=1000*error,hinge_samples=21*len(p))
    elif ob.name.startswith('Letter -'):
        bend=ob.data.shape_keys.key_blocks['curl']
        ui=root.id_properties_ui('Curl').as_dict()
        require((ui['min'],ui['max'])==(bend.slider_min,bend.slider_max),
                'Curl control clips the film range')
        flat=points(ob.data)
        target=np.empty_like(flat)
        bend.data.foreach_get('co',target.ravel())
        delta=target-flat
        require(abs(np.linalg.norm(delta,axis=1).max()-.032)<1e-6,'Wrong paper scale')
        # Inspect evaluated mesh positions after appending the collection.
        # Testing driver values alone misses shape key clamping.
        saved=root['Curl']
        error=0.
        for value in (bend.slider_min,0.,1.,bend.slider_max):
            update(root,Curl=value)
            graph=bpy.context.evaluated_depsgraph_get()
            actual=points(ob.evaluated_get(graph).data)
            error=max(error,float(np.linalg.norm(actual-(flat+value*delta),axis=1).max()))
        update(root,Curl=saved)
        require(error<1e-6,'Clipped paper bend on '+ob.name)
        report.setdefault('paper',{})[ob.name]=dict(
            limits_mm=[32*bend.slider_min,32*bend.slider_max],
            error_mm=1000*error,vertices_tested=4*len(flat))
    elif ob.name=='Tumbler':
        ice=bpy.data.objects['Ice']
        for x,y in [(-1.,0.),(1.,-1.),(-.4,-.7),(.57,.34),(0.,1.)]:
            for scale in (0.,.33,1.):
                update(root,Door=x,Window=y,Ice=scale)
                u,v,w=ice.location
                require(abs(w+.01139*scale-.0784-(x*u+y*v)/6.)<1.e-7,'Ice left the water')
                require(ice.hide_render==ice.hide_viewport==(scale==0.),'Stray ice')
    elif ob.name=='Phone - message':
        nodes=bpy.data.materials['Set · Display · Chat'].node_tree.nodes
        for i in range(3):
            update(root,Page=i)
            for j,k in enumerate(('Feed','Reply'),1):
                require(nodes['Show '+k].inputs[0].default_value==int(i>=j),'Wrong message')
        require({'Chat','Reply','Feed'}=={im.name for im in bpy.data.images if im.type=='IMAGE'},
                'Handset did not take its three pages')
    elif ob.name=='Ice cream':
        update(root,Scoop=1.,Thaw=.64)
        keys=ob.data.shape_keys.key_blocks
        require(abs(keys['thaw'].value+keys['scoop'].value-1.)<1e-6,'Thaw combined twice')
    elif ob.name in ('Kettle','Teal mug','Swift 1'):
        if ob.name=='Kettle':
            key,names,start,end='Cap',['crack','half','raised','open'],1,4
        elif ob.name=='Teal mug':
            key,names,start,end='Ripple',['ripple '+str(i) for i in range(72)],0,71
        else:
            key,names,start,end='Flight',[str(i) for i in range(1,16)],1,16
        for t in np.linspace(start-1,end,2*(end-start+1)+1):
            update(root,**{key:t})
            for n,name in enumerate(names,start):
                weight=ob.data.shape_keys.key_blocks[name].value
                require(abs(weight-max(0.,1.-abs(n-t)))<.0001,'Jump in '+key)


def check(file,apartment):
    rows,art=assets(file)
    report=dict(pieces=len(rows),artwork=art,clear_pairs=contact(),
                controls=0,drivers=0,settings=0,geometry=0)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(apartment),link=False) as (_,dst):
        dst.objects=['Laptop - closed']
    shut=points(dst.objects[0].data)
    for row in rows:
        root,ob=append(file,row['name'])
        require(ob.name==row['source'] and root.name==row['controller'],'Incorrect identity')
        n,tests=check_controls(root)
        report['controls']+=len(row['controls'])
        report['drivers']+=n
        report['settings']+=tests
        report['geometry']+=sum(len(x.data.vertices) for x in bpy.data.objects if x.type=='MESH')
        special(root,ob,shut,report)
    return report


if __name__=='__main__':
    file,source,dest=[Path(arg).resolve() for arg in sys.argv[sys.argv.index('--')+1:]]
    data=check(file,source)
    print('Prop checks',data)
    dest.write_text(json.dumps(data,indent=2)+'\n')
