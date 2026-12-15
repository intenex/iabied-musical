"""Render each shot on an empty set with the two original moving cameras.

Run after tracks.py and plates.py. Prints are silent, aligned to the
dialogue films at 30 fps, including the seven cuts in the send-off.
"""
from argparse import ArgumentParser
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory, TemporaryFile
import time

from movies import CACHE, ORIENTATIONS, ROOT, record, sha, verify, video_output
from plates import DIMENSIONS, FF, STAGES, build, inputs, label, publish, requests
from tracks import check as check_tracks


def outputs(height,view,key,frames):
    w,h=DIMENSIONS[view]
    def movie(n):
        prefix='uhd/' if n==1 else ''
        return dict(width=w//n,height=h//n,frames=frames,crf=14,silent=True,
                    file=prefix+'stage/empty/'+view+'/book-'+key+'.mp4')
    return [movie(1),movie(2)] if height==2160 else [movie(2)]


def encode(engine,out,quality,key,files):
    """Keep the room's actual aperture, shutter, time, moving doors and light."""
    stem=files[0]
    w,h=stem['width'],stem['height']
    env=dict(os.environ,JF_PASS='0',JF_SHUTTER='.42',JF_GI=str(quality['rays']))
    env.pop('JF_SCOUT',None)
    args=[engine,str(w),str(h),str(quality['samples']),'render']
    cmd=[*FF,'-filter_threads','2','-f','rawvideo','-pixel_format','rgba',
         '-s',f'{w}x{h}','-framerate','30','-i','pipe:0']
    for i,spec in enumerate(files):
        p=out/spec['file']
        p.parent.mkdir(parents=True,exist_ok=True)
        cmd.extend(video_output(spec,p,half=i==1))
    with TemporaryFile() as timeline:
        timeline.write(requests(dict(id=key,frame=i) for i in range(stem['frames'])))
        timeline.seek(0)
        with subprocess.Popen(args,cwd=ROOT,env=env,stdin=timeline,stdout=subprocess.PIPE) as camera:
            with subprocess.Popen(cmd,stdin=camera.stdout) as ffmpeg:
                camera.stdout.close()
                code=ffmpeg.wait()
            if code or camera.wait():
                raise ValueError('Could not print the background for '+key)


def read_frame(stream,size):
    rgb=stream.read(size)
    if len(rgb)!=size:
        raise ValueError('Missing pixels during registration')
    return rgb


def difference(first,second):
    """PSNR for the same shot after filtering down both views in RGB."""
    sq=sum((a-b)**2 for a,b in zip(first,second,strict=True))
    return round(10*math.log10(len(first)*255**2/max(1,sq)),4)


def scan(movie,spec,shots,stage,*,acceleration=True):
    """Decode every frame. At the centre of each shot compare the camera
    against the independent 64-sample 4K exposure, using the same scale.
    """
    w,h=(384,216) if spec['width']>spec['height'] else (216,384)
    length=3*w*h
    scale=f'scale={w}:{h}:flags=lanczos+full_chroma_int:out_range=pc'
    pipe=['-fps_mode','passthrough','-threads','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1']
    folder=(stage/shots[0]['plate']).parent
    cmd=[*FF,'-start_number','1','-i',folder/'%02d.png','-filter_threads','1',
         '-vf',scale,'-frames:v',str(len(shots)),*pipe]
    stills=subprocess.check_output(cmd)
    if len(stills)!=length*len(shots):
        raise ValueError('Incomplete shot references for '+str(movie))
    accel=['-hwaccel','videotoolbox'] if acceleration else []
    cmd=[*FF,*accel,'-i',movie,'-map','0:v:0','-filter_threads','1',
         '-vf','format=yuv420p,'+scale+':in_color_matrix=bt709',*pipe]
    marks={p['frame']:i for i,p in enumerate(shots)}
    scores=[]
    with subprocess.Popen(cmd,stdout=subprocess.PIPE) as decoded:
        try:
            for i in range(spec['frames']):
                pic=read_frame(decoded.stdout,length)
                if i in marks:
                    start=length*marks[i]
                    scores.append(difference(pic,stills[start:start+length]))
            if decoded.stdout.read(1) or decoded.wait():
                raise ValueError('Unexpected film length for '+str(movie))
        except ValueError:
            decoded.stdout.close()
            if decoded.wait() and acceleration:
                return scan(movie,spec,shots,stage,acceleration=False)
            raise
    if not scores or len(scores)!=len(shots):
        raise ValueError('Incomplete sample positions for '+str(movie))
    if min(scores)<33.:
        raise ValueError(f'Check camera registration in {movie} at shot {scores.index(min(scores))+1}, {min(scores)} dB')
    return scores


def source(root,book,tracks,view,key):
    rows=[s for s in book['views'][view] if s['id']==key]
    if not rows:
        raise ValueError('Unknown scene '+key)
    clock=view+'/book-'+key+'.csv'
    info=tracks['files'][clock]
    if label(root/'stage/tracks'/clock)!=info:
        raise ValueError('Camera path has changed for '+key)
    references={}
    for p in rows:
        ref=p['plate']
        if label(root/'stage'/ref)!=book['images'][ref]:
            raise ValueError('Changed still for '+ref)
        references[ref]=book['images'][ref]['sha256']
    return rows,dict(path=info['sha256'],print=book['prints'][view+'/'+key],pictures=references)


