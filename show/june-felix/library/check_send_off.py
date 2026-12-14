"""Reopen the self-contained send-off. Check saved motion in both gates."""

import argparse
import json
from pathlib import Path
import struct
import sys

import bpy
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True

from send_off import timeline,CAST,VIEWS
from rigging import up
from transfer import Clip,face_values,targets
from make_cast import part
from street import smooth


class Measures:
    def __init__(self):
        self.counts={}
        self.maxima={}
        self.where={}
        self.frame=0

    def test(self,label,error,limit,name):
        value=float(np.max(error))
        if not np.isfinite(value) or value>limit:
            raise ValueError(f'{name} frame {self.frame} {label} {value:.7g} exceeds {limit}')
        if value>=self.maxima.get(label,-1.):
            self.maxima[label]=value
            self.where[label]=[self.frame,name]
        self.counts[label]=self.counts.get(label,0)+1


def check_asset(path,folder,t,data):
    if json.loads(path.with_suffix('.json').read_text())!=data:
        raise ValueError('Shot list differs from the seven cuts in the camera tracks')
    bpy.ops.wm.open_mainfile(filepath=str(path.resolve()),load_ui=False,use_scripts=False)
    packed=[image for image in bpy.data.images if image.type=='IMAGE']
    if not packed or any(not img.packed_file for img in packed) or bpy.data.libraries:
        raise ValueError('The scene needs an external texture or linked object')
    if not any(im.get('JF sheet')==25 for im in packed):
        raise ValueError('Missing bakery tickets and mailbox numbers')
    if bpy.data.sounds or bpy.data.movieclips:
        raise ValueError('Unexpected movie or audio')
    for view in VIEWS:
        s=bpy.data.scenes[view]
        if s.camera.name!=view or s.camera.data.clip_end<2700 or s.frame_start!=1 or s.frame_end!=t.n:
            raise ValueError('Unexpected gate or range on '+view)
        dims=(1920,1080) if view==VIEWS[0] else (1080,1920)
        if (s.render.resolution_x,s.render.resolution_y)!=dims or s.render.fps!=30 or s.render.fps_base!=1.:
            raise ValueError('Wrong camera aspect or rate on '+view)
        marks={mark.frame:mark.name for mark in s.timeline_markers}
        for shot in data['edits'][view]:
            if marks[shot['first']]!=shot['framing']:
                raise ValueError('Lost camera marker on '+view)
    points=0
    for f in sorted((folder/'objects').glob('*.jfm')):
        if '.' in f.stem:continue
        obj=bpy.data.objects[f.stem]
        with f.open('rb') as src:
            tag,n,indices,_=struct.unpack('<4sIII',src.read(16))
        count=indices//(3 if tag==b'JFT1' else 6)
        if len(obj.data.vertices)!=n or len(obj.data.polygons)!=count:
            raise ValueError('Changed topology on '+f.name)
        points+=n
    for name in ('Embankment','Plane trees','Ferry','Lighter','Tide'):
        mods=bpy.data.objects[name].modifiers
        if not any(m.type=='NODES' and m.node_group and m.show_render for m in mods):
            raise ValueError('Lost motion modifier on '+name)
    for name,parent in [('Coffee','Okafor · hand.R'),('Ada facing','Ada · chest'),('Felix nape','Felix · head')]:
        if bpy.data.objects[name].parent!=bpy.data.objects[parent]:
            raise ValueError('Detached detail '+name)
    for key in ('Morning · Three swifts','Morning · Tide','Morning · Wet asphalt'):
        if len(bpy.data.materials[key].node_tree.nodes)<32:
            raise ValueError('Incomplete surface '+key)
    return len(packed),points


