"""Local-only book film renderer. A completed MP4 is published by atomic rename.

Run from this checkout after motion.mts, build.sh and light.sh. The original
AAC packets are passed to the muxer. No voice, song or web asset is rebuilt.
"""

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CACHE = ROOT / 'out/june-felix'
AUDIO = ROOT / 'public/show/audio'
TIMING = ROOT / 'public/show/timing'
STUDIO = CACHE / 'studies'
CURTAIN = CACHE / 'curtain'
SEND_OFF = 'book-20'
CAST = ('June', 'Felix', 'Okafor', 'Ada')
ORIENTATIONS = ('landscape', 'portrait')


def engine(studio, fine, *, curtain=False):
    if not curtain and not studio:
        return CACHE / ('stage-fine' if fine else 'stage-standard')
    path = CURTAIN if curtain else STUDIO
    return path.with_name(path.name + '-fine') if fine else path


def catalogue():
    # The medley at the curtain call uses a separate silent render
    # and scored remux. This list is only the standard book scenes.
    mapping = (ROOT / 'src/show/scene-films.ts').read_text()
    keys = re.findall(r"""^\s*['"](book-[0-9a-z~-]+)['"]\s*:""", mapping, re.M)
    if not keys or len(keys) != len(set(keys)):
        raise ValueError('Missing or duplicate book film IDs')
    return keys


def selected(args):
    allowed = catalogue()
    names = [s if s.startswith('book-') else 'book-' + s for s in args] or allowed
    for name in names:
        if name not in allowed:
            raise ValueError(f'{name} is not a released book interlude')
    return list(dict.fromkeys(names))


def cast_names(args, parser):
    names = [a.capitalize() for a in args] or list(CAST)
    if any(a not in CAST for a in names):
        parser.error('Choose from ' + ', '.join(CAST))
    return list(dict.fromkeys(names))


def sha(path):
    digest = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def audio_hash(path):
    return subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', path, '-map', '0:a:0',
        '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-'
    ], text=True).strip().split('=')[-1]


def streams(path, count=False):
    # Count decoded pictures on a bounded number of CPU threads. Keep
    # the ordinary metadata pass inexpensive during a running render.
    data = subprocess.check_output([
        'ffprobe', '-v', 'error', *(['-threads', '4', '-count_frames'] if count else []),
        '-show_streams', '-of', 'json', path
    ])
    return json.loads(data)['streams']


def verify(path, spec, deep=False):
    streams_out = streams(path, count=deep)
    silent = spec.get('silent', False)
    types = ['video'] if silent else ['video', 'audio']
    if [s['codec_type'] for s in streams_out] != types:
        raise ValueError(f'{path} should have streams {types}')
    video = streams_out[0]
    expect = dict(width=spec['width'], height=spec['height'], pix_fmt='yuv420p',
                  color_space='bt709', color_transfer='bt709', color_primaries='bt709',
                  avg_frame_rate='30/1', codec_name='h264', nb_frames=str(spec['frames']))
    if deep:
        expect['nb_read_frames'] = expect['nb_frames']
    for k, v in expect.items():
        if video.get(k) != v:
            raise ValueError(f'{path} {k} expected {v}, found {video.get(k)}')
    if abs(float(video['duration']) - spec['frames'] / 30) > .0001:
        raise ValueError(f'{path} frame timing changed')
    if any(abs(float(s['start_time'])) > .0001 for s in streams_out):
        raise ValueError(f'{path} unexpected stream offset')
    if silent:
        return dict(bytes=path.stat().st_size, mp4_sha256=sha(path), video_seconds=float(video['duration']))
    audio = streams_out[1]
    for k in ('codec_name', 'channels', 'sample_rate', 'nb_frames'):
        if spec['source'][k] != audio.get(k):
            raise ValueError(f'{path} audio stream differs at {k}')
    dur = float(audio['duration'])
    if abs(dur - float(spec['source']['duration'])) > .0011:
        raise ValueError(f'{path} audio duration changed')
    if abs(dur - float(video['duration'])) > 1/30 + .0011:
        raise ValueError(f'{path} picture duration differs from dialogue by more than a frame')
    if audio_hash(path) != spec['aac_sha256']:
        raise ValueError(f'{path} AAC payload changed')
    return dict(bytes=path.stat().st_size, mp4_sha256=sha(path),
                video_seconds=float(video['duration']), audio_seconds=dur)


