"""Scan the films for background shots: a picture-only render of each (no lyrics, no HUD captions or on-screen
copy: ?lyrics=0&hud=0) at one frame per second, laid out as labelled contact sheets for picking the hero loop's
and the trailer's shots by eye.

    ~/.venvs/iabied-align/bin/python tools/trailer/scan.py [song-key ...] [--base http://127.0.0.1:5262] [--every 1.0] [--sheet-every 2]

Song keys are edit3.json's (easy, andyet, grown, ...). Writes out/trailer/scan/<key>.mp4 (a 480x270 time-lapse:
frame k is the film at k * every seconds) and out/trailer/scan/<key>-<n>.jpg (sheets of 12 x 10 thumbnails, one per
--sheet-every seconds, each labelled with its film time). Needs a dev server that never reloads its pages
(tools/i18n/vite.norld.config.ts).
"""
import argparse, json, math, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/trailer/scan'
W, H = 480, 270
COLS, ROWS, TW, TH = 12, 10, 240, 135
FONT = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 15)


def film_length(n: int) -> float:
    timing = next((ROOT / 'songs').glob(f'{n:02d}-*/timing.json'))
    return json.loads(timing.read_text())['duration']


def render(jobs, base):
    jf = OUT / f'jobs-{jobs[0]["video"]}.json'
    jf.write_text(json.dumps(jobs))
    return subprocess.run(['npx', 'tsx', 'tools/trailer/plates.ts', str(jf), '--base', base, '--pages', '1'], cwd=ROOT).returncode


def sheets(key: str, every: float, sheet_every: float):
    src = OUT / f'{key}.mp4'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(src), '-vf', f'scale={TW}:{TH}:flags=lanczos', '-f', 'rawvideo',
                          '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    size = TW * TH * 3
    frames = [raw[i:i + size] for i in range(0, len(raw) - size + 1, size)]
    stride = max(1, round(sheet_every / every))
    picks = list(range(0, len(frames), stride))
    per = COLS * ROWS
    for page in range(math.ceil(len(picks) / per)):
        sheet = Image.new('RGB', (COLS * TW, ROWS * TH), 'black')
        draw = ImageDraw.Draw(sheet)
        for i, k in enumerate(picks[page * per:(page + 1) * per]):
            x, y = (i % COLS) * TW, (i // COLS) * TH
            sheet.paste(Image.frombytes('RGB', (TW, TH), frames[k]), (x, y))
            t = k * every
            label = f'{int(t // 60)}:{t % 60:04.1f}'
            draw.rectangle([x, y, x + 62, y + 19], fill=(0, 0, 0))
            draw.text((x + 4, y + 1), label, font=FONT, fill=(255, 220, 90))
        out = OUT / f'{key}-{page + 1}.jpg'
        sheet.save(out, quality=82)
        print('  sheet', out.name)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('keys', nargs='*')
    ap.add_argument('--base', default='http://127.0.0.1:5262')
    ap.add_argument('--every', type=float, default=1.0)
    ap.add_argument('--sheet-every', type=float, default=2.0)
    ap.add_argument('--lanes', type=int, default=2, help='films rendered at once (one browser each)')
    a = ap.parse_args()
    songs = {k: v for k, v in json.loads((ROOT / 'tools/trailer/edit3.json').read_text())['songs'].items() if 'video' in v}
    keys = a.keys or list(songs)
    OUT.mkdir(parents=True, exist_ok=True)
    todo = [[{'video': songs[k]['video'], 'w': W, 'h': H, 'from': 0.0, 'frames': math.floor(film_length(songs[k]['n']) / a.every),
              'step': a.every, 'q': '&hud=0', 'out': str(OUT / f'{k}.mp4')}] for k in keys if not (OUT / f'{k}.mp4').exists()]
    with ThreadPoolExecutor(a.lanes) as pool:
        if any(pool.map(lambda jobs: render(jobs, a.base), todo)):
            sys.exit('a scan render failed')
    for k in keys:
        sheets(k, a.every, a.sheet_every)


if __name__ == '__main__':
    main()
