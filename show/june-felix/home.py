"""Print the silent apartment study and deliver both editable camera moves."""
from pathlib import Path
import argparse
import json
import os
import shutil
import subprocess
import tempfile

from movies import CACHE, HERE, ORIENTATIONS, ROOT, record, sha, verify, video_output
from room_plates import label, link_film, source

FRAMES=1201
QUALITY=dict(samples=24,rays=48,crf=14)
MOVES=('Landscape.csv','Portrait.csv')


def film(width,height):
    return dict(width=width,height=height,frames=FRAMES,silent=True,**QUALITY)


def scan(path,vertical,cuts):
    """Check the whole image sequence, including the practical switch."""
    size='162:288' if vertical else '288:162'
    info=subprocess.check_output([
        'ffmpeg','-nostdin','-v','error','-xerror','-threads','3','-i',path,
        '-map','0:v:0','-filter_threads','2','-vf',f'scale={size}:flags=area,'
        'format=yuv420p,signalstats,metadata=mode=print:file=-','-f','null','-'
    ],text=True)
    def field(s):
        key='lavfi.signalstats.'+s+'='
        return [float(line[len(key):]) for line in info.splitlines() if line.startswith(key)]
    levels,deltas=field('YAVG'),field('YDIF')
    edges=set(cuts[1:])|{445}
    if (len(levels)!=FRAMES or len(deltas)!=FRAMES or min(levels)<23 or
            max(levels)>226 or min(deltas[1:])<=0 or min(deltas[i] for i in edges)<6):
        raise ValueError('Check the exposures, lamp cue and cuts in '+str(path))
    peak=max(value for i,value in enumerate(deltas) if i not in edges)
    if peak>14:
        raise ValueError('Unexpected picture change in '+str(path))
    return dict(low=min(levels),high=max(levels),peak_in_shot=peak)


def proof(path,settings,cuts):
    return dict(**settings,**verify(path,settings,deep=True),
                levels=scan(path,settings['height']>settings['width'],cuts))


def encode(engine,work,name):
    w,h=(3840,2160) if name=='landscape' else (2160,3840)
    env=dict(os.environ,JF_GI=str(QUALITY['rays']),JF_PASS='0',JF_SHUTTER='.42')
    args=[engine,str(w),str(h),str(QUALITY['samples']),'movie']
    command=['ffmpeg','-nostdin','-v','error','-xerror','-y','-f','rawvideo',
             '-pixel_format','rgba','-s',f'{w}x{h}','-framerate','30','-i','pipe:0']
    command+=video_output(film(w,h),work/(name+'-4k.mp4'))
    command+=video_output(film(w//2,h//2),work/(name+'.mp4'),half=True)
    with subprocess.Popen(args,cwd=ROOT,stdout=subprocess.PIPE,env=env) as draw:
        try:
            with subprocess.Popen(command,cwd=ROOT,stdin=draw.stdout) as mux:
                draw.stdout.close()
                if mux.wait():
                    raise RuntimeError('Encoding failed on '+name)
            if draw.wait():
                raise RuntimeError('Could not finish '+name)
        finally:
            if draw.poll() is None:
                draw.terminate()


def compile_home(work):
    engine=work/'home'
    subprocess.run(['xcrun','-sdk','macosx','clang++','-DJF_FINE=1','-std=c++20','-fobjc-arc',
                    '-O3','-Wall','-Wextra','-Wno-unused-parameter','-framework','Metal',
                    '-framework','Foundation','-framework','CoreGraphics','-framework','CoreText',
                    HERE/'home.mm','-o',engine],check=True,cwd=ROOT)
    for file,(w,h) in zip(MOVES,[(3840,2160),(2160,3840)]):
        with (work/file).open('wb') as output:
            subprocess.run([engine,str(w),str(h),'1','track'],check=True,cwd=ROOT,stdout=output)
    return engine


def build_set(work,root):
    path=os.environ.get('BLENDER') or shutil.which('blender') or '/Applications/Blender.app/Contents/MacOS/Blender'
    args=[path,'--factory-startup','--background','--disable-autoexec','-t','3',
          '--python-exit-code','1','-P',HERE/'library/home_camera.py','--',work]
    env=dict(os.environ,OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='2',VECLIB_MAXIMUM_THREADS='1')
    subprocess.run([*args,HERE/'review/Rooms.blend',root/'stage/Apartment.blend'],check=True,env=env)
    subprocess.run(args,check=True,env=env)
    shutil.copyfile(HERE/'library/HOME.md',work/'HOME.md')
    return json.loads((work/'home-check.json').read_text())


def inventory():
    for f in ('Home.blend','HOME.md',*MOVES):
        yield f,'stage/home/'+f,None
    for name,wh in zip(ORIENTATIONS,[(3840,2160),(2160,3840)]):
        w,h=wh
        yield name+'.mp4','stage/home/'+name+'.mp4',film(w//2,h//2)
        yield name+'-4k.mp4','uhd/stage/home/'+name+'.mp4',film(w,h)


def audit(root,work=None,check=None):
    receipt=root/'checks/home.json'
    publish=work is not None
    if not publish:
        check=json.loads(receipt.read_text())
    if check['apartment_sha256']!=source(root):
        raise ValueError('The source apartment changed')
    cuts=[shot['first']-1 for shot in check['stage']['shots']]
    if (len(cuts)!=8 or cuts[0]!=0 or check['stage']['frames']!=FRAMES or
            min(check['stage']['flight'])<90):
        raise ValueError('Expected the eight-shot camera study')
    files={}
    for name,local,settings in inventory():
        path=work/name if publish else root/local
        files[local]=proof(path,settings,cuts) if settings else label(path)
        print(name,files[local]['bytes'],'bytes',flush=True)
    if not publish:
        if files!=check['files']:
            raise ValueError('A print or camera file has changed')
        return
    for name,local,_ in inventory():
        path=root/local
        path.parent.mkdir(parents=True,exist_ok=True)
        tmp=path.with_suffix(path.suffix+'.part')
        shutil.copyfile(work/name,tmp)
        if sha(work/name)!=sha(tmp):
            raise ValueError('Check copy of '+name)
        tmp.replace(path)
    record(receipt,dict(check,files=files))
    link_film(root,check['apartment_sha256'])


def run(root,read_only):
    if read_only:
        audit(root)
        return
    src=source(root)
    with tempfile.TemporaryDirectory(dir=root,prefix='.home-') as tmp:
        work=Path(tmp)
        engine=compile_home(work)
        stage=build_set(work,root)
        for name in ORIENTATIONS:
            print('Rendering Home',name,flush=True)
            encode(engine,work,name)
        audit(root,work,dict(stage=stage,apartment_sha256=src,rooms_sha256=sha(HERE/'review/Rooms.blend'),
                             source_sha256=sha(HERE/'home.mm'),light_sha256=sha(CACHE/'light.bin'),
                             pose_sha256=sha(CACHE/'poses/book-03.pose')))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=CACHE)
    parser.add_argument('--verify',action='store_true')
    args=parser.parse_args()
    run(args.output.resolve(),args.verify)
