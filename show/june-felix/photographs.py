"""Carry the director's 4K exposures with the portable chapter films.

Use original RGB stills from stills.py. Never resize a poster or lift a
frame from a screening copy. Each photo keeps the local 30 fps frame
number so it can be opened at the same instant in the performance.
"""

from argparse import ArgumentParser
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

from movies import CACHE, HERE, ORIENTATIONS, record, sha, streams

SIZE={'landscape':(3840,2160),'portrait':(2160,3840)}
FORMAT=dict(codec_name='av1',pix_fmt='yuv444p10le',color_space='bt709',color_range='pc',
            color_transfer='iec61966-2-1',color_primaries='bt709')


def measure(src,photo,dimensions):
    stream,=streams(photo)
    if ((stream['width'],stream['height'])!=dimensions or
            any(stream.get(k)!=v for k,v in FORMAT.items())):
        raise ValueError('Wrong colour or format for '+str(photo))
    graph=('[0:v]format=gbrp,split[a][c];'
           '[1:v]scale=in_color_matrix=bt709:in_range=pc:out_range=pc:'
           'flags=accurate_rnd+full_chroma_int,format=gbrp,split[b][d];'
           '[a][b]psnr[e];[c][d]ssim[f]')
    result=subprocess.run(['ffmpeg','-hide_banner','-nostdin','-xerror','-v','info',
                           '-threads','1','-i',src,'-threads','1','-i',photo,
                           '-filter_complex_threads','1','-filter_complex',graph,
                           '-map','[e]','-map','[f]','-f','null','-'],
                          check=True,text=True,stderr=subprocess.PIPE)
    psnr=float(re.search(r'PSNR .*?average:([0-9.]+)',result.stderr)[1])
    ssim=float(re.search(r'SSIM .*?All:([0-9.]+)',result.stderr)[1])
    return dict(psnr=psnr,ssim=ssim)


def name(item,n,view):
    if not re.fullmatch(r'(?:[0-9]{2}b?)(?:~[a-z-]+)?',item['id']) or not 0<=n<item['frames']:
        raise ValueError('Unknown picture')
    return f"book-{item['id']}-{n:04}-{view}"


def pick(root,item,view):
    for shot in item.get('media',{}).get(view,{}).get('stills',[]):
        stem=name(item,shot['frame'],view)
        path=root/'stills'/(stem+'.png')
        data=json.loads((root/'checks/stills'/(stem+'.json')).read_text())
        if (shot['file']!='stills/'+path.name or data['frame']!=shot['frame']
                or data['scene']!='book-'+item['id'] or data['samples']!=64 or data['rays']!=128
                or sha(path)!=shot['sha'] or data['png_sha256']!=shot['sha']
                or (data['width'],data['height'])!=SIZE[view]):
            raise ValueError('No matched 4K negative at '+str(path))
        yield stem+'.avif',path,dict(frame=shot['frame'],id=item['id'],camera=view,source=shot['sha'])


def fine_enough(scores):
    return scores['psnr']>=44.5 and scores['ssim']>=.98


def encode(src,film,dimensions):
    # A face against distant bokeh compresses well. Brickwork, moving
    # leaves and the water below the bridge need more of the fine detail.
    for quality in (78,85,91,96):
        subprocess.run(['avifenc','-j','1','-c','aom','-q',str(quality),'-s','6','-d','10',
                        '-y','444','-r','full','--cicp','1/13/1',src,film],
                       stdout=subprocess.DEVNULL,check=True)
        scores=measure(src,film,dimensions)
        if fine_enough(scores):
            return dict(quality=quality,**scores)
        film.unlink()
    raise ValueError('Inspect the source colour and texture of '+film.name)


def produce(root,directory,verify,available,aspect):
    folder=directory/'stills'
    if not verify:
        folder.mkdir(exist_ok=True,parents=True)
    index=folder/'index.json'
    saved=json.loads(index.read_text()) if index.exists() else {}
    data=json.loads((root/'programme.json').read_text())
    items=[*data['items'],data['curtain']]
    seen=set()
    for view in ORIENTATIONS:
        if aspect!='both' and view!=aspect:
            continue
        for item in items:
            shots=list(pick(root,item,view))
            if not shots and not available:
                raise ValueError(f"Missing stills for {item['id']} {view}")
            for entry,src,match in shots:
                if entry in seen:
                    raise ValueError('Duplicate '+entry)
                seen.add(entry)
                dest=folder/entry
                if entry in saved:
                    old=saved[entry]
                    if any(old.get(k)!=v for k,v in match.items()) or sha(dest)!=old['sha256']:
                        raise ValueError('Unmatched '+str(dest))
                    if verify:
                        measured=measure(src,dest,SIZE[view])
                        if (not fine_enough(old) or abs(old['psnr']-measured['psnr'])>.3
                                or abs(old['ssim']-measured['ssim'])>.003):
                            raise ValueError('Unexpected 4K quality in '+entry)
                        continue
                    if fine_enough(old):
                        continue
                elif verify or dest.exists():
                    raise ValueError('Missing photo record for '+entry)
                with TemporaryDirectory(dir=folder) as tmp:
                    film=Path(tmp)/entry
                    scores=encode(src,film,SIZE[view])
                    saved[entry]=dict(**match,sha256=sha(film),**scores)
                    film.replace(dest)
                    record(index,dict(sorted(saved.items())))
                print(entry,scores,flush=True)
    if not seen or (aspect=='both' and not available and seen!=set(saved)):
        raise ValueError('The still selection does not match the programme')
    if {p.name for p in folder.glob('*.avif')}!=set(saved):
        raise ValueError('Unindexed photos in '+str(folder))
    print(len(seen),'4K stills,',sum((folder/p).stat().st_size for p in seen),'bytes, minima',
          min(saved[p]['psnr'] for p in seen),'dB',min(saved[p]['ssim'] for p in seen),'SSIM')


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=CACHE)
    parser.add_argument('--directory',type=Path,default=HERE/'review')
    parser.add_argument('--aspect',choices=(*ORIENTATIONS,'both'),default='both')
    parser.add_argument('--available',action='store_true',help='Allow unfinished chapters')
    parser.add_argument('--verify',action='store_true',help='Compare each photo with the 4K exposure')
    args=parser.parse_args()
    produce(args.output.resolve(),args.directory.resolve(),args.verify,args.available,args.aspect)
