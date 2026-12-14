"""Reopen the assembled .blend and compare both cameras, the cast,
the props, the edit and all sound boundaries against the film samples."""

from pathlib import Path
import argparse
import io
import json
import sys
import tempfile
import wave

import bpy
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from production import metadata
from rigging import up
from set_design import LIGHT_SCALE
from timeline import CAST, Timeline, VIEWS


def check_sound(scene,t):
    strips=sorted(scene.sequence_editor.strips,key=lambda strip:strip.frame_start)
    if len(strips)!=len(t.items):
        raise ValueError('Missing dialogue tracks in '+scene.name)
    if scene.render.fps!=30 or scene.render.fps_base!=1 or scene.frame_end!=t.n:
        raise ValueError('Unexpected timing in '+scene.name)
    if [m.frame for m in sorted(scene.timeline_markers,key=lambda m:m.frame)]!=[f['start'] for f in t.items]:
        raise ValueError('Chapter markers moved in '+scene.name)
    for strip,film in zip(strips,t.items):
        if (strip.type!='SOUND' or strip.mute or strip.frame_final_start!=film['start']
                or strip.frame_final_duration!=film['frames'] or not strip.sound.packed_file):
            raise ValueError('Missing or shifted sound on '+film['id'])
        with wave.open(io.BytesIO(strip.sound.packed_file.data)) as data:
            if (data.getframerate(),data.getnchannels(),data.getnframes())!=(44100,2,1470*film['frames']):
                raise ValueError('Invalid audio sample count for '+film['id'])


def check_mix(scene,folder):
    """Decode the actual sequencer, including the spaces between chapters.

    This is a disposable copy. Leave the file on disk and its two camera
    scenes alone. Unlinking geometry lets the sound pass avoid the cost of
    deforming all four actors at every audio time step.
    """
    original=bpy.context.window.scene
    scratch=scene.copy()
    output=folder/'mix.wav'
    total=1470*scene.frame_end
    count=0
    try:
        bpy.context.window.scene=scratch
        scratch.camera=None
        for group in list(scratch.collection.children):
            scratch.collection.children.unlink(group)
        settings=dict(filepath=str(output),container='WAV',codec='PCM',format='S16',
                      channels='STEREO',mixrate=44100,accuracy=1470)
        if 'FINISHED' not in bpy.ops.sound.mixdown(**settings):
            raise RuntimeError('Blender sound mix failed')
        with wave.open(str(output),'rb') as audio:
            if audio.getframerate()!=44100 or audio.getnchannels()!=2 or audio.getsampwidth()!=2:
                raise ValueError('Unexpected output format')
            for strip in sorted(scratch.sequence_editor.strips,key=lambda s:s.frame_start):
                with wave.open(io.BytesIO(strip.sound.packed_file.data)) as source:
                    frames=source.getnframes()
                    if source.readframes(frames)!=audio.readframes(frames):
                        raise ValueError('Audio has changed or shifted on '+strip.name)
                    count+=frames
            pad=audio.getnframes()-count
            if count!=total or pad<0 or pad>1470:
                raise ValueError('Unexpected audio duration')
        print(scene.name,count,'stereo sample frames matched,',pad,'samples beyond picture',flush=True)
        return {'matched':count,'sample_rate':44100,'mixdown_padding':pad}
    finally:
        bpy.context.window.scene=original
        bpy.data.scenes.remove(scratch)
        output.unlink(missing_ok=True)


