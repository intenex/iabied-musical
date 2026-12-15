"""Print the empty set and pair each exposure with its frame in the film.

Run --render-only to expose the backgrounds before the UHD films finish.
Run without switches to complete and check the whole contact sheet.
"""

from argparse import ArgumentParser
import hashlib
import json
import math
import os
from pathlib import Path
import struct
import subprocess
import tempfile

from movies import CACHE, HERE, ORIENTATIONS, ROOT, catalogue, production, record, sha
from outside import source as send_off
from room_plates import label, source as apartment

STAGES={'Apartment':341,'Send-off':7}
QUALITY=dict(samples=64,rays=128,shutter=.42)
DIMENSIONS={'landscape':(3840,2160),'portrait':(2160,3840)}
FF=['ffmpeg','-nostdin','-v','error','-xerror','-y','-threads','2']


def shooting_order(root,name,view):
    script=json.loads((root/'stage'/(name+'.json')).read_text())
    shots=script['edits'][view.title()]
    if script['fps']!=30 or len(shots)!=STAGES[name]:
        raise ValueError('Expected the 30 fps edit for '+name)
    index=0
    result=[]
    for s in script['scenes']:
        ident=s['id']
        local=[p for p in shots if p['id']==ident]
        if not local or s['start']!=index+1 or s['end']!=index+s['frames']:
            raise ValueError('Missing stage frames for '+ident)
        for number,p in enumerate(local,1):
            if (p['first']!=index+1 or p['in']!=p['first']-s['start'] or
                    p['out']!=p['last']-s['start']+1 or p['out']<=p['in']):
                raise ValueError('Broken edit in '+ident)
            # The offline player's Shots tab uses this exact rounding.
            mid=(p['in']+p['out']-1)//2
            stem=f'plates/{view}/book-{ident}/{number:02d}'
            result.append(dict(id=ident,number=number,title=s['title'],frame=mid,
                               stage=s['start']+mid,framing=p['framing'],lead=p['lead'],
                               frames=s['frames'],plate=stem+'.png',film=stem+'.jpg'))
            index=p['last']
        if index!=s['end']:
            raise ValueError('Incomplete scene '+ident)
    if index!=script['frames']:
        raise ValueError('Incomplete stage '+name)
    return result


def build(name,work):
    engine=work/('inside' if name=='Apartment' else 'outside')
    extra=['-DJF_CURTAIN=1'] if name=='Send-off' else []
    subprocess.run(['xcrun','-sdk','macosx','clang++',*extra,'-DJF_FINE=1','-std=c++20',
                    '-fobjc-arc','-O3','-Wall','-Wextra','-Wno-unused-parameter','-framework',
                    'Metal','-framework','Foundation','-framework','CoreGraphics','-framework',
                    'CoreText',HERE/'plates.mm','-o',engine],check=True,cwd=ROOT)
    return engine


def inputs(root,name):
    script=json.loads((root/'stage'/(name+'.json')).read_text())
    cues={'book-'+s['id']:production('book-'+s['id'],s) for s in script['scenes']}
    files=['film.metal','transport.metal','water.metal','likeness/coats.metal']
    data={'light':sha(CACHE/'light.bin')}
    if name=='Send-off':
        files.extend('curtain/'+m+'.metal' for m in ('weather','harbour','street'))
        data['street']=sha(CACHE/'street.bin')
    else:
        if set(cues)!=set(catalogue()):
            raise ValueError('Need every scene in the book')
    data.update(edit=sha(root/'stage'/(name+'.json')),poses=cues,
                shaders={f:sha(HERE/f) for f in files})
    return data


def requests(rows):
    return ''.join(f"{p['id']} {p['frame']}\n" for p in rows).encode()


def measured(engine,size,rows):
    args=[engine,*map(str,size),'1','track']
    lines=subprocess.check_output(args,cwd=ROOT,input=requests(rows)).decode().splitlines()
    report={}
    for p,line in zip(rows,lines,strict=True):
        ident,frame,*values=line.split()
        v=tuple(map(float,values))
        if (ident!=p['id'] or int(frame)!=p['frame'] or len(v)!=12 or
                not all(map(math.isfinite,v)) or min(v[6:9])<=0):
            raise ValueError('Invalid camera line '+line)
        mm=36.*math.dist(v[:3],v[3:6])/v[6]
        report[p['plate']]=dict(eye=v[:3],aim=v[3:6],width=v[6],focus=v[7],radius=v[8],
                                roll=v[9],clock=v[10],exposure=v[11],lens=round(mm,5))
    return report


