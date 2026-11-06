"""Build the musical's trailer from tools/trailer/edit.json.

    ~/.venvs/iabied-align/bin/python tools/trailer/build.py [--aspect landscape|portrait|both] [--audio-only] [--draft]

The edit is one ordered list of shots (picture) plus free audio events (beds, sound effects).
Every song shot is cut from that song's released 1080p master, so its burned-in read-along lyric
matches the audio. In-points are keyed to lyric text (`line`), resolved through songs/NN/timing.json.

Shot fields:
  id                    unique name (audio events and docs refer to it)
  src                   song key from `songs` in edit.json
  line / n / words      lyric line text, which occurrence (1-based), optional [first, last] word index
  pre / post            seconds of picture before the first word / after the last word
  in / dur              explicit source in-point and duration (instead of a line)
  shift                 slide the picture window by this many seconds (audio follows unless audioIn is set)
  portrait              {in?, shift?} overrides for the 9:16 cut
  audio                 'mix' (default) | 'vocals' | 'inst' | 'none': which stem plays under the shot
  gain / lufs           audio gain in dB, or a loudness target for the shot's audio (integrated LUFS)
  lead / tail           audio starts this much before the cut / runs this much after it (J/L cuts)
  trimHead / trimTail   start the picture later / end it earlier, on the film's own cut (audio pre-roll kept)
  afade                 [in, out] audio fades in seconds (default [0.006, 0.02])
  fade                  [in, out] picture fades from/to black in seconds
  card                  render a title card (from `cards`) as the shot instead of footage
  overlay               a card id composited over the footage (tags), with overlayAt seconds
  black                 seconds of black (a shot with no source)
Audio events (`audio` list): {sfx | src+stem+in, at: shotId, offset, dur?, gain, fade:[in,out]}.
"""
from __future__ import annotations

import argparse, json, math, subprocess, sys, hashlib
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import lfilter

ROOT = Path(__file__).resolve().parents[2]
DROP = Path.home() / 'Dropbox/code/iabied-musical'
CODE = Path.home() / 'code/iabied-musical'  # the main checkout: a worktree finds the stems (gitignored) there
SR, FPS = 48000, 30
SIZES = {'landscape': (1920, 1080), 'portrait': (1080, 1920)}
OUT = ROOT / 'out/trailer'


def run(cmd: list[str]):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f'command failed: {" ".join(cmd)}\n{r.stderr[-2000:]}')
    return r.stdout


def frames(sec: float) -> int:
    return int(round(sec * FPS))


# ---------------------------------------------------------------- sources
class Song:
    def __init__(self, key: str, spec: dict):
        self.key, self.n, self.id = key, spec['n'], spec['id']
        self.dir = f"{self.n:02d}-{self.id}"
        rel = spec.get('rev', '406a5ade')  # the last release of all 19 films (its masters are kept)
        self.video = {'landscape': ROOT / f'out/release/mv/{rel}/{self.dir}-1920x1080.mp4',
                      'portrait': ROOT / f'out/release/mv/{rel}/{self.dir}-1080x1920.mp4'}
        # the song's mixed audio: the take every release muxes into its film (render.ts --audio), so the trailer
        # never depends on a release folder that may be archived (spec 'audio' overrides it)
        self.audio = ROOT / spec.get('audio', f'public/audio/{self.id}.m4a')
        self.timing = json.loads((ROOT / f'songs/{self.dir}/timing.json').read_text())
        self._stems = None

    def stems(self) -> dict[str, Path]:
        if self._stems is None:
            for root in (ROOT, CODE, DROP):
                for meta in sorted((root / f'songs/{self.dir}/work/stems').glob('*/meta.json')):
                    if json.loads(meta.read_text())['audio'].endswith(f'{self.dir}/audio/take1.wav'):
                        self._stems = {'vocals': meta.parent / 'vocals.wav', 'inst': meta.parent / 'no_vocals.wav'}
                        return self._stems
            sys.exit(f'no stems for {self.dir}')
        return self._stems

    def line(self, text: str, n: int = 1, words: list[int] | None = None) -> tuple[float, float]:
        norm = lambda s: ''.join(c for c in s.lower() if c.isalnum() or c == ' ').split()
        want = norm(text)
        hits = [l for l in self.timing['lines'] if norm(l['text']) == want]
        if len(hits) < n:
            # allow a prefix match ("Shut it down!" inside a longer line)
            hits = [l for l in self.timing['lines'] if norm(l['text'])[:len(want)] == want]
        if len(hits) < n:
            sys.exit(f'{self.key}: line {text!r} occurrence {n} not found ({len(hits)} found)')
        l = hits[n - 1]
        ws = l['words']
        if words:
            a, b = words
            ws = ws[a:(b + 1 if b >= 0 else len(ws) + b + 1)]
        return ws[0]['t0'], ws[-1]['t1']


