"""Assemble local watch-throughs of the interludes and optional conversations.

Video slices are copied. Decode each AAC at its own priming boundary, then
encode the assembled audio once. Keep the original, bit-identical dialogue
in the individual masters. No soundtrack or song inputs.
"""

import argparse
from array import array
import hashlib
import json
from math import log10
from pathlib import Path
import subprocess
import tempfile
from fractions import Fraction

from movies import CACHE, ORIENTATIONS, catalogue, record, sha

FFMPEG = ('ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-xerror')
FFPROBE = ('ffprobe', '-v', 'error', '-of', 'json')
LANGUAGES = (('en', 'eng', 'English'), ('ja', 'jpn', '日本語'), ('zh-Hans', 'zho', '简体中文'))
FPS = 30
SAMPLES = 44100 // FPS


def vcl_hash(paths):
    """Hash the actual coded pictures, excluding repeat parameter sets at joins."""
    digest = hashlib.sha256()
    for path in paths:
        args = [*FFMPEG, '-i', path, '-map', '0:v:0', '-c:v', 'copy', '-bsf:v',
                'h264_mp4toannexb,filter_units=pass_types=1-5', '-f', 'h264', '-']
        with subprocess.Popen(args, stdout=subprocess.PIPE) as reader:
            for block in iter(lambda: reader.stdout.read(1024 * 1024), b''):
                digest.update(block)
            if reader.wait():
                raise RuntimeError(f'Cannot read H.264 pictures from {path}')
    return digest.hexdigest()


def mono(path):
    return array('h',subprocess.check_output([
        *FFMPEG, '-protocol_whitelist', 'file', '-i', path, '-map', '0:a:0',
        '-ac', '1', '-ar', '44100', '-f', 's16le', '-'
    ]))


def sound_score(src, original, copied):
    if not original or len(original) != len(copied):
        raise ValueError(f'Incomplete dialogue at {src}')
    power = sum(x*x for x in original)
    error = sum((x-y)**2 for x, y in zip(original, copied, strict=True))
    if power < len(original):
        if error > 4 * len(original):
            raise ValueError(f'Noise added to silent chapter {src}')
        return None
    snr = 10 * log10(power/max(1, error))
    if snr < 17:
        raise ValueError(f'Sound differs from the master at {src} ({snr:.2f} dB)')
    return round(snr, 2)


def compare_audio(path, sources, cuts):
    """Sample the decoded waveforms on both sides of every chapter boundary.

    The assembled track undergoes one AAC encode. A trim error of even
    one video frame will destroy the sample-aligned correlation.
    """
    full = mono(path)
    values = {}
    for src, cut in zip(sources, cuts, strict=True):
        n, start = cut['frames'] * SAMPLES, cut['start'] * SAMPLES
        if start+n > len(full):
            raise ValueError(f'Incomplete audio on {path}')
        original = mono(src)[:n:29]
        copied = full[start:start+n:29][:len(original)]
        values[cut['id']] = sound_score(src, original, copied)
    return values


def code(t):
    val = round(t * 1000)
    return f'{val//3600000:02d}:{val//60000%60:02d}:{val//1000%60:02d}.{val%1000:03d}'


def caption(cue, start):
    a, b, text = cue
    escaped = text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    return f'{code(a+start)} --> {code(b+start)}\n{escaped}\n\n'


def meta(s):
    return ''.join('\\'+c if c in '\\=;#\n' else c for c in s)


def chapter(m, offset):
    return dict(id=m['id'], title=m["number"] + ' · ' + m['title'], start=offset, frames=m['frames'])


def chapters(items):
    frame = 0
    for item in items:
        yield chapter(item, frame)
        frame += item['frames']


def pictures(path, sources, cuts):
    with path.open('w') as listing:
        listing.write('ffconcat version 1.0\n')
        for src, cut in zip(sources, cuts, strict=True):
            # ffconcat escapes single quotes by closing and reopening the quote.
            quoted = str(src).replace("'", "'\\''")
            listing.write(f"file '{quoted}'\nduration {cut['frames']/FPS:.9f}\n")


