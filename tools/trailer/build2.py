"""Build the trailer (r2+) from tools/trailer/edit2.json: one continuous piece of music, the picture cut to it.

    ~/.venvs/iabied-align/bin/python tools/trailer/build2.py [--aspect landscape|portrait|both] [--audio-only] [--draft]
        [--edit tools/trailer/edit2.json] [--name trailer2] [--base http://127.0.0.1:5240] [--lang en|ja|zh-Hans]

The model (unlike r1's build.py, where every shot carried its own song):
  spine     the music: segments of one song (the title song), joined on its own bar lines, so it never jumps.
            {id, src, from, to, stem: mix|inst, gain?}
  vo        narration over the spine: spoken lines from other songs' vocal stems, keyed to lyric text.
            {id, src, line, n?, at: {seg, offset} | {src_t} , pre?, post?, lufs?, duck?}
            Or a line recorded for the trailer: {id, file, wordsFile (its words' times), trFrom: {src, i} (the lyric
            line its translations come from), at, ...}. The spine ducks under each line.
            caption: false (the picture shows the words) | "tr" (only translated trailers caption it);
            tr: {<lang>: text} overrides a line's translation (e.g. a line that starts mid-lyric).
  sfx       sound design, at a segment/shot with an offset.
  shots     the picture, laid end to end on the spine's bar grid: {id, src, in} (a lyric-free plate of that film),
            or {sync: true} (the spine song's own film at the same moment), or {card}, or {black}.
            Length: bars | beats | dur (seconds) | until: <segment id> | untilSrc: <spine song time>.
            Optional: speed (< 1 is true slow motion: the studio renders in-between frames), hud (false: picture
            only, without the film's captions and frame chrome; the edit's own `hud` sets the default), lyrics (true:
            keep the film's own read-along lyrics on this shot).
  overlays  cards composited over the picture (text over footage): {card, at: {seg|shot, offset}}.
  captions  every sung and spoken word, in the trailer's own type (cards.html 'captions'); built from the
            spine's kept lyrics and the narration. `nocaption`: spine lines the English cut leaves out (the title
            board spells them out); translated cuts caption them.
Plates are rendered with the studio page's ?lyrics=0 (render/render.ts against a running dev server, --base),
cached in out/trailer/plates/. Outputs: out/trailer/<name>-mix.wav, <name>-<WxH>.mp4, <name>-timeline.json.
--lang ja|zh-Hans builds the same picture and sound with translated words: the plates' own words on screen (rendered
with ?lang=<lang>, cached per language; a film with no table stays English), the captions (the site's lyric
translations, tools/trailer/cards.ts --lang) and the cards' `i18n` text, into <name>-<lang>-<WxH>.mp4. Render its
cards first: npx tsx tools/trailer/cards.ts --edit <edit> --lang <lang>.
"""
from __future__ import annotations

import argparse, hashlib, json, math, os, subprocess, sys
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build as B  # decode, lufs, fade, master, Song, run, SR, FPS, SIZES

ROOT, OUT, FPS, SR = B.ROOT, B.OUT, B.FPS, B.SR
SIZES = B.SIZES
XF = 0.012  # crossfade at spine joins (they're on bar lines, so this only hides the sample edge)


def trapezoid(n: int, t0: float, t1: float, ramp: float, low: float) -> np.ndarray:
    """1 outside [t0, t1], `low` inside, with linear ramps of `ramp` seconds on both sides."""
    t = np.arange(n, dtype=np.float32) / SR
    down = np.clip((t - (t0 - ramp)) / ramp, 0, 1)
    up = np.clip(((t1 + ramp) - t) / ramp, 0, 1)
    return (1 - (1 - low) * np.minimum(down, up)).astype(np.float32)


ISO = OUT / 'vo-iso'


