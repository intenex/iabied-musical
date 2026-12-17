"""Prepare and check local HLS copies of the book films or the scored curtain call.

Use the site's existing encoder in an isolated directory. Nothing in
out/films-site, the release map, or the music catalogue is written here.
"""

import argparse
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

from movies import AUDIO, CACHE, ROOT, ORIENTATIONS, SEND_OFF, TIMING, dialogue, record, selected, sha, verify
from reels import mono, sound_score

ENCODER = ROOT/'render/hls.sh'
LEVELS = ((1920, 1080, 40), (1280, 720, 31), (854, 480, 31), (640, 360, 30))
GOP = 120
FPS = 30


def rendition(file, size, level, spec):
    """Read every decoded picture as well as its presentation time."""
    info = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-protocol_whitelist', 'file', '-threads', '2',
        '-count_frames', '-show_entries',
        'stream=index,codec_name,profile,width,height,level,nb_read_frames,time_base,avg_frame_rate,'
        'sample_rate,channels,color_space,color_transfer,color_primaries:packet=stream_index,pts,flags',
        '-of', 'json', file,
    ]))
    v, a = info['streams']
    n = spec['frames']
    profile = 'Main' if level == 30 else 'High'
    if ((v['width'], v['height']) != size or v['level'] != level or v['profile'] != profile or
            v['codec_name'] != 'h264' or int(v['nb_read_frames']) != n or v['avg_frame_rate'] != '30/1'
            or any(v[k] != 'bt709' for k in ('color_space', 'color_primaries', 'color_transfer'))):
        raise ValueError('Picture format or frame count changed at ' + str(file))
    if (a['codec_name'], a['sample_rate'], a['channels']) != ('aac', '44100', 2):
        raise ValueError('Unexpected audio format in ' + str(file))
    video = sorted((p['pts'], 'K' in p['flags']) for p in info['packets'] if p['stream_index'] == v['index'])
    audio = sorted(p['pts'] for p in info['packets'] if p['stream_index'] == a['index'])
    if len(video) != n or len(audio) != int(a['nb_read_frames']):
        raise ValueError('Packet and decoded frame counts differ at ' + str(file))
    unit = Fraction(v['time_base'])
    origin = video[0][0]
    for i, (pts, independent) in enumerate(video):
        if (pts-origin)*unit*FPS != i or independent != (i % GOP == 0):
            raise ValueError(f'Broken timeline or keyframe at {file}, frame {i}')
    # fMP4 keeps the encoder delay. AAC has 1,024 samples of preroll.
    if (Fraction(a['time_base']) != Fraction(1, 44100)
            or any(t-audio[0] != i*1024 for i, t in enumerate(audio))
            or abs((audio[0]+1024)/44100-origin*unit) > .002
            or abs((len(audio)-1)*1024/44100-spec['audio_seconds']) > .05):
        raise ValueError(f'Dialogue timing changed at {file}')
    return origin*unit, audio[0], len(audio)


