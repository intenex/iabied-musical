"""Assemble a local interlude release with phone backups and earlier media URLs.

This command never contacts a host. Only media/ is for publication.
"""
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

from compact import MAX_BYTES, film_copy
from movies import CACHE, ORIENTATIONS, record, sha
from streams import inventory, master

# Keep old snapshots in the same format, without pulling in local previews,
# code, player pages, credentials or other files beside the finished media.
SCENE = r'book-[0-9a-z~-]+'
REV = r'jf-[0-9a-f]{12}'
VIEW = r'(?:portrait|landscape)'
LEVEL = r'v(?:360|480|720|1080)/(?:index\.m3u8|init_\d\.mp4|seg_\d{3}\.m4s)'
MEDIA = re.compile(rf'_headers|current\.json|{SCENE}/{REV}/{VIEW}/(?:master\.m3u8|{LEVEL})|play/{SCENE}-{REV}-{VIEW}\.mp4')


# The addresses of the media stay immutable. This single small document is
# fetched on entry and resume, including when the page itself was restored.
HEAD = 'current.json'
RULE = b'/current.json\n  Cache-Control: no-store\n  Content-Type: application/json\n'


def release_index(revisions, files):
    history = {name: set() for name in revisions}
    for key in files:
        if not key.endswith('/landscape/master.m3u8'):
            continue
        name, rev, *_ = key.split('/')
        if name in history and rev != revisions[name] and f'{name}/{rev}/portrait/master.m3u8' in files:
            history[name].add(rev)
    films = {}
    for name, rev in revisions.items():
        for side in ORIENTATIONS:
            if (f'{name}/{rev}/{side}/master.m3u8' not in files or
                    f'play/{name}-{rev}-{side}.mp4' not in files):
                raise ValueError(f'Incomplete pair for {name} at {rev}')
        films[name] = dict(revision=rev, replaces=sorted(history[name]), backup=True)
    return dict(version=1, films=films)


def publish_index(media, headers, revisions, files, verify):
    # Only these two files may change in place in the new copy. Check the
    # canonical bytes again on --verify, even if the saved receipt was edited.
    index = json.dumps(release_index(revisions, files), indent=2, sort_keys=True).encode() + b'\n'
    for name, data in [('_headers', headers.rstrip() + b'\n' + RULE), (HEAD, index)]:
        path = media/name
        if path.is_symlink():
            raise ValueError(f'Unexpected link at {path}')
        if verify:
            if not path.is_file() or path.read_bytes() != data:
                raise ValueError(f'Stale release metadata at {name}')
        else:
            path.write_bytes(data)
        files[name] = describe(path)


def describe(path):
    return dict(bytes=path.stat().st_size, sha256=sha(path))


def check_media(folder, expected):
    if folder.is_symlink() or not folder.is_dir() or '_headers' not in expected or len(expected) >= 20_000:
        raise ValueError(f'Check the snapshot directory and file count at {folder}')
    parents = {p for name in expected for p in Path(name).parents}
    seen = set()
    for file in folder.rglob('*'):
        relative = file.relative_to(folder)
        key = relative.as_posix()
        if file.is_symlink():
            raise ValueError(f'Unexpected link at {file}')
        if file.is_dir() and relative in parents:
            continue
        if not MEDIA.fullmatch(key) or key not in expected or not file.is_file():
            raise ValueError(f'Unexpected upload at {file}')
        if not 0 < file.stat().st_size < MAX_BYTES or describe(file) != expected[key]:
            raise ValueError(f'Different media at {file}')
        seen.add(key)
    if seen != set(expected):
        raise ValueError(f'Missing media at {folder}: {min(set(expected) - seen)}')


def copy_folder(source, dest):
    dest.parent.mkdir(exist_ok=True, parents=True)
    if sys.platform == 'darwin' and source.stat().st_dev == dest.parent.stat().st_dev:
        subprocess.run(['/bin/cp', '-cR', source, dest], check=True, timeout=300)
    else:
        shutil.copytree(source, dest)


def assemble(root, folder, previous=None, verify=False):
    revisions, streams = inventory(root)
    media = folder/'media'
    files = {}
    if previous:
        files = json.loads((previous/'manifest.json').read_bytes())['files']
        check_media(previous/'media', files)
        if not verify:
            copy_folder(previous/'media', media)
    elif not verify:
        copy_folder(root/'adaptive', media)
    for key, spec in streams.items():
        if key == '_headers':
            continue
        if files.setdefault(key, spec) != spec:
            raise ValueError(f'An existing streaming URL would change: {key}')

    saved = json.loads((folder/'manifest.json').read_bytes()) if verify else None
    for name, rev in revisions.items():
        group = Path(name)/rev
        if not verify and not (media/group).exists():
            copy_folder(root/'adaptive'/group, media/group)
        for view in ORIENTATIONS:
            key = f'play/{name}-{rev}-{view}.mp4'
            if key in files:
                continue  # Same immutable stream and the original checked MP4.
            if verify:
                files[key] = saved['files'][key]
            else:
                _, spec = master(root, name, view)
                film_copy(media/group/view, media/key, spec)
                files[key] = describe(media/key)
    publish_index(media, (root/'adaptive/_headers').read_bytes(), revisions, files, verify)
    check_media(media, files)
    report = dict(revisions=revisions, files=files)
    if verify:
        if saved != report:
            raise ValueError('Snapshot does not match the edit and its previous release')
    else:
        record(folder/'manifest.json', report)
    return report


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=CACHE, help='Verified screening folder')
    history = parser.add_mutually_exclusive_group(required=True)
    history.add_argument('--previous', type=Path, help='Last published folder with manifest.json and media/')
    history.add_argument('--initial', action='store_true', help='Only for a host without earlier media')
    parser.add_argument('--verify', action='store_true', help='Check the assembled directory without changing it')
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    root = args.output.resolve()
    dest = args.destination.absolute()
    if args.verify:
        report = assemble(root, dest, args.previous, True)
    else:
        if dest.exists() or dest.is_symlink():
            raise FileExistsError(f'Choose a new folder for this release: {dest}')
        for directory in [root/'adaptive'] + ([args.previous] if args.previous else []):
            if dest.resolve().is_relative_to(directory.resolve()):
                raise ValueError('Keep the new copy outside the previous upload and adaptive folders')
        dest.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=dest.parent) as work:
            stage = Path(work)/'release'
            report = assemble(root, stage, args.previous)
            stage.rename(dest)
    print(f"{len(report['files'])} files in {dest/'media'}", file=sys.stderr)
    print(json.dumps(report['revisions'], indent=2))


if __name__ == '__main__':
    run()
