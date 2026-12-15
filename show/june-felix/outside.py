"""Deliver the checked street and river studios alongside the original stage."""

import json
from pathlib import Path
import shutil
import sys

from movies import record
from room_plates import label

SETS=('Avenue','Harbour')
FILES=[name+suffix for name in SETS for suffix in ('.blend','.json')]+['OUTSIDE.md']


def source(screen):
    stage=screen/'stage/Send-off.blend'
    proof=json.loads((screen/'checks/send-off.json').read_text())
    if (proof['frames_tested']!=3143 or proof['cameras']!={'Landscape':7,'Portrait':7}
            or label(stage)!=proof['blend'] or label(stage.with_suffix('.json'))!=proof['json']):
        raise ValueError('Build and check the full send-off first')
    return proof['blend']['sha256']


def verify(screen):
    report=json.loads((screen/'checks/outside.json').read_text())
    if source(screen)!=report['source']:
        raise ValueError('The source for the exterior sets has changed')
    for name in FILES:
        if label(screen/'stage'/name)!=report['files'][name]:
            raise ValueError('Changed exterior file '+name)
    for name,controls,drivers,clips in zip(SETS,(9,8),(31,8),(65,57)):
        checks=report['sets'][name]
        if (checks['controls'],checks['drivers'],checks['actions'],checks['views'])!=(controls,drivers,clips,10):
            raise ValueError('Incomplete set '+name)
    print('Checked both exterior sets, 122 actions, 20 cameras and 39 drivers')


def install(screen,work,digest):
    if source(screen)!=digest:
        raise ValueError('The send-off changed during the build')
    shutil.copyfile(Path(__file__).parent/'library/OUTSIDE.md',work/'OUTSIDE.md')
    checks=json.loads((work/'outside-check.json').read_text())
    files={name:label(work/name) for name in FILES}
    for name in FILES:
        target=screen/'stage'/name
        part=target.with_suffix(target.suffix+'.part')
        shutil.copyfile(work/name,part)
        part.replace(target)
    record(screen/'checks/outside.json',dict(source=digest,files=files,sets=checks))
    verify(screen)


if __name__=='__main__':
    root=Path(sys.argv[1])
    if len(sys.argv)==2:
        print(source(root))
    elif sys.argv[2]=='--verify':
        verify(root)
    else:
        install(root,Path(sys.argv[2]),sys.argv[3])