def dialogue(name):
    src = AUDIO / (name + '.m4a')
    timing = json.loads((TIMING / (name + '.json')).read_text())
    key = timing['id'] + ('~' + timing['side'] if timing.get('side') else '')
    if key != name or timing.get('scratch') or timing['audio'] != '/show/audio/' + src.name:
        raise ValueError(f'Expected released timing and audio for {name}')
    audio = next(s for s in streams(src) if s['codec_type'] == 'audio')
    frames = math.ceil(timing['duration'] * 30 - 1e-5)
    if audio['codec_name'] != 'aac' or abs(float(audio['duration']) - frames / 30) > 1/30 + .0011:
        raise ValueError(f'Check duration or source codec for {name}')
    details = {k: audio[k] for k in ('codec_name', 'channels', 'sample_rate', 'nb_frames', 'duration')}
    return dict(scene=name, frames=frames, source=details, aac_sha256=audio_hash(src))


def production(name, common):
    root = CACHE / 'poses'
    if name == SEND_OFF:
        root /= 'curtain'
    meta = json.loads((root / (name + '.json')).read_text())
    expected = dict(n=common['frames'], rate=30, id=name)
    if any(meta[k] != v for k, v in expected.items()):
        raise ValueError(f'Stale motion cache for {name}. Run motion.mts')
    return sha(root / (name + '.pose'))


def send_off(renderer=None):
    """The silent picture follows the medley edit but never opens a song."""
    t = json.loads((TIMING / (SEND_OFF + '.json')).read_text())
    if t['id'] != SEND_OFF or t.get('scratch'):
        raise ValueError('Expected the released curtain-call edit')
    marks = {event['name']: event['t0'] for event in t['medley']}
    names = ['groove', 'lift', 'button']
    cues = [marks.get(name) for name in names]
    if any(v is None or not math.isfinite(v) for v in cues):
        raise ValueError('Missing curtain-call marks')
    if not (35.6 < cues[0] < cues[1] - 20.6 and cues[1] + 8 < cues[2] < t['duration']):
        raise ValueError('Invalid order of curtain-call marks')
    n = math.ceil(t['duration'] * 30 - 1e-5)
    settings = dict(scene=SEND_OFF, silent=True, frames=n, cues=dict(zip(names, cues)))
    if renderer is not None:
        path = CACHE / 'poses/curtain' / (SEND_OFF + '.marks')
        if list(map(float, path.read_text().split())) != cues:
            raise ValueError('Stale curtain-call motion. Run motion.mts 20')
        # Ask the compiled edit where the cuts actually fall. A cue may
        # lie between two frames. Use the same rounding as the camera.
        indices = subprocess.check_output([renderer, '--cuts'], cwd=ROOT, text=True)
        cuts = list(map(int, indices.split()))
        if len(cuts) != 7 or cuts[0] or cuts[-1] >= n or cuts != sorted(set(cuts)):
            raise ValueError('Expected seven curtain-call shots')
        settings.update(cuts=cuts, marks_sha256=sha(path), pose_sha256=production(SEND_OFF, settings))
    return settings