def actors(folder,t):
    cast={}
    for name in CAST:
        rig=bpy.data.objects[name]
        face=bpy.data.objects[name+' · Face']
        strips=rig.animation_data.nla_tracks[0].strips
        if len(strips)!=1 or strips[0].frame_start!=1 or strips[0].frame_end!=t.n or strips[0].action['Clip']!='20':
            raise ValueError('Missing curtain call for '+name)
        if len(rig.pose.bones)!=50 or len(face.data.shape_keys.animation_data.drivers)<20:
            raise ValueError('Missing controls on '+name)
        clip=Clip(name.lower(),folder/'curves'/name.lower()/'20.jfa')
        cast[name]=(rig,face,targets(clip,rig),face_values(clip))
    return cast


def check_views(t,i,m):
    for view in VIEWS:
        scene=bpy.data.scenes[view]
        ob=scene.camera
        row=t[view][i]
        m.test('camera_mm',1000*np.linalg.norm(np.asarray(ob.location)-up(row[1:4])),.04,view)
        axes=up(row[4:].reshape(3,3),1.).T
        m.test('camera_basis',abs(np.asarray(ob.matrix_world)[:3,:3]-axes),.00004,view)
        cam=ob.data
        m.test('lens_mm',abs(cam.lens-t[view+' lens'][i]),.001,view)
        m.test('focus_mm',abs(cam.dof.focus_distance-t[view+' focus'][i])*1000,.15,view)
        plane=np.array(cam.view_frame(scene=scene))
        width=np.ptp(plane[:,0])/abs(plane[0,2])
        m.test('angle_ratio',abs(width*t[view+' lens'][i]/36-1),.0001,view)


def check_cast(cast,t,i,m):
    for name,(rig,face,positions,expressions) in cast.items():
        present=bool(t[name][i])
        if face.hide_render==present or face.hide_viewport==present or bool(rig['On stage'])!=present:
            raise ValueError(f'{name} entrance or exit changed at {i+1}')
        if not present:continue
        for joint,bone in rig.pose.bones.items():
            actual=np.asarray(bone.matrix)
            want=positions[joint][i]
            head=np.linalg.norm(actual[:3,3]-want[:3,3])
            tail=want[:3,3]+want[:3,1]*bone.bone.length
            tip=np.linalg.norm(np.asarray(bone.tail)-tail)
            m.test('joint_mm',1000*max(head,tip),.48,name+' '+joint)
            axis=np.linalg.norm(actual[:3,2]-want[:3,2])
            m.test('roll_degrees',np.degrees(2*np.arcsin(min(1.,axis*.5))),.32,name+' '+joint)
        keys=face.data.shape_keys.key_blocks
        for key,values in expressions.items():
            m.test('face',abs(values[i]-keys[key].value),.0015,name+' '+key)


def check_poses(props,t,i,m):
    for name in props:
        row=t[name][i]
        ob=bpy.data.objects[name]
        if ob.hide_render==bool(row[0]) or ob.hide_viewport==bool(row[0]):
            raise ValueError(f'{name} visibility changed at {i+1}')
        if not row[0]:continue
        matrix=np.asarray(ob.matrix_world)
        # Bone-parented details include the rig's own interpolation
        # tolerance. Far objects are hundreds of metres from the origin.
        worn=name in ('Coffee','Felix nape','Ada facing','Steam')
        axes=up(row[4:].reshape(3,3),1.)[[0,2,1]]
        axes[1]*=-1
        m.test('attached_mm' if worn else 'prop_mm',1000*np.linalg.norm(matrix[:3,3]-up(row[1:4])),
               .49 if worn else .16,name)
        m.test('attached_basis' if worn else 'prop_basis',np.abs(matrix[:3,:3]-axes.T),
               .0021 if worn else .00023,name)
        if not ob.data.shape_keys or name=='Ada facing':continue
        for key in list(ob.data.shape_keys.key_blocks)[1:]:
            if key.name.startswith('ripple '):
                expected=max(0,1.-abs(t['Ripple frame'][i]-int(key.name.split()[-1])))
            elif key.name=='curl':expected=t['curl'][i]/32.
            else:expected=t[name+'.'+key.name][i]
            m.test('shape_weight',abs(expected-key.value),.00031,name+' '+key.name)


