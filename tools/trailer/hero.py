"""The homepage's hero loop: lyric-free, slow-motion renders of the films, joined by dissolves into a seamless loop,
packaged as adaptive HLS (up to 2160p) so each screen gets the sharpest version its connection can carry.

    ~/.venvs/iabied-align/bin/python tools/trailer/hero.py [--aspect landscape|portrait|both] [--base http://127.0.0.1:5240] [--no-hls]

Shots live in tools/trailer/hero.json: {"rev", "xfade", "hud", "sizes": {aspect: [w, h]}, "reuse"?: {aspect: [[w, h], ...]},
"shots": [{"id", "src", "in", "dur", "speed", "hud"?, "native"?}]}
`reuse`: larger sizes of the same shape whose plates, when already rendered, stand in for a shot (downscaled, never
up): until the final pass the hero is made at 1080p (the user, 2026-10-29), from the 4K plates where they exist.
(`hud`: false renders picture-only plates, without the films' captions and frame chrome; the spec's `hud` is the default)
`speed` < 1 renders true slow motion: the studio page draws extra in-between frames (frames are pure functions of time).
`native`: a shot of a staged song (docs/numbers.md), filmed by the stage program itself (STAGE, default out/numbers/stage-rel;
JF_SLOW). The page only has its 30 pictures a second, which would stutter in slow motion.
Outputs: out/trailer/site/<rev>/hero/<aspect>/master.m3u8 (+ renditions) and hero-<aspect>.jpg; plates cached in out/trailer/plates.
"""
import argparse, json, os, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/trailer'
FPS = 30
LADDER = {  # (height, video kbps, max kbps) per rendition, tallest first; widths follow the aspect
    'landscape': [(2160, 9000, 12000), (1440, 5200, 7000), (1080, 3200, 4500), (720, 1600, 2300), (480, 750, 1100)],
    'portrait': [(2560, 6500, 9000), (1920, 4200, 6000), (1280, 2000, 2800), (854, 900, 1300)],
}


