#!/usr/bin/env python3
"""Change some seconds of a live film when its master isn't on this machine.

  python3 tools/mvqa/livepatch.py ice-cream en 59.1667-63.1334
  python3 tools/mvqa/livepatch.py sixteen-hours ja 45.7667-49.95,229.4-233.1
  LOCAL=r19 python3 tools/mvqa/livepatch.py shut-it-down en 140-148,156-160     (r19 is packed here and not live yet; whole 4 s pieces)

It downloads the film's live stream, renders the given seconds from the page (BASE, default http://127.0.0.1:5180: the preview
of the commit being released), lays them into the decoded 1080p stream, and packs the result with tools/mvqa/hlspatch.py: every
4 s piece the change doesn't touch stays byte for byte the live one. For English it also makes the two 720p files.

  out/live/SONG-LANG/rN/                     the live stream
  out/masters/SONG-LANG-1920x1080.mp4        the patched film (and 1080x1920)
  out/pages/iabied-SONG/[ja/|zh-hans/]SONG/rN+1/
  public/films/SONG-720p.mp4, -720x1280.mp4  English

The ranges are whole shots: they start and end on cuts. The frame before and the frame after each are rendered too and compared
with the live film: under SEAM_DB the page no longer draws the film that's live, and it stops. A section of the song that can't
be set up here (a downloaded model that isn't on this machine) is no trouble as long as no new second is in it. Every step is skipped if its
result is there. At the end it removes what it made on the way (the download, the new seconds and the two 1080p films, 2 GB);
KEEP=1 leaves them. Then look at the new stream (ffmpeg reads its master.m3u8), and publish as docs/11-editing.md says.
"""
import json, os, re, shutil, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); os.chdir(ROOT)
BASE = os.environ.get('BASE', 'http://127.0.0.1:5180')
FPS, SEAM_DB = 30, 35.0
VIEWS = {'landscape': (1920, 1080), 'portrait': (1080, 1920)}
if not re.fullmatch(r'[a-z0-9-]+', sys.argv[1]) or sys.argv[2] not in ('en', 'ja', 'zh-Hans'): sys.exit(__doc__)
song, lang, ranges = sys.argv[1], sys.argv[2], [tuple(round(float(x) * FPS) for x in r.split('-')) for r in sys.argv[3].split(',')]


def say(*a): print(time.strftime('%H:%M:%S'), song, lang, *a, flush=True)
def run(*c, **k): return subprocess.run([str(x) for x in c], check=True, stdin=subprocess.DEVNULL, **k)
def out(*c): return run(*c, capture_output=True, text=True).stdout


def fetch(url, path=None):
    get = ['curl', '-sf', '--retry', '5', '--max-time', '120', url]
    if path is None: return out(*get)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    run(*get, '-o', path + '.part'); os.replace(path + '.part', path)


def failed(log, a, b):
    """the sections that didn't load in this render and play within frames a to b"""
    ids = set(re.findall(r'section (\S+) (?:setup |prepare |update )?failed', open(log).read()))
    return [i for i in ids if i not in sections or sections[i][0] * FPS - 1 < b and a < sections[i][1] * FPS + 1]


score, landscape, sections = json.loads(out('npx', 'tsx', '-e', f"""
import fs from 'fs'; import {{ SONGS }} from './src/content/catalog.ts'; import {{ applyTiming }} from './src/score/timing.ts'; import score from './src/videos/{song}/score.ts';
const f = SONGS.find((s) => s.id === '{song}')!.film!, m = applyTiming(score as any, JSON.parse(fs.readFileSync('public/timing/{song}.json', 'utf8'))).map;
console.log(JSON.stringify([f.score, f.landscape, Object.fromEntries((score as any).sections.map((s: any) => [s.id, [m.barToTime(s.bar), m.barToTime(s.bar + s.bars)]]))]));""").strip().splitlines()[-1])
if lang != 'en':
    tr = json.load(open('src/i18n/film-revs.json'))[lang]
    landscape = f"{tr.get('moved', {}).get(song, tr['site'])}/{song}/{tr['revs'][song]}/landscape/master.m3u8"
base, rev = re.match(r'(https://.*/(r\d+))/landscape/', landscape).groups()
live = f'out/live/{song}-{lang}/{rev}'
if os.environ.get('LOCAL'):  # LOCAL=r19: change the version packed here, not yet live
    rev = os.environ['LOCAL']; base = live = f'out/pages/iabied-{song}/' + ('' if lang == 'en' else lang.lower() + '/') + f'{song}/{rev}'