def check_lights(t,maxima,checks):
    """Check the actual saved F-curves, including every dimmer transition.

    Reading them on their owning data blocks also covers page materials
    on props that are currently hidden by an edit.
    """
    def compare(target,path,goal,label,limit):
        data=target.animation_data
        strip=data.action.layers[0].strips[0]
        channels=strip.channelbag(data.action_slot).fcurves
        curve=next(c for c in channels if c.data_path==path)
        if curve.mute or curve.modifiers or target.path_resolve(path,False) is None:
            raise ValueError(f'Invalid light animation on {label}')
        values=np.fromiter((curve.evaluate(i+1) for i in range(t.n)),np.float32,count=t.n)
        errors=np.abs(values-goal)
        worst=int(np.argmax(errors))
        if not np.isfinite(errors[worst]) or errors[worst]>limit:
            raise ValueError(f'{label} differs by {errors[worst]} at {worst+1}')
        group='watts' if path=='energy' else 'material_control'
        maxima[group]=max(maxima.get(group,0.),float(errors[worst]))
        checks[group]=checks.get(group,0)+t.n

    field=t['Landscape lighting']
    flat=field[:,20]*(1.-t['Blackout'])
    def light(name,watts):
        compare(bpy.data.lights[name],'energy',LIGHT_SCALE*watts,name,.0032)
    light('First light',6.86*t['Landscape sun'])
    light('Through the casement',22.+112.*field[:,18])
    light('Pendant bulb',19.*flat)
    light('Landing 1',8.87*np.clip(1.-t['Blackout'],.01,1.))
    light('Threshold',18.6*t['Light through door'])
    light('Freezer light',2.77*t['Cold spill'])
    light('Laptop bounce',t['Mail']*t['Laptop - open'][:,0]*(.677+1.539*(1.-flat)*(1.-t['Landscape sun'])))
    if bpy.data.objects['Laptop bounce'].parent!=bpy.data.objects['Laptop - open']:
        raise ValueError('The laptop has lost its light')

    def check(material,node,socket,goal):
        tree=bpy.data.materials['Set · '+material].node_tree
        pin=tree.nodes[node].inputs[socket]
        compare(tree,pin.path_from_id('default_value'),goal,material+' · '+node,.00036)
    for subject in ('Sky','Masonry','Apartments'):
        check(subject,'Daybreak',0,field[:,18])
        check(subject,'Direct sun',0,t['Landscape sun'])
    for area,power,dimmer in (
        ('Flat',6.,flat),
        ('Landing',14.,1.-t['Blackout']),
        ('Freezer',8.,t['Cold bulb']*(1.-t['Blackout'])),
    ):
        check(f'Practical · {area} · {power}','Principled BSDF','Emission Strength',power*dimmer*LIGHT_SCALE)
    for name,output,goal in (
        ('Burner','Gas',t['Flame']*LIGHT_SCALE),
        ('Steam','Jet',(.063+.066*t['Boil'])*(1.-t['Cup steam'])),
        ('Steam','Rise',-.212*t['Seconds in scene']*t['Steam'][:,0]),
        ('Steam','Along',t['Drift along']),
        ('Steam','Across',t['Drift across']),
    ):
        if np.any(t[name][:,0]):
            tree=bpy.data.objects[name].active_material.node_tree
            pin=tree.nodes[output].outputs[0]
            compare(tree,pin.path_from_id('default_value'),goal,name+' · '+output,.0001)
    if any(f['id']=='00' for f in t.items):
        for line in ('Clause','Subtitle'):
            check('Print · Overture',line,1,1.-t[line])
        check('Print · Overture','Cover',0,t['Cover'])