def decode(path: Path, t0: float, dur: float) -> np.ndarray:
    """Float32 stereo at SR, exactly round(dur*SR) samples, starting at t0 (zero-padded before 0)."""
    n = int(round(dur * SR))
    pad = 0
    if t0 < 0:
        pad = int(round(-t0 * SR)); dur += t0; t0 = 0
    raw = run_bytes(['ffmpeg', '-v', 'error', '-ss', f'{t0:.6f}', '-t', f'{max(dur, 0.001):.6f}', '-i', str(path),
                     '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'])
    a = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)
    out = np.zeros((n, 2), np.float32)
    m = min(len(a), n - pad)
    out[pad:pad + m] = a[:m]
    return out


def run_bytes(cmd):
    r = subprocess.run(cmd, capture_output=True)
    if r.returncode:
        sys.exit(f'command failed: {" ".join(cmd)}\n{r.stderr.decode()[-1500:]}')
    return r.stdout


# BS.1770 K-weighting at 48 kHz, gated integrated loudness
_B1, _A1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
_B2, _A2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]


def lufs(x: np.ndarray) -> float:
    if len(x) < SR * 0.4:
        x = np.pad(x, ((0, int(SR * 0.4) - len(x)), (0, 0)))
    y = lfilter(_B2, _A2, lfilter(_B1, _A1, x, axis=0), axis=0)
    blk, hop = int(0.4 * SR), int(0.1 * SR)
    ms = np.array([np.mean(y[i:i + blk] ** 2, axis=0).sum() for i in range(0, len(y) - blk + 1, hop)])
    l = -0.691 + 10 * np.log10(ms + 1e-12)
    g = ms[l > -70]
    if not len(g): return -70.0
    rel = -0.691 + 10 * np.log10(g.mean()) - 10
    g2 = ms[(l > -70) & (l > rel)]
    return float(-0.691 + 10 * np.log10(g2.mean() + 1e-12))


def fade(x: np.ndarray, fin: float, fout: float) -> np.ndarray:
    x = x.copy()
    a, b = int(fin * SR), int(fout * SR)
    if a > 0: x[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None] ** 2
    if b > 0: x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None] ** 2
    return x


