"""Make a static phone screener from a checked screening folder. No network or deployment."""
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from movies import CACHE, ORIENTATIONS, ROOT, SEND_OFF, catalogue, dialogue, sha
from reels import LANGUAGES
from streams import ENCODER, master, members, revision

MAX_BYTES = 24 * 1024**2
FF = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-threads', '2']


def read(path):
    return json.loads(path.read_bytes())


def place(source, target, expected=None):
    if source.is_symlink() or not source.is_file() or target.exists():
        raise ValueError(f'Unexpected source or destination for {target}')
    if not 0 < source.stat().st_size < MAX_BYTES:
        raise ValueError(f'Check size of {source}')
    target.parent.mkdir(exist_ok=True, parents=True)
    if sys.platform == 'darwin':
        # Clone on APFS to avoid duplicating gigabytes of video.
        subprocess.run(['/bin/cp', '-c', source, target], check=True, timeout=45)
    else:
        shutil.copyfile(source, target)
    if expected and (expected['bytes'] != target.stat().st_size or sha(target) != expected['sha256']):
        raise ValueError(f'Changed film asset {source}')


def still(source, frame, dest, width):
    scale = f'scale={width}:-2:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc'
    dest.parent.mkdir(exist_ok=True, parents=True)
    subprocess.run([*FF, '-ss', str(frame/30), '-i', source, '-map', '0:v:0', '-frames:v', '1',
                    '-filter_threads', '1', '-vf', scale + ',format=yuvj444p', '-q:v', '2',
                    '-threads', '1', '-update', '1', dest], check=True, timeout=90)
    if not dest.is_file() or dest.stat().st_size < 256:
        raise ValueError(f'Missing image for {source}')


def book(root, folder, item):
    key = item['id']
    name = 'book-' + key
    n = item['frames']
    tracks = {}
    photos = {}
    base = None
    cue = dialogue(name)
    for view in ORIENTATIONS:
        source, info = master(root, name, view)
        rev = revision(info)
        relative = f'{name}/{rev}'
        if base and base != relative:
            raise ValueError('Mismatched cameras for ' + name)
        base = relative
        proof = read(root/'checks/adaptive'/view/(name + '.json'))
        if (info['orientation'] != view or proof['orientation'] != view or proof['scene'] != name
                or rev != proof['revision'] or n != proof['frames'] or n != info['frames']
                or any(info.get(k) != v for k, v in cue.items()) or sha(source) != info['mp4_sha256']
                or proof['master_sha256'] != info['mp4_sha256'] or proof['encoder_sha256'] != sha(ENCODER)
                or proof['headers_sha256'] != sha(root/'adaptive/_headers')
                or set(proof['files']) != set(members(n))):
            raise ValueError(f'Refresh {name} {view} and its streaming copies')
        if key != '00':
            for file, expected in proof['files'].items():
                path = Path(relative)/view/file
                place(root/'adaptive'/path, folder/path, expected)

        # An excerpt can be previewed before the large collection is rebuilt.
        # Use the chosen poster frame but take it from the checked new print.
        poster = item['media'][view]['poster']
        match = re.fullmatch(r'posters/book-[0-9a-z~-]+-(landscape|portrait)-[0-9a-f]{8}-(\d+)\.jpg', poster)
        if not match or match[1] != view or int(match[2]) >= n:
            raise ValueError('Refresh programme for ' + name)
        where = int(match[2])
        photos[view] = f'covers/{name}-{rev}-{view}.jpg'
        still(source, where, folder/photos[view], 720 if view == 'portrait' else 1280)
        if view == 'landscape':
            thumb = f'covers/{name}-{rev}-small.jpg'
            still(source, where, folder/thumb, 240)
        if key == '00':
            place(source, folder/f'open-{rev}-{view}.mp4', dict(bytes=info['bytes'], sha256=info['mp4_sha256']))

    for code, _, _ in LANGUAGES:
        if item.get('cues', {}).get(code):
            path = f'captions/{name}.{code}.vtt'
            if not (root/path).read_bytes().startswith(b'WEBVTT'):
                raise ValueError('Check ' + path)
            place(root/path, folder/path)
            tracks[code] = path
    return dict(id=key, name=item['title'], base=f'open-{rev}' if key == '00' else base,
                direct=key == '00', side=item.get('side', False), frames=n, pics=photos, thumb=thumb, tracks=tracks)


def offer(root, folder, version):
    base = 'offer-' + version
    pics = {}
    lengths = set()
    for view in ORIENTATIONS:
        src = root/view/'book-01.mp4'
        path = folder/f'{base}-{view}.mp4'
        subprocess.run([*FF, '-ss', '4', '-i', src, '-t', '19.5', '-map', '0:v:0', '-map', '0:a:0',
                        '-map_chapters', '-1', '-c', 'copy', '-movflags', '+faststart', path],
                       check=True, timeout=90)
        duration = subprocess.check_output([
            'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration',
            '-of', 'csv=p=0', path], timeout=30)
        lengths.add(round(float(duration)*30))
        pics[view] = f'{base}-{view}.jpg'
        still(path, 187, folder/pics[view], 720 if view == 'portrait' else 1280)
    if len(lengths) != 1 or not 585 <= min(lengths) <= 588:
        raise ValueError('Check the edit of the Prologue excerpt')
    return dict(id='offer', name='The offer letter', base=base, direct=True, frames=lengths.pop(),
                pics=pics, thumb=pics['landscape'], detail='Felix reads the printed side. Watch the reverse angle.')


