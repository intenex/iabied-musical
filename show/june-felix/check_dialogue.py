"""Check which words read clearly on the finished films and smaller local streams.

The score is mean absolute change in a head-fixed mouth window, with a
local light reference. Inspect the quietest words in context. This is not
a detector of pronunciation, occlusion or the quality of an acting choice.
"""
import argparse
from collections import defaultdict
import csv
import json
from pathlib import Path
import subprocess as sp

import cv2
import numpy as np

import adaptive
from movies import CACHE, ROOT, ORIENTATIONS, catalogue, sha

cv2.setNumThreads(1)
SIZES = {str(h): (w, h) for w, h, _ in adaptive.LEVELS}
SIZES['master'] = (1920, 1080)
y, x = np.ogrid[-38:38:2, -66:66:2]
radius = (x / 55.)**2 + (y / 28.)**2
LIP = radius < 1
LIGHT = (radius > 1.35) & (radius < 1.65)


def camera(engine, scene):
    lines = sp.check_output([engine, scene], cwd=ROOT, text=True)
    result = {key: {} for key in ORIENTATIONS}
    for view, i, who, *samples in csv.reader(lines.splitlines()):
        centre, right, down = np.asarray(samples, dtype=float).reshape(3, 2)
        # Two samples per mm over 66 x 38 mm. Project a fixed plane in
        # skull space, so a head turn alone contributes little motion.
        u, v = (right-centre)/20, (down-centre)/20
        extent = 33 * abs(u) + 19 * abs(v) + 2
        size = np.array([1920, 1080] if view == 'landscape' else [1080, 1920])
        if (centre > extent).all() and (centre < size-extent).all():
            result[view][int(i), who] = np.column_stack((u*.5, v*.5, centre-33*u-19*v))
    return result


def interval(word, poses, cuts):
    first, last = int(word['first']), int(word['last'])
    parts = [[]]
    for i in range(first, last+1):
        here = i, word['role']
        if i in cuts or here not in poses:
            parts.append([])
        if here in poses:
            parts[-1].append(here)
    longest = max(parts, key=len)
    if len(longest) < max(4, .65 * (last-first+1)):
        return []
    return longest


def pixels(path, frames, view, level, poses, needed):
    size = SIZES[level]
    if view == 'portrait':
        size = size[::-1]
    w, h = size
    ratio = np.array(size, dtype=float) / ([1920, 1080] if view == 'landscape' else [1080, 1920])
    by_frame = defaultdict(list)
    for i, role in needed:
        matrix = poses[i, role] * ratio[:, None]
        matrix[:, 2] += .5 * (ratio-1)
        by_frame[i].append((role, matrix))
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-threads', '1',
           '-protocol_whitelist', 'file', '-i', path, '-map', '0:v:0', '-an', '-sn',
           '-filter_threads', '1', '-vf', 'extractplanes=y', '-threads', '1',
           '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']
    patches = {}
    with sp.Popen(cmd, stdout=sp.PIPE) as task:
        try:
            for i in range(frames):
                plane = task.stdout.read(w*h)
                if len(plane) != w*h:
                    raise ValueError(f'Short decode at {path}, frame {i}')
                for role, matrix in by_frame.get(i, ()):
                    image = np.frombuffer(plane, np.uint8).reshape(h, w)
                    aligned = cv2.warpAffine(image, matrix, (132, 76),
                                             flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR)
                    half = cv2.GaussianBlur(aligned, (5, 5), 1.2)[::2, ::2].astype('f')
                    patches[i, role] = half[LIP] - np.median(half[LIGHT])
            if task.stdout.read(1) or task.wait():
                raise ValueError('Unexpected decode length or decode error at ' + str(path))
        finally:
            if task.poll() is None:
                task.terminate()
    return patches


def measure(parts, samples):
    values = np.stack([samples[k] for k in parts])
    # Compare pairs separated by at most 300 ms. A long pause or a
    # slow change in illumination should not rescue a held vowel.
    best, a, b = -1., 0, 1
    for offset in range(1, min(10, len(values))):
        delta = np.abs(values[offset:]-values[:-offset]).mean(axis=1)
        i = int(delta.argmax())
        if delta[i] > best:
            best, a, b = float(delta[i]), i, i+offset
    return round(best, 3), parts[a][0], parts[b][0]


def inspect(args, scene, words):
    name = 'book-' + scene
    poses = camera(args.camera, scene)
    for view in ORIENTATIONS:
        proof = args.output/'checks'/view
        video = args.output/view/(name+'.mp4')
        report = json.loads((proof/(name+'.json')).read_bytes())
        picture = json.loads((proof/(name+'.picture.json')).read_bytes())
        digest = sha(video)
        if (digest != report['mp4_sha256'] or digest != picture['sha'] or
                report['frames'] != picture['frames'] or not report['fine'] or
                report['pose_sha256'] != sha(CACHE/'poses'/(name+'.pose'))):
            raise ValueError('Check film, poses and picture report for ' + str(video))
        cuts = set(picture['shots'])
        samples = [interval(w, poses[view], cuts) for w in words]
        needed = {k for seq in samples for k in seq}
        revision = ''
        for level in args.levels:
            path = video
            if level != 'master':
                if not revision:
                    revision = adaptive.package(args.output, name, view, True)
                path = args.output/'adaptive'/name/revision/view/('v'+level)/'index.m3u8'
            data = pixels(path, report['frames'], view, level, poses[view], needed)
            for word, seq in zip(words, samples):
                motion, a, b = measure(seq, data) if seq else ('', '', '')
                yield dict(id=scene, view=view, level=level, line=word['line'], word=word['word'],
                           role=word['role'], text=word['text'], first=word['first'], last=word['last'],
                           frames=len(seq), rangeMM=word['rmsRangeMM'], change=motion, start=a, end=b,
                           master=digest, revision=revision if level != 'master' else '')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('scenes', nargs='*', help='Book IDs. Leave empty to check all dialogue.')
    cli.add_argument('--output', type=Path, default=CACHE, help='Screening folder')
    cli.add_argument('--qa', type=Path, default=CACHE/'qa', help='Folder containing word-motion.csv')
    cli.add_argument('--camera', type=Path, default=CACHE/'mouth-camera')
    cli.add_argument('--levels', nargs='+', choices=list(SIZES), default=['master', '360'])
    args = cli.parse_args()
    table = defaultdict(list)
    with (args.qa/'word-motion.csv').open() as src:
        for row in csv.DictReader(src):
            table[row['id']].append(row)
    ids = args.scenes or list(table)
    allowed = {key[5:] for key in catalogue()}
    if not ids or not set(ids) <= set(table) & allowed:
        cli.error('Use a scene with spoken words in the current audit.')
    folder = args.qa/'word-pictures'
    folder.mkdir(exist_ok=True)
    for scene in ids:
        rows = list(inspect(args, scene, table[scene]))
        dest = folder/(scene+'.csv')
        tmp = dest.with_suffix('.part')
        with tmp.open('w', newline='') as file:
            writer = csv.DictWriter(file, fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
        tmp.replace(dest)
        for view in ORIENTATIONS:
            for level in args.levels:
                subset = [w for w in rows if w['view'] == view and w['level'] == level and w['frames']]
                low = sorted(subset, key=lambda r: r['change'])[:3]
                print(scene, view, level, len(subset), 'of', len(table[scene]), 'words measured',
                      *(f"{w['role']} {w['text']} f{w['first']} ({w['change']})" for w in low), flush=True)


if __name__ == '__main__':
    main()
