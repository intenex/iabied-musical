"""Assemble the curtain call as an independent, self-contained Blender project."""

import argparse
import json
from pathlib import Path
import sys
import time

import bpy
from mathutils import Vector
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True

from production import (CAST,VIEWS,Timeline,collection,import_actor,cameras,
                        build,motion,shapes,make_volumes,material,parquet,PARQUET,
                        field_lights,practical_lights,metadata,setup,up)
from transfer import Clip,targets
import breeze
import climate
import daylight
import river


def timeline(folder):
    manifest=folder/'scene.json'
    t=Timeline(folder,manifest)
    sheet=json.loads(manifest.read_text())
    info=metadata(t)
    for view,shots in info['edits'].items():
        if len(shots)!=len(sheet['shots']):
            raise ValueError('Check the '+view+' cut count')
        for shot,planned in zip(shots,sheet['shots']):
            if any(shot[key]!=planned[key] for key in ('id','first','last','in','out')):
                raise ValueError('The cut at '+str(shot['in'])+' no longer agrees with the player')
            shot.update(planned)
    info['moments']=sheet['lines']
    return t,info


def facing(obj,folder,t):
    # Express the 1,500+ samples using a handful of corrective poses.
    # Pivot on the largest remaining error, measured over all vertices
    # of both straps and the ribbing, until no component differs by 20 µm.
    mask=t['Ada']>.5
    n=len(obj.data.vertices)
    residual=np.fromfile(folder/'motion'/'facing.raw','<f4').reshape(int(mask.sum()),n*3)
    base=residual[0].copy()
    residual-=base
    obj.shape_key_add(name='Basis',from_mix=False)
    for j in range(24):
        frame,k=np.unravel_index(np.argmax(np.abs(residual)),residual.shape)
        peak=float(abs(residual[frame,k]))
        if peak<.02:
            print('Facing',j,'poses, peak residual',round(peak,5),'mm',flush=True)
            return
        direction=residual[frame].copy()
        mix=residual[:,k]/direction[k]
        for start in range(0,len(mix),64):
            ix=slice(start,start+64)
            residual[ix]-=mix[ix,None]*direction[None,:]
        key=obj.shape_key_add(name=f'Padding {j+1}',from_mix=False)
        key.slider_min=-1.
        key.data.foreach_set('co',up((base+direction).reshape(n,3)).ravel())
        weights=t.data[obj.name+'.'+key.name]=np.zeros(t.n,'f4')
        weights[mask]=mix
    raise ValueError('Unexpected shoulder deformation')


def carry(obj,t,folder,actor,joint,group):
    # A bone that reaches a fingertip may change length. Follow its
    # placement and turn without stretching the ceramic or the hair.
    rig=bpy.data.objects[actor]
    parent=next((item for item in group.objects if item.name==actor+' · '+joint),None)
    if not parent:
        parent=bpy.data.objects.new(actor+' · '+joint,None)
        group.objects.link(parent)
        parent.empty_display_size=.06
        for kind in ('COPY_LOCATION','COPY_ROTATION'):
            link=parent.constraints.new(kind)
            link.target=rig
            link.subtarget=joint
    obj.parent=parent
    actor=actor.lower()
    clip=Clip(actor,folder/'curves'/actor/'20.jfa')
    bone=targets(clip,rig)[joint]
    axes=bone[:,:3,:3]
    axes/=np.linalg.norm(axes,axis=1,keepdims=True)
    # Move the movie path into the local frame of the socket. Artists
    # can now repose the hand or tilt the head without detaching props.
    poses=t[obj.name].copy()
    vector=poses[:,1:4].reshape(-1,1,3)
    rows=poses[:,4:].reshape(-1,3,3)
    delta=up(vector)-bone[:,None,:3,3]
    position=(delta@axes)*1000
    linear=up(rows,1.)@axes
    vector[:]=position[:,:,(0,2,1)]
    rows[:]=linear[:,:,(0,2,1)]
    vector[:,:,2]*=-1
    rows[:,:,2]*=-1
    motion(obj,{obj.name:poses})


