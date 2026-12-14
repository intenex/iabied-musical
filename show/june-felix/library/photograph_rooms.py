"""Photograph every angle from the saved set, including its lens and light cues."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from check_props import update
from check_rooms import assets
from rooms import ANGLES,PLATES,SIZE,SAMPLES


def use_metal(scene):
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='METAL'
    prefs.refresh_devices()
    gpu=[]
    for device in prefs.devices:
        device.use=device.type=='METAL'
        if device.use:
            gpu.append(device.name)
    if not gpu:
        raise RuntimeError('No Metal device enabled for Cycles')
    print('Cycles device',gpu,flush=True)
    scene.cycles.device='GPU'


def take(file,metal,angles=None,light=None):
    scene,_,panel=assets(file)
    data=json.loads(file.with_suffix('.json').read_text())
    if metal:
        use_metal(scene)
    else:
        scene.cycles.device='CPU'
    scene.render.use_persistent_data=True
    scene.render.resolution_x,scene.render.resolution_y=SIZE
    scene.cycles.samples=SAMPLES
    scene.cycles.adaptive_min_samples=24
    scene.cycles.adaptive_threshold=.012
    # A shared signature lets a long plate run resume after interruptions,
    # including after a change of source project or lighting setup.
    fingerprint=sha256(file.read_bytes()+file.with_suffix('.json').read_bytes()+
                       Path(__file__).read_bytes()+bpy.app.build_hash+scene.cycles.device.encode())
    receipt=file.parent/'rooms-progress.json'
    stamps={'key':fingerprint.hexdigest(),'pictures':{}}
    if receipt.exists():
        old=json.loads(receipt.read_text())
        if old['key']==stamps['key']:
            stamps=old
    work=stamps['pictures']
    for angle in data['angles']:
        if angles and int(angle['id']) not in angles:
            continue
        scene.camera=bpy.data.objects[angle['camera']]
        doors=dict(Freezer=0.,Front=0.,Casement=0.)
        doors.update(angle['set'])
        update(panel,Sunrise=1,**doors)
        for view in angle['images']:
            if light and view['key']!=light:
                continue
            name=view['image']
            dest=file.parent/name
            if dest.is_file() and work.get(name)==sha256(dest.read_bytes()).hexdigest():
                continue
            dest.parent.mkdir(exist_ok=True)
            scene.frame_set(view['frame'])
            tmp=dest.with_suffix('.part.png')
            scene.render.filepath=str(tmp)
            bpy.ops.render.render(write_still=True,scene=scene.name)
            tmp.replace(dest)
            work[name]=sha256(dest.read_bytes()).hexdigest()
            saved=receipt.with_suffix('.part')
            saved.write_text(json.dumps(stamps,indent=2)+'\n')
            saved.replace(receipt)
            print('Room plate',len(work),name,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file',type=Path)
    parser.add_argument('--metal',action='store_true')
    parser.add_argument('--angle',type=int,choices=range(1,len(ANGLES)+1),action='append')
    parser.add_argument('--light',choices=[k for k,_,_ in PLATES])
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    take(args.file.resolve(),args.metal,args.angle,args.light)