def sh(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode:
        sys.exit(f'failed: {" ".join(map(str, cmd))[:300]}\n{r.stderr[-1500:]}{r.stdout[-500:]}')
    return r.stdout


def plate_job(song_dir, video_id, t0, dur, speed, w, h, hud=True):
    """`dur` seconds of output covering dur*speed seconds of the film: speed < 1 renders extra in-between frames.
    hud=False renders the picture only (?hud=0: no captions, labels or frame chrome)."""
    out = OUT / 'plates' / f'hero_{song_dir}_{t0:.3f}_{dur:.2f}_{speed:.2f}_{w}x{h}{"" if hud else "_nohud"}.mp4'
    job = {'video': video_id, 'w': w, 'h': h, 'from': t0, 'frames': round(dur * FPS), 'step': speed / FPS, 'out': str(out)}
    return out, job if hud else {**job, 'q': '&hud=0'}


def render_jobs(jobs, base, pages=None):
    pages = pages or int(os.environ.get('PLATE_PAGES', '3'))  # previews.py calls without pages: PLATE_PAGES caps it
    jobs = [j for j in jobs if not Path(j['out']).exists()]
    if not jobs: return
    jf = OUT / 'plates-hero.json'
    jf.write_text(json.dumps(jobs))
    print(f'  rendering {len(jobs)} plates')
    r = subprocess.run(['npx', 'tsx', 'tools/trailer/plates.ts', str(jf), '--base', base, '--pages', str(pages)], cwd=ROOT)
    if r.returncode: sys.exit('plate rendering failed')


def film(song, job, speed):
    """One shot of a staged song, from the stage program, ahead of any long native render."""
    out = Path(job['out'])
    if out.exists(): return
    out.parent.mkdir(parents=True, exist_ok=True); part = out.with_name(out.stem + '.part.mp4')
    stage, w, h = os.environ.get('STAGE', 'out/numbers/stage-rel'), job['w'], job['h']
    print(f'  filming {song} from {job["from"]} s', flush=True)
    sh(['bash', 'tools/dev/go-first.sh', 'bash', '-o', 'pipefail', '-c',
        f'JF_SLOW={speed} {stage} {song} {w} {h} 16 {round(job["from"] * FPS / speed)} {job["frames"]} | ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s {w}x{h} -r {FPS} -i - '
        f'-c:v libx264 -preset medium -crf 12 -pix_fmt yuv420p "{part}"'], cwd=ROOT)
    part.rename(out)


def plate(song_dir, video_id, t0, dur, speed, w, h, base):
    out, job = plate_job(song_dir, video_id, t0, dur, speed, w, h)
    render_jobs([job], base)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--aspect', default='both')
    ap.add_argument('--base', default='http://127.0.0.1:5240')
    ap.add_argument('--no-hls', action='store_true')
    ap.add_argument('--pages', type=int, default=3, help='parallel render pages (one browser each); 1 is gentlest on the GPU at 4K')
    a = ap.parse_args()
    spec = json.loads((ROOT / 'tools/trailer/hero.json').read_text())
    edit = json.loads((ROOT / 'tools/trailer/edit2.json').read_text())
    songs = edit['songs']
    X = spec.get('xfade', 0.6)
    site = OUT / 'site' / spec['rev'] / 'hero'
    for aspect in (['landscape', 'portrait'] if a.aspect == 'both' else [a.aspect]):
        w, h = spec['sizes'][aspect]
        made = []
        for s in spec['shots']:
            args = (f"{songs[s['src']]['n']:02d}", songs[s['src']]['video'], s['in'], s['dur'], s.get('speed', 1.0))
            hud = s.get('hud', spec.get('hud', True))
            bigger = [plate_job(*args, bw, bh, hud) for bw, bh in spec.get('reuse', {}).get(aspect, []) if bw * h == bh * w and bw > w]
            made.append(next((pj for pj in bigger if pj[0].exists()), plate_job(*args, w, h, hud)))
        for (_, j), s in zip(made, spec['shots']):
            if s.get('native'): film(songs[s['src']]['id'], j, s.get('speed', 1.0))
        render_jobs([j for _, j in made], a.base, a.pages)
        # each plate's real length (whole frames: 4.47 s is 134 frames, 4.467 s): offsets from nominal lengths drift, and
        # a dissolve whose first stream ends early turns into a hard cut mid-fade (the loop's 55 s join in r4/r5)
        parts = [(p, j['frames'] / FPS) for (p, j), s in zip(made, spec['shots'])]
        # every plate to the hero's size (a reused larger plate is scaled down), then the dissolve chain, then fold the
        # tail into the head so the loop never jumps
        inputs, fc, off, last = [], '', 0.0, 'p0'
        for i, (p, d) in enumerate(parts):
            inputs += ['-i', str(p)]
            fc += f'[{i}:v]scale={w}:{h}:flags=lanczos,setsar=1[p{i}];'
        total = sum(d for _, d in parts) - X * (len(parts) - 1)
        off = parts[0][1] - X
        for i in range(1, len(parts)):
            fc += f'[{last}][p{i}]xfade=transition=fade:duration={X}:offset={off:.3f}[x{i}];'
            last = f'x{i}'; off += parts[i][1] - X
        L = total - X  # loop length
        fc += (f'[{last}]split[sa][sb];[sa]trim=start={X},setpts=PTS-STARTPTS[A];[sb]trim=end={X},setpts=PTS-STARTPTS[B];'
               f'[A][B]xfade=transition=fade:duration={X}:offset={L - X:.3f},format=yuv420p[v]')
        mez = OUT / f'hero-{aspect}-{w}x{h}.mp4'
        sh(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', fc, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
            '-pix_fmt', 'yuv420p', str(mez)])
        print(f'  -> {mez} ({L:.1f} s loop)')
        site.mkdir(parents=True, exist_ok=True)
        sh(['ffmpeg', '-v', 'error', '-y', '-ss', '1.0', '-i', str(mez), '-frames:v', '1', '-vf', f'scale={min(w, 1920 if w > h else 1080)}:-2',
            '-q:v', '4', str(site / f'hero-{aspect}.jpg')])
        # a light progressive MP4 of the same loop: the fallback for slow connections, save-data and failed streams
        fw, fh = (1280, 720) if aspect == 'landscape' else (720, 1280)
        sh(['ffmpeg', '-v', 'error', '-y', '-i', str(mez), '-an', '-vf', f'scale={fw}:{fh}:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow',
            '-crf', '26', '-maxrate', '1500k', '-bufsize', '3000k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-x264-params', 'keyint=60',
            str(site.parent / f'loop-{fw}x{fh}.mp4')])
        if a.no_hls: continue
        hls(mez, site / aspect, aspect, w, h)


def hls(src, out, aspect, w, h):
    """Video-only adaptive HLS: fMP4 segments of 4 s, one rendition per rung that fits the source."""
    rungs = [r for r in LADDER[aspect] if r[0] <= (h if aspect == 'landscape' else h)]
    out.mkdir(parents=True, exist_ok=True)
    n = len(rungs)
    split = f'[0:v]split={n}' + ''.join(f'[s{i}]' for i in range(n)) + ';'
    scales = ''.join(f'[s{i}]scale=-2:{r[0]}:flags=lanczos[v{i}];' if aspect == 'landscape' else f'[s{i}]scale={round(r[0] * w / h / 2) * 2}:{r[0]}:flags=lanczos[v{i}];'
                     for i, r in enumerate(rungs))
    maps, rates = [], []
    for i, (ht, kb, mx) in enumerate(rungs):
        maps += ['-map', f'[v{i}]']
        rates += [f'-b:v:{i}', f'{kb}k', f'-maxrate:v:{i}', f'{mx}k', f'-bufsize:v:{i}', f'{mx * 2}k']
    sh(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-filter_complex', (split + scales).rstrip(';'), *maps,
        '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '120', '-keyint_min', '120', '-sc_threshold', '0', *rates,
        '-f', 'hls', '-hls_time', '4', '-hls_playlist_type', 'vod', '-hls_segment_type', 'fmp4', '-hls_flags', 'independent_segments',
        '-master_pl_name', 'master.m3u8', '-hls_segment_filename', str(out / 'v%v/seg_%03d.m4s'),
        '-var_stream_map', ' '.join(f'v:{i},name:{r[0]}' for i, r in enumerate(rungs)), str(out / 'v%v/index.m3u8')])
    print(f'  hls {aspect}: {sum(1 for _ in out.rglob("*"))} files')


if __name__ == '__main__':
    main()
