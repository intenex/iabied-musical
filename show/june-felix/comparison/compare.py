"""Assemble two matching editions into a standalone, local performance review."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent


def require(test, reason):
    if not test:
        raise ValueError(reason)


def read(path):
    return json.loads(path.read_bytes())


def encode(data):
    return json.dumps(data, separators=(',', ':'), ensure_ascii=False, allow_nan=False).replace('<', r'\u003c')


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=path.parent) as tmp:
        part = Path(tmp) / 'result'
        part.write_text(encode(data) + '\n', encoding='utf-8')
        part.replace(path)


def sha(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()


def select(edition, ids):
    items = list(read(edition / 'programme.json')['items'])
    if not ids or '20' in ids:
        n = read(edition / 'checks/curtain-preview.json')['frames']
        items.append(dict(id='20', frames=n, title='Curtain call', lines=[], side=False))
    keys = {x['id'] for x in items}
    require(len(keys) == len(items) and all(re.fullmatch(r'[0-9]{2}[a-z]?(?:~[a-z0-9-]+)?', k)
                                           for k in keys), 'Duplicate or invalid film ID')
    require(set(ids) <= keys, 'Unknown film IDs ' + str(set(ids)-keys))
    return [e for e in items if not ids or e['id'] in ids]


def read_take(path, entry):
    data = read(path)
    tag = entry['id']
    take = data['take']
    require(data['version'] == 1 and take['id'] == tag and take['frames'] == entry['frames'],
            f'Check capture for {tag}')
    require({'pose_sha256', 'stage_sha256'} <= data['identity'].keys(),
            f'Incomplete provenance for {tag}')
    require(len(take['lines']) == len(data['traces']) == len(entry['lines']),
            f'Incomplete performance for {tag}')
    for line, trace in zip(take['lines'], data['traces'], strict=True):
        n = trace['count']
        require(trace['speaker'] == line['role'] and len(trace['gap']) == n
                and len(trace['audio']) == 4*n and 0 <= trace['start'] <= take['frames']-n,
                f'Incomplete timing for {tag}')
    for c in 'wp':
        for actor, (first, points) in data['maps'][c].items():
            require(actor in ('0', '1', '2', '3') and 0 <= first < first+len(points) <= take['frames']
                    and all(len(x) == 11 for x in points), f'Incomplete positions for {tag}')
    return data


def media(edition, data, view, size):
    """Find a scored, verified print, including the scored preview of the silent epilogue."""
    take = data['take']
    tag = 'book-' + take['id']
    base = edition if size == 'hd' else edition / 'uhd'
    where = Path('curtain-call' if take['id'] == '20' else '') / view
    spec = read(base / 'checks' / where / (tag + '.json'))
    require(spec['scene'] == tag and spec['orientation'] == view and spec['frames'] == take['frames']
            and max(spec['width'], spec['height']) == (1920 if size == 'hd' else 3840)
            and all(spec[k] == x for k, x in data['identity'].items()),
            f'{tag} {view} {size} has a different camera, rig or performance')
    if take['id'] == '20':
        preview = read(edition / 'checks/curtain-preview.json')
        path = base / 'curtain-call/preview' / (view + '.mp4')
        file = preview['files'][path.relative_to(edition).as_posix()]
        require(file['source'] == spec['mp4_sha256'] and preview['frames'] == spec['frames'],
                f'Check scored {view} curtain call')
        return path, file, preview['aac_sha256']
    return base / where / (tag + '.mp4'), spec, spec['aac_sha256']


def export(source, spec, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    if sys.platform == 'darwin':
        subprocess.run(['cp', '-c', source, dest], check=True)
    else:
        shutil.copyfile(source, dest)
    require(dest.stat().st_size == spec['bytes'] and sha(dest) == spec['mp4_sha256'],
            f'Media verification failed for {source}')


def write_script(path, name, data):
    path.write_text(name + '=' + encode(data) + ';\n', encoding='utf-8')


def assemble(earlier, revised, dest, ids=(), *, old_data=None):
    """Publish only after every clip and timing match has passed."""
    require(not dest.exists(), f'Choose an unused folder for the comparison, {dest} exists')
    dest.parent.mkdir(parents=True, exist_ok=True)
    old_data = old_data or earlier / 'checks/comparison'
    new_data = revised / 'checks/comparison'
    new = select(revised, ids)
    old = {x['id']: x for x in select(earlier, [x['id'] for x in new])}
    with TemporaryDirectory(dir=dest.parent) as temp:
        root = Path(temp) / 'review'
        (root / 'data').mkdir(parents=True)
        takes, strips, media_hashes = [], {}, {}
        for entry in new:
            key = entry['id']
            name = f'book-{key}.json'
            a = read_take(old_data / name, old[key])
            b = read_take(new_data / name, entry)
            require(a['take'] == b['take'], f'{key} has a different edit or words')
            takes.append(b['take'])
            sound = set()
            for label, edition, data in [('old', earlier, a), ('new', revised, b)]:
                for size in ('hd', '4k'):
                    for view in ('landscape', 'portrait'):
                        path, record, audio = media(edition, data, view, size)
                        rel = f'{label}/{size}/{view}/book-{key}.mp4'
                        export(path, record, root / rel)
                        sound.add(audio)
                        media_hashes[rel] = record['mp4_sha256']
            require(len(sound) == 1, f'{key} has different soundtracks')
            maps = {c: [a['maps'][c], b['maps'][c]] for c in 'wp'}
            write_script(root / 'data' / f'{key}.js', f'window.maps[{encode(key)}]', maps)
            if b['traces']:
                strips[key] = []
                for first, second in zip(a['traces'], b['traces'], strict=True):
                    require(all(first[k] == second[k] for k in ('start', 'speaker', 'count', 'audio')),
                            f'{key} has different dialogue')
                    row = dict(second)
                    row['old'] = first['gap']
                    row['new'] = row.pop('gap')
                    strips[key].append(row)
            print(key, len(b['traces']), 'lines, 8 matching prints', flush=True)
        write_script(root / 'takes.js', 'window.takes', takes)
        write_script(root / 'strips.js', 'window.timingStrips', strips)
        for file in ['index.html', 'app.js']:
            shutil.copyfile(HERE / file, root / file)
        for path in sorted(root.rglob('*')):
            if path.is_file() and path.suffix != '.mp4':
                media_hashes[path.relative_to(root).as_posix()] = sha(path)
        write_json(root / 'sha256.json', media_hashes)
        root.rename(dest)
    print('Open', dest / 'index.html')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('earlier', type=Path)
    parser.add_argument('revised', type=Path)
    parser.add_argument('destination', type=Path, help='A new folder for the two sets of films')
    parser.add_argument('ids', nargs='*', help='Book IDs to include. Default is all.')
    args = parser.parse_args()
    assemble(args.earlier, args.revised, args.destination, args.ids)


if __name__ == '__main__':
    main()