new = f"out/pages/iabied-{song}/{'' if lang == 'en' else lang.lower() + '/'}{song}/r{int(rev[1:]) + 1}"
if os.path.exists(f'out/live/{song}-{lang}.done') and os.path.exists(new): say(new, 'is there already'); sys.exit()
say(base, '->', new)

# ---- the live stream
os.makedirs(f'out/live/{song}-{lang}', exist_ok=True)
if base != live and not os.path.exists(live + '/ok'):
    jobs = []
    for v in VIEWS:
        m = fetch(f'{base}/{v}/master.m3u8'); os.makedirs(f'{live}/{v}', exist_ok=True); open(f'{live}/{v}/master.m3u8', 'w').write(m)
        for rung in re.findall(r'^(\S+)/index\.m3u8$', m, re.M):
            if not re.fullmatch(r'v(1080|720|480|360)', rung): sys.exit(f'{v}: unexpected rung {rung!r}')
            p = fetch(f'{base}/{v}/{rung}/index.m3u8'); os.makedirs(f'{live}/{v}/{rung}', exist_ok=True); open(f'{live}/{v}/{rung}/index.m3u8', 'w').write(p)
            names = re.findall(r'URI="([^"]+)"', p) + re.findall(r'^([^#\s]\S*)$', p, re.M)
            # (these names become file names here: only what render/hls.sh writes)
            odd = [f for f in names if not re.fullmatch(r'(seg_\d+\.m4s|init_\d+\.mp4)', f)]
            if odd: sys.exit(f'{v}/{rung}: unexpected file {odd[0]!r}')
            jobs += [f'{v}/{rung}/{f}' for f in names]
    with ThreadPoolExecutor(12) as ex: list(ex.map(lambda f: os.path.exists(f'{live}/{f}') or fetch(f'{base}/{f}', f'{live}/{f}'), jobs))
    open(live + '/ok', 'w').write(str(len(jobs))); say(len(jobs), 'files of the live stream')

