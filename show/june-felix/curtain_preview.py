"""Local preview of the bows against the book's existing finale cue.

The silent masters are independent deliveries: two HD prints and, unless
--hd is given, the two 4K ones. This optional remux
only reads those masters and the two book-20 inputs. It never encodes
or replaces media, and there is no publishing step.
"""
from argparse import ArgumentParser
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from movies import AUDIO, CACHE, ORIENTATIONS, SEND_OFF, TIMING, dialogue, record, send_off, sha, verify

CUE=AUDIO/'book-20.m4a'
TIME=TIMING/'book-20.json'


def packets(path,stream):
    # Include AAC priming and the packet at the tail of the edit. Matching
    # just the total length would not catch a one-frame offset.
    data=json.loads(subprocess.check_output([
        'ffprobe','-v','error','-select_streams',stream+':0','-show_packets','-show_entries',
        'packet=pts,dts,duration,size,flags,data_hash:stream=time_base,start_pts,duration_ts,nb_frames',
        '-show_data_hash','sha256','-of','json',path]))
    return data['streams'],data['packets']


def prepare(root,read_only=False,hd=False):
    receipt=root/'checks/curtain-preview.json'
    previous=json.loads(receipt.read_text()) if receipt.is_file() else {}
    performance=send_off()
    cue=dialogue(SEND_OFF)
    if cue['frames']!=performance['frames']:
        raise ValueError('Music and camera cues cover different lengths')
    base=dict(scene=SEND_OFF,audio=sha(CUE),timing=sha(TIME),frames=cue['frames'],
              aac_sha256=cue['aac_sha256'])
    if previous and any(previous.get(k)!=v for k,v in base.items()):
        raise ValueError('Use a separate screening folder for a new finale')
    sound=packets(CUE,'a')
    report=dict(**base,files={})
    with TemporaryDirectory(dir=root,prefix='.curtain-') as scratch:
        staged=Path(scratch)
        for prefix in ('',) if hd else ('','uhd/'):
            for view in ORIENTATIONS:
                rel=Path('curtain-call',view,'book-20')
                source=root/prefix/rel.with_suffix('.mp4')
                info=json.loads((root/prefix/'checks'/rel.with_suffix('.json')).read_text())
                if (info['orientation']!=view or any(info[k]!=v for k,v in performance.items())
                        or sha(source)!=info['mp4_sha256']):
                    raise ValueError('Different curtain call master '+str(source))
                path=prefix+'curtain-call/preview/'+view+'.mp4'
                spec=dict(**cue,width=info['width'],height=info['height'])
                print('Checking',path,flush=True)
                video=packets(source,'v')
                old=previous.get('files',{}).get(path)
                dest=root/path
                if not old:
                    if read_only or dest.exists():
                        raise ValueError('Missing preview record for '+path)
                    dest=staged/path
                    dest.parent.mkdir(parents=True,exist_ok=True)
                    subprocess.run([
                        'ffmpeg','-nostdin','-n','-v','error','-xerror','-i',source,'-i',CUE,
                        '-map','0:v:0','-map','1:a:0','-c','copy','-map_metadata','-1',
                        '-map_chapters','-1','-movie_timescale','1000','-movflags','+faststart',dest],
                        check=True)
                if packets(dest,'v')!=video or packets(dest,'a')!=sound:
                    raise ValueError('Changed samples or presentation times in '+path)
                proof=dict(**verify(dest,spec),width=info['width'],height=info['height'],
                           camera=view,source=info['mp4_sha256'],audio_packets=len(sound[1]),
                           video_packets=len(video[1]))
                if old and proof!=old:
                    raise ValueError('Changed preview '+path)
                report['files'][path]=proof
        if read_only:
            if report!=previous:
                raise ValueError('Stale preview index')
        else:
            for name in report['files']:
                if (staged/name).exists():
                    (root/name).parent.mkdir(exist_ok=True,parents=True)
                    (staged/name).replace(root/name)
            record(receipt,report)
    print(len(report['files']),'local copies,',len(sound[1]),'AAC packets and',
          performance['frames'],'pictures unchanged per copy')


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--output',type=Path,default=CACHE)
    cli.add_argument('--verify',action='store_true')
    cli.add_argument('--hd',action='store_true',help='only the two HD prints')
    args=cli.parse_args()
    prepare(args.output.resolve(),args.verify,args.hd)
