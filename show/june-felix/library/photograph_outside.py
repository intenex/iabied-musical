"""Expose the secondary lenses of the street and river sets in Cycles."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from check_props import update
from photograph_rooms import use_metal


def shoot(source,work,metal):
    name=source.stem
    path=work/'Outside.json'
    spec=json.loads(path.read_text())
    settings=json.loads(source.with_suffix('.json').read_text())
    bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False,use_scripts=False)
    s=bpy.data.scenes['Landscape']
    bpy.context.window.scene=s
    if metal:
        use_metal(s)
    else:
        s.cycles.device='CPU'
    s.render.use_persistent_data=True
    s.render.resolution_x=spec['width']
    s.render.resolution_y=spec['height']
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGB'
    s.render.image_settings.color_depth='16'
    s.cycles.samples=spec['samples']
    s.cycles.adaptive_min_samples=min(24,s.cycles.samples)
    s.cycles.adaptive_threshold=.012
    s.cycles.volume_max_steps=spec['steps']
    s.cycles.volume_step_rate=1.
    # The loaded shutter still describes the branches, wake, flight,
    # falling leaves and clock hands. The new cameras are fixed.
    if not s.render.use_motion_blur:
        raise ValueError('Missing shutter for '+name)
    panel=bpy.data.objects[settings['panel']]
    defaults={k:float(panel[k]) for k in settings['controls']}
    key=sha256(source.read_bytes()+source.with_suffix('.json').read_bytes()+path.read_bytes()
               +Path(__file__).read_bytes()+bpy.app.build_hash+s.cycles.device.encode()).hexdigest()
    receipt=work/(name+'-progress.json')
    record={'key':key,'pictures':{}}
    if receipt.is_file():
        old=json.loads(receipt.read_text())
        if old['key']==key:
            record=old
    for item in spec['angles']:
        if item['location']!=name:
            continue
        s.camera=bpy.data.objects[item['camera']]
        for state in item['images']:
            image=state['image']
            dest=work/image
            if dest.is_file() and record['pictures'].get(image)==sha256(dest.read_bytes()).hexdigest():
                continue
            if state['frame']!=s.camera['Frame']:
                raise ValueError('Different frame for '+item['camera'])
            s.frame_set(state['frame'])
            pose={**defaults,**state['controls']}
            if set(pose)!=set(defaults):
                raise ValueError('Unknown lighting control for '+name)
            for k,v in pose.items():
                limits=panel.id_properties_ui(k).as_dict()
                if not limits['min']<=v<=limits['max']:
                    raise ValueError('Out of range '+k)
            update(panel,**pose)
            dest.parent.mkdir(parents=True,exist_ok=True)
            tmp=dest.with_suffix('.part.png')
            s.render.filepath=str(tmp)
            result=bpy.ops.render.render(write_still=True,scene=s.name)
            if 'FINISHED' not in result:
                raise ValueError('Render interrupted at '+image)
            tmp.replace(dest)
            record['pictures'][image]=sha256(dest.read_bytes()).hexdigest()
            part=receipt.with_suffix('.part')
            part.write_text(json.dumps(record,indent=2)+'\n')
            part.replace(receipt)
            print('Outside plate',name,len(record['pictures']),image,flush=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('work',type=Path)
    cli.add_argument('--metal',action='store_true')
    args=cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    shoot(args.source.resolve(),args.work.resolve(),args.metal)