def render(root,book,tracks,view,key,engine,height,replace):
    rows,match=source(root,book,tracks,view,key)
    specs=outputs(height,view,key,rows[0]['frames'])
    quality=dict(samples=18 if key=='20' else 14,rays=24,shutter=.42)
    index=root/'checks/empty'/view/('book-'+key+'.json')
    index.parent.mkdir(parents=True,exist_ok=True)
    expected=dict(id=key,view=view,match=match,quality=quality)
    if index.exists() and not replace:
        saved=json.loads(index.read_text())
        if any(saved.get(k)!=v for k,v in expected.items()):
            raise ValueError('The source for '+view+' '+key+' has changed, use --replace')
        for spec,proof in zip(specs,saved['files'],strict=True):
            if any(proof.get(k)!=v for k,v in spec.items()):
                raise ValueError('The print size changed, use --replace')
            movie=root/spec['file']
            actual=verify(movie,spec)
            if any(v!=proof.get(k) for k,v in actual.items()):
                raise ValueError('Damaged print '+str(movie))
            if not engine:
                scores=scan(movie,spec,rows,root/'stage')
                if len(proof['shot_psnr'])!=len(scores):
                    raise ValueError('Changed shot list for '+str(movie))
        print('Checked',key,view,len(rows),'shots',flush=True)
        return saved
    if not engine:
        raise ValueError('Missing background for '+key+' '+view)
    if not replace and any((root/spec['file']).exists() for spec in specs):
        raise ValueError('Unverified background in '+view+' '+key+'. Inspect it before using --replace')
    if shutil.disk_usage(root).free<2*1024**3:
        raise OSError('Less than 2 GiB free')
    print('Rendering',view,key,specs[0]['frames'],'frames',flush=True)
    start=time.monotonic()
    with TemporaryDirectory(dir=root,prefix='.motion-') as tmp:
        temp=Path(tmp)
        encode(engine,temp,quality,key,specs)
        drawn=time.monotonic()-start
        files=[]
        for spec in specs:
            movie=temp/spec['file']
            stamps=verify(movie,spec)
            scores=scan(movie,spec,rows,root/'stage')
            files.append(dict(spec,**stamps,shot_psnr=scores))
        result=dict(expected,render_seconds=round(drawn,2),files=files)
        for item in files:
            dest=root/item['file']
            dest.parent.mkdir(parents=True,exist_ok=True)
            (temp/item['file']).replace(dest)
        record(index,result)
    print('Ready',view,key,f"{drawn/specs[0]['frames']:.4f} s/frame",
          min(min(f['shot_psnr']) for f in files),'dB',flush=True)
    return result


def run():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=CACHE)
    parser.add_argument('--height',type=int,default=2160,choices=(1080,2160),
                        help='2160 produces both HD and 4K from the 4K raster')
    parser.add_argument('--aspect',choices=(*ORIENTATIONS,'both'),default='both')
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument('--verify',action='store_true',help='Decode and check every selected movie')
    modes.add_argument('--replace',action='store_true')
    parser.add_argument('ids',nargs='*',help='Optional scene numbers, including 20')
    args=parser.parse_args()
    root=args.output.resolve()
    check_tracks(root)
    book=json.loads((root/'checks/plates.json').read_text())
    tracks=json.loads((root/'checks/tracks.json').read_text())
    if book['stages']!=tracks['stages']:
        raise ValueError('The empty backgrounds and camera paths come from different stages')
    chosen={s.removeprefix('book-') for s in args.ids}
    keys=list(dict.fromkeys(p['id'] for p in book['views']['landscape']))
    if len(keys)!=37 or not chosen.issubset(keys):
        parser.error('Choose IDs from the complete 37-scene edit')
    views=ORIENTATIONS if args.aspect=='both' else [args.aspect]
    total=0
    with TemporaryDirectory(dir=root,prefix='.negative-') as tmp:
        engines={}
        for name in STAGES:
            if chosen and not any((key=='20')==(name=='Send-off') for key in chosen):
                continue
            if not args.verify:
                setup=inputs(root,name)
                if setup!=tracks['sources'][name] or any(book['sources'][name][k]!=v for k,v in setup.items()):
                    raise ValueError('Rebuild the camera and plate records for '+name)
                engines[name]=build(name,Path(tmp))
                if sha(engines[name])!=book['sources'][name]['renderer']:
                    raise ValueError('The empty set geometry changed. Run plates.py again for '+name)
        # Finish both cameras for a film before starting another. The
        # gallery can loop each verified pair during a long print run.
        for key in keys:
            if chosen and key not in chosen:
                continue
            name='Send-off' if key=='20' else 'Apartment'
            for view in views:
                item=render(root,book,tracks,view,key,engines.get(name),args.height,args.replace)
                total+=item['files'][0]['frames']
            if not args.verify:
                publish(root,book)
    print('Complete',total,'moving background frames',flush=True)


if __name__=='__main__':
    run()
