"""Index the chaptered MP4s so a checkout can play them without a build."""
import argparse
import json
from pathlib import Path
import subprocess

from movies import CACHE, HERE, ORIENTATIONS, sha, streams
from photographs import name as photo_name
from reels import FFMPEG, chapters
from screeners import SIZES, STUDIO, TITLES, sequences, studies

FOLDER=HERE/'review'


def movie(root,folder,slug,items,view):
    file=slug+('-portrait' if view=='portrait' else '')+'.mp4'
    src=folder/file
    n=sum(s['frames'] for s in items)
    if slug in TITLES or slug=='studio':
        receipt=json.loads((root/'review'/(src.stem+'.json')).read_text())
        if (receipt['chapters']!=list(chapters(items)) or receipt['mp4_sha256']!=sha(src)
                or receipt['source_sha256']!=[s['media'][view]['sha'] for s in items]):
            raise ValueError('Different edit for '+file)
    info=streams(src)
    v,=[s for s in info if s['codec_type']=='video']
    if (v['codec_name']!='h264' or (v['width'],v['height'])!=SIZES[view] or
            int(v['nb_frames'])!=n or v['avg_frame_rate']!='30/1' or
            sum(s['codec_type']=='audio' for s in info)!=int(slug in TITLES)):
        raise ValueError('Check '+file)
    return file


def still(root,item):
    if item['id']!='home':
        return (root/item['media']['landscape']['thumb']).read_bytes()
    return subprocess.check_output([*FFMPEG,'-ss','38.2','-threads','2','-i',root/'stage/home/landscape.mp4',
            '-map','0:v:0','-frames:v','1','-filter_threads','1','-vf',
            'scale=288:162:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc',
            '-c:v','mjpeg','-q:v','2','-pix_fmt','yuvj444p','-threads','1','-f','image2pipe','-'])


def photographs(folder,films):
    # The optional 4K exposures are separate from both the MP4s and the
    # chapter contact sheet. A camera can be added as soon as it is cut.
    index=folder/'stills/index.json'
    if not index.is_file():
        return {}
    shots=json.loads(index.read_text())
    chapters={c['id']:(c,f['files']) for f in films.values() for c in f['chapters']}
    result={view:[] for view in ORIENTATIONS}
    for file,row in shots.items():
        view=row['camera']
        scene,files=chapters[row['id']]
        frame=row['frame']
        if (file!=photo_name(scene,frame,view)+'.avif' or view not in result
                or sha(folder/'stills'/file)!=row['sha256']):
            raise ValueError('Missing or changed still '+file)
        if view in files:
            result[view].append(dict(id=row['id'],frame=frame,file='stills/'+file))
    for rows in result.values():
        rows.sort(key=lambda p:(chapters[p['id']][0]['poster'],p['frame']))
    return result


def write_book(root,folder,available=False):
    data=json.loads((root/'programme.json').read_text())
    parts=sequences(root)
    parts['curtain']=[data['curtain']]
    if not available or (folder/'home.mp4').is_file():
        parts['home']=[dict(id='home',frames=1201,title='A Night at Home')]
    if (folder/'studio.mp4').is_file():
        parts['studio']=studies(root)
        for artist in parts['studio']:
            stem=artist['key']
            if not (folder/'sets/cast'/(stem+'.avif')).is_file() or not (folder/'actors'/(stem+'.blend')).is_file():
                raise ValueError('Missing portrait or rig for '+stem)
    names={**TITLES,'curtain':'Curtain call','home':'At home','studio':STUDIO}
    films={}
    cards=[]
    for slug,items in parts.items():
        files={}
        for view in ORIENTATIONS:
            if available and view=='portrait' and not (folder/(slug+'-portrait.mp4')).is_file():
                continue
            files[view]=movie(root,folder,slug,items,view)
        offset=0
        cuts=[]
        for item in items:
            cuts.append(dict(id=item['id'],title=item['title'],clock=item.get('clock',''),
                             start=offset,frames=item['frames'],poster=len(cards),cues=item.get('cues',{})))
            if slug=='studio':
                cuts[-1].update(actor=item['key'],performance=item['description'])
            cards.append(still(root,item))
            offset+=item['frames']
        films[slug]=dict(title=names[slug],files=files,chapters=cuts)
    cols,rows=6,(len(cards)+5)//6
    payload=dict(cols=cols,rows=rows,films=films,galleries=data.get('galleries',{}))
    if photos:=photographs(folder,films):
        payload['stills']=photos
    # One small contact sheet and a plain script work over file:// on
    # machines where the browser refuses to fetch local caption tracks.
    sheet=folder/'chapters.jpg'
    tmp=folder/'.chapters.jpg'
    subprocess.run([*FFMPEG,'-y','-threads','1','-f','image2pipe','-c:v','mjpeg','-i','pipe:0',
                    '-filter_threads','1','-vf',f'scale=288:162,format=yuvj444p,tile={cols}x{rows}',
                    '-frames:v','1','-threads','1','-q:v','2','-update','1',tmp],input=b''.join(cards),check=True)
    tmp.replace(sheet)
    script=folder/'chapters.js'
    text=json.dumps(payload,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    script.write_text('// Generated by screening_book.py from the checked editions.\nconst programme='+text+';\n')
    print(len(films),'films and',len(cards),'chapters at',folder/'index.html')


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--output',type=Path,default=CACHE)
    cli.add_argument('--available',action='store_true',
                     help='Allow portrait cuts or the silent tour to be added later')
    args=cli.parse_args()
    write_book(args.output.resolve(),FOLDER,args.available)