def stage(scene,t,folder):
    groups={name:collection(scene,name) for name in daylight.GROUPS}
    mats={}
    for file in sorted((folder/'objects').glob('*.jfm')):
        name=file.stem
        if '.' in name:continue
        animated=name in t.data
        group=groups[daylight.family(name,animated)]
        obj=build(folder,name,mats,group,design=daylight)
        if not animated:continue
        if name=='Ada facing':
            facing(obj,folder,t)
        if name in ('Felix nape','Ada facing','Coffee'):
            actor,joint={'Felix nape':('Felix','head'),'Ada facing':('Ada','chest'),
                         'Coffee':('Okafor','hand.R')}[name]
            carry(obj,t,folder,actor,joint,group)
        elif not name.startswith('Glass '):
            motion(obj,t)
        shapes(obj,t)
    for obj in groups[daylight.CASING].objects:
        if not obj.name.startswith('Glass '):continue
        obj.display_type='WIRE'
        suffix=obj.name.split()[-1]
        if suffix.isnumeric():
            obj.parent=bpy.data.objects['Sash '+suffix]
    moving=groups[daylight.FURNITURE]
    def steam(ob,t):
        if ob.name=='Steam' and np.array_equal(t['Steam'][:,0],t['Okafor']):
            carry(ob,t,folder,'Okafor','hand.R',moving)
        else:
            motion(ob,t)
    make_volumes(moving,t,steam)
    floor=(9,PARQUET,0.)
    mats[floor]=material(folder,floor)
    parquet(groups[daylight.HOME],mats[floor])
    breeze.fit(folder,groups[daylight.BOATS])
    water=river.river(groups[daylight.PORT],t)
    practical_lights({k:m for k,m in mats.items() if k[1]>daylight.HILLS},t)
    river.veil([water]+[m for k,m in mats.items() if k[1]<=daylight.HILLS])
    print(len(mats),'surface finishes',flush=True)
    cameras(collection(scene,'Cameras'),t)
    field_lights(scene,t,exterior=True)
    river.weather(scene,t)
    river.water_lights()
    climate.clouds(folder,t,collection(scene,'Weather'))
    # Place the downstairs reading lamp in its shade and leave the
    # wider light source outside the glass for the combined bows.
    lamps=bpy.data.collections['Working lights']
    for name,position,aim,rgb,size,energy in (
        ('Reading light',(-1.971,.089,-1.652),(-.716,1.742,-1.611),(1.,.51,.214),.183,19.),
        ('Bakery window',(-.847,3.594,-7.911),(.3,5.6,-8.04),(1.,.62,.349),1.73,92.),
        ('Light through the trees',(-1.86,5.412,.785),(-.732,2.359,-.04),(.95,.83,.71),4.82,112.),
        ('Reflected morning',(-.173,3.968,-1.451),(-.746,1.391,-1.884),(.759,.836,1.),1.96,28.),
    ):
        data=bpy.data.lights.new(name,'AREA')
        light=bpy.data.objects.new(name,data)
        lamps.objects.link(light)
        data.color=rgb
        data.size=size
        data.energy=energy
        light.visible_glossy=False
        light.location=position
        light.rotation_euler=(Vector(aim)-Vector(position)).to_track_quat('-Z','Y').to_euler()


def open_on_window(scene,t,info):
    setup(scene,t)
    sheet=bpy.data.texts.new('Shot list.txt')
    for shot in info['edits'][VIEWS[0]]:
        sheet.write(f"{shot['first']:4d} – {shot['last']:4d}   {shot['framing']}  ·  {shot['lead']}\n")
    for view in VIEWS:
        s=bpy.data.scenes[view]
        # The lens must clear even the farthest diagonal of the cloud
        # volume. A shorter range clips the ray leaving the box.
        s.camera.data.clip_end=32000.
        s.cycles.volume_preview_step_rate=3.
        s.timeline_markers.clear()
        s.sync_mode='NONE'
        s.use_audio_scrub=False
        for shot in info['edits'][view]:
            s.timeline_markers.new(shot['framing'],frame=shot['first'])
        for cue in info['moments']:
            if cue['speaker'] in ('The roof','The swifts','The river','Sunrise'):
                s.timeline_markers.new(cue['speaker'],frame=1+round(cue['a']*30))
        s.frame_set(1200)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.clip_end=32000.


def assemble(args):
    begin=time.monotonic()
    folder=args.source.resolve()
    t,info=timeline(folder)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    cast=args.screening.resolve()/'characters'
    if args.fine:cast=cast/'detail'
    for actor in CAST:
        import_actor(scene,cast/'performances',actor,t,folder/'curves')
    stage(scene,t,folder)
    open_on_window(scene,t,info)
    bpy.data.texts.new('About this stage.txt').write((HERE/'SEND-OFF.md').read_text())
    dest=args.output.resolve()
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.with_suffix('.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
    print('Saving',dest,flush=True)
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,relative_remap=False):
        raise RuntimeError('Could not save '+str(dest))
    print(f'1 scene in {time.monotonic()-begin:.1f} s',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('source',type=Path)
    p.add_argument('screening',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--fine',action='store_true')
    assemble(p.parse_args(sys.argv[sys.argv.index('--')+1:]))