def png_size(path):
    with path.open('rb') as f:
        header=f.read(26)
    if (header[:8]!=b'\x89PNG\r\n\x1a\n' or header[12:16]!=b'IHDR' or header[24:26]!=b'\x08\x02'):
        raise ValueError('Expected a lossless RGB plate at '+str(path))
    return struct.unpack('>II',header[16:24])


def render(engine,size,rows,stage,receipt,proof,quality):
    """Pipe individual RGBA frames and record completed exposures atomically."""
    width,height=size
    env=dict(os.environ,JF_GI=str(quality['rays']),JF_PASS='0',JF_SHUTTER=str(quality['shutter']))
    env.pop('JF_SCOUT',None)
    args=[engine,str(width),str(height),str(quality['samples']),'render']
    with tempfile.TemporaryFile() as source:
        source.write(requests(rows))
        source.seek(0)
        with subprocess.Popen(args,env=env,cwd=ROOT,stdin=source,stdout=subprocess.PIPE) as process:
            try:
                for i,p in enumerate(rows,1):
                    target=stage/p['plate']
                    target.parent.mkdir(parents=True,exist_ok=True)
                    tmp=target.with_suffix('.part.png')
                    rgba=process.stdout.read(4*width*height)
                    if len(rgba)!=4*width*height:
                        raise ValueError('Short render for '+p['plate'])
                    subprocess.run([*FF,'-f','rawvideo','-pix_fmt','rgba','-s',f'{width}x{height}',
                                    '-i','pipe:0','-frames:v','1','-update','1','-pix_fmt','rgb24',
                                    '-filter_threads','1','-threads','1','-compression_level','3',tmp],
                                   input=rgba,check=True)
                    if png_size(tmp)!=size:
                        raise ValueError('Wrong dimensions at '+p['plate'])
                    tmp.replace(target)
                    proof['images'][p['plate']]=label(target)
                    record(receipt,proof)
                    print(f"Plate {i}/{len(rows)}",p['plate'],flush=True)
                if process.stdout.read(1) or process.wait():
                    raise RuntimeError('Unexpected end of plate stream')
            finally:
                if process.poll() is None:
                    process.terminate()


def unchanged(stage,receipt,proof):
    """A retake invalidates its entire clip, including both sides of the shutter.

    The renderer loads one take at a time. Opening a take resets the shutter
    and clamps its two neighbours to that take. A new Blender file changes
    the cache directory, but doesn't change the other films' native inputs.
    Only validate copies already present here, never import outside files.
    """
    inputs=proof['inputs']
    common={k:v for k,v in inputs.items() if k!='poses'}
    current={}
    # Prefer this build. A fine or standard rebuild can also have a fresh
    # directory with exactly the same print geometry.
    def candidates():
        if receipt.is_file():
            yield receipt
        for file in sorted(receipt.parent.parent.glob('*/'+receipt.name)):
            if file!=receipt:
                yield file
    for file in candidates():
        try:
            old=json.loads(file.read_text())
        except (OSError,ValueError):
            continue
        if not isinstance(old,dict) or old.get('size')!=proof['size'] or old.get('rows')!=proof['rows']:
            continue
        previous=old.get('inputs')
        if not isinstance(previous,dict) or {k:v for k,v in previous.items() if k!='poses'}!=common:
            continue
        takes,images,cameras=previous.get('poses'),old.get('images'),old.get('cams')
        if not all(isinstance(part,dict) for part in (takes,images,cameras)):
            continue
        for p in proof['rows']:
            key='book-'+p['id']
            fn=p['plate']
            if fn in current or fn not in images or takes.get(key)!=inputs['poses'][key]:
                continue
            if cameras.get(fn)!=proof['cams'][fn]:
                continue
            path=stage/fn
            if path.is_file() and label(path)==images[fn]:
                current[fn]=images[fn]
        if len(current)==len(proof['rows']):
            break
    return current


def expose(root,work,name):
    engine=build(name,work)
    setup=inputs(root,name)
    setup.update(renderer=sha(engine),quality=QUALITY)
    for view,size in DIMENSIONS.items():
        receipt=work/(name+'-'+view+'.json')
        rows=shooting_order(root,name,view)
        proof=dict(rows=rows,cams=measured(engine,size,rows),inputs=setup,size=list(size))
        current=unchanged(root/'stage',receipt,json.loads(json.dumps(proof)))
        if current:
            print(name,view,len(current),'unchanged exposures checked',flush=True)
        proof.update(images=current)
        todo=[p for p in rows if p['plate'] not in current]
        record(receipt,proof)
        if todo:
            render(engine,size,todo,root/'stage',receipt,proof,QUALITY)
        print(name,view,len(rows),'plates ready',flush=True)