def inspect(folder, spec, source):
    # Accept only local segment names in the exact layout from hls.sh.
    master = folder/'master.m3u8'
    lines = master.read_text().splitlines()
    groups = [(row, lines[i+1]) for i, row in enumerate(lines) if row.startswith('#EXT-X-STREAM-INF:')]
    if not lines or lines[0] != '#EXTM3U' or len(groups) != len(LEVELS):
        raise ValueError('Incomplete master at ' + str(folder))
    if ([r for r in lines if r and not r.startswith('#')] != [v for _, v in groups]
            or any('URI=' in r for r in lines)):
        raise ValueError('Unexpected playlist reference in ' + str(master))
    files = {master}
    waveform = mono(source)
    starts = set()
    for idx, ((row, variant), (w, h, level)) in enumerate(zip(groups, LEVELS, strict=True)):
        size = (w, h) if spec['orientation'] == 'landscape' else (h, w)
        if variant != f'v{h}/index.m3u8' or f'RESOLUTION={size[0]}x{size[1]},' not in row:
            raise ValueError('Unexpected resolution in ' + str(master))
        playlist = folder/variant
        content = playlist.read_text().splitlines()
        init = f'init_{idx}.mp4'
        tags = {'#EXTM3U', '#EXT-X-PLAYLIST-TYPE:VOD', '#EXT-X-INDEPENDENT-SEGMENTS',
                f'#EXT-X-MAP:URI="{init}"', '#EXT-X-ENDLIST'}
        if not tags.issubset(content) or any(
                row.startswith('#') and 'URI=' in row and row not in tags for row in content):
            raise ValueError('Unexpected playlist at ' + str(playlist))
        count = spec['frames']
        segments = [f'seg_{i//GOP:03d}.m4s' for i in range(0, count, GOP)]
        if segments != [r for r in content if r and not r.startswith('#')]:
            raise ValueError('Missing segment at ' + str(playlist))
        lengths = [float(r.split(':')[1].rstrip(',')) for r in content if r.startswith('#EXTINF:')]
        for i, t in zip(range(0, count, GOP), lengths, strict=True):
            if abs(t*FPS-min(GOP, count-i)) > .001:
                raise ValueError(f'Bad duration at {playlist}, frame {i}')
        files.update([playlist, playlist.parent/init, *(playlist.parent/s for s in segments)])
        starts.add(rendition(playlist, size, level, spec))
        # The MP4 edit list removes priming. Independently packaged fMP4
        # carries one AAC frame of preroll, also checked in the packet PTS.
        track = mono(playlist)
        sound_score(playlist, waveform[::29], track[1024:1024+len(waveform):29])
    if len(starts) != 1:
        raise ValueError('Quality changes would shift playback at ' + str(folder))
    if files != {p for p in folder.rglob('*') if p.is_file()}:
        raise ValueError('Unexpected or missing media in ' + str(folder))
    result = {}
    for f in sorted(files):
        size = f.stat().st_size
        if not 0 < size < 24*1024*1024 or f.is_symlink():
            raise ValueError('Unexpected file at ' + str(f))
        result[f.relative_to(folder).as_posix()] = dict(bytes=size, sha256=sha(f))
    return result


def revision(spec):
    # The two cameras share one revision. Keep timing, light, scene
    # assets, renderer, versions and audio in the key. The report for
    # each camera separately binds the master and every segment.
    omit = {'width', 'height', 'orientation', 'bytes', 'mp4_sha256', 'downsampled_from', 'render_seconds'}
    recipe = {k:v for k, v in spec.items() if k not in omit}
    recipe['encoder'] = sha(ENCODER)
    data = json.dumps(recipe, sort_keys=True).encode()
    return 'jf-' + hashlib.sha256(data).hexdigest()[:12]


def master(root, name, aspect):
    if name != SEND_OFF:
        spec = json.loads((root/'checks'/aspect/(name+'.json')).read_text())
        if spec.get('revision_source') == 'both-masters':
            # Both cameras must be finished before either can be packaged.
            # Old proofs used a recipe-only key. Preserve their lookup.
            pair = {v:json.loads((root/'checks'/v/(name+'.json')).read_text())
                    for v in ORIENTATIONS}
            if any(p.get('revision_source') != 'both-masters' or p['scene'] != name
                   or p['orientation'] != v or revision(p) != revision(spec)
                   for v,p in pair.items()):
                raise ValueError('Expected two matching HD masters for ' + name)
            spec['prints'] = {v:p['mp4_sha256'] for v,p in pair.items()}
        return root/aspect/(name+'.mp4'), spec

    # The renderer supplies a silent plate. Package only the verified remux
    # of those frames with the site's own curtain cue. Include both prints
    # in the shared revision, even if just one camera is being encoded.
    report = json.loads((root/'checks/curtain-preview.json').read_text())
    cue = dialogue(name)
    if (report['scene'] != name or report['audio'] != sha(AUDIO/(name+'.m4a'))
            or report['timing'] != sha(TIMING/(name+'.json')) or report['frames'] != cue['frames']
            or report['aac_sha256'] != cue['aac_sha256']):
        raise ValueError('Run curtain_preview.py against the current curtain call')
    pair = {v:report['files']['curtain-call/preview/'+v+'.mp4'] for v in ORIENTATIONS}
    item = pair[aspect]
    silent = json.loads((root/'checks/curtain-call'/aspect/(name+'.json')).read_text())
    if (item['camera'] != aspect or item['source'] != silent['mp4_sha256']
            or item['video_packets'] != cue['frames'] or silent['frames'] != cue['frames']):
        raise ValueError('Different curtain call pictures for ' + aspect)
    spec = {k:item[k] for k in ('width', 'height', 'audio_seconds', 'mp4_sha256')}
    spec.update(cue, orientation=aspect, timing=report['timing'],
                prints={v:p['mp4_sha256'] for v,p in pair.items()})
    return root/'curtain-call/preview'/(aspect+'.mp4'), spec


