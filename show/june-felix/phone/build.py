"""Make a static phone screener from a checked screening folder. No network or deployment."""
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from compact import MAX_BYTES, film_copy, study_copy
from movies import CACHE, ORIENTATIONS, ROOT, SEND_OFF, audio_hash, catalogue, dialogue, sha, streams
from reels import LANGUAGES
from streams import ENCODER, master, members, revision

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


def video_start(playlist):
    """First presentation timestamp, shared by all four verified quality levels."""
    raw = subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-read_intervals', '%+#1',
        '-show_packets', '-show_entries', 'packet=pts_time,flags', '-of', 'json', playlist
    ], timeout=40)
    packet = json.loads(raw)['packets'][0]
    first = float(packet['pts_time'])
    if 'K' not in packet['flags'] or not 0 <= first < .25:
        raise ValueError(f'Check the first picture in {playlist}')
    return first


def book(root, folder, item):
    key = item['id']
    name = 'book-' + key
    n = item['frames']
    tracks = {}
    photos = {}
    starts = {}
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
        for file, expected in proof['files'].items():
            path = Path(relative)/view/file
            place(root/'adaptive'/path, folder/path, expected)
        starts[view] = video_start(folder/relative/view/'v1080/index.m3u8')
        backup = f'play/{name}-{rev}'
        film_copy(folder/relative/view, folder/f'{backup}-{view}.mp4', info)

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
    return dict(id=key, name=item['title'], base=base, backup=backup,
                download=f'open-{rev}' if key == '00' else None,
                starts=starts, side=item.get('side', False), frames=n, pics=photos, thumb=thumb, tracks=tracks,
                phrases=item.get('cues', {}).get('en', []))


def offer(root, folder, version):
    base = 'offer-' + version + '-72'
    pics = {}
    playlists = {}
    starts = {}
    lengths = set()
    for view in ORIENTATIONS:
        src = root/view/'book-01.mp4'
        path = folder/f'{base}-{view}.mp4'
        # Start on the cut at frame 72. Stopping two decode frames early
        # excludes the next keyframe and its leading pictures. Give the
        # audio its own out point so the last word can finish.
        subprocess.run([*FF, '-ss', '2.4', '-t', '21.833333', '-i', src,
                        '-ss', '2.4', '-t', '21.9', '-i', src, '-map', '0:v:0', '-map', '1:a:0',
                        '-map_chapters', '-1', '-c', 'copy', '-movflags', '+faststart', path],
                       check=True, timeout=90)
        if video_start(path) != 0:
            raise ValueError('Start the offer excerpt on a keyframe')
        picture, audio = streams(path)
        if audio['codec_type'] != 'audio' or abs(float(audio['duration']) - 21.9) >= 1/30:
            raise ValueError('Check the offer soundtrack')
        lengths.add(int(picture['nb_frames']))
        # Some static hosts return the entire MP4 for a range request.
        # Keep the download but use independent fragments for frame seeks.
        playlists[view] = path.stem
        wrap(path, folder, path.stem, int(picture['nb_frames']))
        starts[view] = video_start(folder/path.stem/'index.m3u8')
        pics[view] = f'{base}-{view}.jpg'
        still(path, 235, folder/pics[view], 720 if view == 'portrait' else 1280)
    if lengths != {657}:
        raise ValueError('Check the edit of the Prologue excerpt')
    return dict(id='offer', name='The offer letter', download=base, playlists=playlists, starts=starts,
                frames=lengths.pop(),
                pics=pics, thumb=pics['landscape'], detail='Felix reads the printed side. Watch the reverse angle.')


