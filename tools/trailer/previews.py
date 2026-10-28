"""Cut the homepage's silent song previews: one seamless loop + poster per song, in two sizes.

    ~/.venvs/iabied-align/bin/python tools/trailer/previews.py [song-id ...] [--base http://127.0.0.1:5240]

Picks live in tools/trailer/previews.json: {"<song-id>": {"in": seconds, "dur": seconds}}.
Each loop is a picture-only render of the film (hero.plate: the studio page with ?lyrics=0&hud=0, 1280x720), and its
last 0.6 s cross-fades into its first frames, so it repeats without a jump. Outputs, in
out/trailer/site/<rev>/previews/: <id>.mp4/.jpg (1280x720) and <id>-sm.mp4/.jpg (640x360) for small or slow screens.
"""
import json, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hero

ROOT = Path(__file__).resolve().parents[2]
REV = json.loads((ROOT / 'tools/trailer/hero.json').read_text())['rev']
SONGS = {v['id']: v for v in json.loads((ROOT / 'tools/trailer/edit2.json').read_text())['songs'].values()}
BASE = sys.argv[sys.argv.index('--base') + 1] if '--base' in sys.argv else 'http://127.0.0.1:5240'
OUT = ROOT / f'out/trailer/site/{REV}/previews'
X = 0.6  # loop cross-fade


def cut(song_id: str, pick: dict):
    OUT.mkdir(parents=True, exist_ok=True)
    t, dur = pick['in'], pick.get('dur', 5.0)
    so = SONGS[song_id]
    src, _ = hero.plate_job(f"{so['n']:02d}", so['video'], t, dur + X, 1.0, 1280, 720, hud=False)
    for suffix, (w, h), crf in (('', (1280, 720), 25), ('-sm', (640, 360), 27)):
        fc = (f"[0:v]scale={w}:{h}:flags=lanczos,setsar=1,split[a][b];"
              f"[a]trim=start={X},setpts=PTS-STARTPTS[A];[b]trim=end={X},setpts=PTS-STARTPTS[B];"
              f"[A][B]xfade=transition=fade:duration={X}:offset={dur - X:.3f},format=yuv420p[v]")
        mp4 = OUT / f'{song_id}{suffix}.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-filter_complex', fc, '-map', '[v]', '-an', '-c:v', 'libx264',
                        '-preset', 'slow', '-crf', str(crf), '-profile:v', 'high', '-movflags', '+faststart', '-x264-params', 'keyint=60', str(mp4)], check=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{X + pick.get("posterAt", 0.2):.3f}', '-i', str(src), '-frames:v', '1',
                        '-vf', f'scale={w}:{h}:flags=lanczos', '-q:v', '4', str(OUT / f'{song_id}{suffix}.jpg')], check=True)
        print(f'{song_id}{suffix}: {mp4.stat().st_size // 1024} KB')


if __name__ == '__main__':
    picks = json.loads((ROOT / 'tools/trailer/previews.json').read_text())
    ids = [x for x in sys.argv[1:] if not x.startswith('--') and x != BASE]
    todo = ids or list(picks)
    hero.render_jobs([hero.plate_job(f"{SONGS[i]['n']:02d}", SONGS[i]['video'], picks[i]['in'], picks[i].get('dur', 5.0) + X, 1.0, 1280, 720, hud=False)[1]
                      for i in todo], BASE)
    for sid in todo:
        cut(sid, picks[sid])