def coordinates(name):
    ob=bpy.data.objects[name]
    evaluated=ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    co=np.empty((len(ob.data.vertices),3),'f4')
    evaluated.data.vertices.foreach_get('co',co.ravel())
    if not np.isfinite(co).all():raise ValueError('Invalid coordinates on '+name)
    return co[:,[0,2,1]]*np.array([1000,1000,-1000])


def check_wind(folder,t,i,m):
    def source(name):
        return part(folder/'objects'/(name+'.jfm'))[0]
    def world(name,points):
        frame=t[name][i]
        return points@frame[4:].reshape(3,3)+frame[1:4]
    sec=t['Seconds in scene'][i]
    v=source('Plane trees')
    mask=v[:,11]<=-10.9
    p=v[mask,:3]
    x,y,z=(p*.001).T
    load=smooth(-8.3,.9,y)
    front=1.317*sec-.923*x+.437*z
    wake=2.163*sec-.781*y+1.416*z
    gust=np.sin(front)+.421*np.sin(.412*front+2.751)
    arc=np.stack([31*gust+8*np.sin(wake),1.61*np.sin(wake),11*np.sin(.947*front-2)],1)
    flex=smooth(-7,-2,y)
    shake=np.stack([5.1*np.cos(front+3*y),4.1*np.sin(wake+x),5.72*np.sin(1.9*front+y)],1)
    flutter=(v[mask,11]>-11.5)*np.maximum(0,v[mask,13])
    ripple=np.sin(5.947*sec-4.77*x+3.03*z)+.37*np.sin(8.14*sec+7.97*y)
    target=p+arc*load[:,None]+flex[:,None]*(shake+v[mask,4:7]*(flutter*ripple*9.47)[:,None])
    m.test('wind_mm',abs(coordinates('Plane trees')[mask]-target),.031,'Plane trees')
    v=source('Lighter')
    mask=v[:,11]==-27
    w=v[mask,15:16]
    target=world('Lighter',v[mask,:3])*(1-w)+w*v[mask,12:15]
    m.test('rope_mm',abs(target-world('Lighter',coordinates('Lighter')[mask])),.21,'Lighter')
    v=source('Ferry')
    mask=v[:,11]==-37
    u,b,c,d=v[mask,12:].T
    age=(sec/b+u)%1*b
    p=v[mask,:3].copy()
    p+=np.stack([-d*age*1000,4905*age*(b-age)-116,c*age*1000],axis=1)
    target=world('Ferry',p)
    target[:,1]=p[:,1]-11820
    m.test('spray_mm',abs(target-world('Ferry',coordinates('Ferry')[mask])),.53,'Ferry')