def package(root, name, aspect, check):
    source, spec = master(root, name, aspect)
    size = (1920, 1080) if aspect == 'landscape' else (1080, 1920)
    if (spec['orientation'] != aspect or (spec['width'], spec['height']) != size or
            any(spec.get(k) != v for k, v in dialogue(name).items()) or
            verify(source, spec)['mp4_sha256'] != spec['mp4_sha256']):
        raise ValueError('Expected a verified HD master at ' + str(source))
    rev = revision(spec)
    base = root/'adaptive'
    folder = base/name/rev/aspect
    output = root/'checks/adaptive'/aspect/(name+'.json')
    proof = dict(scene=name, orientation=aspect, revision=rev, frames=spec['frames'],
                 master_sha256=spec['mp4_sha256'], encoder_sha256=sha(ENCODER))
    if check or folder.exists():
        headers = base/'_headers'
        evidence = json.loads(output.read_text())
        if evidence != dict(proof, headers_sha256=sha(headers), files=inspect(folder, spec, source)):
            raise ValueError('HLS evidence differs at ' + str(folder))
    else:
        base.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=base) as staging:
            temp = Path(staging)
            target = temp/name/rev
            # hls.sh also writes _headers two levels above the target.
            # Give it the temp directory and only one camera at a time.
            pair = [source if orientation == aspect else '-' for orientation in ORIENTATIONS]
            subprocess.run(['bash', ENCODER, *pair, target], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
            files = inspect(target/aspect, spec, source)
            expected = (temp/'_headers').read_bytes()
            headers = base/'_headers'
            if not headers.exists():
                (temp/'_headers').replace(headers)
            if headers.read_bytes() != expected:
                raise ValueError('Check the local HLS headers before mixing encoder versions')
            evidence = dict(proof, headers_sha256=sha(headers), files=files)
            folder.parent.mkdir(parents=True, exist_ok=True)
            output.parent.mkdir(parents=True, exist_ok=True)
            (target/aspect).rename(folder)
            record(output, evidence)
    mb = sum(f['bytes'] for f in evidence['files'].values())/1048576
    print(f"{name} {aspect} {rev} · {spec['frames']} frames × 4 · {mb:.1f} MiB", flush=True)
    return rev


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('ids', nargs='*')
    p.add_argument('--output', type=Path, default=CACHE)
    p.add_argument('--aspect', choices=(*ORIENTATIONS, 'both'), default='both')
    p.add_argument('--verify', action='store_true', help='Read every variant without writing')
    p.add_argument('--curtain', action='store_true', help='Package the scored curtain call only')
    args = p.parse_args()
    aspects = ORIENTATIONS if args.aspect == 'both' else (args.aspect,)
    if args.curtain and args.ids:
        p.error('--curtain takes no scene IDs')
    for name in ([SEND_OFF] if args.curtain else selected(args.ids)):
        if not re.fullmatch(r'book-[0-9a-z~-]+', name):
            raise ValueError('Unexpected scene ID')
        revisions = {package(args.output.resolve(), name, view, args.verify) for view in aspects}
        if len(revisions) != 1:
            raise ValueError('Mismatched landscape and portrait versions for ' + name)


if __name__ == '__main__':
    run()
