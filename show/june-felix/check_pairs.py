"""Compare HD and 4K at every presentation time after both encodes.

The movies come from the same RGB sequence, with separate colour
conversion, chroma sampling and compression. Decode the finished files,
scale the 4K film to HD and compare the pictures one by one.
"""
from argparse import ArgumentParser
import json
import math
from pathlib import Path
import re
from statistics import mean
import subprocess
import sys
from tempfile import TemporaryDirectory

from continuity import section
from movies import CACHE, CAST, ORIENTATIONS, SEND_OFF, catalogue, record, sha


def timeline(path,proof):
    if sha(path)!=proof['mp4_sha256']:
        raise ValueError('Changed film '+str(path))
    rows=json.loads(subprocess.check_output([
        'ffprobe','-v','error','-select_streams','v:0','-show_packets','-show_entries',
        'stream=time_base,width,height:packet=pts,duration','-of','json',path]))
    video,=rows['streams']
    a,b=map(int,video['time_base'].split('/'))
    pts=sorted((p['pts'],p['duration']) for p in rows['packets'])
    if (len(pts)!=proof['frames'] or (video['width'],video['height'])!=(proof['width'],proof['height'])
            or any(t*a*30!=i*b or d*a*30!=b for i,(t,d) in enumerate(pts))):
        raise ValueError('Discontinuous or incorrect picture timing on '+str(path))


def decode(wide,small,folder):
    graph=('[0:v]format=yuv420p,scale=w=iw/2:h=ih/2:flags=lanczos+accurate_rnd,split[a][c];'
           '[1:v]format=yuv420p,split[b][d];'
           '[a][b]ssim=stats_file=structure.txt:shortest=1[e];'
           '[c][d]psnr=stats_file=signal.txt:shortest=1[f]')
    readers=[['-hwaccel','videotoolbox'],[]] if sys.platform=='darwin' else [[]]
    for hardware in readers:
        command=['ffmpeg','-nostdin','-v','error','-xerror','-nostats']
        for path in wide,small:
            command.extend(['-threads','2',*hardware,'-i',path])
        command.extend(['-filter_complex_threads','1','-filter_complex',graph,
                        '-map','[e]','-map','[f]','-threads','1','-an','-f','null','-'])
        run=subprocess.run(command,cwd=folder)
        if not run.returncode:
            break
        if not hardware:
            run.check_returncode()


def values(file,field,count):
    entries=file.read_text().splitlines()
    if len(entries)!=count:
        raise ValueError('Incomplete comparison in '+str(file))
    scores=[]
    for i,line in enumerate(entries,1):
        fields=dict(re.findall(r'(\w+):([\d.]+|inf)',line))
        if int(fields['n'])!=i:
            raise ValueError('Unexpected frame order')
        scores.append(float(fields[field]))
    return scores


def compare(root,prints):
    small,wide=pair=[root/p['file'] for p in prints]
    for path,p in zip(pair,prints,strict=True):
        timeline(path,p)
    lo,hi=prints
    if (lo['frames']!=hi['frames'] or lo['width']*2!=hi['width'] or lo['height']*2!=hi['height']
            or min(lo['width'],lo['height'])!=1080 or lo.get('aac_sha256')!=hi.get('aac_sha256')):
        raise ValueError('Different prints for '+str(small))
    n=lo['frames']
    with TemporaryDirectory() as tmp:
        work=Path(tmp)
        decode(wide,small,work)
        structure=values(work/'structure.txt','All',n)
        signal=values(work/'signal.txt','psnr_avg',n)
    floor=min(signal)
    worst=min(structure)
    if not math.isfinite(floor) or not all(0<=x<=1 for x in structure):
        raise ValueError('Invalid comparison on '+str(small))
    flags=[i for i,(u,v) in enumerate(zip(structure,signal)) if u<.94 or v<36.]
    return dict(file=lo['file'],frames=n,hd=lo['mp4_sha256'],uhd=hi['mp4_sha256'],
                ssim=round(mean(structure),7),minimum=worst,minimum_frame=structure.index(worst),
                psnr_min_db=floor,psnr_frame=signal.index(floor),review=flags)


def sources(root,view,empty):
    for name in [*catalogue(),SEND_OFF,*CAST]:
        if empty:
            if name in CAST:
                continue
            proof=root/'checks/empty'/view/(name+'.json')
            files=json.loads(proof.read_text())['files'] if proof.exists() else []
            if len(files)!=2:
                yield None, str(proof)
                continue
            files=sorted(files,key=lambda x:x['width'])
            expected='stage/empty/'+view+'/'+name+'.mp4'
            if [m['file'] for m in files]!=[expected,'uhd/'+expected]:
                raise ValueError('Unknown empty movie '+str(proof))
            yield files,expected
            continue
        path=section(name,view)/name
        proofs=[]
        for parent in (root,root/'uhd'):
            check=parent/'checks'/path.with_suffix('.json')
            if not check.is_file():
                break
            src=json.loads(check.read_text())
            if src['scene']!=name or src['orientation']!=view:
                raise ValueError('Mismatched proof '+str(check))
            src['file']=(parent/path.with_suffix('.mp4')).relative_to(root).as_posix()
            proofs.append(src)
        yield (proofs if len(proofs)==2 else None),path.with_suffix('.mp4').as_posix()
    if not empty:
        path='stage/home/'+view+'.mp4'
        proof=root/'checks/home.json'
        if proof.is_file():
            clips=json.loads(proof.read_text())['files']
            yield [dict(clips[k],file=k) for k in (path,'uhd/'+path)],path
        else:
            yield None,path


def run():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=CACHE)
    parser.add_argument('--aspect',choices=(*ORIENTATIONS,'both'),default='both')
    parser.add_argument('--ready',action='store_true',help='Compare only finished pairs')
    parser.add_argument('--empty',action='store_true',help='Check only the moving backgrounds')
    parser.add_argument('--force',action='store_true',help='Repeat even if both hashes match')
    args=parser.parse_args()
    root=args.output.resolve()
    kind='backgrounds' if args.empty else 'films'
    target=root/'checks/pairs'/kind
    target.mkdir(parents=True,exist_ok=True)
    for view in ORIENTATIONS if args.aspect=='both' else (args.aspect,):
        receipt=target/(view+'.json')
        prev=json.loads(receipt.read_text()) if receipt.exists() else {}
        version=sha(Path(__file__))
        reuse={p['file']:p for p in prev.get('pairs',[]) if prev.get('version')==version}
        results=[]
        missing=[]
        def save(done):
            record(receipt,dict(version=version,complete=done,pairs=results))
        for prints,key in sources(root,view,args.empty):
            if not prints:
                missing.append(key)
                continue
            old=reuse.get(key)
            if (not args.force and old and old['hd']==prints[0]['mp4_sha256']
                    and old['uhd']==prints[1]['mp4_sha256']
                    and all(sha(root/p['file'])==p['mp4_sha256'] for p in prints)):
                results.append(old)
            else:
                row=compare(root,prints)
                results.append(row)
                save(False)
                print(key,row['frames'],row['minimum'],row['psnr_min_db'],len(row['review']),'to review',flush=True)
        if missing and not args.ready:
            raise ValueError('Missing print sizes for '+', '.join(missing))
        save(not missing)
        print(view,len(results),'pairs,',sum(p['frames'] for p in results),'pictures,',
              sum(len(p['review']) for p in results),'for review',flush=True)


if __name__=='__main__':
    run()
