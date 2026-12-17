"""Export the matched film cameras for compositing or staging another performance.

All positions use the Z-up world of Apartment.blend and Send-off.blend.
The shutter samples in the renderer use both adjacent frames. Never
interpolate across a change of shot.
"""
from argparse import ArgumentParser
import csv
import io
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from movies import CACHE, HERE, ORIENTATIONS, ROOT, record
from plates import DIMENSIONS, STAGES, apartment, build, inputs, label, measured, send_off, shooting_order

FIELDS=('frame','blender_frame','shot','eye_x_m','eye_y_m','eye_z_m','aim_x_m','aim_y_m','aim_z_m',
        'roll_rad','sensor_width_mm','focal_length_mm','focus_m','f_stop','clock_hours','exposure')


def z_up(v):
    return (v[0]/1000.,-v[2]/1000.,v[1]/1000.)


def optics(cam):
    d=math.dist(cam['eye'],cam['aim'])
    lens=36.*d/cam['width']
    opening=2.*max(.01,cam['radius'])*max(cam['focus']-lens,1.)
    stop=max(.38,min(96.,lens*d/opening))
    return (*z_up(cam['eye']),*z_up(cam['aim']),cam['roll'],36.,lens,
            cam['focus']/1000.,stop,cam['clock'],cam['exposure'])


def write_track(folder,view,scene,cuts,engine):
    key=scene['id']
    frames=scene['frames']
    rows=[dict(id=key,frame=i,plate=i) for i in range(frames)]
    data=measured(engine,DIMENSIONS[view],rows)
    file=view+'/book-'+key+'.csv'
    shots=[p for p in cuts if p['id']==key]
    with (folder/file).open('w',encoding='utf-8',newline='') as out:
        writer=csv.writer(out,lineterminator='\n')
        writer.writerow(FIELDS)
        offset=0
        for n,cut in enumerate(shots,1):
            if offset!=cut['in'] or offset+scene['start']!=cut['first']:
                raise ValueError('Broken cut list for '+key)
            for i in range(offset,cut['out']):
                writer.writerow((i,i+scene['start'],n,*[format(x,'.11g') for x in optics(data[i])]))
            offset=cut['out']
        if offset!=frames:
            raise ValueError('Incomplete camera track for '+key)
    return file


def centre_step(a, b, width):
    """Distance in pixels of the previous aim point from the new centre.

    Project a fixed mark in the room. This is independent of cast
    movement and ignores a change in target distance on the same ray.
    """
    point = tuple(x-y for x,y in zip(a[6:9], b[3:6]))
    axis = tuple(x-y for x,y in zip(b[6:9], b[3:6]))
    depth = sum(x*y for x,y in zip(point, axis)) / math.hypot(*axis)
    if depth <= 0:
        return math.inf
    radius = math.sqrt(max(0., sum(x*x for x in point) - depth*depth))
    return radius / depth * width * b[11] / b[10]


def jumps(file, width):
    """Isolated jolts within a shot. Leave whip pans and edit points alone."""
    with file.open(newline='') as source:
        reader = csv.reader(source)
        if tuple(next(reader)) != FIELDS:
            raise ValueError('Different camera columns in ' + str(file))
        rows = [tuple(map(float,r)) for r in reader]
    steps = [centre_step(a,b,width) if a[2] == b[2] else None
             for a,b in zip(rows,rows[1:])]
    def at(i):
        return steps[i] if 0 <= i < len(steps) else None

    for i, step in enumerate(steps):
        if step is None:
            continue
        # At either end of a shot, take both reference steps on the
        # same side. Never use motion from the other side of an edit.
        before, after = at(i-1), at(i+1)
        if before is None:
            neighbours = (after, at(i+2))
        elif after is None:
            neighbours = (at(i-2), before)
        else:
            neighbours = (before, after)
        if None not in neighbours and step > max(6., 4*max(neighbours)):
            yield i+1, step, *neighbours

def check_framing(folder, files):
    suspect = []
    for file in files:
        width, _ = DIMENSIONS[Path(file).parts[0]]
        for frame, movement, before, after in jumps(folder / file, width):
            suspect.append(f'{file} frame {frame} ({movement:.2f} px, nearby steps {before:.2f} and {after:.2f} px)')
    if suspect:
        raise ValueError('Inspect camera discontinuities at ' + ', '.join(suspect))


def check(root):
    folder=root/'stage/tracks'
    report=json.loads((root/'checks/tracks.json').read_text())
    if report['stages']!={'Apartment':apartment(root),'Send-off':send_off(root)}:
        raise ValueError('The Blender stages have changed')
    expected={}
    for name,n in STAGES.items():
        script=json.loads((root/'stage'/(name+'.json')).read_text())
        result=report['registration'][name]
        if script['frames']!=result['frames'] or result['cuts']!=2*n:
            raise ValueError('Incomplete registration '+name)
        for view in ORIENTATIONS:
            for scene in script['scenes']:
                file=view+'/book-'+scene['id']+'.csv'
                if file in expected:
                    raise ValueError('Duplicate camera path '+file)
                expected[file]=label(folder/file)
    check_framing(folder,expected)
    if expected!=report['files']:
        raise ValueError('Changed film camera track')
    print('Checked',len(expected),'paths and',sum(r['frames'] for r in report['registration'].values())*2,
          'camera samples',flush=True)


