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
from check_playback import Measures,Playback,check_leaves,check_enamel
from production import metadata
import exposure
from rigging import up
from set_design import LIGHT_SCALE
from timeline import CAST, Timeline, VIEWS
from street import smooth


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


def check_finishes(source):
    """Confirm saved materials can still read their original mesh data."""
    from make_cast import part
    counts={'finish_vertices':0,'vanilla_faces':0}
    for name in ('Kitchen','Freezer','Kettle','Plate','Teal mug','Spoon','Ice cream',
                 'Sandwich','Box from the office','Letter - offer','Letter - title'):
        mesh=bpy.data.objects[name].data
        v,q,_=part(source/'objects'/(name+'.jfm'))
        compare={'Lustre':v[:,7]}
        if name=='Sandwich':
            compare.update(Crust=v[:,15],Baker=v[:,12:15])
        if name=='Kitchen':
            compare.update(Kiln=v[:,12:15],Glaze=v[:,15])
        for label,ref in compare.items():
            attr=mesh.attributes[label]
            if attr.domain!='POINT' or len(attr.data)!=len(ref):
                raise ValueError(f'Missing {label} on {name}')
            data=np.empty(ref.shape,dtype=np.float32)
            attr.data.foreach_get('vector' if ref.ndim>1 else 'value',data.ravel())
            if not np.array_equal(data,ref):
                raise ValueError(f'The {label} on {name} has changed')
        counts['finish_vertices']+=len(v)
        if name in ('Ice cream','Spoon'):
            indices=np.empty(len(q),dtype=np.int32)
            mesh.polygons.foreach_get('material_index',indices)
            cream=indices==mesh.materials.find('Set · Vanilla')
            # The cocoa-coloured beans and the two metal surfaces stay
            # separate as the frozen portion recedes into the spoon.
            use=v[q[:,0],3]
            expected=use==0 if name=='Spoon' else (use==11)&(v[q[:,0],7]>.5)
            if not cream.any() or not np.array_equal(cream,expected):
                raise ValueError('Check the edges of the vanilla on '+name)
            counts['vanilla_faces']+=int(np.sum(cream))
    return counts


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
        # The appended rigs can give lamp datablocks numeric suffixes.
        compare(bpy.data.objects[name].data,'energy',LIGHT_SCALE*watts,name,.0032)
    light('First light',6.86*t['Landscape sun'])
    light('Through the casement',22.+112.*field[:,18])
    light('Pendant bulb',19.*flat)
    light('Landing 1',8.87*np.clip(1.-t['Blackout'],.01,1.))
    light('Threshold',18.6*t['Light through door'])
    light('Freezer light',2.77*t['Cold spill'])
    light('Laptop bounce',t['Mail']*t['Laptop - open'][:,0]*(.677+1.539*(1.-flat)*(1.-t['Landscape sun'])))
    if bpy.data.objects['Laptop bounce'].parent!=bpy.data.objects['Laptop - open']:
        raise ValueError('The laptop has lost its light')

    # Check the lamps that illuminate the furniture on the reverses.
    # They must never spill on the cast, including after appending a rig.
    lit=1.-t['Blackout']
    for label,watts,where in (
        ('Record sleeves',15.2*flat,'Record player and cabinet'),
        ('From the sofa',10.56*lit*(1.+field[:,18]),'Sitting room'),
        ('Parchment light',5.76*flat,'Settee and throw'),
        ('Past the lampshade',17.35*lit*(1.+1.4*field[:,18]),'Sofa table'),
        ('Hall bounce',5.37*lit,'Hall'),
        ('By the hooks',4.06*flat,'School bag'),
    ):
        light(label,watts)
        targets=bpy.data.objects[label].light_linking.receiver_collection
        if not targets or where not in targets.objects or any(
                ob.name.startswith(CAST) for ob in targets.all_objects):
            raise ValueError('Unexpected receivers on '+label)

    # Check the actual linked receivers, not just the lamp data. Without
    # a saved link the moving key would cross the window and the walls.
    for name,receiver,required in (
        ('Softbox','Cast and letter','Letter - offer'),
        ('Window edge','Performers',None),
        ('High strip','Heads',None),
        ('Table bounce','Maple and card','Dining table'),
        ('Returned practical','Window recess','Kitchen'),
        ('Street return','Blue room','Rooms and rug'),
        ('East wall','Entry at dawn','Front door'),
        ('Catch on the door','Door panel','Front door'),
    ):
        group=bpy.data.objects[name].light_linking.receiver_collection
        if (not group or group.name!=receiver or not group.objects or
                (required and required not in group.objects)):
            raise ValueError('Lost receiver on '+name)
    lit=1.-t['Blackout']
    sun=t['Landscape sun']
    moon=(1.-flat)*(1.-sun)*lit
    dim=lit*np.clip(field[:,19]/.6,.003,1.8)
    light('East wall',28.44*sun)
    light('Catch on the door',18.22*sun)
    light('Blue return',32.55*dim*(1.-.48*sun))
    light('High strip',11.28*dim*(1.-.58*moon-.44*sun))
    light('Book light',31.35*dim*(1.-.396*moon-.613*sun))
    light('Table bounce',13.41*flat)
    light('Returned practical',8.22*flat)
    light('Paper return',5.46*flat*(.427+.58*np.clip((field[:,0]-48.)/401.,0.,1.)))
    light('Street return',16.38*(1.33*moon+.56*flat))
    light('From the street',8.29*moon)

    def value(tree,label,goal):
        pin=tree.nodes[label].outputs[0]
        if not pin.is_linked:
            raise ValueError('Disconnected control '+tree.name+' '+label)
        compare(tree,pin.path_from_id('default_value'),goal,label,.00023)
    air=bpy.data.objects['Window air'].active_material.node_tree
    value(air,'Practical',flat)
    value(air,'Dawn',field[:,18])
    value(air,'Sun',sun)
    vanilla=bpy.data.materials['Set · Vanilla']
    if any(vanilla.name not in bpy.data.objects[name].material_slots for name in ('Ice cream','Spoon')):
        raise ValueError('The spoonful and the carton lost their common material')
    value(vanilla.node_tree,'Softening',smooth(.99,1.87,t['Clock']))
    glass=bpy.data.materials['Set · Crystal'].node_tree
    value(glass,'Chill',np.power(t['Ice scale'],1./.56))
    value(glass,'Pendant',flat)
    ice=bpy.data.objects['Ice'].active_material.node_tree
    if ice.nodes['Glass frame'].object!=bpy.data.objects['Tumbler']:
        raise ValueError('The cube has lost the moving water surface')
    value(ice,'Door',t['Tumbler.towards door']-t['Tumbler.towards hall'])
    value(ice,'Window',t['Tumbler.towards window']-t['Tumbler.away from window'])
    maple=bpy.data.materials['Set · Timber · Maple'].node_tree
    if maple.nodes['Glass above the maple'].object!=bpy.data.objects['Tumbler']:
        raise ValueError('The caustic has lost the glass')
    value(maple,'Tumbler',t['Tumbler'][:,0])
    value(maple,'Pendant',flat)

    for view in VIEWS:
        scene=bpy.data.scenes[view]
        tree=scene.node_tree
        source=tree.nodes['Negative']
        if source.scene!=scene or not scene.render.use_compositing:
            raise ValueError('Wrong negative on '+view)
        for name,kind in (('Distant light','COLOR'),('Distance gate','VALUE')):
            channel=scene.view_layers[0].aovs[name]
            if not channel.is_valid or channel.type!=kind or not source.outputs[name].is_linked:
                raise ValueError('Missing street pass on '+view)
        radius=t[view+' radius']*t[view+' lens']/(36.*t[view+' distance'])
        limit=np.clip(.00871,radius,radius*2.61)
        width=100.*np.sqrt(np.maximum(0.,limit**2-radius**2))
        value(tree,'Street defocus',width*(.926 if view=='Landscape' else 9./16.))
        stop=t[view+' lighting'][:,19]
        value(tree,'Fade',np.minimum(np.minimum(stop/.51,1.),lit)*(1.-.117*sun))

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


