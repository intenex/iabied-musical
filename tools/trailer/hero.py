"""The homepage's hero loop: lyric-free, slow-motion renders of the films, joined by dissolves into a seamless loop,
packaged as adaptive HLS (up to 2160p) so each screen gets the sharpest version its connection can carry.

    ~/.venvs/iabied-align/bin/python tools/trailer/hero.py [--aspect landscape|portrait|both] [--base http://127.0.0.1:5240] [--no-hls]

Shots live in tools/trailer/hero.json: {"rev", "xfade", "sizes": {aspect: [w, h]}, "shots": [{"id", "src", "in", "dur", "speed"}]}
`speed` < 1 renders true slow motion: the studio page draws extra in-between frames (frames are pure functions of time).
Outputs: out/trailer/site/<rev>/hero/<aspect>/master.m3u8 (+ renditions) and hero-<aspect>.jpg; plates cached in out/trailer/plates.
"""
import argparse, json, subprocess, sys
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


def plate(song_dir, video_id, t0, dur, speed, w, h, base):
    """A lyric-free render of `dur` seconds of output, covering dur*speed seconds of the film."""
    out = OUT / 'plates' / f'hero_{song_dir}_{t0:.3f}_{dur:.2f}_{speed:.2f}_{w}x{h}.mp4'
    if out.exists(): return out
    out.parent.mkdir(parents=True, exist_ok=True)
    fps = FPS / speed
    raw = out.with_suffix('.raw.mp4')
    sh(['npx', 'tsx', 'render/render.ts', '--video', video_id, '--base', base, '--w', str(w), '--h', str(h), '--fps', f'{fps:.4f}',
        '--from', f'{t0:.4f}', '--to', f'{t0 + dur * speed + 0.05:.4f}', '--q', '&lyrics=0&spp=3', '--workers', '6', '--crf', '12',
        '--audio', str(OUT / 'no-audio.m4a'), '--out', str(raw)], cwd=ROOT)
    # retime to 30 fps: every rendered frame becomes one output frame (true slow motion, no interpolation)
    sh(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-vf', f'setpts=N/({FPS}*TB)', '-r', str(FPS), '-frames:v', str(round(dur * FPS)),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', str(out)])
    raw.unlink()
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--aspect', default='both')
    ap.add_argument('--base', default='http://127.0.0.1:5240')
    ap.add_argument('--no-hls', action='store_true')
    a = ap.parse_args()
    spec = json.loads((ROOT / 'tools/trailer/hero.json').read_text())
    edit = json.loads((ROOT / 'tools/trailer/edit2.json').read_text())
    songs = edit['songs']
    X = spec.get('xfade', 0.6)
    site = OUT / 'site' / spec['rev'] / 'hero'
    for aspect in (['landscape', 'portrait'] if a.aspect == 'both' else [a.aspect]):
        w, h = spec['sizes'][aspect]
        parts = []
        for s in spec['shots']:
            so = songs[s['src']]
            parts.append((plate(f"{so['n']:02d}", so['video'], s['in'], s['dur'], s.get('speed', 1.0), w, h, a.base), s['dur']))
            print(f"  plate {s['id']} {aspect}")
        # dissolve chain, then fold the tail into the head so the loop never jumps
        inputs, fc, off, last = [], '', 0.0, '0:v'
        for i, (p, d) in enumerate(parts):
            inputs += ['-i', str(p)]
        total = sum(d for _, d in parts) - X * (len(parts) - 1)
        off = parts[0][1] - X
        for i in range(1, len(parts)):
            fc += f'[{last}][{i}:v]xfade=transition=fade:duration={X}:offset={off:.3f}[x{i}];'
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