def isolated(stem: Path, a: float, b: float) -> np.ndarray:
    """The vocal stem between a and b with any residual music removed by ElevenLabs' voice isolator
    (/v1/audio-isolation), cached per clip in out/trailer/vo-iso. Demucs stems keep faint bleed from the band
    (the user heard it under Ladder in the Dark's narrator); the isolator leaves only the voice."""
    import requests
    pad = max(0.6, (5.0 - (b - a)) / 2)  # context either side, trimmed after (the isolator needs 4.6 s or more)
    start = max(0.0, a - pad)
    span = max(b + pad, start + 5.0) - start
    # the cache key holds the stem's path as the main checkout sees it; a build from a worktree must hit the same clips
    # (clips made when the stems lived in the Dropbox copy got a second name under this key on 2026-12-10)
    rel = str(stem)[str(stem).index('/songs/'):]
    keys = [hashlib.sha1(f'{root}{rel}|{a:.3f}|{b:.3f}'.encode()).hexdigest()[:12] for root in (B.CODE, ROOT)]
    key = next((k for k in keys if (ISO / f'{k}.wav').exists()), keys[0])
    out = ISO / f'{key}.wav'
    if not out.exists():
        ISO.mkdir(parents=True, exist_ok=True)
        src = ISO / f'{key}-in.wav'
        B.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{start:.3f}', '-t', f'{span:.3f}', '-i', str(stem),
               '-ar', '44100', '-ac', '1', str(src)])
        env = next(p for p in (ROOT / '.env.local', B.CODE / '.env.local') if p.exists())
        api = next(l.split('=', 1)[1].strip().strip('"') for l in env.read_text().splitlines()
                   if l.startswith('ELEVENLABS_API_KEY='))
        with open(src, 'rb') as f:
            r = requests.post('https://api.elevenlabs.io/v1/audio-isolation', headers={'xi-api-key': api},
                              files={'audio': (src.name, f, 'audio/wav')}, timeout=300)
        if r.status_code != 200:
            sys.exit(f'audio isolation failed: {r.status_code} {r.text[:300]}')
        raw = ISO / f'{key}-out.bin'
        raw.write_bytes(r.content)
        B.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-ar', str(SR), '-ac', '2', str(out)])
        raw.unlink(); src.unlink()
    return B.decode(out, a - start, b - a)


def norm(s: str) -> list[str]:
    return ''.join(c for c in s.lower() if c.isalnum() or c == ' ').split()