def compare(path,source,screening,quick,every=False):
    path=path.resolve()
    manifest=json.loads(path.with_suffix('.json').read_text())
    t=Timeline(source,screening/'programme.json',[row['id'] for row in manifest['scenes']])
    if manifest!=metadata(t):
        raise ValueError('The saved cut list differs from the edit')
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    check_enamel()
    check_leaves(['Bay window and plants'])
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
        face=bpy.data.objects[name+' · Face']
        colour=face.data.color_attributes
        if colour.active_color.name!='Preview' or colour.render_color_index!=colour.find('Preview'):
            raise ValueError('Solid mode lost the eyes on '+name)
        rows=np.flatnonzero(t[name])
        frames.update((rows[0],rows[-1],rows[len(rows)//2],int(np.argmax(t[name+' marks'][:,9]))))
    props=[k for k,a in t.data.items() if a.ndim==2 and a.shape[1]==13 and k not in VIEWS]
    if not quick:
        for k in props+subjects:
            a=t[k][:,0] if k in props else t[k]
            edges=np.flatnonzero(a[:-1]!=a[1:])
            frames.update(edges)
            frames.update(edges+1)
    # The largest bend and the rebound may both fall between cut samples.
    # Check each visible paper surface, including in the short test.
    for name in props:
        if name.startswith('Letter - '):
            visible=np.flatnonzero(t[name][:,0])
            if len(visible):
                curl=t['curl'][visible]
                frames.update((int(visible[np.argmin(curl)]),int(visible[np.argmax(curl)])))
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
    if every:frames=set(range(t.n))
    m=Measures()
    m.counts.update(check_finishes(source))
    check_lights(t,m.maxima,m.counts)
    exposure.check(t,m.counts)
    error=m.test
    cast=Playback(source,t)
    main=bpy.data.scenes[VIEWS[0]]
    bpy.context.window.scene=main
    for i in sorted(frames):
        m.frame=int(i)+1
        main.frame_set(m.frame)
        cast.check(i,m)
        if every and i%600==0:print("Checking frame",m.frame,flush=True)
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
        # The script marks are independent of the armature retarget.
        for name in subjects:
            if not t[name][i]:continue
            rig,face=cast.actors[name]
            points=t[name+' marks'][i]
            for j,b in enumerate(('head','hand.L','hand.R')):
                expected=up(points[3*j:3*j+3])
                error('mark_mm',np.linalg.norm(np.asarray(rig.pose.bones[b].head)-expected)*1000,.42,name+' '+b)
            error('blink',abs(points[-1]-face.data.shape_keys.key_blocks['blink'].value),.0015,name)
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
            if name=='Ice':
                error('ice_scale',np.max(np.abs(np.asarray(ob.scale)-t['Ice scale'][i])),.0003,name)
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
    print('Samples',m.counts,flush=True)
    print('Max errors',{k:round(v,7) for k,v in m.maxima.items()},flush=True)
    with tempfile.TemporaryDirectory() as folder:
        mixes={view:check_mix(bpy.data.scenes[view],Path(folder)) for view in VIEWS}
    return {'frames_tested':len(frames),'checks':m.counts,'maxima':m.maxima,'sound':mixes,
            'detail':cast.edition,'worst':m.where,
            'scenes':len(t.items),'images':len(packed),'frames':t.n,
            'cameras':{v:len(t.cuts(v)) for v in VIEWS}}


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('file',type=Path)
    p.add_argument('source',type=Path)
    p.add_argument('screening',type=Path)
    p.add_argument('--report',type=Path)
    scope=p.add_mutually_exclusive_group()
    scope.add_argument('--quick',action='store_true')
    scope.add_argument('--every-frame',action='store_true')
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    report=compare(args.file,args.source,args.screening,args.quick,args.every_frame)
    if args.report:
        args.report.write_text(json.dumps(report,indent=2)+'\n')
