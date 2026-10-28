"""Cut the homepage's silent song previews: one seamless loop + poster per song.

    python3 tools/trailer/previews.py [song-id ...]

Picks live in tools/trailer/previews.json: {"<song-id>": {"in": seconds, "dur": seconds, "size": "960x540"}}.
Each loop is cut from the song's released 1080p master (picture only) and its last 0.6 s cross-fades into
its first frames, so it repeats without a jump. Output: out/trailer/site/<rev>/previews/<id>.mp4 + .jpg.
"""
import json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REV = json.loads((ROOT / 'tools/trailer/edit.json').read_text()).get('rev', 'r1')
OUT = ROOT / f'out/trailer/site/{REV}/previews'
X = 0.6  # loop cross-fade


def master(song_id: str) -> Path:
    hits = sorted((ROOT / 'out/release/mv/b474a583').glob(f'*-{song_id}-1920x1080.mp4'))
    if not hits: sys.exit(f'no master for {song_id}')
    return hits[0]


def cut(song_id: str, pick: dict):
    OUT.mkdir(parents=True, exist_ok=True)
    w, h = map(int, pick.get('size', '960x540').split('x'))
    t, dur = pick['in'], pick.get('dur', 5.0)
    src = master(song_id)
    fc = (f"[0:v]scale={w}:{h}:flags=lanczos,setsar=1,split[a][b];"
          f"[a]trim=start={X},setpts=PTS-STARTPTS[A];[b]trim=end={X},setpts=PTS-STARTPTS[B];"
          f"[A][B]xfade=transition=fade:duration={X}:offset={dur - X:.3f},format=yuv420p[v]")
    mp4 = OUT / f'{song_id}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.3f}', '-t', f'{dur + X:.3f}', '-i', str(src), '-filter_complex', fc,
                    '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(pick.get('crf', 26)), '-profile:v', 'high',
                    '-movflags', '+faststart', '-x264-params', 'keyint=60', str(mp4)], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t + X + pick.get("posterAt", 0.2):.3f}', '-i', str(src), '-frames:v', '1',
                    '-vf', f'scale={w}:{h}:flags=lanczos', '-q:v', '4', str(OUT / f'{song_id}.jpg')], check=True)
    print(f'{song_id}: {mp4.stat().st_size // 1024} KB')


if __name__ == '__main__':
    picks = json.loads((ROOT / 'tools/trailer/previews.json').read_text())
    for sid in (sys.argv[1:] or picks):
        cut(sid, picks[sid])
