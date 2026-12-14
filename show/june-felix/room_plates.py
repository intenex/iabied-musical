"""Check the room plates and prepare the local contact sheet."""

from pathlib import Path
import json
import shutil
import struct
import subprocess
import sys

from movies import record, sha


def label(file):
    return dict(bytes=file.stat().st_size,sha256=sha(file))


def source(screen):
    proof=json.loads((screen/'checks/stage.json').read_text())
    apartment=screen/'stage/Apartment.blend'
    if label(apartment)!=proof['blend'] or label(apartment.with_suffix('.json'))!=proof['json']:
        raise ValueError('The apartment and its checked shooting order are required')
    return proof['blend']['sha256']


def prepare(work):
    data=json.loads((work/'Rooms.json').read_text())
    stamps=json.loads((work/'rooms-progress.json').read_text())['pictures']
    images={}
    for angle in data['angles']:
        for state in angle['images']:
            name=state['image']
            image=work/name
            digest=sha(image)
            if digest!=stamps.get(name) or digest in images.values():
                raise ValueError('Missing, damaged or duplicate plate '+name)
            with image.open('rb') as f:
                header=f.read(26)
            if header[:8]!=b'\x89PNG\r\n\x1a\n' or struct.unpack('>IIBB',header[16:])!=(
                    data['width'],data['height'],16,2):
                raise ValueError('Expected a full HD 16-bit RGB plate at '+name)
            jpg=image.with_suffix('.jpg')
            subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-xerror','-threads','1','-i',image,
                            '-filter_threads','1','-vf','scale=448:-2:flags=lanczos:out_range=full',
                            '-frames:v','1','-q:v','2','-update','1',jpg],check=True)
            state['thumb']=jpg.relative_to(work).as_posix()
            images[name]=digest
            images[state['thumb']]=sha(jpg)
    if len(images)!=78:
        raise ValueError('Expected thirteen angles in three lights')
    return data,images

def publish(screen,work,proof):
    if source(screen)!=proof:
        raise ValueError('The source apartment changed during the exposures')
    data,images=prepare(work)
    root=Path(__file__).parent
    page=(root/'review/rooms.html').read_text()
    payload=json.dumps(data,ensure_ascii=False).replace('<',r'\u003c')
    (work/'Rooms.html').write_text(page.replace('<!--CATALOGUE-->',payload))
    shutil.copyfile(root/'library/ROOMS.md',work/'ROOMS.md')
    report=json.loads((work/'room-check.json').read_text())
    report.update(apartment_sha256=proof,images=images)
    for suffix in ('html','blend','json'):
        report[suffix]=label(work/('Rooms.'+suffix))
    stage=screen/'stage'
    (stage/'rooms').mkdir(parents=True,exist_ok=True)
    for file in [*images,'Rooms.json','Rooms.blend','ROOMS.md','Rooms.html']:
        dest=stage/file
        part=dest.with_suffix(dest.suffix+'.part')
        shutil.copyfile(work/file,part)
        part.replace(dest)
    record(screen/'checks/rooms.json',report)
    verify(screen)
    print('Ready in',stage/'Rooms.html')


def verify(screen):
    proof=json.loads((screen/'checks/rooms.json').read_text())
    if (source(screen)!=proof['apartment_sha256'] or len(proof['images'])!=78 or
            proof['cue']['frames']!=1201 or proof['append']['cue']['frames']!=1201):
        raise ValueError('Rebuild the rooms from the checked apartment')
    stage=screen/'stage'
    for suffix in ('html','blend','json'):
        if label(stage/('Rooms.'+suffix))!=proof[suffix]:
            raise ValueError('Changed Rooms.'+suffix)
    for name,digest in proof['images'].items():
        if sha(stage/name)!=digest:
            raise ValueError('Changed room photograph '+name)
    print('Checked 39 plates and thumbnails, 13 cameras and the packed room set')


if __name__=='__main__':
    dest=Path(sys.argv[1])
    if len(sys.argv)==2:
        print(source(dest))
    elif sys.argv[2]=='--verify':
        verify(dest)
    else:
        publish(dest,Path(sys.argv[2]),sys.argv[3])