def check_lenses(root,work):
    blender=os.environ.get('BLENDER') or '/Applications/Blender.app/Contents/MacOS/Blender'
    if not Path(blender).is_file():
        blender='blender'
    args=[blender,'--background','--factory-startup','--disable-autoexec','-t','3',
          '--python-exit-code','1','-P',HERE/'library/check_plates.py','--',root,work,*STAGES]
    env=dict(os.environ,OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',VECLIB_MAXIMUM_THREADS='1')
    subprocess.run(args,cwd=ROOT,env=env,check=True)


def master(root,name,view,ident,count,setup):
    """Use the same performance, light and street as the published shot board."""
    key='book-'+ident
    sub=Path('curtain-call') if name=='Send-off' else Path()
    relative=sub/view/key
    report=root/'uhd/checks'/relative.with_suffix('.json')
    spec=json.loads(report.read_text())
    movie=root/'uhd'/relative.with_suffix('.mp4')
    if (spec['scene']!=key or spec['orientation']!=view or spec['frames']!=count or
            spec['pose_sha256']!=setup['poses'][key] or spec['light_sha256']!=setup['light']
            or spec.get('street_sha256')!=setup.get('street') or
            any(setup['shaders'].get(f)!=s for f,s in spec['shaders'].items()) or
            (spec['width'],spec['height'])!=DIMENSIONS[view] or
            label(movie)!=dict(bytes=spec['bytes'],sha256=spec['mp4_sha256'])):
        raise ValueError('Film from another edition at '+str(movie))
    return movie,spec['mp4_sha256']


def contact(movie,rows,stage):
    """Decode in order from the first frame. No approximate seeks across a cut."""
    indices='+'.join(f"eq(n,{r['frame']})" for r in rows)
    flt=(f"select='{indices}',format=yuv420p,scale=iw:ih:flags=lanczos:in_color_matrix=bt709:"
         "out_color_matrix=bt601:out_range=pc,format=yuvj444p")
    dst=stage/rows[0]['film']
    dst.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dst.parent) as tmp:
        src=Path(tmp)
        # The Metal build runs on macOS. Decode locally on the media
        # engine when available. Normalise NV12 to planar 4:2:0 above,
        # before changing the colour matrix for the comparison JPEG.
        args=['-i',movie,'-map','0:v:0','-filter_threads','1','-vf',flt,
              '-fps_mode','passthrough','-q:v','2','-threads','2',src/'%02d.jpg']
        if subprocess.run([*FF,'-hwaccel','videotoolbox',*args]).returncode:
            for part in src.glob('*.jpg'):
                part.unlink()
            subprocess.run([*FF,*args],check=True)
        found=sorted(src.glob('*.jpg'))
        if len(found)!=len(rows):
            raise ValueError('Incomplete film contact sheet for '+str(movie))
        for jpg,p in zip(found,rows,strict=True):
            jpg.replace(stage/p['film'])


def compare(root,work,name,view,proof):
    stage=root/'stage'
    log=work/(name+'-'+view+'-frames.json')
    frames=json.loads(log.read_text()) if log.is_file() else {}
    for ident in dict.fromkeys(p['id'] for p in proof['rows']):
        group=[p for p in proof['rows'] if p['id']==ident]
        movie,digest=master(root,name,view,ident,group[0]['frames'],proof['inputs'])
        old=frames.get(ident,{})
        index=[p['frame'] for p in group]
        if (old.get('film')!=digest or old.get('index')!=index or
                any(not (stage/p['film']).is_file() or
                    old['images'].get(p['film'])!=label(stage/p['film']) for p in group)):
            contact(movie,group,stage)
            frames[ident]=dict(film=digest,index=index,
                               images={p['film']:label(stage/p['film']) for p in group})
            record(log,frames)
            print('Matched',view,ident,len(group),flush=True)
    return frames


def sheet(view,ident,count):
    columns=min(count,5 if view=='landscape' else 7)
    return dict(file=f'plates/{view}/book-{ident}/shots.jpg',columns=columns,
                rows=math.ceil(count/columns))