def portrait_layout(style):
    """Read two columns as two rows. Use the same crop and timing for both takes."""
    mouth = style == 'dialogue'
    filters = ['[0:v:0]split[left][right]']
    for i, source in enumerate(('left', 'right')):
        # The wide master has a single scene name at the middle of the
        # heading. Keep each take's own label with a small clean margin.
        branches = '3' if mouth else '2'
        streams = f'[label{i}][face{i}]' + (f'[detail{i}]' if mouth else '')
        filters.append(f'[{source}]crop=936:ih:{12 + i*960}:0,split={branches}{streams}')
        color = '0x161515' if mouth else '0x141417'
        top = 6 if mouth else 730
        filters.append(f'[label{i}]crop=380:70:278:{top},pad=936:70:278:0:color={color}[title{i}]')
        if mouth:
            filters += [
                f'[face{i}]crop=936:538:0:112,pad=936:540:0:0:color=0x151415[acting{i}]',
                f'[detail{i}]crop=936:222:0:770[lips{i}]',
                f'[title{i}][acting{i}][lips{i}]vstack=inputs=3[take{i}]'
            ]
        else:
            filters += [
                f'[face{i}]crop=936:720:0:0[acting{i}]',
                f'[title{i}][acting{i}]vstack,pad=936:832:0:20:color=0x141417[take{i}]'
            ]
    filters.append('[take0][take1]vstack,setsar=1,format=yuv420p[aligned]')
    return ';'.join(filters)


def stack(src, target, key, frames):
    if key not in ('dialogue', 'performance'):
        raise ValueError('Unknown comparison layout')

    def check(path, w, h):
        picture, = [s for s in streams(path) if s['codec_type'] == 'video']
        if ((picture['width'], picture['height'], int(picture['nb_frames'])) != (w, h, frames)
                or picture['avg_frame_rate'] != '30/1' or picture['color_space'] != 'bt709'):
            raise ValueError(f'Unexpected comparison layout in {path}')

    check(src, 1920, 1080 if key == 'dialogue' else 810)
    subprocess.run([*FF, '-i', src, '-filter_complex_threads', '1', '-filter_complex', portrait_layout(key),
                    '-map', '[aligned]', '-map', '0:a:0', '-map_chapters', '-1',
                    '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-threads', '3', '-g', '60',
                    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                    '-c:a', 'copy', '-movie_timescale', '90000', '-video_track_timescale', '90000', target],
                   check=True, timeout=900)
    check(target, 936, 1664)
    if audio_hash(src) != audio_hash(target):
        raise ValueError('Audio changed while arranging panels')


def wrap(src, folder, base, frames):
    target = folder/base
    target.mkdir()
    subprocess.run([*FF, '-i', src, '-map', '0:v:0', '-map', '0:a:0', '-map_chapters', '-1',
                    '-c', 'copy', '-f', 'hls', '-hls_time', '3', '-hls_segment_type', 'fmp4',
                    '-hls_playlist_type', 'vod', '-hls_flags', 'independent_segments',
                    '-hls_segment_filename', 'part-%03d.m4s', 'index.m3u8'],
                   cwd=target, timeout=180, check=True)
    playlist = (target/'index.m3u8').read_text()
    duration = sum(float(s) for s in re.findall(r'#EXTINF:([\d.]+)', playlist))
    if round(duration*30) != frames or '#EXT-X-ENDLIST' not in playlist:
        raise ValueError(f'Incomplete study in {base}')


def study_moments(key, proof):
    # Use the cut list, including later scenes when the reel is extended.
    # Advance past a cut by half a frame to avoid landing on its outgoing shot.
    speech = {'01': 'Felix', '02': 'June', '04': '“Something”', '05': '“Experiment”',
              '07': '“Coping”', '10': '“Problem”', '13': '“You missed”', '19': '“Hands up”'}
    gestures = {'The hand': 'The grip', 'The offer': 'The offer', 'The spoon': 'The spoon',
                'The kettle': 'The kettle', 'Counting': '“I’m counting her”', 'The reply': 'Rubbing his eye',
                'Even if I say no': '“Even if I say no”', 'Showing June': 'Showing June',
                'Putting it down': 'Putting it down', 'The lever': 'Opening the door',
                'Goodbye': 'Goodbye'}
    result = []
    cursor = 0
    for chapter in proof['chapters']:
        if chapter['start'] != cursor or chapter['frames'] <= 0:
            raise ValueError('Discontinuous comparison chapters in ' + key)
        label = (speech.get(chapter['id']) if key == 'dialogue' else
                 gestures.get(chapter['title'].rsplit(' • ', 1)[-1]))
        if label:
            result.append([((cursor + .5) / 30 if cursor else 0), label])
        cursor += chapter['frames']
    if not result or result[0][0] != 0:
        raise ValueError('Missing opening comparison chapter in ' + key)
    if cursor != proof['frames']:
        raise ValueError('Incorrect comparison duration in ' + key)
    return result


