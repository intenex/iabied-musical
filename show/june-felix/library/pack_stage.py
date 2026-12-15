"""Pack the standard sets and camera tracks for assembly in plain Blender."""
from argparse import ArgumentParser
import json
from pathlib import Path
import sys
import tempfile

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.path.insert(0,str(HERE.parent))
sys.dont_write_bytecode=True
from movies import AUDIO, CACHE, CAST, catalogue, sha
from packing import BOOK, ENDING, pack, restore


def prepare(source,screen,folder,curtain,actors):
    # Keep local paths, rendered frames, voices and character meshes out
    # of the package. The latter two already ship with the checkout.
    folder.mkdir(exist_ok=True,parents=True)
    target=folder/(ENDING if curtain else BOOK)
    base=folder/BOOK if curtain else None
    cast={f'actors/{name}.blend':sha(actors/'actors'/(name+'.blend')) for name in CAST}
    audio={}
    files={'edition':source/'edition'}
    for glob in ('objects/*.jfm','motion/*.layout','motion/*.raw','pages/*.rgba'):
        for path in source.glob(glob):
            files[path.relative_to(source).as_posix()]=path
    if files['edition'].read_text()!='Standard':
        raise ValueError('Build the package with the standard edition')
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        work=Path(tmp)
        if curtain:
            import padding
            files['scene.json']=source/'scene.json'
            for name in CAST:
                actor=name.lower()
                key='curves/'+actor+'/20.jfa'
                files[key]=source/key
                key='studio/'+actor+'-bind.rig'
                files[key]=CACHE/key
            # Keep the final corrective shapes and original per-frame
            # weights. The uncompressed fitting samples stay in the build.
            del files['motion/facing.raw']
            padding.store(source,work)
            for name in ('poses.npy','weights.npy'):
                files['motion/'+name]=work/name
            cast['Harbour.blend']=sha(actors/'Harbour.blend')
        else:
            title='actors/Performances.blend'
            cast[title]=sha(actors/title)
            rows=json.loads((screen/'programme.json').read_text())['items']
            if [r['key'] for r in rows]!=catalogue():
                raise ValueError('Check the screening programme')
            info=[{k:r[k] for k in ('id','key','title','frames')} for r in rows]
            files['programme.json']=work/'programme.json'
            files['programme.json'].write_text(json.dumps(dict(items=info),indent=2)+'\n')
            for row in info:
                audio[row['key']]=sha(AUDIO/(row['key']+'.m4a'))
        packed=work/target.name
        info=pack(packed,files,cast,audio,base)
        check=work/'readback'
        if restore(packed,check,base)!=info:
            raise ValueError('Corrupt production index')
        for name,path in files.items():
            if sha(path)!=sha(check/name):
                raise ValueError('Readback differs at '+name)
        print('Matched',len(files),'records in',packed.stat().st_size,'bytes',flush=True)
        packed.replace(target)


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('screening',type=Path)
    cli.add_argument('folder',type=Path)
    cli.add_argument('--curtain',action='store_true')
    cli.add_argument('--actors',type=Path,default=HERE.parent/'review')
    args=cli.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else None)
    prepare(args.source,args.screening,args.folder,args.curtain,args.actors)
