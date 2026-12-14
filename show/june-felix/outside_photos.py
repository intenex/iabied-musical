"""Photograph both portable locations at daybreak and in softer light."""
from argparse import ArgumentParser
from pathlib import Path
import json
import os
import shutil
import subprocess

from movies import CACHE, HERE, ROOT, record, sha
from outside import SETS, verify as sets_ready
from room_plates import label, proof_images

SECOND={
    'Avenue':dict(Sunlight=-2.79,Counter=.56,Branches=-1.07,Pavement=-.59,Shopfront=-1.12,
                  Library=-1.66,Kitchen=-1.17,Rain=1.29,Wind=.54),
    'Harbour':dict(Sunlight=-2.12,Glint=-.83,Steel=-.94,Swell=.64,Mist=1.43,Clouds=1.64,
                   Wind=.58,Foam=.79),
}


def schedule(stage):
    angles=[]
    for name in SETS:
        meta=json.loads((stage/(name+'.json')).read_text())
        if len(meta['angles'])!=8 or set(meta['controls'])!=set(SECOND[name]):
            raise ValueError('Missing cameras or controls for '+name)
        for entry in meta['angles']:
            ident=f'{len(angles)+1:02d}'
            shots=[]
            for key,title,changes in [('dawn','First light',{}),('soft','Soft light',SECOND[name])]:
                shots.append(dict(key=key,light=title,controls=changes,frame=entry['frame'],
                                  image=f'outside/{ident}-{key}.png'))
            angles.append(dict(**entry,location=name,id=ident,images=shots,set={}))
    return dict(angles=angles,exterior=True,width=1920,height=1080,samples=96,steps=412)


def photograph(root,work,metal):
    stage=root/'stage'
    work.mkdir(parents=True,exist_ok=True)
    record(work/'Outside.json',schedule(stage))
    path=os.environ.get('BLENDER') or shutil.which('blender') or '/Applications/Blender.app/Contents/MacOS/Blender'
    args=[path,'--factory-startup','--background','--disable-autoexec','-t','3',
          '--python-exit-code','1','-P',HERE/'library/photograph_outside.py','--']
    env=dict(os.environ,OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='2',VECLIB_MAXIMUM_THREADS='1')
    for name in SETS:
        subprocess.run([*args,stage/(name+'.blend'),work,*(['--metal'] if metal else [])],
                       cwd=ROOT,env=env,check=True)


def publish(root,work,key):
    data=json.loads((work/'Outside.json').read_text())
    if key!=sha(root/'checks/outside.json') or schedule(root/'stage')!=data:
        raise ValueError('Exterior sets changed during the shoot')
    stamps={}
    for name in SETS:
        stamps.update(json.loads((work/(name+'-progress.json')).read_text())['pictures'])
    images=proof_images(work,data,stamps,32)
    record(work/'Outside.json',data)
    payload=json.dumps(data,ensure_ascii=False).replace('<',r'\u003c')
    page=(HERE/'review/rooms.html').read_text()
    (work/'Outside.html').write_text(page.replace('<!--CATALOGUE-->',payload))
    stage=root/'stage'
    (stage/'outside').mkdir(parents=True,exist_ok=True)
    for file in [*images,'Outside.json','Outside.html']:
        target=stage/file
        part=target.with_suffix(target.suffix+'.part')
        shutil.copyfile(work/file,part)
        part.replace(target)
    record(root/'checks/outside-photos.json',dict(key=key,images=images,
           page=label(stage/'Outside.html'),index=label(stage/'Outside.json')))


def verify(root):
    stage=root/'stage'
    proof=json.loads((root/'checks/outside-photos.json').read_text())
    if (proof['key']!=sha(root/'checks/outside.json') or len(proof['images'])!=64
            or proof['page']!=label(stage/'Outside.html') or proof['index']!=label(stage/'Outside.json')):
        raise ValueError('Rebuild the outdoor contact sheet')
    for file,digest in proof['images'].items():
        if sha(stage/file)!=digest:
            raise ValueError('Changed outdoor plate '+file)
    print('Checked sixteen cameras in both lighting setups at',stage/'Outside.html')


def run():
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--output',type=Path,default=CACHE)
    cli.add_argument('--metal',action='store_true')
    cli.add_argument('--verify',action='store_true')
    args=cli.parse_args()
    root=args.output.resolve()
    sets_ready(root)
    if not args.verify:
        key=sha(root/'checks/outside.json')
        work=CACHE/'qa'/'outside'/key[:24]
        photograph(root,work,args.metal)
        publish(root,work,key)
    verify(root)


if __name__=='__main__':
    run()
