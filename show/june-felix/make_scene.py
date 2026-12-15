"""Build editable June and Felix scenes from a checkout in Blender 4.5."""
from argparse import ArgumentParser, Namespace
import json
from pathlib import Path
import re
import shutil
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.path.insert(0,str(HERE/'library'))
sys.dont_write_bytecode=True

from movies import AUDIO, CAST, sha
from packing import BOOK, ENDING, restore

ASSETS=HERE/'review'


def playbill():
    for file,info in ((BOOK,'programme.json'),(ENDING,'scene.json')):
        with ZipFile(ASSETS/file) as src:
            for item in json.loads(src.read(info))['items']:
                print(f"{item['id']:<20} {item['frames']:>5} frames   {item['title']}")


def require(path,expected):
    if not path.is_file() or sha(path)!=expected:
        raise ValueError('Use the matching checkout copy of '+str(path))


def verify_assets(index,folder,ids,curtain):
    for actor in CAST:
        name='actors/'+actor+'.blend'
        require(ASSETS/name,index['cast'][name])
    if curtain:
        require(ASSETS/'Harbour.blend',index['cast']['Harbour.blend'])
        return
    name='actors/Performances.blend'
    require(ASSETS/name,index['cast'][name])
    if not shutil.which('ffmpeg'):
        raise RuntimeError('FFmpeg is needed to pack the recorded dialogue')
    films=json.loads((folder/'programme.json').read_text())['items']
    missing=set(ids or ())-{item['id'] for item in films}
    if missing:
        raise ValueError('Unknown interlude '+', '.join(sorted(missing))+'. Use --list.')
    for item in films:
        if ids and item['id'] not in ids:
            continue
        key=item['key']
        if key!='book-'+item['id'] or not re.fullmatch('book-[a-z0-9~-]+',key):
            raise ValueError('Invalid dialogue reference')
        require(AUDIO/(key+'.m4a'),index['audio'][key])


def check_result(path,ids,curtain):
    # Reopen after the source has gone away. The two scenes share objects
    # but each must own its camera and its own copies of the sound strips.
    from portable import check_paths
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    check_paths()
    data=json.loads(path.with_suffix('.json').read_text())
    if ids and {s['id'] for s in data['scenes']}!=set(ids):
        raise ValueError('A scene was left out of the edit')
    if bpy.data.libraries or any(i.type=='IMAGE' and not i.packed_file for i in bpy.data.images):
        raise ValueError('Unpacked scenery')
    if not curtain:
        from check_production import check_mix
    if len(bpy.data.scenes)!=2:
        raise ValueError('Expected both cameras')
    for view in ('Landscape','Portrait'):
        scene=bpy.data.scenes[view]
        if (scene.camera.name!=view or scene.frame_end!=data['frames'] or scene.render.fps!=30
                or len(scene.timeline_markers)<len(data['scenes'])):
            raise ValueError('Check the edit for '+view)
        bpy.context.window.scene=scene
        if curtain:
            if bpy.data.sounds:
                raise ValueError('Unwanted audio in the send-off')
        else:
            strips=sorted(scene.sequence_editor.strips,key=lambda s:s.frame_start)
            for strip,film in zip(strips,data['scenes'],strict=True):
                if (not strip.sound.packed_file or strip.frame_start!=film['start']
                        or strip.frame_final_duration!=film['frames']):
                    raise ValueError('Misaligned dialogue on '+film['id'])
            check_mix(scene,path.parent)
    print(data['frames'],'frames and',sum(map(len,data['edits'].values())),'camera shots checked')


def make(path,ids):
    if not bpy.app.background or bpy.app.version[:2]!=(4,5):
        raise ValueError('Run with Blender 4.5 LTS in background mode')
    path=path.expanduser().resolve()
    if path.suffix!='.blend':
        raise ValueError('Choose an output path ending in .blend')
    index_file=path.with_suffix('.json')
    if path.exists() or index_file.exists():
        raise FileExistsError('Choose a new name for the project and its shot list')
    ids=list(dict.fromkeys(row.removeprefix('book-') for row in ids)) or None
    curtain=bool(ids and '20' in ids)
    if curtain and len(ids)>1:
        raise ValueError('The silent send-off has its own timeline. Build scene 20 separately.')
    path.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=path.parent,prefix='.assembly-') as tmp:
        work=Path(tmp)
        source=work/'source'
        package=ASSETS/(ENDING if curtain else BOOK)
        print('Reading',package.name,flush=True)
        report=restore(package,source,ASSETS/BOOK if curtain else None,None if curtain else ids)
        verify_assets(report,source,ids,curtain)
        target=work/path.name
        options=Namespace(source=source,screening=source,output=target,fine=False,ids=ids)
        if curtain:
            from send_off import assemble
        else:
            from production import assemble
        assemble(options,library=ASSETS/'actors')
        # Close files before moving them, including on Windows.
        bpy.ops.wm.read_factory_settings(use_empty=True)
        source.rename(work/'unlinked')
        check_result(target,ids,curtain)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        target.with_suffix('.json').replace(index_file)
        target.replace(path)
    print('Ready at',path,flush=True)


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('output',nargs='?',type=Path)
    cli.add_argument('ids',nargs='*',help='Scene numbers, in script order by default')
    cli.add_argument('--list',action='store_true',help='Show the scene numbers and titles')
    cli.add_argument('--camera',action='store_true',help='Make an empty project with both camera moves')
    cli.add_argument('--shot',type=int,help='One cut in a camera project, starting at 1')
    media=cli.add_mutually_exclusive_group()
    media.add_argument('--guide',action='store_true',help='Reference the performance in camera view')
    media.add_argument('--plates',type=Path,help='Link both clean movies from a screening folder')
    cli.add_argument('--hd',action='store_true',help='Use HD instead of 4K for a camera project')
    args=cli.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if args.list:
        playbill()
    elif args.camera:
        if not args.output or len(args.ids)!=1:
            cli.error('Give an output path and one film for --camera')
        from shot import make as make_shot
        make_shot(args.output,ASSETS/'Cameras.zip',args.ids[0],args.shot,args.plates,args.hd,guide=args.guide)
    elif args.shot is not None or args.plates or args.hd or args.guide:
        cli.error('--shot, --guide, --plates and --hd need --camera')
    elif not args.output:
        cli.error('Give an output path and optionally one or more scene IDs')
    else:
        make(args.output,args.ids)