def check_atmosphere(folder,m):
    # Compare all 96 layers, including their wraparound interpolation
    # borders, after the Blender file has been reopened without the source.
    for n,name in [(96,'Cloud turbulence'),(512,'Density and optical depth')]:
        img=bpy.data.images[name]
        s=n+2
        if (img.size[:]!=(s*12,s*8) or img.alpha_mode!='CHANNEL_PACKED' or
                img.colorspace_settings.name!='Non-Color' or img['Slices']!=96 or img['Period']!=n):
            raise ValueError('Wrong cloud field '+name)
        packed=np.empty(96*s*s*4,'f4')
        img.pixels.foreach_get(packed)
        grid=packed.reshape(8,s,12,s,4)
        source=np.memmap(folder/('cells.rgba' if n==96 else 'cloud.rgba16'),
                         'u1' if n==96 else '<f2','r').reshape(96,n,n,4)
        for index in range(96):
            layer=grid[index//12,:,index%12]
            target=source[index].astype('f4')
            if n==96:target/=255.
            else:target*=np.array((1.,.8,1.5,1.5),'f4')
            target=np.pad(target,((1,1),(1,1),(0,0)),mode='wrap')
            m.test('cloud_levels',255.*abs(target-layer),.0001 if n==96 else .501,f'{name} {index}')
        del grid,packed,layer
    sky=bpy.data.objects['Cumulus']
    volume=sky.active_material.node_tree.nodes['Material Output'].inputs['Volume']
    if not volume.is_linked or sky.hide_render or not sky.visible_camera:
        raise ValueError('Missing cloud volume')
    for lamp,expected,state in [('First light',{'Tide'},'EXCLUDE'),
                                ('Sun on the waves',{'Tide'},'INCLUDE'),
                                ('Open sky',{'Ferry','Suspension bridge'},'INCLUDE')]:
        targets=bpy.data.objects[lamp].light_linking.receiver_collection
        if (not targets or set(targets.objects.keys())!=expected or
                any(ob.light_linking.link_state!=state for ob in targets.collection_objects)):
            raise ValueError('Changed harbour light link on '+lamp)
    if bpy.data.objects['Sun on the waves'].parent!=bpy.data.objects['First light']:
        raise ValueError('Detached sun reflection')
    for view in VIEWS:
        s=bpy.data.scenes[view]
        if sky.name not in s.objects or s.camera.data.clip_end<25000:
            raise ValueError('Cloud bank beyond the lens of '+view)


def atmosphere_time(main,t,i,m):
    for item in (main.world,bpy.data.materials['Morning · Volumetric clouds'],bpy.data.materials['Morning · Tide']):
        sec=item.node_tree.nodes['Film seconds'].outputs[0].default_value
        m.test('weather_seconds',abs(sec-t['Seconds in scene'][i]),.0001,item.name)


def verify(path,source,quick):
    t,info=timeline(source)
    packed,points=check_asset(path,source,t,info)
    main=bpy.data.scenes[VIEWS[0]]
    bpy.context.window.scene=main
    cast=actors(source,t)
    props=[k for k,a in t.data.items() if a.ndim==2 and a.shape[1]==13 and k not in VIEWS
           and k!='Casement' and (k in bpy.data.objects or np.any(a[:,0]))]
    wind={0,713,1777,2125,2874}
    frames=set(wind)
    for shot in info['edits'][VIEWS[0]]:
        frames.update([shot['in'],shot['out']-1,(shot['in']+shot['out'])//2])
    for line in info['moments']:frames.add(round(line['a']*30))
    for name in CAST:
        a=t[name]
        edges=np.flatnonzero(a[1:]!=a[:-1])
        frames.update(edges)
        frames.update(edges+1)
    if not quick:frames=set(range(t.n))
    m=Measures()
    check_atmosphere(source,m)
    pads=np.memmap(source/'motion'/'facing.raw','<f4','r').reshape(int(t['Ada'].sum()),-1,3)
    index=np.cumsum(t['Ada']).astype(int)-1
    for i in sorted(frames):
        m.frame=int(i)+1
        main.frame_set(m.frame)
        check_views(t,i,m)
        atmosphere_time(main,t,i,m)
        check_cast(cast,t,i,m)
        check_poses(props,t,i,m)
        if t['Ada'][i]:
            m.test('facing_mm',abs(coordinates('Ada facing')-pads[index[i]]),.034,'Ada')
        if i in wind:check_wind(source,t,i,m)
        if not quick and i%180==0:print('Checking frame',m.frame,flush=True)
    print(len(frames),'sampled frames,',packed,'packed images,',points,'mesh points')
    print('Max errors',{k:round(v,7) for k,v in m.maxima.items()})
    return dict(scenes=1,frames=t.n,frames_tested=len(frames),images=packed,points=points,silent=True,
                cameras={v:len(t.cuts(v)) for v in VIEWS},checks=m.counts,maxima=m.maxima,worst=m.where)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('file',type=Path)
    p.add_argument('source',type=Path)
    p.add_argument('--report',type=Path)
    p.add_argument('--quick',action='store_true')
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    report=verify(args.file,args.source,args.quick)
    if args.report:
        args.report.write_text(json.dumps(report,indent=2)+'\n')