def study(root, folder, key, title, digest, proof):
    frames = proof['frames']
    moments = study_moments(key, proof)
    src = root/'review'/(key + '.mp4')
    if sha(src) != digest:
        raise ValueError('Check the comparison film ' + key)
    # Use the original wide picture. On a phone in portrait, stack the
    # two takes in one stream so the player can never drift out of sync.
    base = key + '-' + digest[:12]
    wrap(src, folder, base, frames)
    study_copy(src, folder/f'{base}-landscape.mp4', frames)
    landscape = base + '/cover.jpg'
    still(src, min(frames-1, 318), folder/landscape, 1280)
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        tall = Path(temp)/'study.mp4'
        stack(src, tall, key, frames)
        vertical = key + '-' + sha(tall)[:12]
        wrap(tall, folder, vertical, frames)
        study_copy(tall, folder/f'{base}-portrait.mp4', frames)
        portrait = vertical + '/cover.jpg'
        still(tall, min(frames-1, 318), folder/portrait, 720)
    tracks = {}
    for code, iso, _ in LANGUAGES:
        path = base + '/' + code + '.vtt'
        subprocess.run([*FF, '-i', src, '-map', '0:s:m:language:' + iso, '-c:s', 'webvtt',
                        folder/path], check=True, timeout=45)
        data = (folder/path).read_text()
        if '-->' not in data:
            raise ValueError('Missing ' + code + ' captions in ' + key)
        # Leave the revised mouth unobstructed in both layouts.
        (folder/path).write_text(re.sub(r'(-->.{1,24})\n', r'\1 line:9%\n', data))
        tracks[code] = path
    chapters = [[c['start']/30, (c['start'] + c['frames'])/30, c['title']] for c in proof['chapters']]
    return dict(id=key, name=title, comparison=True, backup=base, moments=moments, frames=frames, phrases=chapters,
                playlists=dict(landscape=base, portrait=vertical),
                starts=dict(landscape=video_start(folder/base/'index.m3u8'),
                            portrait=video_start(folder/vertical/'index.m3u8')),
                pics=dict(landscape=landscape, portrait=portrait), thumb=landscape, tracks=tracks)


def render(folder, films, studies):
    data = json.dumps(dict(films=films, studies=studies, published=time.time_ns()//1_000_000),
                      ensure_ascii=False, separators=(',', ':'))
    (folder/'room.json').write_text(data)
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

    for icon in ('favicon.ico', 'apple-touch-icon.png'):
        place(ROOT/'public'/icon, folder/icon)
    place(ROOT/'node_modules/hls.js/dist/hls.light.min.js', folder/'hls.light.min.js')
    place(ROOT/'node_modules/hls.js/LICENSE', folder/'hls-license.txt')
    headers = (root/'adaptive/_headers').read_text().replace(
        '/*\n', '/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n  Referrer-Policy: no-referrer\n', 1)
    (folder/'_headers').write_text(headers + '\n/room.json\n  Cache-Control: no-store\n'
                                    '/\n  Cache-Control: no-store\n/index.html\n'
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
        if {c['id'] for c in proof['chapters']} <= ids:
            studies.append(study(root, folder, 'dialogue', 'Dialogue comparison', proof['output'], proof))
    if '01' in ids:
        prologue = next(f for f in films if f['id'] == '01')
        studies.append(offer(root, folder, Path(prologue['base']).name))
    if {'00', '01', '17', '19', '20'} <= ids and (root/'checks/comparison.json').exists():
        proof = read(root/'checks/comparison.json')
        if {c['film'] for c in proof['compared']} <= ids:
            studies.append(study(root, folder, 'performance', 'Hands and expressions',
                                 proof['files']['portable']['sha256'], proof))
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