class Score:
    """A composed score as a music source (tools/trailer/score.py): no lyrics, a fixed beat grid from its tempo."""
    def __init__(self, key: str, spec: dict):
        self.key, self.id = key, f'score-{key}'
        f = ROOT / spec['file']
        self.video = {'landscape': f, 'portrait': f}
        self.audio = f
        beat = 60 / spec['bpm']; off = spec.get('offset', 0.0); n = int(spec['dur'] / beat) + 8
        self.timing = {'beatTimes': [off + k * beat for k in range(n)], 'downbeatTimes': [off + k * 4 * beat for k in range(n // 4)], 'lines': []}

    def stems(self):
        sys.exit(f'{self.key}: a score has no stems; use stem "mix"')


class Edit2:
    def __init__(self, path: Path, lang: str = 'en'):
        self.lang, self.sfx = lang, ('' if lang == 'en' else f'-{lang}')
        self.spec = json.loads(path.read_text())
        self.songs = {k: (Score(k, v) if 'file' in v else B.Song(k, v)) for k, v in self.spec['songs'].items()}
        for k, v in self.spec['songs'].items():
            if 'video' in v: self.songs[k].video_id = v['video']
        self.cards = {c['id']: c for c in self.spec.get('cards', [])}
        # spine: trailer start of each segment
        t = 0.0
        self.segs = []
        for s in self.spec['spine']:
            s = dict(s); s['T'] = t; s['len'] = s['to'] - s['from']; t += s['len']
            self.segs.append(s)
        self.duration = t
        self.seg_by_id = {s['id']: s for s in self.segs}
        # the spine's bar and beat grids in trailer time
        self.downbeats, self.beats = [], []
        for s in self.segs:
            tm = self.songs[s['src']].timing
            if s.get('silence'):  # a silent bar keeps the grid: one downbeat at its start
                self.downbeats.append(s['T']); self.beats += [s['T'] + k * s['len'] / 4 for k in range(4)]; continue
            self.downbeats += [s['T'] + d - s['from'] for d in tm['downbeatTimes'] if s['from'] - 1e-3 <= d < s['to'] - 1e-3]
            self.beats += [s['T'] + d - s['from'] for d in tm['beatTimes'] if s['from'] - 1e-3 <= d < s['to'] - 1e-3]
        self.downbeats.sort(); self.beats.sort()
        self.layout_shots()

    # ---- time helpers
    def seg_at(self, t: float) -> dict:
        for s in self.segs:
            if s['T'] - 1e-6 <= t < s['T'] + s['len'] - 1e-6:
                return s
        return self.segs[-1]

    def spine_src(self, t: float) -> tuple[str, float]:
        # half a frame forward: a shot start snapped to the frame grid can land a hair before its segment
        s = self.seg_at(t + 0.5 / FPS)
        return s['src'], max(s['from'], s['from'] + (t - s['T']))

    def trailer_t_of_src(self, src_t: float) -> float:
        for s in self.segs:
            if s['from'] - 1e-6 <= src_t <= s['to'] + 1e-6:
                return s['T'] + src_t - s['from']
        sys.exit(f'spine time {src_t} is not in any segment')

    def at(self, a) -> float:
        if isinstance(a, (int, float)):
            return float(a)
        if 'src_t' in a:
            return self.trailer_t_of_src(a['src_t']) + a.get('offset', 0)
        if 'seg' in a:
            return self.seg_by_id[a['seg']]['T'] + a.get('offset', 0)
        if 'shot' in a:
            return self.shot_by_id[a['shot']]['start'] + a.get('offset', 0)
        sys.exit(f'bad at: {a}')

    def grid_after(self, grid: list[float], start: float, n: int) -> float:
        i = next(k for k, g in enumerate(grid) if g >= start - 0.05)
        return grid[i + n] if i + n < len(grid) else self.duration

    # ---- picture layout
    def layout_shots(self):
        t = 0.0
        self.shots = []
        for s in self.spec['shots']:
            s = dict(s); s['start'] = t
            if 'bars' in s: end = self.grid_after(self.downbeats, t, s['bars'])
            elif 'beats' in s: end = self.grid_after(self.beats, t, s['beats'])
            elif 'until' in s: end = self.duration if s['until'] == 'end' else self.seg_by_id[s['until']]['T']
            elif 'untilSrc' in s: end = self.trailer_t_of_src(s['untilSrc'])
            elif 'dur' in s: end = t + s['dur']
            elif 'card' in s: end = t + self.cards[s['card']]['dur']
            else: sys.exit(f'shot {s["id"]} has no length')
            f0, f1 = round(t * FPS), round(end * FPS)
            s['frames'] = f1 - f0
            s['dur'] = s['frames'] / FPS
            s['start'] = f0 / FPS
            if s['frames'] <= 0: sys.exit(f'shot {s["id"]} has no frames ({t:.2f} -> {end:.2f})')
            if s.get('sync'):
                s['src'], s['in'] = self.spine_src(s['start'])
            t = f1 / FPS
            self.shots.append(s)
        if abs(t - self.duration) > 1 / FPS:
            print(f'  ! picture {t:.2f}s vs music {self.duration:.2f}s')
        self.shot_by_id = {s['id']: s for s in self.shots}

    # ---- audio
    def mix(self):
        n = int(math.ceil((self.duration + 1) * SR))
        spine = np.zeros((n, 2), np.float32); over = np.zeros((n, 2), np.float32)
        duck = np.ones(n, np.float32)

        def place(bus, x, at):
            i = int(round(at * SR))
            if i < 0: x = x[-i:]; i = 0
            m = min(len(x), n - i); bus[i:i + m] += x[:m]

        for s in self.segs:
            if s.get('silence'): continue  # a held breath: the music stops, sound design carries it
            song = self.songs[s['src']]
            path = song.audio if s.get('stem', 'mix') == 'mix' else song.stems()[s['stem']]
            x = B.decode(path, s['from'] - XF / 2, s['len'] + XF)
            x = B.fade(x, s.get('fadeIn', XF), s.get('fadeOut', XF)) * (10 ** (s.get('gain', 0) / 20))
            place(spine, x, s['T'] - XF / 2)
        hp = butter(4, 90, 'highpass', fs=SR, output='sos')
        self.vo_lines = []
        for v in self.spec.get('vo', []):
            if 'file' in v:  # a line recorded for the trailer, its words' times beside it
                words = json.loads((ROOT / v['wordsFile']).read_text())['words']
                l0, l1 = words[0]['t0'], words[-1]['t1']
                a, b = max(0.0, l0 - v.get('pre', 0.08)), l1 + v.get('post', 0.25)
                clip = B.decode(ROOT / v['file'], a, b - a)
                src_id, idx = self.songs[v['trFrom']['src']].id, v['trFrom']['i']
            else:
                song = self.songs[v['src']]
                l0, l1, words, idx = self.line_words(song, v)
                a, b = l0 - v.get('pre', 0.08), l1 + v.get('post', 0.25)
                clip = isolated(song.stems()['vocals'], a, b) if v.get('isolate', True) else B.decode(song.stems()['vocals'], a, b - a)
                src_id = song.id
            x = sosfilt(hp, clip, axis=0).astype(np.float32)
            x = B.fade(x, v.get('fadeIn', 0.05), 0.12)
            x *= 10 ** ((v.get('lufs', -17) - B.lufs(x)) / 20)
            at = self.at(v['at'])
            place(over, x, at)
            # duck the music under the line: a trapezoid, 180 ms ramps
            d = 10 ** (v.get('duck', -9) / 20)
            duck = np.minimum(duck, trapezoid(n, at - 0.15, at + (b - a) + 0.25, 0.18, d))
            shift = at - a
            cap = v.get('caption', True)  # false when the picture already shows the words (a typed log); "tr": translations only
            if cap:
                self.vo_lines.append({'t0': l0 + shift, 't1': l1 + shift, 'kind': 'spoken', 'src': src_id, 'i': idx,
                                      **({'tr': v['tr']} if 'tr' in v else {}), **({'trOnly': True} if cap == 'tr' else {}),
                                      'words': [{'text': w['text'], 't0': w['t0'] + shift, 't1': w['t1'] + shift} for w in words]})
        spine *= duck[:, None]
        if 'voVerb' in self.spec:
            # one shared small room on the narration, so lines from different recordings sit in the same space
            from scipy.signal import fftconvolve
            rng = np.random.default_rng(7)
            t = np.arange(int(0.7 * SR)) / SR
            ir = (rng.standard_normal((len(t), 2)) * np.exp(-t / 0.16)[:, None]).astype(np.float32)
            ir /= np.sqrt((ir ** 2).sum(0))
            wet = np.stack([fftconvolve(over[:, c], ir[:, c])[:n] for c in range(2)], 1).astype(np.float32)
            over += wet * (10 ** (self.spec['voVerb'] / 20))
        bus = spine + over
        for e in self.spec.get('sfx', []):
            p = next((OUT / 'sfx').glob(e['sfx'] + '.*'))
            d = e.get('dur') or float(B.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)]))
            x = B.fade(B.decode(p, e.get('in', 0), d), *e.get('fade', [0.004, 0.05])) * (10 ** (e.get('gain', 0) / 20))
            place(bus, x, self.at(e['at']))
        return bus[:int(round((self.duration + self.spec.get('tail', 0)) * SR))]

    def line_words(self, song, v):
        want = norm(v['line'])
        # an exact line first: "Some things..." must not match "Some things about the future, you can't know."
        hits = [l for l in song.timing['lines'] if norm(l['text']) == want] \
            or [l for l in song.timing['lines'] if norm(l['text'])[:len(want)] == want]
        if len(hits) < v.get('n', 1): sys.exit(f"{v['src']}: line {v['line']!r} not found")
        l = hits[v.get('n', 1) - 1]
        ws = l['words']
        if 'words' in v:
            a, b = v['words']; ws = ws[a:(b + 1 if b >= 0 else len(ws) + b + 1)]
        return ws[0]['t0'], ws[-1]['t1'], ws, l.get('index', song.timing['lines'].index(l))

    # ---- captions (the spine's kept lyrics + the narration), in trailer time
    def caption_track(self):
        lines = []
        skip = [norm(x) for x in self.spec.get('nocaption', [])]
        for s in self.segs:
            if s.get('stem', 'mix') == 'inst' or s.get('silence'): continue
            for l in self.songs[s['src']].timing['lines']:
                if l.get('voice') == 'backing': continue
                # `nocaption` lines (the title board spells them out in English) are captioned only in translations
                ws = [w for w in l['words'] if w['t0'] >= s['from'] - 0.05 and w['t1'] <= s['to'] + 0.05]
                if not ws: continue
                sh = s['T'] - s['from']
                lines.append({'t0': ws[0]['t0'] + sh, 't1': ws[-1]['t1'] + sh, 'kind': 'spoken' if l.get('voice') == 'spoken' else 'sung',
                              'src': self.songs[s['src']].id, 'i': l.get('index', self.songs[s['src']].timing['lines'].index(l)),
                              **({'trOnly': True} if norm(l['text']) in skip else {}),
                              'words': [{'text': w['text'], 't0': w['t0'] + sh, 't1': w['t1'] + sh} for w in ws]})
        lines += self.vo_lines
        lines.sort(key=lambda l: l['t0'])
        # a shot can restyle the captions over it, per aspect (`capStyle`: `top` sets them at that fraction of the height,
        # `ink: "dark"` in dark ink, `plate` on a feathered plate), where the film's own type would fight the default
        # (e-cheat: its ALL TESTS PASSED bar lands where the captions sit; the film sets its lyrics at the top). A line
        # takes the style of the shot it overlaps most (c-try's "It's an easy call" starts 0.38 s before the cut)
        for l in lines:
            over = lambda s: min(l['t1'], s['start'] + s['dur']) - max(l['t0'], s['start'])
            sh = max(self.shots, key=over, default=None)
            if sh and over(sh) > 0 and 'capStyle' in sh: l['style'] = sh['capStyle']
        return {'kind': 'captions', 'dur': self.duration + self.spec.get('tail', 0), 'lines': lines}

    # ---- picture
    def hud(self, s):
        """Whether a shot keeps its film's HUD (captions, labels, frame chrome): the edit's `hud` (default true), or the shot's."""
        return s.get('hud', self.spec.get('hud', True))

    def view(self, s, aspect):
        """The shot as one aspect shows it: its `portrait` / `landscape` overrides on top (e.g. a later `in` where the
        portrait camera keeps a character out of frame)."""
        return {**s, **s.get(aspect, {})}

    def plate_path(self, s, aspect):
        song = self.songs[s['src']]
        w, h = SIZES[aspect]
        t0 = round(s['in'] * FPS) / FPS
        job = {'video': song.video_id, 'w': w, 'h': h, 'from': t0, 'frames': s['frames']}
        name = f"{song.id}_{t0:.3f}_{s['frames']}_{w}x{h}"
        if s.get('speed', 1.0) != 1.0:  # slow motion: each output frame advances the film by speed/FPS
            job['step'] = s['speed'] / FPS; name += f"_x{s['speed']:.2f}"
        if not self.hud(s):  # picture only (?hud=0)
            job['q'] = '&hud=0'; name += '_nohud'
        if s.get('lyrics'):  # keep the film's own read-along lyrics on this shot
            job['lyrics'] = True; name += '_lyrics'
        if self.lang != 'en':  # the film's words on screen in the language too (?lang=, src/cinema/kit/i18n.ts)
            job['q'] = job.get('q', '') + f'&lang={self.lang}'; name += f'_{self.lang}'
        return OUT / 'plates' / f'{name}.mp4', job

    def render_plates(self, aspect, base):
        """Every missing lyric-free plate for this aspect, in one batch (tools/trailer/plates.ts)."""
        jobs = []
        for s in self.shots:
            if 'src' not in s or 'card' in s or 'black' in s: continue
            path, job = self.plate_path(self.view(s, aspect), aspect)
            if not path.exists(): jobs.append({**job, 'out': str(path)})
        if not jobs: return
        jf = OUT / f'plates-{aspect}.json'
        jf.write_text(json.dumps(jobs))
        print(f'  rendering {len(jobs)} plates ({aspect})')
        r = subprocess.run(['npx', 'tsx', 'tools/trailer/plates.ts', str(jf), '--base', base, '--pages', os.environ.get('PLATE_PAGES', '3')], cwd=ROOT)
        if r.returncode: sys.exit('plate rendering failed')

    def plate(self, s, aspect, base):
        path, _ = self.plate_path(s, aspect)
        if not path.exists(): sys.exit(f'missing plate {path}')
        return path

    def render_shot(self, s, aspect, draft, base):
        w, h = SIZES[aspect]
        s = self.view(s, aspect)
        key = hashlib.sha1(json.dumps([{k: s.get(k) for k in ('src', 'in', 'frames', 'card', 'black', 'fade', 'speed', 'lyrics')}, self.hud(s), aspect, draft,
                                       self.cards.get(s.get('card'), {})] + ([self.lang] if self.lang != 'en' else []),  # a language has its own plates and cards
                                      sort_keys=True, default=str).encode()).hexdigest()[:10]
        out = OUT / 'shots' / f"{s['id']}-{aspect}-{key}.mov"
        if out.exists(): return out
        out.parent.mkdir(parents=True, exist_ok=True)
        nf = s['frames']
        codec = ['-c:v', 'prores_ks', '-profile:v', '1' if draft else '3', '-pix_fmt', 'yuv422p10le', '-vendor', 'apl0']
        vf = []
        fi, fo = s.get('fade', [0, 0])
        if fi: vf.append(f'fade=t=in:st=0:d={fi}')
        if fo: vf.append(f'fade=t=out:st={s["dur"] - fo:.4f}:d={fo}')
        tail = (',' + ','.join(vf) if vf else '') + ',format=yuv422p10le[v]'
        black = ['-f', 'lavfi', '-i', f'color=c=black:s={w}x{h}:r={FPS}']
        # written to a .part file and renamed when complete: a build stopped mid-shot must never leave a half-written
        # shot in the cache (r5's title card was cached empty and cut the landscape master at 138.77 s, 2026-10-29)
        part = out.with_name(out.stem + '.part.mov')
        if 'black' in s:
            cmd = ['ffmpeg', '-v', 'error', '-y', *black, '-frames:v', str(nf), *codec, str(part)]
        elif 'card' in s:
            card = OUT / 'cards' / f"{s['card']}-{aspect}{self.sfx}.mov"
            if not card.exists(): sys.exit(f'missing card {card}')
            cmd = ['ffmpeg', '-v', 'error', '-y', '-i', str(card), *black, '-filter_complex', '[1:v][0:v]overlay=eof_action=repeat' + tail,
                   '-map', '[v]', '-frames:v', str(nf), *codec, str(part)]
        else:
            plate = self.plate(s, aspect, base)
            cmd = ['ffmpeg', '-v', 'error', '-y', '-i', str(plate), '-filter_complex', f'[0:v]setpts=PTS-STARTPTS,scale={w}:{h}' + tail,
                   '-map', '[v]', '-frames:v', str(nf), '-r', str(FPS), *codec, str(part)]
        B.run(cmd)
        part.rename(out)
        return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--aspect', default='both')
    ap.add_argument('--audio-only', action='store_true')
    ap.add_argument('--plates-only', action='store_true', help='render the missing plates and stop (no mix, shots or masters)')
    ap.add_argument('--draft', action='store_true')
    ap.add_argument('--edit', default=str(ROOT / 'tools/trailer/edit2.json'))
    ap.add_argument('--name', default='trailer2')
    ap.add_argument('--base', default='http://127.0.0.1:5240')
    ap.add_argument('--lang', default='en')
    a = ap.parse_args()
    ed = Edit2(Path(a.edit), a.lang)
    print(f'{len(ed.segs)} music segments, {len(ed.shots)} shots, {ed.duration:.2f} s')
    if a.plates_only:
        for aspect in (['landscape', 'portrait'] if a.aspect == 'both' else [a.aspect]): ed.render_plates(aspect, a.base)
        return
    bus = ed.mix()
    wav = OUT / f'{a.name}-mix.wav'
    j = B.master(bus, wav)
    print(f"  mix: input {j['input_i']} LUFS -> -14")
    tl = [{k: s.get(k) for k in ('id', 'start', 'dur', 'src', 'in', 'card', 'sync')} for s in ed.shots]
    (OUT / f'{a.name}-timeline.json').write_text(json.dumps({'segments': [{k: s[k] for k in ('id', 'src', 'from', 'to', 'T')} for s in ed.segs],
                                                              'shots': tl}, indent=1))
    caps = ed.caption_track()
    capf = OUT / f'{a.name}-captions.json'
    capf.write_text(json.dumps(caps))
    if a.audio_only: return
    for aspect in (['landscape', 'portrait'] if a.aspect == 'both' else [a.aspect]):
        w, h = SIZES[aspect]
        ed.render_plates(aspect, a.base)
        parts = [ed.render_shot(s, aspect, a.draft, a.base) for s in ed.shots]
        lst = OUT / f'{a.name}{ed.sfx}-{aspect}.txt'
        lst.write_text(''.join("file '" + str(p).replace("'", "'\\''") + "'\n" for p in parts))
        # captions and text overlays ride on top of the whole cut
        captrack = OUT / f'{a.name}-captions-{aspect}{ed.sfx}.mov'
        B.run(['npx', 'tsx', 'tools/trailer/cards.ts', '--edit', a.edit, '--spec', str(capf), '--out', str(captrack), '--aspect', aspect, '--lang', a.lang])
        inputs = ['-f', 'concat', '-safe', '0', '-i', str(lst), '-i', str(wav), '-i', str(captrack)]
        chain, last, k = '', '0:v', 3
        for o in ed.spec.get('overlays', []):
            card = OUT / 'cards' / f"{o['card']}-{aspect}{ed.sfx}.mov"
            if not card.exists(): sys.exit(f'missing overlay card {card}')
            t = ed.at(o['at'])
            inputs += ['-itsoffset', f'{t:.4f}', '-i', str(card)]
            chain += f'[{last}][{k}:v]overlay=eof_action=pass[o{k}];'; last = f'o{k}'; k += 1
        chain += f'[{last}][2:v]overlay=eof_action=pass,format=yuv420p[v]'
        final = OUT / f"{a.name}{ed.sfx}-{w}x{h}{'-draft' if a.draft else ''}.mp4"
        enc = ['-c:v', 'libx264', '-preset', 'veryfast' if a.draft else 'slow', '-crf', '20' if a.draft else '15', '-profile:v', 'high',
               '-movflags', '+faststart', '-x264-params', 'keyint=60:min-keyint=30']
        B.run(['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', chain, '-map', '[v]', '-map', '1:a', *enc,
               '-c:a', 'aac', '-b:a', '256k', '-shortest', str(final)])
        print('  ->', final)


if __name__ == '__main__':
    main()
