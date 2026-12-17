"""Reopen the performance file and measure the saved actions at held-out frames."""
from pathlib import Path
import argparse
import sys

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from transfer import ACTORS, CACHE, Clip, face_values, targets
from actions import choose
from check_lips import LipSeam
from check_playback import Measures


def sample(rig, action, clip, extra):
    choose(rig,action)
    scene = bpy.context.scene
    if (scene.frame_start,scene.frame_end)!=(1,clip.n) or len(action.slots)!=1:
        raise ValueError(f'Invalid timeline for {clip.id}')
    if not action.use_fake_user or not action.asset_data:
        raise ValueError(f'{clip.id} will not survive appending')
    channels = action.layers[0].strips[0].channelbag(action.slots[0])
    if not channels or len(channels.fcurves)<200:
        raise ValueError(f'{clip.id} is missing body curves')
    frames = targets(clip, rig)
    expected = face_values(clip,rig)
    keys = bpy.data.objects['Face'].data.shape_keys
    lips=LipSeam(keys.key_blocks,clip,expected) if clip.measured else None
    report=Measures()
    # A sampled skeleton check can miss a one-frame lip error. Replay
    # every stored facial curve, then also test evaluated drivers below.
    if lips is not None:
        lips.test_action(channels,expected,clip,report)
    worst = [0.,0.,0.]
    count = 0
    tests = {0,clip.n-1,clip.first,clip.last,clip.first+(clip.last-clip.first)//2,
             int(np.argmax(clip.face[:,0])),int(np.argmax(clip.face[:,1])),int(np.argmax(clip.face[:,17]))}
    if clip.id=='study':
        tests.update([54,104,149,150,291,377,479,480,523,589])
    if extra:
        tests.update(np.linspace(0,clip.n-1,extra,dtype=int))
    for i in sorted(tests):
        scene.frame_set(int(i)+1)
        count += 1
        for name,bone in rig.pose.bones.items():
            actual = np.array(bone.matrix)
            target = frames[name][i]
            if not np.isfinite(actual).all():
                raise ValueError(f'{clip.id} {name} has an invalid transform on {i}')
            head = np.linalg.norm(actual[:3,3]-target[:3,3])
            tip = target[:3,3]+target[:3,1]*bone.bone.length
            tail = np.linalg.norm(np.asarray(bone.tail)-tip)
            axis = np.linalg.norm(actual[:3,2]-target[:3,2])
            worst[0] = max(worst[0],max(head,tail)*1000)
            worst[1] = max(worst[1],np.degrees(2*np.arcsin(min(1.,axis*.5))))
        for k,v in expected.items():
            worst[2] = max(worst[2],abs(v[i]-keys.key_blocks[k].value))
        if lips is not None and clip.visible[i]:
            report.frame=int(i)
            lips.test(np.array([keys.key_blocks[k].value for k in expected]),i,report,clip.id)
        if abs(rig['On stage']-clip.visible[i])>.01:
            raise ValueError(f'Entrance or exit changed on {i}')
    print(f'{clip.name} {clip.id}  {count} samples  max {worst[0]:.4f} mm  '
          f'{worst[1]:.4f} deg  face {worst[2]:.6f}',flush=True)
    return np.array([count,*worst])


def main():
    p = argparse.ArgumentParser()
    p.add_argument('file',type=Path)
    p.add_argument('--takes',type=Path,default=CACHE/'actions')
    p.add_argument('--extra',type=int,default=0)
    p.add_argument('--subset',action='store_true')
    args = p.parse_args(sys.argv[sys.argv.index('--')+1:])
    name = args.file.stem.lower()
    if name not in ACTORS:
        p.error('Name the blend file for its actor')
    bpy.ops.wm.open_mainfile(filepath=str(args.file.resolve()),load_ui=False,use_scripts=False)
    scene=bpy.context.scene
    rig=bpy.data.objects[name.title()]
    if scene.render.fps!=30 or rig.animation_data.action.get('Clip')!='study':
        raise ValueError('Unexpected frame rate or startup action')
    folder=args.takes/name
    actions={a['Clip']:a for a in bpy.data.actions if a.get('Actor')==name}
    if not args.subset and set(actions)!={p.stem for p in folder.glob('*.jfa')}:
        raise ValueError('Library differs from the performance set')
    result=np.stack([sample(rig,action,Clip(name,folder/(key+'.jfa')),args.extra)
                     for key,action in actions.items()])
    position,rotation,face=result[:,1:].max(axis=0)
    print(f'{name}  {len(actions)} actions checked on {int(result[:,0].sum())} frames. '
          f'Peak deviation {position:.4f} mm, {rotation:.4f} degrees, {face:.5f} facial weight.',flush=True)
    if position>.75 or rotation>.35 or face>.0011:
        raise ValueError('Check the curve fit and the saved action bindings')


if __name__=='__main__':
    main()