audio = f'public/audio/{song}.m4a'
for v, (w, h) in VIEWS.items():
    film_ = f'out/masters/{song}-{lang}-{w}x{h}.mp4'; old = f'{live}/{v}/v1080/index.m3u8'
    if os.path.exists(film_ + '.patch.json'): continue
    total = int(out('ffprobe', '-v', 'error', '-allowed_extensions', 'ALL', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', old).split()[0].strip(','))
    # ---- the new seconds, with a frame either side
    clips = []
    for a, b in ranges:
        b = min(b, total); a0, b0 = max(0, a - 1), min(total, b + 1)
        clip = f'out/live/{song}-{lang}/{v}-{a}-{b}.mp4'
        if not os.path.exists(clip):
            run('nice', '-n', '10', 'npx', 'tsx', 'render/render.ts', '--video', score, '--w', w, '--h', h, '--workers', 2, '--base', BASE, '--from', f'{a0 / FPS:.9f}', '--to', f'{b0 / FPS + 1e-4:.9f}', '--warm', 30,
                '--crf', 12, *([] if lang == 'en' else ['--q', f'&lang={lang}']), '--audio', audio, '--out', clip + '.part.mp4', stdout=open(clip + '.log', 'w'), stderr=subprocess.STDOUT,
                env={**os.environ, 'ALLOW_SECTION_ERRORS': '1'})
            if failed(clip + '.log', a0, b0): sys.exit(f'{clip}.log: {failed(clip + ".log", a0, b0)} did not load, and the new seconds are in it')
            os.replace(clip + '.part.mp4', clip)
        n = int(out('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', clip).split()[0].strip(','))
        if n < b0 - a0: sys.exit(f'{clip}: {n} frames, expected {b0 - a0}')
        # ---- the seams
        for f, k in ((a0, 0), (b0 - 1, b0 - 1 - a0)):
            if a <= f < b: continue
            # at a quarter of the size, where film grain averages out (No. 10's alone is 28 dB) and a camera one frame off still shows;
            # counted from the first frame, as the film below is put together: the stream starts two frames in, so a seek lands beside it
            one = lambda i, n, name: f'[{i}:v]trim=start_frame={n}:end_frame={n + 1},setpts=PTS-STARTPTS,format=yuv420p,scale=iw/4:-2:flags=area[{name}]'
            r = subprocess.run(['nice', '-n', '10', 'ffmpeg', '-nostdin', '-hide_banner', '-nostats', '-allowed_extensions', 'ALL', '-i', old, '-i', clip,
                                '-frames:v', '1', '-lavfi', f"{one(0, f, 'p')};{one(1, k, 'q')};[p][q]psnr", '-f', 'null', '-'], capture_output=True, text=True).stderr
            m = re.search(r'PSNR y:([0-9.]+|inf)', r); db = 99. if m and m[1] == 'inf' else float(m[1]) if m else 0
            say(v, f'seam at {f / FPS:.2f} s: {db:.1f} dB')
            if db < SEAM_DB: sys.exit(f'{v}: at {f / FPS:.3f} s the page draws something else than the live film ({db:.1f} dB): check the range, or the film changed')
        clips.append((a, b, a0, clip))
    # ---- the whole film: live, new, live, ...
    parts, chain, at = [], [], 0
    for i, (a, b, a0, clip) in enumerate(clips):
        if a > at: chain.append(f'[0:v]trim=start_frame={at}:end_frame={a},setpts=PTS-STARTPTS,format=yuv420p[l{i}]'); parts.append(f'[l{i}]')
        chain.append(f'[{i + 1}:v]trim=start_frame={a - a0}:end_frame={b - a0},setpts=PTS-STARTPTS,format=yuv420p[n{i}]'); parts.append(f'[n{i}]'); at = b
    if at < total: chain.append(f'[0:v]trim=start_frame={at},setpts=PTS-STARTPTS,format=yuv420p[tail]'); parts.append('[tail]')
    os.makedirs('out/masters', exist_ok=True)
    run('nice', '-n', '10', 'ffmpeg', '-nostdin', '-v', 'error', '-y', '-allowed_extensions', 'ALL', '-i', old, *[x for c in clips for x in ('-i', c[3])],
        '-filter_complex', ';'.join(chain) + ';' + ''.join(parts) + f'concat=n={len(parts)}:v=1:a=0,fps={FPS}[v]', '-map', '[v]', '-map', '0:a', '-c:a', 'copy', '-bsf:a', 'aac_adtstoasc',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 12, '-g', 120, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', film_ + '.part.mp4')
    n = int(out('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', film_ + '.part.mp4').split()[0].strip(','))
    if n != total: sys.exit(f'{film_}: {n} frames, the live film has {total}')
    os.replace(film_ + '.part.mp4', film_)
    json.dump(dict(frames=total, master=f'live {rev}', plan=[dict(frames=[a, b]) for a, b, *_ in clips]), open(film_ + '.patch.json', 'w'))
    say(v, 'film', n, 'frames')

films = [f'out/masters/{song}-{lang}-{w}x{h}.mp4' for w, h in VIEWS.values()]
if not os.path.exists(new):
    run('nice', '-n', '10', 'python3', 'tools/mvqa/hlspatch.py', '--old', live, '--new', new, '--l', films[0], '--p', films[1])
    hdr = 'render/hls.sh'; t = open(hdr).read(); open(f'out/pages/iabied-{song}/_headers', 'w').write(t[t.index("<<'H'\n") + 6:t.index('\nH\n') + 1])
    say('stream', new)
if lang == 'en':
    for f, scale, o in ((films[0], '1280:720', '720p'), (films[1], '720:1280', '720x1280')):
        o = f'public/films/{song}-{o}.mp4'
        if os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(f): continue
        log = f + '.pass'
        two = ['nice', '-n', '10', 'ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', f, '-vf', f'scale={scale}', '-sws_flags', 'lanczos', '-c:v', 'libx264', '-preset', 'slow', '-b:v', '1250k', '-passlogfile', log]
        run(*two, '-pass', 1, '-an', '-f', 'mp4', '/dev/null'); run(*two, '-maxrate', '2500k', '-bufsize', '5000k', '-pass', 2, '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', o)
        for x in ('-0.log', '-0.log.mbtree'):
            if os.path.exists(log + x): os.remove(log + x)
    say('720p files')
open(f'out/live/{song}-{lang}.done', 'w').write(new + '\n')
if os.environ.get('KEEP') != '1':
    shutil.rmtree(f'out/live/{song}-{lang}')
    for f in films: os.remove(f); os.remove(f + '.patch.json')
say('done')