def thumbnails(stage,view,rows):
    """One request per film, at most 1600 pixels wide. Use the film
    frames so matching shots can be distinguished by the performance.
    """
    layout=sheet(view,rows[0]['id'],len(rows))
    dest=stage/layout['file']
    w,h=(320,180) if view=='landscape' else (180,320)
    columns,lines=layout['columns'],layout['rows']
    for i,p in enumerate(rows,1):
        if p['number']!=i or stage/p['film']!=dest.with_name(f'{i:02d}.jpg'):
            raise ValueError('Out of order at '+p['film'])
    tmp=dest.with_suffix('.tmp.jpg')
    graph=(f'trim=end_frame={len(rows)},scale={w}:{h}:flags=lanczos:out_range=pc,'
           f'format=yuvj444p,tile={columns}x{lines}:color=0x151519')
    subprocess.run([*FF,'-start_number','1','-i',dest.parent/'%02d.jpg','-filter_threads','1',
                    '-vf',graph,'-frames:v','1','-threads','1','-q:v','2','-update','1',tmp],
                   check=True)
    size=subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0',
                                  '-show_entries','stream=width,height','-of','csv=p=0',tmp])
    if size.strip()!=f'{w*columns},{h*lines}'.encode():
        raise ValueError('Wrong thumbnail dimensions in '+str(tmp))
    tmp.replace(dest)
    for p in rows:
        p['thumb']=layout
    return layout['file']


def report(root,work,stages):
    book=dict(stages=stages,images={},prints={},cameras={},views={v:[] for v in ORIENTATIONS},
              sources={},quality=QUALITY,sheets={})
    for name,n in STAGES.items():
        book['cameras'][name]=json.loads((work/(name+'-check.json')).read_text())
        setup=inputs(root,name)
        for view,size in DIMENSIONS.items():
            info=json.loads((work/(name+'-'+view+'.json')).read_text())
            source=info['inputs']
            shots=info['rows']
            if (info['size']!=list(size) or source['quality']!=QUALITY or
                    any(source[key]!=value for key,value in setup.items()) or
                    book['sources'].setdefault(name,source)!=source or
                    shots!=shooting_order(root,name,view)):
                raise ValueError('Source changed. Rebuild plates for '+name)
            frames=compare(root,work,name,view,info)
            for ident in dict.fromkeys(p['id'] for p in shots):
                group=frames[ident]
                tile=thumbnails(root/'stage',view,[p for p in shots if p['id']==ident])
                book['sheets'][tile]=label(root/'stage'/tile)
                book['prints'][view+'/'+ident]=group['film']
                book['images'].update(group['images'])
            cuts=json.loads((root/'stage'/(name+'.json')).read_text())['edits'][view.title()]
            for p,cut in zip(shots,cuts,strict=True):
                plate=p['plate']
                book['images'][plate]=info['images'][plate]
                book['views'][view].append(dict(**p,cam=info['cams'][plate],
                                               start=cut['in'],stop=cut['out']))
    return book


def assets(root,book):
    """Only offer tracked film files that still match these exact plates."""
    manifest=root/'checks/tracks.json'
    if not manifest.exists():
        return {}
    tracks=json.loads(manifest.read_text())
    if tracks['stages']!=book['stages']:
        return {}
    available={}
    for view,shots in book['views'].items():
        for key in dict.fromkeys(p['id'] for p in shots):
            rows=[s for s in shots if s['id']==key]
            stem=view+'/book-'+key
            track=stem+'.csv'
            path=root/'stage/tracks'/track
            if not path.is_file() or tracks['files'].get(track)!=label(path):
                continue
            entry=available[view+'/'+key]=dict(path='tracks/'+track)
            proof=root/'checks/empty'/(stem+'.json')
            if not proof.is_file():
                continue
            guide=json.loads(proof.read_text())
            expected=dict(path=tracks['files'][track]['sha256'],print=book['prints'][view+'/'+key],
                          pictures={s['plate']:book['images'][s['plate']]['sha256'] for s in rows})
            if (guide['id']!=key or guide['view']!=view or guide['match']!=expected):
                continue
            for item in guide['files']:
                uhd=max(item['width'],item['height'])==3840
                rel='stage/empty/'+stem+'.mp4'
                f=root/item['file']
                if (item['file']!=('uhd/' if uhd else '')+rel or item['frames']!=rows[0]['frames']
                        or not item['silent'] or not f.is_file() or f.stat().st_size!=item['bytes']):
                    continue
                entry['uhd' if uhd else 'hd']=('../uhd/' if uhd else '../')+rel
    return available