def video_output(spec, path, *, half=False):
    """Set output options on each stream. Both encoders read the linear sequence of RGBA frames."""
    uhd = max(spec['width'], spec['height']) > 1920
    mapping = (['-movie_timescale', '30000'] if spec.get('silent')
               else ['-map', '1:a:0', '-c:a', 'copy'])
    # Resize while the source is still 4:4:4. Each encoder gets its own
    # RGB -> YCbCr conversion and the same unmodified dialogue packets.
    size = 'w=iw/2:h=ih/2:flags=lanczos+accurate_rnd:' if half else ''
    vf = (f'scale={size}out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p,'
          'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709')
    return [
        '-map', '0:v:0', *mapping, '-map_metadata', '-1', '-vf', vf,
        '-color_range', 'tv', '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
        '-c:v', 'libx264', '-x264-params', 'colourprim=bt709:transfer=bt709:colormatrix=bt709',
        '-preset', 'medium', '-threads', '3' if half else '6', '-crf', str(spec['crf']),
        '-g', '120', '-refs', '4', '-profile:v', 'high', '-level:v', '5.1' if uhd else '4.1',
        '-maxrate', '80M' if uhd else '32M', '-bufsize', '100M' if uhd else '40M',
        '-movflags', '+faststart', path,
    ]


def mux_command(name, spec, temp, hd=None):
    w, h = spec['width'], spec['height']
    source = [] if spec.get('silent') else ['-i', AUDIO / (name + '.m4a')]
    command = [
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin', '-xerror', '-y',
        '-f', 'rawvideo', '-pixel_format', 'rgba', '-s', f'{w}x{h}', '-framerate', '30',
        '-i', 'pipe:0', *source, *video_output(spec, temp),
    ]
    if hd is not None:
        command.extend(video_output(hd[0], hd[1], half=True))
    return command


def encode(name, cameras):
    """Feed one or two independently framed muxers from the same pose evaluations."""
    spec, _, _, proof = cameras[0][0]
    env = dict(os.environ, JF_GI=str(spec['rays']), JF_PASS='0', JF_SHUTTER='.42')
    env.pop('JF_SCOUT', None)
    curtain = name == SEND_OFF
    studio = spec.get('silent', False) and not curtain
    selection = [name.lower()] if studio else ['scene', name[5:]]
    draw_args = [engine(studio, spec.get('fine'), curtain=curtain),
                 str(spec['width']), str(spec['height']), str(spec['samples'])]
    log = proof.with_suffix('.log')
    workers = []
    with log.open('w') as out:
        try:
            for targets in cameras:
                req, temp = targets[0][:2]
                hd = targets[1][:2] if len(targets) > 1 else None
                mux = subprocess.Popen(mux_command(name, req, temp, hd), cwd=ROOT,
                                       stdin=subprocess.PIPE, stderr=out)
                workers.append(mux)
            descriptors = ()
            if len(cameras) == 2:
                selection[0] = 'pair'
                descriptors = (workers[1].stdin.fileno(),)
            command = draw_args + selection + ['0', str(spec['frames'])] + list(map(str, descriptors))
            if selection[0] in ('pair', 'scene'):
                # An interrupted scene goes on from where it was.
                command = [sys.executable, '-B', HERE / 'steady.py', *command]
            draw = subprocess.Popen(command, cwd=ROOT, stdout=workers[0].stdin, stderr=out,
                                    env=env, pass_fds=descriptors)
            # Only the renderer may retain the write ends. Both muxers
            # must see EOF, including after a failed draw or broken pipe.
            workers.append(draw)
            for mux in workers[:-1]:
                mux.stdin.close()
            for worker in reversed(workers):
                if worker.wait():
                    raise RuntimeError(f'{name} failed. See {log}')
        finally:
            for worker in reversed(workers):
                if worker.stdin:
                    worker.stdin.close()
                if worker.poll() is None:
                    worker.terminate()
                    worker.wait()


