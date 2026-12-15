"""Check the complete June and Felix static site against the decoded HLS receipts.

Local and read-only. Print the scene -> revision map as JSON on stdout.
No site, release catalogue, accounts or production files are changed.
"""
from argparse import ArgumentParser
import json
from pathlib import Path
import re
import sys

from adaptive import ENCODER, GOP, LEVELS, master, revision
from movies import CACHE, ORIENTATIONS, SEND_OFF, catalogue, sha


def members(frames):
    yield 'master.m3u8'
    for i, (_, h, _) in enumerate(LEVELS):
        yield f'v{h}/index.m3u8'
        yield f'v{h}/init_{i}.mp4'
        for start in range(0, frames, GOP):
            yield f'v{h}/seg_{start//GOP:03d}.m4s'


def inventory(root):
    folder = root/'adaptive'
    headers = folder/'_headers'
    versions = {}
    entries = {'_headers': dict(bytes=headers.stat().st_size, sha256=sha(headers))}
    encoder = sha(ENCODER)
    for name in [*catalogue(), SEND_OFF]:
        if not re.fullmatch('book-[0-9a-z~-]+', name) or name in versions:
            raise ValueError('Unexpected scene ' + name)
        for aspect in ORIENTATIONS:
            proof = json.loads((root/'checks/adaptive'/aspect/(name+'.json')).read_text())
            source, spec = master(root, name, aspect)
            rev = revision(spec)
            if (versions.setdefault(name, rev) != rev or proof['revision'] != rev
                    or proof['scene'] != name or proof['orientation'] != aspect
                    or proof['master_sha256'] != spec['mp4_sha256']
                    or proof['encoder_sha256'] != encoder or proof['frames'] != spec['frames']
                    or proof['headers_sha256'] != entries['_headers']['sha256']
                    or set(proof['files']) != set(members(spec['frames']))):
                raise ValueError('Rebuild the adaptive copies for ' + str(source))
            for path, expected in proof['files'].items():
                entries[f'{name}/{rev}/{aspect}/{path}'] = expected

    # A direct upload publishes the whole directory. Reject old scratch
    # folders, redirects, functions, hidden files, links and partial exports.
    if not 1 < len(entries) < 20_000 or folder.is_symlink():
        raise ValueError('Check the Pages upload directory and file count')
    for file in folder.rglob('*'):
        key = file.relative_to(folder).as_posix()
        if file.is_symlink() or not (file.is_dir() or (file.is_file() and key in entries)):
            raise ValueError('Unexpected path in release folder: ' + key)
    for key, item in entries.items():
        path = folder/key
        if (not 0 < item['bytes'] < 24*1024*1024 or path.stat().st_size != item['bytes']
                or sha(path) != item['sha256']):
            raise ValueError('Changed stream file: ' + key)
    return versions, entries


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=CACHE, help='Screening folder containing adaptive/ and checks/')
    args = parser.parse_args()
    versions, entries = inventory(args.output.resolve())
    sizes = [entry['bytes'] for entry in entries.values()]
    print(f'{len(versions)} scenes, {len(sizes)} files, {sum(sizes):,} bytes, largest {max(sizes):,}', file=sys.stderr)
    print(json.dumps(versions, indent=2))