def assemble(work, title, sources, items, cuts, *, encoding=None, silent=False):
    # Sub-frame rounding matters here. An AAC file can end several
    # milliseconds before the end of its last displayed frame.
    concat, pcm = work/'pictures.ffconcat', work/'dialogue.raw'
    tags = work/'chapters.ffmeta'
    subtitles = {lang: 'WEBVTT\n\n' for lang, _, _ in LANGUAGES}
    pictures(concat, sources, cuts)
    with tags.open('w') as meta_file:
        meta_file.write(';FFMETADATA1\ntitle=' + meta(title) + '\n')
        for cut in cuts:
            n, f = cut['frames'], cut['start']
            meta_file.write(f'[CHAPTER]\nTIMEBASE=1/{FPS}\nSTART={f}\nEND={f+n}\n'
                            f'title={meta(cut["title"])}\n')
    target = work/'print.mp4'
    if silent:
        subprocess.run([
            *FFMPEG, '-threads', '2', '-f', 'concat', '-safe', '0', '-i', concat,
            '-f', 'ffmetadata', '-i', tags, '-map', '0:v:0', '-map_metadata', '1',
            '-map_chapters', '1', '-an', *encoding, '-movflags', '+faststart',
            '-movie_timescale', '90000', '-video_track_timescale', '90000', target,
        ], check=True)
        return target
    with pcm.open('wb') as mix:
        for src, item, cut in zip(sources, items, cuts, strict=True):
            n, f = cut['frames'], cut['start']
            for lang in subtitles:
                subtitles[lang] += ''.join(caption(c, f/FPS) for c in item['cues'][lang])
            samples = n * SAMPLES
            subprocess.run([
                *FFMPEG, '-i', src, '-map', '0:a:0', '-af',
                f'aresample=44100,apad=whole_len={samples},atrim=end_sample={samples}',
                '-ac', '2', '-ar', '44100', '-f', 'f32le', '-',
            ], stdout=mix, check=True)
            if mix.tell() != (f+n) * SAMPLES * 8:
                raise ValueError(f'Audio sample count changed at {src}')
    inputs = ['-f', 'concat', '-safe', '0', '-i', concat,
              '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', pcm,
              '-f', 'ffmetadata', '-i', tags]
    maps = ['-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '2', '-map_chapters', '2']
    for i, (lang, iso, label) in enumerate(LANGUAGES):
        vtt = work/(lang+'.vtt')
        vtt.write_text(subtitles[lang])
        inputs.extend(['-f', 'webvtt', '-i', vtt])
        maps.extend(['-map', f'{3+i}:s:0', f'-metadata:s:s:{i}', 'language='+iso,
                     f'-metadata:s:s:{i}', 'handler_name='+label, f'-disposition:s:{i}', '0'])
    if encoding is None:
        encoding = ['-c:v', 'copy', '-b:a', '256k']
    subprocess.run([
        # ffconcat reports the discarded AAC priming sample as its
        # start time. Keep the camera's own zero and the VTT times.
        *FFMPEG, '-copyts', *inputs, *maps,
        *encoding, '-c:a', 'aac', '-metadata:s:a:0', 'language=eng',
        '-c:s', 'mov_text', '-movflags', '+faststart', '-movie_timescale', '90000',
        '-video_track_timescale', '90000', '-y', target
    ], check=True)
    return target


def probe(path, *args):
    return json.loads(subprocess.check_output([*FFPROBE, *args, path]))


def check_timeline(path, items, cuts, width, height, *, silent=False):
    info = probe(path, '-show_streams', '-show_chapters')
    n = sum(m['frames'] for m in items)
    video, = (s for s in info['streams'] if s['codec_type'] == 'video')
    voices = [s for s in info['streams'] if s['codec_type'] == 'audio']
    if (video['codec_name'], video['width'], video['height'], int(video['nb_frames'])) != (
            'h264', width, height, n):
        raise ValueError(f'Bad image format or frame count in {path}')
    if any(video.get(k) != 'bt709' for k in ('color_space','color_transfer','color_primaries')):
        raise ValueError(f'BT.709 tags missing from {path}')
    if silent:
        if voices:
            raise ValueError(f'Unexpected soundtrack in {path}')
    else:
        audio, = voices
        if audio['codec_name'] != 'aac' or audio['sample_rate'] != '44100' or audio['channels'] != 2:
            raise ValueError(f'Bad sound format in {path}')
    for stream in (video, *voices):
        if abs(float(stream['start_time'])) > .0001 or abs(float(stream['duration']) - n/FPS) > .001:
            raise ValueError(f'Invalid {stream["codec_name"]} timing at {path}: '
                             f'{stream["start_time"]}, {stream["duration"]} expected {n/FPS:.5f}')
    for chapter, ref in zip(info['chapters'], cuts, strict=True):
        if (chapter['tags']['title'] != ref['title']
                or abs(float(chapter['start_time']) - ref['start']/FPS) > .001
                or abs(float(chapter['end_time']) - (ref['start']+ref['frames'])/FPS) > .001):
            raise ValueError(f'Chapter boundary changed at {ref} ({chapter})')
    # PTS checks also catch a one-frame drift brought on by AAC priming.
    packets = probe(path, '-select_streams', 'v:0', '-show_packets',
                    '-show_entries', 'packet=pts,flags')['packets']
    unit = Fraction(video['time_base']) * FPS
    keyframes = set()
    for index, p in enumerate(sorted(packets, key=lambda p: p['pts'])):
        if p['pts'] * unit != index:
            raise ValueError(f'Presentation time shifted at frame {index} in {path}')
        if 'K' in p['flags']:
            keyframes.add(index)
    if len(packets) != n or any(c['start'] not in keyframes for c in cuts):
        raise ValueError(f'Missing key picture in {path}')
    tracks = [s for s in info['streams'] if s['codec_type'] == 'subtitle']
    for track, (lang, iso, _) in zip(tracks, () if silent else LANGUAGES, strict=True):
        if track['codec_name'] != 'mov_text' or track['tags']['language'] != iso:
            raise ValueError(f'Bad {lang} subtitle stream on {path}')
        expected = [(cut['start']/FPS + a, b-a) for m, cut in zip(items, cuts)
                    for a,b,_ in m['cues'][lang]]
        cues = probe(path, '-select_streams', str(track['index']), '-show_packets',
                     '-show_entries', 'packet=pts_time,duration_time,size')['packets']
        active = [c for c in cues if int(c['size']) > 2]
        for (a, length), c in zip(expected, active, strict=True):
            if abs(float(c['pts_time']) - a) > .0011 or abs(float(c['duration_time']) - length) > .0011:
                raise ValueError(f'{lang} caption shifted at {a}s in {path}')
    return n


def verify(path, sources, items, cuts, media):
    n = check_timeline(path, items, cuts, media[0]['width'], media[0]['height'])
    reference = vcl_hash(sources)
    if reference != vcl_hash([path]):
        raise ValueError(f'Compressed video payload changed in {path}')
    sound = compare_audio(path, sources, cuts)
    return dict(frames=n, chapters=cuts, h264_sha256=reference, chapter_snr_db=sound,
                mp4_sha256=sha(path), bytes=path.stat().st_size)


def print_reel(root, items, side, aspect, verify_only, uhd=False):
    slug = 'questions' if side else 'interludes'
    title = 'June & Felix · ' + ('Side questions' if side else 'Interludes')
    name = f'{slug}-{aspect}'
    folder = (root/'uhd' if uhd else root)/'reels'
    path = folder/(name+'.mp4')
    media = [m['media'][aspect] for m in items]
    if uhd:
        media = [m['uhd'] for m in media]
        size = (3840, 2160) if aspect == 'landscape' else (2160, 3840)
        if any((m['width'], m['height']) != size for m in media):
            raise ValueError(f'Expected a 4K print for each chapter of {name}')
    sources = [root/m['file'] for m in media]
    for m, src in zip(media, sources, strict=True):
        if m['width'] != media[0]['width'] or m['height'] != media[0]['height']:
            raise ValueError(f'Incompatible image dimensions for {src}')
        if m['sha'] != sha(src):
            raise ValueError(f'Stale catalogue entry for {src}')
    cuts = list(chapters(items))
    if not verify_only:
        folder.mkdir(parents=True, exist_ok=True)
    relative = path.relative_to(root).as_posix()
    print(('Verifying ' if verify_only else 'Making ') + relative, flush=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        movie = path if verify_only else assemble(Path(tmp), title, sources, items, cuts)
        checks = verify(movie, sources, items, cuts, media)
        if not verify_only:
            movie.replace(path)
    result = dict(title=title, aspect=aspect, side=side, file=relative,
                  source_sha256=[m['sha'] for m in media], **checks)
    if not verify_only:
        record(path.with_suffix('.json'), result)
    elif result != json.loads(path.with_suffix('.json').read_text()):
        raise ValueError(f'Reel report differs from {path}')
    print(f'{path}: {checks["frames"]} frames, {len(cuts)} chapters, '
          f'{len(LANGUAGES)} subtitle tracks, unchanged H.264 pictures', flush=True)
    return result


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, default=CACHE)
    p.add_argument('--aspect', choices=(*ORIENTATIONS,'both'), default='both')
    p.add_argument('--collection', choices=('interludes','questions','both'), default='both')
    p.add_argument('--with-uhd', action='store_true', help='Also assemble the native 4K pictures in uhd/reels')
    p.add_argument('--verify', action='store_true', help='Check existing reels without writing')
    args = p.parse_args()
    root = args.output.resolve()
    full = json.loads((root/'programme.json').read_text())['items']
    if [m['key'] for m in full] != catalogue():
        raise ValueError('Run programme.mts for the current release first')
    index = root/'reels'/'index.json'
    if not args.verify:
        index.parent.mkdir(parents=True, exist_ok=True)
    entries = json.loads(index.read_text()) if index.exists() else []
    for aspect in ORIENTATIONS if args.aspect == 'both' else (args.aspect,):
        for side in (False,True):
            if args.collection != 'both' and side != (args.collection == 'questions'):
                continue
            items = [m for m in full if m['side'] == side]
            missing = [m['key'] for m in items if aspect not in m['media']]
            if missing:
                raise ValueError(f'Missing {aspect}: {", ".join(missing)}. Run programme.mts after rendering.')
            if args.with_uhd:
                missing = [m['key'] for m in items if 'uhd' not in m['media'][aspect]]
                if missing:
                    raise ValueError(f'Missing 4K {aspect}: {", ".join(missing)}. Run programme.mts after rendering.')
            for uhd in ((False, True) if args.with_uhd else (False,)):
                entry = print_reel(root, items, side, aspect, args.verify, uhd)
                if args.verify:
                    if entry not in entries:
                        raise ValueError(f'Reel missing from index: {entry["file"]}')
                else:
                    entries = [r for r in entries if r['file'] != entry['file']] + [entry]
                    record(index, sorted(entries, key=lambda r: (r['side'], r['aspect'], r['file'])))


if __name__ == '__main__':
    run()
