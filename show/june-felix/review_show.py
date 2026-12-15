"""Use the films in a checkout with the musical's own dialogue and controls.

The chaptered files have a clean keyframe on the first frame of each
scene. Split only the video, then add the original, individual recording
with its own priming and tail. Nothing is rendered or transcoded.
"""
from argparse import ArgumentParser
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from curtain_preview import packets
from movies import (AUDIO, CACHE, HERE, ORIENTATIONS, SEND_OFF, TIMING,
                    catalogue, dialogue, record, sha, verify)
from reels import FFMPEG
from screeners import SIZES, TITLES

REVIEW = HERE / 'review'


def source_cuts(curtain):
    # Read the generated JSON payload without running any JavaScript.
    content = (REVIEW / 'chapters.js').read_text().split('const programme=', 1)[1]
    films = json.loads(content.strip().removesuffix(';'))['films']
    names = [*TITLES, *(['curtain'] if curtain else [])]
    group = ['book-' + c['id'] for name in names for c in films[name]['chapters']]
    if sorted(group) != sorted([*catalogue(), *([SEND_OFF] if curtain else [])]):
        raise ValueError('The checkout chapters do not cover this script')
    for name in names:
        cuts = films[name]['chapters']
        start = 0
        for c in cuts:
            if c['start'] != start or c['frames'] < 1:
                raise ValueError('Unexpected chapter boundary in ' + name)
            start += c['frames']
        for view in ORIENTATIONS:
            suffix = '-portrait' if view == 'portrait' else ''
            filename = name + suffix + '.mp4'
            if view == 'portrait' and view not in films[name]['files']:
                continue
            if films[name]['files'][view] != filename:
                raise ValueError('Unknown film for ' + name)
            yield (REVIEW / filename), view, cuts


def extract(source, audio, start, frames, dest):
    # Keeping these steps separate matters. Limiting the picture count
    # while muxing can also drop AAC packets after the last video DTS.
    raw = dest.with_name('picture.mp4')
    copy = ['-map_metadata', '-1', '-map_chapters', '-1', '-c', 'copy', '-movie_timescale', '44100']
    subprocess.run([*FFMPEG, '-y', '-ss', f'{start/30:.6f}', '-i', source,
                    '-map', '0:v:0', '-frames:v', str(frames), *copy, raw], check=True)
    subprocess.run([*FFMPEG, '-n', '-i', raw, '-i', audio, '-map', '0:v:0',
                    '-map', '1:a:0', *copy, '-movflags', '+faststart', dest], check=True)


def check_edit(picture, audio, spec, first, dest, deep):
    proof = verify(dest, spec, deep=deep)
    metadata, video = picture
    end = first + spec['frames']
    segment = video[first:end]
    if not segment or 'K' not in segment[0]['flags']:
        raise ValueError('Chapter must begin at a keyframe in ' + str(dest))
    offset = segment[0]['pts']
    a, b = map(int, metadata[0]['time_base'].split('/'))
    if offset * a * 30 != first * b:
        raise ValueError('Different timecode in ' + str(dest))
    expected = [dict(p, pts=p['pts'] - offset, dts=p['dts'] - offset) for p in segment]
    streams, actual = packets(dest, 'v')
    if streams[0]['time_base'] != metadata[0]['time_base'] or actual != expected:
        raise ValueError('Picture or timing changed at ' + str(dest))
    original, sound = packets(audio, 'a')
    streams, actual = packets(dest, 'a')
    if streams[0]['time_base'] != original[0]['time_base'] or actual != sound:
        raise ValueError('Audio or timing changed at ' + str(dest))
    return dict(proof, audio_packets=len(sound))


def prepare(root, curtain=False, read_only=False):
    root.mkdir(parents=True, exist_ok=True)
    results = {}
    with TemporaryDirectory(dir=root, prefix='.cut-') as folder:
        for source, view, cuts in source_cuts(curtain):
            picture = None
            edit = sha(source)
            w, h = SIZES[view]
            for cut in cuts:
                name = 'book-' + cut['id']
                audio = AUDIO / (name + '.m4a')
                target = root / view / (name + '.mp4')
                index = target.with_suffix('.json')
                prev = json.loads(index.read_text()) if index.is_file() else {}
                key = dict(scene=name, orientation=view, width=w, height=h,
                           frames=cut['frames'], start=cut['start'], edit=edit,
                           audio=sha(audio), script=sha(TIMING / (name + '.json')))
                same = prev and all(prev.get(k) == v for k, v in key.items())
                if target.exists() and (not prev or sha(target) != prev.get('mp4_sha256')):
                    raise ValueError('Unverified file ' + str(target))
                ready = same and target.is_file()
                if not ready and read_only:
                    raise ValueError('Missing or stale cut ' + str(target))
                if not ready or read_only:
                    if picture is None:
                        picture = packets(source, 'v')
                        if len(picture[1]) != sum(c['frames'] for c in cuts):
                            raise ValueError('Check the total length of ' + str(source))
                    spec = dict(dialogue(name), width=w, height=h)
                    if key['frames'] != spec['frames']:
                        raise ValueError('Different cut length for ' + name)
                    dest = target if ready else Path(folder) / target.name
                    if not ready:
                        extract(source, audio, cut['start'], cut['frames'], dest)
                    stats = check_edit(picture, audio, spec, cut['start'], dest, read_only)
                    proof = dict(key, **stats)
                    if read_only:
                        if proof != prev:
                            raise ValueError('Different print for ' + name)
                    else:
                        target.parent.mkdir(parents=True, exist_ok=True)
                        dest.replace(target)
                        record(index, proof)
                    prev = proof
                results.setdefault(name, {})[view] = prev['mp4_sha256']
    return results


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=CACHE / 'cuts-720p')
    parser.add_argument('--verify', action='store_true', help='Check packet hashes and decode each cut')
    parser.add_argument('--curtain', action='store_true', help='Include the local finale with score')
    args = parser.parse_args()
    result = prepare(args.output.resolve(), args.curtain, args.verify)
    print(json.dumps(result))