def record(path, data):
    tmp = path.with_suffix('.json.part')
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')
    tmp.replace(path)


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('ids', nargs='*', help='Book IDs or, in the studio, cast names. Defaults to all')
    p.add_argument('--output', type=Path, default=CACHE)
    p.add_argument('--fine', action='store_true', help='Use the more detailed cast built with --fine')
    set_group = p.add_mutually_exclusive_group()
    set_group.add_argument('--studio', action='store_true', help='Silent character studies in the studio subfolder')
    set_group.add_argument('--curtain', action='store_true', help='Silent curtain call in the curtain-call subfolder')
    p.add_argument('--pair', action='store_true',
                   help='Share geometry between both dialogue cameras. Use with --aspect both')
    p.add_argument('--aspect', choices=(*ORIENTATIONS, 'both'), default='both')
    p.add_argument('--height', type=int, choices=(360, 540, 720, 1080, 2160), default=1080,
                   help='Short edge in pixels, before rotating for portrait')
    p.add_argument('--with-hd', action='store_true',
                   help='At 2160, print HD to --output and UHD to its uhd subfolder in one pass')
    p.add_argument('--samples', type=int, default=40)
    p.add_argument('--rays', type=int, default=64)
    p.add_argument('--crf', type=int, default=14)
    p.add_argument('--verify', action='store_true', help='Decode and count every frame. Do not render')
    p.add_argument('--replace', action='store_true', help='Re-render even if a verified file exists')
    args = p.parse_args()
    if not (1 <= args.samples <= 64 and 0 <= args.rays <= 128 and 1 <= args.crf <= 40):
        p.error('Expected samples 1–64, rays 0–128 and CRF 1–40')
    if args.with_hd and args.height != 2160:
        p.error('--with-hd requires --height 2160')
    if args.pair and (args.studio or args.curtain or args.aspect != 'both'):
        p.error('--pair requires both cameras of a dialogue film')
    if args.verify and args.replace:
        p.error('Choose one of --verify and --replace')
    if args.studio:
        names = cast_names(args.ids, p)
        args.rays = 0  # No kitchen lighting in the studio.
    elif args.curtain:
        if args.ids and args.ids not in (['20'], [SEND_OFF]):
            p.error('--curtain only renders the silent curtain call')
        names = [SEND_OFF]
    else:
        names = selected(args.ids)
    aspects = ORIENTATIONS if args.aspect == 'both' else (args.aspect,)
    root = args.output.resolve()
    total = 0
    settings = dict(samples=args.samples, rays=args.rays, crf=args.crf)
    if args.fine:
        settings['fine'] = True
    if not args.verify:
        # Changing an unrelated script or a music video on another branch
        # has no bearing on the resumability of an existing master.
        renderer = engine(args.studio, args.fine, curtain=args.curtain)
        if not renderer.is_file():
            script = 'studio.sh' if args.studio else 'build.sh'
            flag = ' --fine' if args.fine else ''
            flag += ' --curtain' if args.curtain else ''
            p.error(f'Run bash show/june-felix/{script}{flag} to build {renderer.name}')
        shaders = ['film.metal', 'water.metal']
        if args.studio:
            settings.update(studio_sha256=sha(renderer))
        else:
            shaders.append('transport.metal')
            settings.update(stage_sha256=sha(renderer), light_sha256=sha(CACHE / 'light.bin'))
        if args.curtain:
            shaders.extend(['curtain/street.metal', 'curtain/weather.metal', 'curtain/harbour.metal'])
            settings.update(street_sha256=sha(CACHE / 'street.bin'))
        settings['shaders'] = {s: sha(HERE / s) for s in shaders}
    sources = {}
    for name in names:
        if args.studio:
            sources[name] = dict(scene=name, silent=True, frames=660)
            if not args.verify:
                rig = CACHE / 'studio' / (name.lower() + '-stand.rig')
                sources[name]['rig_sha256'] = sha(rig)
        elif args.curtain:
            sources[name] = send_off(None if args.verify else renderer)
        else:
            sources[name] = dialogue(name)
            if not args.verify:
                sources[name]['pose_sha256'] = production(name, sources[name])
                if name == 'book-00':
                    sources[name]['match_pose_sha256'] = sha(CACHE / 'poses/book-01.pose')
    audio_status = 'silent' if args.studio or args.curtain else 'AAC identical'
    print(f'{len(names)*len(aspects)} films, {len(aspects)*sum(s["frames"] for s in sources.values())} frames', flush=True)
    remaining = {}
    for orientation in aspects:
        size = (args.height * 16 // 9, args.height)
        w, h = size if orientation == 'landscape' else size[::-1]
        section = 'studio' if args.studio else 'curtain-call' if args.curtain else ''
        folder = Path(section, orientation)
        locations = [root / 'uhd', root] if args.with_hd else [root]
        for dest in locations:
            if not args.verify:
                (dest / folder).mkdir(parents=True, exist_ok=True)
                (dest / 'checks' / folder).mkdir(parents=True, exist_ok=True)
        for name in names:
            spec = dict(**sources[name], **settings, orientation=orientation, width=w, height=h)
            total += spec['frames']
            targets = []
            for i, dest in enumerate(locations):
                req = spec if not i else dict(spec, width=w//2, height=h//2,
                                              downsampled_from=[w, h], filter='lanczos')
                movie = dest / folder / (name + '.mp4')
                proof = dest / 'checks' / folder / (name + '.json')
                temp = movie.with_name('.' + name + '.partial.mp4')
                targets.append((req, temp, movie, proof))
            # A partially published pair can be rebuilt after an interruption.
            # Still check every existing member for a conflicting render.
            if not args.replace:
                done = True
                for req, _, movie, proof in targets:
                    if not args.verify and not movie.exists():
                        done = False
                        continue
                    prior = json.loads(proof.read_text())
                    if prior.get('fine', False) != args.fine:
                        raise ValueError(f'{movie} was made with the other cast detail setting')
                    for k, v in req.items():
                        if prior.get(k) != v:
                            raise ValueError(f'{movie} has a different {k}. Use another output or --replace')
                    result = verify(movie, req, deep=args.verify)
                    if result['mp4_sha256'] != prior['mp4_sha256']:
                        raise ValueError(f'{movie} differs from its checksum')
                if done:
                    print(f'Checked {orientation} {name}  {spec["frames"]} frames  {audio_status}', flush=True)
                    continue
            remaining[(orientation, name)] = targets
    # Check the proofs on both orientations before starting a pair. If
    # one camera already passed, finish the other on its own.
    for orientation in aspects:
        for name in names:
            if (orientation, name) not in remaining:
                continue
            cameras = [remaining.pop((orientation, name))]
            if args.pair and (ORIENTATIONS[1], name) in remaining:
                cameras.append(remaining.pop((ORIENTATIONS[1], name)))
            if shutil.disk_usage(root).free < 2 * (1024 ** 3):
                raise RuntimeError(f'Less than 2 GiB available for the next movie in {root}')
            spec = cameras[0][0][0]
            mode = 'both' if len(cameras) == 2 else orientation
            w, h = spec['width'], spec['height']
            print(f'Rendering {mode} {name} at {w}×{h}  {spec["frames"]} frames', flush=True)
            start = time.monotonic()
            encode(name, cameras)
            # Check every output before publishing any member of the set.
            outputs = [target for group in cameras for target in group]
            results = [verify(temp, req) for req, temp, _, _ in outputs]
            elapsed = round(time.monotonic() - start, 2)
            for (req, temp, movie, proof), result in zip(outputs, results):
                temp.replace(movie)
                receipt = dict(**req, **result, render_seconds=elapsed)
                if not args.curtain and not args.studio:
                    # Require a new HLS path when either encoded master changes,
                    # even on a reprint with identical pose and light settings.
                    receipt['revision_source'] = 'both-masters'
                record(proof, receipt)
                side = req['orientation']
                print(f'Finished {side} {name}  {elapsed:.1f}s  {audio_status}  {movie}', flush=True)
    print(f'Complete  {total} frames in {len(names)*len(aspects)} movies', flush=True)


if __name__ == '__main__':
    try:
        run()
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as e:
        sys.exit(str(e))
