"""Local MP4 backups for the June and Felix streams. Preserve the released AAC packets."""
import json
import subprocess
from fractions import Fraction

from movies import AUDIO, audio_hash, streams

MAX_BYTES = 24 * 1024**2
FF = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-threads', '2']


def check(path, sound, frames, size):
    with path.open('rb') as file:
        if path.stat().st_size >= MAX_BYTES or b'moov' not in file.read(64):
            raise ValueError(f'Expected a compact fast-start movie at {path}')
    video, audio = streams(path)
    if (video['codec_name'] != 'h264' or audio['codec_name'] != 'aac'
            or (video['width'], video['height']) != size or int(video['nb_frames']) != frames
            or any(abs(float(s['start_time'])) > .0001 for s in (video, audio))
            or abs(float(audio['duration']) - frames/30) > .06 or audio_hash(path) != sound):
        raise ValueError(f'Picture or dialogue changed at {path}')
    data = subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts',
        '-of', 'json', path
    ], timeout=45)
    stamps = sorted(p['pts'] for p in json.loads(data)['packets'])
    tick = Fraction(video['time_base']) * 30
    if len(stamps) != frames or any(tick * pts != frame for frame, pts in enumerate(stamps)):
        raise ValueError(f'Frame stepping changed at {path}')


def film_copy(folder, target, source):
    """Rewrap the highest suitable checked rendition up to 720p. No new encode."""
    target.parent.mkdir(exist_ok=True, parents=True)
    audio = AUDIO / (source['scene'] + '.m4a')
    for w, h in ((1280, 720), (854, 480), (640, 360)):
        level = folder / f'v{h}'
        if sum(p.stat().st_size for p in level.glob('*.m4s')) > 24_100_000:
            continue
        subprocess.run([*FF, '-protocol_whitelist', 'file', '-i', level/'index.m3u8',
                        '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy',
                        '-movflags', '+faststart', '-y', target], check=True, timeout=60)
        if target.stat().st_size < MAX_BYTES:
            size = (w, h) if source['orientation'] == 'landscape' else (h, w)
            check(target, source['aac_sha256'], source['frames'], size)
            return
    raise ValueError(f'No compact rendition fits for {target}')


def study_copy(source, target, frames):
    """Comparison reels have only one streaming quality. Keep both panels in sync."""
    video, audio = streams(source)[:2]
    # Leave room for the soundtrack, index, and a full second of encoder buffer.
    rate = min(4_000_000, int(22 * 1024**2 * 8 / (frames/30 + 1)) - int(audio['bit_rate']))
    if rate < 1_000_000:
        raise ValueError(f'Check study length and audio rate for {source}')
    subprocess.run([*FF, '-i', source, '-map', '0:v:0', '-map', '0:a:0', '-map_chapters', '-1',
                    '-c:v', 'libx264', '-preset', 'fast', '-threads', '3', '-g', '60',
                    '-b:v', str(rate), '-maxrate', str(rate), '-bufsize', str(rate),
                    '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                    '-colorspace', 'bt709', '-c:a', 'copy', '-movflags', '+faststart', target],
                   check=True, timeout=900)
    check(target, audio_hash(source), frames, (video['width'], video['height']))
