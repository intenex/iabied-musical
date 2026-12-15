"""Find unexpected cuts, exposure flashes and held frames in completed prints.

This is an inspection aid. Fast hand movement, bokeh through the glass, a
switching lamp and the neighbour's door can all produce legitimate flags.
The CSV also records the actual shot boundary and actor for each frame.
"""

import argparse
import csv
import json
from pathlib import Path
from statistics import median
import subprocess
import sys

from movies import CACHE, CAST, ROOT, ORIENTATIONS, SEND_OFF, cast_names, selected, record, sha, send_off


def section(name, aspect):
    if name in CAST:
        return Path('studio', aspect)
    if name == SEND_OFF:
        return Path('curtain-call', aspect)
    return Path(aspect)


def inspect(movie, report):
    cuts = []
    flagged = {}
    still = 0
    peak = {}
    with report.open() as f:
        rows = [{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]
    if len(rows) != movie['frames']:
        raise ValueError('Frame count mismatch on ' + movie['scene'])
    for n, row in enumerate(rows):
        if n != int(row['frame']):
            raise ValueError('Missing frame in ' + movie['scene'])
        if row['cut']:
            cuts.append(n)
        # The start time of the underlying script cue can survive a cut.
        # Mark the entire sequence before sampling future neighbours.
        row['segment'] = len(cuts)
    for n, row in enumerate(rows):
        # The title fades up from black. Check the rest of the shot,
        # including the rapid dolly across the small print.
        fade = movie['scene']=='book-00' and n < 20
        def add(why):
            flagged.setdefault(str(n), []).append(why)
        if row['black'] > .999 and row['blackout'] < .96 and not fade:
            add('black')
        if row['toe'] >= 122 and row['blackout'] < .01 and not fade:
            add('dark patch')
        if row['white'] > .85:
            add('clipped')
        still = still+1 if row['identical'] and row['blackout'] < .95 else 0
        if still == 3:
            add('hold')
        if row['cut'] or row['blackout'] > .5 or fade:
            continue
        for key, threshold in (('delta', 13), ('backtrack', 1.2), ('tile', 32)):
            value = row[key]
            if key not in peak or value > peak[key][0]:
                peak[key] = [value,n]
            if value <= threshold:
                continue
            # Compare with similar motion in the same shot. Skip adjacent
            # frames so a one-frame transient cannot mask itself.
            neighbours = [rows[j][key] for j in range(max(0,n-5), min(len(rows),n+6))
                          if abs(j-n) > 1 and rows[j]['segment'] == row['segment'] and not rows[j]['cut']]
            if value > threshold + 1.6*median(neighbours or [0]) or value > 3.75*threshold:
                add(key)
    if movie['scene'] in CAST and cuts != [0, 150, 480]:
        raise ValueError('Expected two close shots and a complete turn')
    if movie['scene']==SEND_OFF and cuts!=movie['cuts']:
        raise ValueError('The decoded curtain call follows a different edit')
    return dict(scene=movie['scene'], orientation=movie['orientation'], frames=n+1,
                sha=movie['mp4_sha256'], shots=cuts, peaks=peak, review=flagged)


def examine(root, name, aspect, force):
    exe = CACHE/'continuity'
    folder = section(name, aspect)
    take = 'studio-' + name.lower() if name in CAST else name[5:]
    file = root/folder/(name+'.mp4')
    dest = root/'checks'/folder
    proof = json.loads((dest/(name+'.json')).read_text())
    if proof['scene'] != name or proof['orientation'] != aspect or sha(file) != proof['mp4_sha256']:
        raise ValueError(f'Unexpected input at {file}')
    if name==SEND_OFF:
        current=send_off()
        if any(proof.get(k)!=v for k,v in current.items()) or not proof.get('cuts'):
            raise ValueError('Curtain-call print and medley timing do not agree')
        marks=CACHE/'poses/curtain'/(name+'.marks')
        if sha(marks)!=proof.get('marks_sha256'):
            raise ValueError('Stale medley cues for the curtain call')
    result, report = dest/(name+'.picture.json'), dest/(name+'.picture.csv')
    program = sha(exe)
    if result.exists() and report.exists() and not force:
        data = json.loads(result.read_text())
        if (data['sha'] == proof['mp4_sha256'] and data['program'] == program
                and (name!=SEND_OFF or data['shots']==proof['cuts'])):
            if data.get('analysis') != sha(Path(__file__)):
                data = inspect(proof, report)
                data.update(program=program, analysis=sha(Path(__file__)))
                record(result, data)
            return data
    dimensions = '320:180' if aspect == 'landscape' else '180:320'
    # A 4K scan can share the machine with the next print. Keep both
    # conversions single-threaded. Planar 4:2:0 before scaling gives
    # the same pixels for VideoToolbox's NV12 and software H.264.
    readers = [['-hwaccel','videotoolbox'], []] if sys.platform=='darwin' else [[]]
    tmp = report.with_suffix('.csv.part')
    for accel in readers:
        ff = ['ffmpeg','-nostdin','-v','error','-xerror','-threads','2',*accel,'-i',file,
              '-filter_threads','1','-map','0:v:0','-vf','format=yuv420p,scale='+dimensions+
              ':flags=area,format=rgb24','-fps_mode','passthrough','-threads','1','-f','rawvideo','-']
        with tmp.open('w') as out, subprocess.Popen(ff,stdout=subprocess.PIPE) as reader:
            try:
                completed = subprocess.run([exe,take,aspect],stdin=reader.stdout,cwd=ROOT,stdout=out)
            finally:
                reader.stdout.close()
            if reader.wait():
                if accel:
                    continue
                raise RuntimeError('Decode failed: ' + str(file))
            completed.check_returncode()
            break
    data = inspect(proof,tmp)
    tmp.replace(report)
    data.update(program=program, analysis=sha(Path(__file__)))
    record(result,data)
    return data


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('ids',nargs='*')
    p.add_argument('--aspect',choices=(*ORIENTATIONS,'both'),default='both')
    p.add_argument('--output',type=Path,default=CACHE)
    p.add_argument('--force',action='store_true')
    group = p.add_mutually_exclusive_group()
    group.add_argument('--studio', action='store_true', help='Inspect cast studies by actor name')
    group.add_argument('--curtain',action='store_true',help='Inspect only the silent curtain call')
    p.add_argument('--ready',action='store_true',help='Review only those films already printed')
    args = p.parse_args()
    root = args.output.resolve()
    if args.curtain and args.ids and args.ids not in (['20'],[SEND_OFF]):
        p.error('--curtain only inspects the silent curtain call')
    if args.studio:
        names = cast_names(args.ids, p)
    else:
        names = [SEND_OFF] if args.curtain else selected(args.ids)
    totals = []
    for aspect in ORIENTATIONS if args.aspect == 'both' else (args.aspect,):
        for name in names:
            folder = section(name, aspect)
            if args.ready and not (root/'checks'/folder/(name+'.json')).exists():
                continue
            data = examine(root,name,aspect,args.force)
            flags = data['review']
            print(f'{aspect[0]} {name}   {len(data["shots"])} shots   {len(flags)} for review  '
                  + '  '.join(f'{n}: {"/".join(r)}' for n,r in list(flags.items())[:8]), flush=True)
            totals.append(data)
    print(len(totals),'prints,',sum(m['frames'] for m in totals),'frames,',
          sum(len(m['shots']) for m in totals),'shots,',
          sum(len(m['review']) for m in totals),'flagged')


if __name__ == '__main__':
    run()