def generate(root):
    stages={'Apartment':apartment(root),'Send-off':send_off(root)}
    destination=root/'stage/tracks'
    destination.mkdir(exist_ok=True)
    blender=os.environ.get('BLENDER') or shutil.which('blender') or '/Applications/Blender.app/Contents/MacOS/Blender'
    result=dict(stages=stages,files={},registration={},sources={})
    with TemporaryDirectory(dir=destination.parent,prefix='.camera-') as tmp:
        work=Path(tmp)
        for view in ORIENTATIONS:
            (work/view).mkdir()
            (destination/view).mkdir(exist_ok=True)
        for name in STAGES:
            script=json.loads((root/'stage'/(name+'.json')).read_text())
            result['sources'][name]=inputs(root,name)
            engine=build(name,work)
            for view in ORIENTATIONS:
                shooting_order(root,name,view)
                for scene in script['scenes']:
                    file=write_track(work,view,scene,script['edits'][view.title()],engine)
                    result['files'][file]=label(work/file)
                    print(file,scene['frames'],flush=True)
            env=dict(os.environ,OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',VECLIB_MAXIMUM_THREADS='1')
            subprocess.run([blender,'--background','--factory-startup','--disable-autoexec','-t','3',
                            '--python-exit-code','1','-P',HERE/'library/check_tracks.py','--',root,work,name],
                           check=True,cwd=ROOT,env=env)
            result['registration'][name]=json.loads((work/(name+'.json')).read_text())
        check_framing(work,result['files'])
        if stages!={'Apartment':apartment(root),'Send-off':send_off(root)}:
            raise ValueError('The stages changed during export')
        for file in result['files']:
            (work/file).replace(destination/file)
    record(root/'checks/tracks.json',result)


def camera_package(root):
    """A self-contained camera book. Read it back against the checked
    per-frame tables before publishing a copy for the checkout.
    """
    target=root/'review/Cameras.zip'
    target.parent.mkdir(parents=True,exist_ok=True)
    folder=root/'stage/tracks'
    files={'CAMERAS.md':(HERE/'library/CAMERAS.md').read_bytes()}
    guide=io.StringIO()
    sheet=csv.writer(guide,lineterminator='\n')
    sheet.writerow(['track','film','title','camera','shot','framing','lead','first','last',
                    'frame','blender_frame','focal_length_mm','focus_m','f_stop','clock_hours'])
    cuts=0
    frames=0
    for name in STAGES:
        script=json.loads((root/'stage'/(name+'.json')).read_text())
        for scene in script['scenes']:
            key=scene['id']
            for view in ORIENTATIONS:
                path=view+'/book-'+key+'.csv'
                files[path]=(folder/path).read_bytes()
                rows=list(csv.DictReader(io.StringIO(files[path].decode('utf-8'))))
                if len(rows)!=scene['frames']:
                    raise ValueError('Wrong number of frames in '+path)
                frames+=len(rows)
                for shot in script['edits'][view.title()]:
                    if shot['id']!=key:
                        continue
                    first,last=shot['in'],shot['out']-1
                    middle=(first+last)//2
                    r=rows[middle]
                    if int(r['frame'])!=middle or int(r['blender_frame'])!=scene['start']+middle:
                        raise ValueError('Bad shot timing in '+path)
                    sheet.writerow([path,key,scene['title'],view,r['shot'],shot['framing'],
                                    shot['lead'],first,last,r['frame'],r['blender_frame'],
                                    r['focal_length_mm'],r['focus_m'],r['f_stop'],r['clock_hours']])
                    cuts+=1
    if cuts!=sum(STAGES.values())*len(ORIENTATIONS):
        raise ValueError('The camera book is incomplete')
    files['Shots.csv']=guide.getvalue().encode('utf-8')
    with TemporaryDirectory(dir=target.parent) as tmp:
        path=Path(tmp)/target.name
        with ZipFile(path,'x') as z:
            for member,body in sorted(files.items()):
                item=ZipInfo(member)
                item.create_system=3
                item.external_attr=0o100644<<16
                z.writestr(item,body,compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(path) as z:
            if sorted(z.namelist())!=sorted(files) or any(z.read(k)!=v for k,v in files.items()):
                raise ValueError('Camera book readback failed')
        path.replace(target)
    print(cuts,'shots,',frames,'samples in',target)


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--output',type=Path,default=CACHE)
    modes=cli.add_mutually_exclusive_group()
    modes.add_argument('--verify',action='store_true')
    modes.add_argument('--package',action='store_true',help='Package checked tracks and a shot index')
    args=cli.parse_args()
    root=args.output.resolve()
    if not args.verify and not args.package:
        generate(root)
    check(root)
    if args.package:
        camera_package(root)
