"""Prepare the set photographs for a checkout from the approved full-size PNGs.

Keep every original pixel position. The compact gallery and the screening
folder share the light comparison, camera information and prop controls.
"""
from argparse import ArgumentParser
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory

from movies import CACHE, CAST, HERE, record, sha
from photographs import encode, fine_enough, measure
from room_plates import label

GROUPS = {'props': 49, 'rooms': 39, 'outside': 32, 'cast': len(CAST)}


def references(root, group):
    if group == 'cast':
        portraits = {}
        for name in CAST:
            original = root / 'characters' / (name + '.png')
            with original.open('rb') as stream:
                header = stream.read(26)
            if (header[:8] != b'\x89PNG\r\n\x1a\n' or
                    struct.unpack('>IIBB', header[16:]) != (2880, 3600, 8, 2)):
                raise ValueError('Check the portrait ' + str(original))
            portraits[name + '.avif'] = original, sha(original), (2880, 3600)
        return None, portraits
    stage = root / 'stage'
    file = stage / (group.title() + '.json')
    name = 'outside-photos' if group == 'outside' else group
    proof = json.loads((root / 'checks' / (name + '.json')).read_text())
    if label(file) != proof['index' if group == 'outside' else 'json']:
        raise ValueError('Changed catalogue ' + str(file))
    data = json.loads(file.read_text())
    if group == 'outside':
        if proof['key'] != sha(root / 'checks/outside.json') or not data['exterior']:
            raise ValueError('Different exterior edition')
    else:
        if proof['blend'] != label(stage / (group.title() + '.blend')):
            raise ValueError('Different edition of ' + group)
    if group == 'props':
        data['cover'] = 'props/table.png'
        rows = [(data, 'cover', (1920, 960))]
        for piece in data['items']:
            rows.extend((state, 'image', (672, 672)) for state in [piece, *piece['views']])
    else:
        rows = [(state, 'image', (1920, 1080))
                for angle in data['angles'] for state in angle['images']]
    if len(rows) != GROUPS[group]:
        raise ValueError('Incomplete gallery of ' + group)
    sources = {}
    for item, key, dimensions in rows:
        path = Path(item[key])
        if path.parent != Path(group) or not re.fullmatch(r'[A-Za-z0-9_-]+\.png', path.name):
            raise ValueError('Unexpected picture path ' + str(path))
        image = stage / path
        expected = proof['images'][path.name if group == 'props' else path.as_posix()]
        depth = 8 if group == 'props' else 16
        with image.open('rb') as stream:
            header = stream.read(26)
        if (header[:8] != b'\x89PNG\r\n\x1a\n' or
                struct.unpack('>IIBB', header[16:]) != (*dimensions, depth, 2) or sha(image) != expected):
            raise ValueError('Check the original ' + str(image))
        short = path.stem + '.avif'
        if short in sources:
            raise ValueError('Repeated picture ' + short)
        sources[short] = image, expected, dimensions
        item[key] = 'sets/' + group + '/' + short
        if group != 'props':
            item['thumb'] = item[key]
    data['portable'] = True
    return data, sources


def gallery(root, output, group, verify):
    data, sources = references(root, group)
    folder = output / 'sets' / group
    if not verify:
        folder.mkdir(exist_ok=True, parents=True)
    receipt = folder / 'index.json'
    previous = json.loads(receipt.read_text()) if receipt.is_file() else {}
    for name, (original, expected, size) in sources.items():
        image = folder / name
        if name in previous:
            row = previous[name]
            if row['source'] != expected or row['sha256'] != sha(image) or not fine_enough(row):
                raise ValueError('Check the existing photograph ' + name)
            if verify:
                scores = measure(original, image, size)
                if (not fine_enough(scores) or abs(scores['psnr']-row['psnr']) > .3
                        or abs(scores['ssim']-row['ssim']) > .003):
                    raise ValueError('Check fine detail in ' + name)
            continue
        if verify or image.exists():
            raise ValueError('Missing record for ' + name)
        with TemporaryDirectory(dir=folder) as temp:
            shot = Path(temp) / name
            result = encode(original, shot, size)
            previous[name] = dict(source=expected, sha256=sha(shot), **result)
            shot.replace(image)
            record(receipt, dict(sorted(previous.items())))
            print(group, name, result['psnr'], result['ssim'], flush=True)
    if set(previous) != set(sources) or {p.name for p in folder.glob('*.avif')} != set(sources):
        raise ValueError('Unmatched images for ' + group)
    # The Studio tab links directly to the four portrait files.
    if data is None:
        print(group, len(previous), 'studio portraits checked', flush=True)
        return
    # A classic script works on disk without a fetch or a server.
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    script = folder.with_suffix('.js')
    content = 'showGallery(' + payload + ');\n'
    if verify:
        if script.read_text() != content:
            raise ValueError('Stale gallery ' + str(script))
    else:
        script.write_text(content)
    print(group, len(previous), 'photographs, minimum PSNR', min(i['psnr'] for i in previous.values()),
          'and SSIM', min(i['ssim'] for i in previous.values()), flush=True)


if __name__ == '__main__':
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('--output', type=Path, default=CACHE, help='Full screening folder')
    cli.add_argument('--directory', type=Path, default=HERE/'review', help='Portable player folder')
    cli.add_argument('--group', choices=list(GROUPS))
    cli.add_argument('--verify', action='store_true')
    args = cli.parse_args()
    for key in [args.group] if args.group else GROUPS:
        gallery(args.output.resolve(), args.directory.resolve(), key, args.verify)
