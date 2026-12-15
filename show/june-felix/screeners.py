"""Make compact, chaptered copies of either camera's book films for review.

The source is the selected set of HD masters. The same audio alignment,
chapter times and three subtitle tracks are used on the full-size reels.
"""

import argparse
import json
from pathlib import Path
import re
from statistics import mean
import subprocess
import tempfile

from movies import CACHE, CAST, catalogue, record, sha
from reels import FFMPEG, assemble, chapters, check_timeline, compare_audio, pictures


TITLES = {'act-one': 'Act I', 'act-two': 'Act II', 'questions': 'Side questions'}
STUDIO = 'Studio'
SIZES = {'landscape': (1280, 720), 'portrait': (720, 1280)}
ENCODING = [
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-threads:v', '2',
    '-profile:v', 'high', '-level:v', '3.1', '-refs', '4', '-g', '120',
    '-force_key_frames', 'chapters', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-colorspace', 'bt709',
]


def sequences(root):
    items = json.loads((root/'programme.json').read_text())['items']
    if [m['key'] for m in items] != catalogue():
        raise ValueError('Refresh the screening folder with programme.mts')
    book = [m for m in items if not m['side']]
    interval = next(i for i, m in enumerate(book) if m['id'] == '10')
    return {'act-one': book[:interval], 'act-two': book[interval:],
            'questions': [m for m in items if m['side']]}


def studies(root):
    clips = json.loads((root/'programme.json').read_text())['extras']
    if [c['id'] for c in clips] != [name.lower() for name in CAST]:
        raise ValueError('Render the complete cast with studio.sh first')
    return [dict(item, key=name, number=f'{i:02d}')
            for i, (name, item) in enumerate(zip(CAST, clips, strict=True), 1)]


def compare_video(work, path, sources, cuts, scale):
    # Align by decoded picture number. The shared timeline check verifies
    # the presentation timestamps separately, including every join.
    listing = work/'reference.ffconcat'
    pictures(listing, sources, cuts)
    stats = subprocess.check_output([
        *FFMPEG, '-threads', '2', '-i', path, '-threads', '2', '-f', 'concat',
        '-safe', '0', '-i', listing, '-filter_complex_threads', '2', '-filter_complex',
        '[0:v]settb=1/30,setpts=N[a];[1:v]'+scale+',settb=1/30,setpts=N[b];'
        '[a][b]ssim=stats_file=-:shortest=1', '-an', '-f', 'null', '-',
    ], text=True)
    scores = [float(s) for s in re.findall(r'All:([0-9.]+)', stats)]
    if len(scores) != sum(c['frames'] for c in cuts):
        raise ValueError('Expected a comparison for every picture')
    by_chapter = {}
    for c in cuts:
        start = c['start']
        clip = scores[start:start+c['frames']]
        low = min(clip)
        if low < .90 or mean(clip) < .97:
            raise ValueError(f"Check {c['id']} at frame {clip.index(low)} in {path}")
        by_chapter[c['id']] = dict(mean=round(mean(clip), 6), minimum=low, frame=clip.index(low))
    return by_chapter


def make(root, directory, slug, items, verify=False, aspect='landscape'):
    width, height = SIZES[aspect]
    scale = f'scale={width}:{height}:flags=lanczos,format=yuv420p'
    size = (width * 3 // 2, height * 3 // 2)
    sources = []
    for item in items:
        entry = item['media'].get(aspect)
        if not entry or (entry['width'], entry['height']) != size:
            raise ValueError('Missing '+aspect+' HD master for ' + item['key'])
        src = root/entry['file']
        if sha(src) != entry['sha']:
            raise ValueError('Stale master for ' + item['key'])
        sources.append(src)
    silent = slug == 'studio'
    title = 'June & Felix · ' + (STUDIO if silent else TITLES[slug])
    cuts = list(chapters(items))
    suffix = '-portrait' if aspect == 'portrait' else ''
    dest = directory/(slug+suffix+'.mp4')
    print('Checking' if verify else 'Making', title, aspect, flush=True)
    with tempfile.TemporaryDirectory(dir=directory) as tmp:
        work = Path(tmp)
        encoding = ['-filter_threads', '2', '-vf', scale, *ENCODING]
        if silent:
            # The split screen pairs a full body with a close portrait.
            encoding[encoding.index('-crf')+1] = '18'
        else:
            encoding.extend(['-b:a', '128k'])
        path = dest if verify else assemble(work, title, sources, items, cuts, encoding=encoding, silent=silent)
        n = check_timeline(path, items, cuts, width, height, silent=silent)
        sound = {} if silent else compare_audio(path, sources, cuts)
        match = compare_video(work, path, sources, cuts, scale)
        if not verify:
            report = dict(title=title, aspect=aspect, frames=n, chapters=cuts, chapter_snr_db=sound, ssim=match,
                          mp4_sha256=sha(path), bytes=path.stat().st_size,
                          source_sha256=[m['media'][aspect]['sha'] for m in items])
            path.replace(dest)
            record(dest.with_suffix('.json'), report)
    print(f"{dest}  {n} frames, {len(cuts)} chapters, {dest.stat().st_size/1048576:.1f} MiB, "
          f"lowest chapter mean SSIM {min(k['mean'] for k in match.values()):.4f}", flush=True)


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, default=CACHE, help='Screening folder')
    p.add_argument('--directory', type=Path, help='Defaults to review/ in the screening folder')
    p.add_argument('--part', choices=(*TITLES, 'studio'), help='Defaults to the three dialogue reels')
    p.add_argument('--aspect', choices=(*SIZES, 'both'), default='landscape')
    p.add_argument('--verify', action='store_true', help='Check existing copies without changing them')
    args = p.parse_args()
    root = args.output.resolve()
    directory = args.directory.resolve() if args.directory else root/'review'
    if not args.verify:
        directory.mkdir(parents=True, exist_ok=True)
    groups = {'studio': studies(root)} if args.part == 'studio' else sequences(root)
    for slug, items in groups.items():
        if not args.part or args.part == slug:
            for aspect in SIZES if args.aspect == 'both' else (args.aspect,):
                make(root, directory, slug, items, args.verify, aspect)


if __name__ == '__main__':
    run()