def compare(path,source,screening,quick):
    path=path.resolve()
    manifest=json.loads(path.with_suffix('.json').read_text())
    t=Timeline(source,screening/'programme.json',[row['id'] for row in manifest['scenes']])
    if manifest!=metadata(t):
        raise ValueError('The saved cut list differs from the edit')
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    packed=[image for image in bpy.data.images if image.type=='IMAGE']
    if not packed or any(not image.packed_file for image in packed) or bpy.data.libraries:
        raise ValueError('Unexpected external dependencies')
    if len(bpy.data.sounds)!=len(t.items):
        raise ValueError('Missing packed sound')
    frames=set()
    for view in VIEWS:
        s=bpy.data.scenes[view]
        if (s.camera.name!=view or
                (s.render.resolution_x,s.render.resolution_y)!=((1920,1080) if view==VIEWS[0] else (1080,1920))):
            raise ValueError('Camera layout changed on '+view)
        check_sound(s,t)
        for a in t.ranges(view):
            if not quick:
                frames.update((a['first']-1,(a['first']+a['last'])//2-1,a['last']-1))
    for f in t.items:
        frames.update((f['start']-1,(f['start']+f['end'])//2-1,f['end']-1))
    subjects=[name for name in CAST if np.any(t[name])]
    for name in subjects:
        rig=bpy.data.objects[name]
        face=bpy.data.objects[name+' · Face']
        colour=face.data.color_attributes
        if colour.active_color.name!='Preview' or colour.render_color_index!=colour.find('Preview'):
            raise ValueError('Solid mode lost the eyes on '+name)
        track=rig.animation_data.nla_tracks[0]
        expected=[(f['start'],f['end'],f['id']) for f in t.items
                  if t[name][f['start']-1:f['end']].any()]
        if [(strip.frame_start,strip.frame_end,strip.action['Clip']) for strip in track.strips]!=expected:
            raise ValueError('Acting strips shifted for '+name)
        rows=np.flatnonzero(t[name])
        frames.update((rows[0],rows[-1],rows[len(rows)//2],int(np.argmax(t[name+' marks'][:,9]))))
    props=[k for k,a in t.data.items() if a.ndim==2 and a.shape[1]==13 and k not in VIEWS]
    if not quick:
        for k in props+subjects:
            a=t[k][:,0] if k in props else t[k]
            edges=np.flatnonzero(a[:-1]!=a[1:])
            frames.update(edges)
            frames.update(edges+1)
    if 'Pour' in bpy.data.objects and not quick:
        frames.update(np.flatnonzero(t['Pour frame']>=0))
    if not quick:
        frames.update(np.flatnonzero(t['Ripple frame']>=0))
        for key in ('Landscape sun','Light through door','Cold bulb','Cold spill','Cover',
                    'Boil','Flame','Drift along','Drift across','Cup steam'):
            frames.add(int(np.argmax(t[key])))
        for key in t.data:
            if key.startswith('Tumbler.'):
                frames.add(int(np.argmax(t[key]*t['Tumbler'][:,0])))
    maxima={}
    checks={}
    check_lights(t,maxima,checks)
    def error(label,distance,limit,context):
        maxima[label]=max(maxima.get(label,0.),float(distance))
        checks[label]=checks.get(label,0)+1
        if not np.isfinite(distance) or distance>limit:
            raise ValueError(f'{context} frame {i+1} {label} {distance:.6f} exceeds {limit}')
    main=bpy.data.scenes[VIEWS[0]]
    bpy.context.window.scene=main
    for i in sorted(frames):
        main.frame_set(int(i)+1)
        for view in VIEWS:
            ob=bpy.data.objects[view]
            cam=ob.data
            row=t[view][i]
            error('camera_mm',np.linalg.norm(np.asarray(ob.location)-up(row[1:4]))*1000,.04,view)
            axes=up(row[4:].reshape(3,3),1.).T
            error('camera_basis',np.max(np.abs(np.array(ob.matrix_world)[:3,:3]-axes)),.00004,view)
            error('lens_mm',abs(cam.lens-t[view+' lens'][i]),.001,view)
            error('focus_mm',abs(cam.dof.focus_distance-t[view+' focus'][i])*1000,.15,view)
            # Check the delivered framing with Blender's own screen-plane
            # projection. Portrait must retain the width of its negative.
            plane=np.array(cam.view_frame(scene=bpy.data.scenes[view]))
            width=np.ptp(plane[:,0])/abs(plane[0,2])
            expected=36/t[view+' lens'][i]
            error('angle_ratio',abs(width/expected-1),.0001,view)
        for name in subjects:
            rig=bpy.data.objects[name]
            face=bpy.data.objects[name+' · Face']
            visible=bool(t[name][i])
            if face.hide_render==visible or face.hide_viewport==visible:
                raise ValueError(f'{name} visibility changed at {i+1}')
            if not visible:
                continue
            points=t[name+' marks'][i]
            for j,b in enumerate(('head','hand.L','hand.R')):
                expected=up(points[3*j:3*j+3])
                error('joint_mm',np.linalg.norm(np.asarray(rig.pose.bones[b].head)-expected)*1000,.42,name+' '+b)
            keys=face.data.shape_keys
            if not keys.animation_data or len(keys.animation_data.drivers)<20:
                raise ValueError('Missing facial drivers for '+name)
            error('blink',abs(points[-1]-keys.key_blocks['blink'].value),.0015,name)
        for name in props:
            if name not in bpy.data.objects and not np.any(t[name][:,0]):
                continue
            ob=bpy.data.objects[name]
            row=t[name][i]
            if ob.hide_render==bool(row[0]) or ob.hide_viewport==bool(row[0]):
                raise ValueError(f'{name} visibility changed at {i+1}')
            if not row[0]:
                continue
            error('prop_mm',np.linalg.norm(np.asarray(ob.location)-up(row[1:4]))*1000,.065,name)
            axes=up(row[4:].reshape(3,3),1.)[[0,2,1]]
            axes[1]*=-1
            error('prop_basis',np.max(abs(np.array(ob.rotation_quaternion.to_matrix())-axes.T)),.00021,name)
            if ob.data.shape_keys:
                for block in list(ob.data.shape_keys.key_blocks)[1:]:
                    if name=='Pour':
                        target=max(0,1-abs(int(block.name)-t['Pour frame'][i]))
                    elif name=='Splash' or block.name.startswith('ripple '):
                        phase=int(block.name.split()[-1])
                        target=max(0,1-abs(t['Ripple frame'][i]-phase))
                    elif block.name=='curl':
                        target=t['curl'][i]/32
                    else:
                        target=t[name+'.'+block.name][i]
                    error('deformation',abs(block.value-target),.0003,name+' '+block.name)
    print(f"{len(t.items)} scenes, {len(packed)} packed images, {len(frames)} sampled frames",flush=True)
    print('Samples',checks,flush=True)
    print('Max errors',{k:round(v,7) for k,v in maxima.items()},flush=True)
    with tempfile.TemporaryDirectory() as folder:
        mixes={view:check_mix(bpy.data.scenes[view],Path(folder)) for view in VIEWS}
    return {'frames_tested':len(frames),'checks':checks,'maxima':maxima,'sound':mixes,
            'scenes':len(t.items),'images':len(packed),'frames':t.n,
            'cameras':{v:len(t.cuts(v)) for v in VIEWS}}


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('file',type=Path)
    p.add_argument('source',type=Path)
    p.add_argument('screening',type=Path)
    p.add_argument('--report',type=Path)
    p.add_argument('--quick',action='store_true')
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    report=compare(args.file,args.source,args.screening,args.quick)
    if args.report:
        args.report.write_text(json.dumps(report,indent=2)+'\n')