# ---------------------------------------------------------------- the edit
class Edit:
    def __init__(self, path: Path):
        self.spec = json.loads(path.read_text())
        self.songs = {k: Song(k, v) for k, v in self.spec['songs'].items()}
        self.cards = {c['id']: c for c in self.spec['cards']}
        self.shots = []
        t = 0.0
        for s in self.spec['shots']:
            s = dict(s)
            if 'card' in s:
                s['dur'] = s.get('dur', self.cards[s['card']]['dur'])
            elif 'black' in s:
                s['dur'] = s['black']
            else:
                song = self.songs[s['src']]
                if 'line' in s:
                    a, b = song.line(s['line'], s.get('n', 1), s.get('words'))
                    s['in'] = a - s.get('pre', 0.25)
                    s.setdefault('dur', (b + s.get('post', 0.3)) - s['in'])
                s['in'] += s.get('shift', 0)
                s['audioIn'] = s.get('audioIn', s['in'])
                # start/end the picture on the film's own cut; the audio keeps its pre-roll as a J-cut
                th, tt = s.get('trimHead', 0), s.get('trimTail', 0)
                if th:
                    s['in'] += th; s['audioIn'] += th; s['lead'] = s.get('lead', 0) + th; s['dur'] -= th
                if tt:
                    s['dur'] -= tt
            nf = frames(s['dur'])
            s['frames'], s['dur'], s['start'] = nf, nf / FPS, t
            t += nf / FPS
            self.shots.append(s)
        self.duration = t
        self.by_id = {s['id']: s for s in self.shots}

    def src_in(self, s: dict, aspect: str) -> float:
        p = s.get('portrait', {}) if aspect == 'portrait' else {}
        t = p.get('in', s['in']) + p.get('shift', 0)
        return round(t * FPS) / FPS

    # ------------------------------------------------------------ audio
    def mix(self) -> np.ndarray:
        n = int(math.ceil(self.duration * SR)) + SR * 4
        bus = np.zeros((n, 2), np.float32)
        report = []

        def place(x, at):
            i = int(round(at * SR))
            if i < 0: x = x[-i:]; i = 0
            m = min(len(x), n - i)
            bus[i:i + m] += x[:m]

        for k, s in enumerate(self.shots):
            if 'src' not in s or s.get('audio', 'mix') == 'none':
                continue
            song = self.songs[s['src']]
            stem = s.get('audio', 'mix')
            path = song.audio if stem == 'mix' else song.stems()[stem]
            lead, tail = s.get('lead', 0), s.get('tail', 0)
            x = decode(path, s['audioIn'] - lead, s['dur'] + lead + tail)
            fi, fo = s.get('afade', [0.006, 0.02])
            # a lead (J-cut) is an equal-power crossfade with the outgoing shot over the same window
            nxt = self.shots[k + 1] if k + 1 < len(self.shots) else {}
            if lead > 0.05: fi = max(fi, lead)
            if nxt.get('lead', 0) > 0.05 and 'src' in nxt: fo = max(fo, nxt['lead'])
            x = fade(x, fi, fo)
            g = s.get('gain', 0)
            if 'lufs' in s:
                g += s['lufs'] - lufs(x)
            x *= 10 ** (g / 20)
            place(x, s['start'] - lead)
            report.append((s['id'], round(s['start'], 2), stem, round(g, 1)))

        for e in self.spec.get('audio', []):
            at = self.by_id[e['at']]['start'] + e.get('offset', 0) if isinstance(e['at'], str) else e['at']
            if 'sfx' in e:
                p = next((OUT / 'sfx').glob(e['sfx'] + '.*'))
                d = e.get('dur') or float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)]))
                x = decode(p, e.get('in', 0), d)
            else:
                song = self.songs[e['src']]
                stem = e.get('stem', 'mix')
                path = song.audio if stem == 'mix' else song.stems()[stem]
                t_in = e['in'] if 'in' in e else song.line(e['line'], e.get('n', 1), e.get('words'))[0] - e.get('pre', 0)
                x = decode(path, t_in, e['dur'])
            fi, fo = e.get('fade', [0.004, 0.05])
            x = fade(x, fi, fo)
            g = e.get('gain', 0)
            if 'lufs' in e: g += e['lufs'] - lufs(x)
            x *= 10 ** (g / 20)
            place(x, at)
            report.append((e.get('sfx') or e['src'], round(at, 2), e.get('stem', 'sfx'), round(g, 1)))

        bus = bus[:int(round(self.duration * SR)) + int(SR * self.spec.get('tailSeconds', 0))]
        return bus, report

    # ------------------------------------------------------------ picture
    def render_shot(self, s: dict, aspect: str, draft: bool) -> Path:
        w, h = SIZES[aspect]
        key = hashlib.sha1(json.dumps([s, aspect, draft, self.cards.get(s.get('card') or s.get('overlay'), {})], sort_keys=True, default=str).encode()).hexdigest()[:10]
        out = OUT / 'shots' / f"{s['id']}-{aspect}-{key}.mov"
        if out.exists():
            return out
        out.parent.mkdir(parents=True, exist_ok=True)
        nf = s['frames']
        vf = []
        fi, fo = s.get('fade', [0, 0])
        if fi: vf.append(f'fade=t=in:st=0:d={fi}')
        if fo: vf.append(f'fade=t=out:st={s["dur"] - fo:.4f}:d={fo}')
        codec = ['-c:v', 'prores_ks', '-profile:v', '1' if draft else '3', '-pix_fmt', 'yuv422p10le', '-vendor', 'apl0']
        if 'black' in s:
            cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'color=c=black:s={w}x{h}:r={FPS}', '-frames:v', str(nf), *codec, str(out)]
        elif 'card' in s:
            card = OUT / 'cards' / f"{s['card']}-{aspect}.mov"
            if not card.exists(): sys.exit(f'missing card render {card} (run tools/trailer/cards.ts)')
            chain = f'[1:v][0:v]overlay=shortest=0:eof_action=repeat,format=yuv422p10le' + (',' + ','.join(vf) if vf else '') + '[v]'
            cmd = ['ffmpeg', '-v', 'error', '-y', '-i', str(card), '-f', 'lavfi', '-i', f'color=c=black:s={w}x{h}:r={FPS}',
                   '-filter_complex', chain.replace('[1:v][0:v]', '[1:v][0:v]'), '-map', '[v]', '-frames:v', str(nf), *codec, str(out)]
        else:
            src = self.songs[s['src']].video[aspect]
            t = self.src_in(s, aspect)
            inputs = ['-ss', f'{t:.6f}', '-i', str(src)]
            chain = '[0:v]setpts=PTS-STARTPTS'
            if 'overlay' in s:
                card = OUT / 'cards' / f"{s['overlay']}-{aspect}.mov"
                if not card.exists(): sys.exit(f'missing card render {card}')
                inputs += ['-itsoffset', str(s.get('overlayAt', 0)), '-i', str(card)]
                chain += '[b];[1:v]setpts=PTS-STARTPTS+' + f"{s.get('overlayAt', 0)}/TB" + '[o];[b][o]overlay=eof_action=pass'
            chain += (',' + ','.join(vf) if vf else '') + ',format=yuv422p10le[v]'
            cmd = ['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', chain, '-map', '[v]', '-frames:v', str(nf), '-r', str(FPS), *codec, str(out)]
        run(cmd)
        got = int(run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', str(out)]).strip().strip(','))
        if got != nf:
            print(f'  ! {s["id"]} {aspect}: {got} frames, wanted {nf}')
        return out


def master(bus: np.ndarray, out: Path, target=-14.0):
    """Linear master: one gain to the loudness target (keeps the edit's dynamics), then a
    true-peak-safe limiter at -1 dBTP. Loudness shaping lives in each shot's `lufs`."""
    raw = out.with_suffix('.raw.wav')
    sf.write(raw, bus, SR, subtype='FLOAT')
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(raw), '-af',
                        f'loudnorm=I={target}:TP=-1.0:LRA=20:print_format=json', '-f', 'null', '-'], capture_output=True, text=True)
    j = json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
    gain = target - float(j['input_i'])
    run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af',
         f"volume={gain:.2f}dB,alimiter=limit=0.89:attack=1:release=80:level=false:asc=1",
         '-ar', str(SR), '-c:a', 'pcm_s24le', str(out)])
    raw.unlink()
    return j


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--aspect', default='both')
    ap.add_argument('--audio-only', action='store_true')
    ap.add_argument('--draft', action='store_true', help='fast ProRes LT shots, quick x264')
    ap.add_argument('--edit', default=str(ROOT / 'tools/trailer/edit.json'))
    ap.add_argument('--name', default='trailer')
    a = ap.parse_args()
    ed = Edit(Path(a.edit))
    OUT.mkdir(parents=True, exist_ok=True)
    print(f'{len(ed.shots)} shots, {ed.duration:.2f} s')
    silent = ed.spec.get('silent', False)
    wav = OUT / f'{a.name}-mix.wav'
    if not silent:
        bus, report = ed.mix()
        for row in report: print('  audio', *row)
        j = master(bus, wav)
        print(f"  mix: input {j['input_i']} LUFS, TP {j['input_tp']} -> -14 LUFS")
    (OUT / f'{a.name}-timeline.json').write_text(json.dumps([{k: s.get(k) for k in ('id', 'start', 'dur', 'src', 'card', 'line', 'in')} for s in ed.shots], indent=1))
    if a.audio_only:
        return
    for aspect in (['landscape', 'portrait'] if a.aspect == 'both' else [a.aspect]):
        parts = [ed.render_shot(s, aspect, a.draft) for s in ed.shots]
        lst = OUT / f'{a.name}-{aspect}.txt'
        lst.write_text(''.join("file '" + str(p).replace("'", "'\\''") + "'\n" for p in parts))
        w, h = SIZES[aspect]
        final = OUT / f"{a.name}-{w}x{h}{'-draft' if a.draft else ''}.mp4"
        enc = ['-c:v', 'libx264', '-preset', 'veryfast' if a.draft else 'slow', '-crf', '20' if a.draft else '15',
               '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', '-x264-params', 'keyint=60:min-keyint=30']
        audio = [] if silent else ['-i', str(wav)]
        amap = [] if silent else ['-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-shortest']
        run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(lst), *audio,
             '-map', '0:v', *amap, *enc, str(final)])
        print('  ->', final)


if __name__ == '__main__':
    main()