def study(root, folder, key, title, digest, frames):
    src = root/'review'/(key + '.mp4')
    if sha(src) != digest:
        raise ValueError('Check the comparison film ' + key)
    # Rewrap without recompressing close-ups or changing the recorded performance.
    base = key + '-' + digest[:12]
    target = folder/base
    target.mkdir()
    subprocess.run([*FF, '-i', src, '-map', '0:v:0', '-map', '0:a:0', '-map_chapters', '-1',
                    '-c', 'copy', '-f', 'hls', '-hls_time', '3', '-hls_segment_type', 'fmp4',
                    '-hls_playlist_type', 'vod', '-hls_flags', 'independent_segments',
                    '-hls_segment_filename', 'part-%03d.m4s', 'index.m3u8'],
                   cwd=target, timeout=180, check=True)
    tracks = {}
    for code, iso, _ in LANGUAGES:
        path = base + '/' + code + '.vtt'
        subprocess.run([*FF, '-i', src, '-map', '0:s:m:language:' + iso, '-c:s', 'webvtt',
                        folder/path], check=True, timeout=45)
        if '-->' not in (folder/path).read_text():
            raise ValueError('Missing ' + code + ' captions in ' + key)
        tracks[code] = path
    poster = base + '/cover.jpg'
    still(src, min(frames-1, 318), folder/poster, 1280)
    return dict(id=key, name=title, base=base, frames=frames, fixed=True, single=True,
                pics=dict(landscape=poster), thumb=poster, tracks=tracks,
                detail='Earlier cut on the left, revised on the right. Turn your phone sideways for a closer look.')


def render(folder, films, studies):
    data = json.dumps(dict(films=films, studies=studies), ensure_ascii=False, separators=(',', ':'))
    page = (HERE/'index.html').read_text()
    page = page.replace('__PLAYER__', (HERE/'app.js').read_text())
    page = page.replace('__CATALOGUE__', data.replace('<', r'\u003c'))
    (folder/'index.html').write_text(page)
    for asset in folder.rglob('*'):
        if asset.is_symlink() or asset.name.startswith('.') or asset.name in ('_worker.js', 'functions'):
            raise ValueError('Unexpected path ' + str(asset))
        if asset.is_file() and not 0 < asset.stat().st_size < MAX_BYTES:
            raise ValueError('Check asset size ' + str(asset))


def build(root, folder, selected):
    show = read(root/'programme.json')
    items = [*show['items'], show['curtain']]
    if ['book-' + f['id'] for f in items] != [*catalogue(), SEND_OFF]:
        raise ValueError('Check the running order and the curtain call')
    known = {f['id'] for f in items}
    if selected and (len(selected) != len(set(selected)) or not set(selected) <= known):
        raise ValueError('Select unique film IDs from the programme')

    place(ROOT/'node_modules/hls.js/dist/hls.light.min.js', folder/'hls.light.min.js')
    place(ROOT/'node_modules/hls.js/LICENSE', folder/'hls-license.txt')
    headers = (root/'adaptive/_headers').read_text().replace(
        '/*\n', '/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n  Referrer-Policy: no-referrer\n', 1)
    (folder/'_headers').write_text(headers + '\n/\n  Cache-Control: no-store\n/index.html\n'
                                    '  Cache-Control: no-store\n/*.vtt\n  Content-Type: text/vtt; charset=utf-8\n')
    films = []
    for item in items:
        if not selected or item['id'] in selected:
            films.append(book(root, folder, item))
            print('Checked both cameras', item['id'], flush=True)
    studies = []
    ids = {f['id'] for f in films}
    if {'01', '02', '04', '05'} <= ids and (root/'checks/dialogue.json').exists():
        proof = read(root/'checks/dialogue.json')
        studies.append(study(root, folder, 'dialogue', 'Dialogue comparison', proof['output'], proof['frames']))
    if '01' in ids:
        prologue = next(f for f in films if f['id'] == '01')
        studies.append(offer(root, folder, Path(prologue['base']).name))
    if {'00', '01', '17', '19', '20'} <= ids and (root/'checks/comparison.json').exists():
        proof = read(root/'checks/comparison.json')
        studies.append(study(root, folder, 'performance', 'Hands and expressions',
                             proof['files']['portable']['sha256'], proof['frames']))
    render(folder, films, studies)
    print('Prepared', len(films), 'films and', len(studies), 'studies')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=CACHE, help='Local screening folder')
    parser.add_argument('--only', nargs='+', help='Optional list of checked scene IDs')
    parser.add_argument('destination', type=Path, help='New static folder outside the screening folder')
    args = parser.parse_args()
    root = args.output.resolve()
    dest = args.destination.absolute()
    if dest.exists() or dest.is_symlink() or dest.resolve().is_relative_to(root):
        parser.error('Choose an unused directory outside the screening folder')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        site = Path(temp)/'site'
        site.mkdir()
        build(root, site, args.only)
        site.rename(dest)