def publish(root,book):
    path=root/'stage/Plates.html'
    book['assets']=assets(root,book)
    tmp=path.with_suffix('.part')
    tmp.write_text(page(book))
    book['page']=label(tmp)
    tmp.replace(path)
    record(root/'checks/plates.json',book)
    print(path,len(book['assets']),'camera paths',
          sum('hd' in a for a in book['assets'].values()),'movies',flush=True)


def page(book):
    payload=json.dumps(book['views'],ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    template=(HERE/'review/plates.html').read_text()
    files=json.dumps(book.get('assets',{}),separators=(',',':')).replace('<',r'\u003c')
    return template.replace('<!--PLATES-->',payload).replace('<!--ASSETS-->',files)


def check(root,book):
    stage=root/'stage'
    if book['stages']!={'Apartment':apartment(root),'Send-off':send_off(root)} or book['quality']!=QUALITY:
        raise ValueError('Different stages or print quality')
    for name,n in STAGES.items():
        if book['cameras'][name]['views']!={v:n for v in ORIENTATIONS}:
            raise ValueError('Missing camera registration for '+name)
    expected=set()
    sheets={}
    for view,size in DIMENSIONS.items():
        shots=book['views'][view]
        edits=[p for name in STAGES for p in shooting_order(root,name,view)]
        cuts=[p for name in STAGES for p in
              json.loads((root/'stage'/(name+'.json')).read_text())['edits'][view.title()]]
        for p,edit,cut in zip(shots,edits,cuts,strict=True):
            if (any(p[k]!=val for k,val in edit.items()) or
                    p['start']!=cut['in'] or p['stop']!=cut['out'] or
                    png_size(stage/p['plate'])!=size or
                    not math.isfinite(p['cam']['lens']) or p['cam']['focus']<=0):
                raise ValueError('Misregistered plate '+edit['plate'])
            for path in (p['plate'],p['film']):
                if path in expected or book['images'][path]!=label(stage/path):
                    raise ValueError('Changed or repeated picture '+path)
                expected.add(path)
        for ident in {p['id'] for p in edits}:
            group=[p for p in shots if p['id']==ident]
            layout=sheet(view,ident,len(group))
            if any(p['thumb']!=layout for p in group):
                raise ValueError('Invalid thumbnail index for '+ident)
            sheets[layout['file']]=label(stage/layout['file'])
            folder=root/'uhd'/('curtain-call' if ident=='20' else '')/view
            if book['prints'][view+'/'+ident]!=sha(folder/('book-'+ident+'.mp4')):
                raise ValueError('Film has changed for '+ident)
    if sheets!=book['sheets'] or len(sheets)!=len(book['prints']):
        raise ValueError('Changed thumbnail sheet')
    if set(book['images'])!=expected or len(expected)!=4*sum(STAGES.values()):
        raise ValueError('Incomplete plate collection')
    print('Checked',len(expected)//2,'clean plates and matching film frames',flush=True)


def run():
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--output',type=Path,default=CACHE)
    mode=cli.add_mutually_exclusive_group()
    mode.add_argument('--verify',action='store_true',help='Check the finished screening folder')
    mode.add_argument('--render-only',action='store_true',help='Make clean plates before the UHD prints')
    mode.add_argument('--pair-only',action='store_true',help='Complete the contact sheet after --render-only')
    args=cli.parse_args()
    root=args.output.resolve()
    path=root/'stage/Plates.html'
    receipt=root/'checks/plates.json'
    if args.verify:
        book=json.loads(receipt.read_text())
        check(root,book)
        if label(path)!=book['page'] or book.get('assets',{})!=assets(root,book):
            raise ValueError('The contact sheet or its camera files changed')
        return
    stages={'Apartment':apartment(root),'Send-off':send_off(root)}
    key=hashlib.sha256(json.dumps([str(root),stages]).encode()).hexdigest()[:24]
    work=CACHE/'qa'/'backgrounds'/key
    work.mkdir(parents=True,exist_ok=True)
    if not args.pair_only:
        for name in STAGES:
            expose(root,work,name)
        check_lenses(root,work)
    if args.render_only:
        return
    book=report(root,work,stages)
    check(root,book)
    publish(root,book)


if __name__=='__main__':
    run()
