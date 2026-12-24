"""Give a scene real performances: for every phrase and every pause, pick the captured moment that fits it best.

    ~/.venvs/iabied-capture/bin/python tools/capture/perform.py 05 [07 ...]     # show/june-felix/acting/05.motion and 05.takes
    ~/.venvs/iabied-capture/bin/python tools/capture/perform.py --same 05 ...   # the moments already chosen, measured again

Like joining recorded speech: a scene is cut into units (a person speaks a phrase, or listens). Each unit gets
candidates from the library, scored on the words, the rhythm of the voice, the mood on the cue sheet and how well
they join; the cheapest chain wins. The words in the clip are laid on the words in our recording, so a nod that fell
on a stressed word still does. 05.takes says which moment was used where; a line edited there and marked `keep`
survives the next run.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d

sys.path.insert(0, str(Path(__file__).resolve().parent))
import library

ROOT = Path(__file__).resolve().parents[2]
ACTING = ROOT / 'show/june-felix/acting'
CLIPS = ROOT / 'out/capture/clips'
CACHE = ROOT / 'out/capture/performances.npz'
RATE = 30
HEADER = 20261223
FIELDS = ('trust pitch yaw roll lean sway lift thrust inner outer arch knit wide droop squint smile wry frown cheek blink').split()
F = {n: i for i, n in enumerate(FIELDS)}
PAUSE = .26          # a gap this long ends a phrase
JOIN = .42           # seconds over which one moment turns into the next
STRETCH = (.74, 1.3) # how far a moment may be slowed or hurried


# ------------------------------------------------------------------ the library, as channels of the engine
def moved(v, fps, limit):
    """What a person does, without what the camera does. A push-in makes a face grow and a pan slides it, for seconds on end and
    without limit; a person shifts, holds and comes back, by a few degrees. So a straight line fitted around each moment goes."""
    n, half = len(v), int(4.5 * fps)
    x = np.arange(-half, half + 1) / (1.8 * fps)
    g = np.exp(-.5 * x * x)
    sums = [np.convolve(np.ones(n), g * x ** k, 'full')[half:half + n] * (-1) ** k for k in range(3)]     # weights at -x
    a, b = (np.convolve(v, (g * x ** k)[::-1], 'full')[half:half + n] for k in range(2))
    trend = (sums[2] * a - sums[1] * b) / np.maximum(sums[0] * sums[2] - sums[1] ** 2, 1e-9)
    return limit * np.tanh((v - trend) / limit)


def ramp(v, lo, mid, hi):
    return np.where(v >= mid, (v - mid) / max(hi - mid, 1e-6), (v - mid) / max(mid - lo, 1e-6))


def channels(rows):
    """Measurements of every performance in the engine's units, 30 a second."""
    for who in 'AB':
        mine = [r for r in rows if r['who'] == who]
        if not mine:
            continue
        pool = lambda k: np.concatenate([r['f'][k] for r in mine])
        q = {k: np.percentile(pool(k), [2, 10, 25, 40, 50, 75, 97, 99]) for k in mine[0]['f']}
        for r in mine:
            f, fps = r['f'], r['fps']
            soft = lambda k, s=.2: library.smooth(f[k], s, fps)
            slow = lambda v, s: gaussian_filter1d(v, s * fps, mode='nearest')
            n = len(r['full'])
            # blinks: short closings against how open the eye has just been
            openness, rest = f['open'], q['open'][4]
            usual = slow(np.maximum(openness, .62 * rest), .5)
            shut = np.clip(1 - openness / usual, 0, 1)
            blink = np.zeros(n)
            i = 0
            while i < n:
                if shut[i] > .31:
                    a = i
                    while a > 0 and shut[a - 1] > .06 and i - a < .3 * fps:
                        a -= 1
                    b = i
                    while b < n - 1 and shut[b + 1] > .06 and b - i < .45 * fps:
                        b += 1
                    top = shut[a:b + 1].max()
                    blink[a:b + 1] = np.maximum(blink[a:b + 1], np.clip(shut[a:b + 1] / top, 0, 1) * min(1, top / .6))
                    i = b + 1
                else:
                    i += 1
            calm = np.interp(np.arange(n), np.flatnonzero(blink < .05), openness[blink < .05]) if (blink < .05).any() else np.full(n, rest)
            lids = library.smooth(calm, .25, fps)
            c = {}
            c['blink'] = blink
            up = np.clip((lids - rest) / max(q['open'][7] - rest, 1e-6), 0, 1.2)
            down = np.clip((rest - lids) / (.45 * rest), 0, 1.2)
            c['wide'] = .34 * up
            # a lowered lid with raised cheeks is a smile in the eyes, without it tiredness
            cheek = np.clip(ramp(soft('cheek', .3), q['cheek'][1], q['cheek'][4], q['cheek'][7]), -.5, 1.15)
            happy = np.clip(cheek, 0, 1)
            c['squint'] = .55 * down * happy
            c['droop'] = .6 * down * (1 - happy)
            hold = lambda k, s: np.interp(np.arange(n), np.flatnonzero(blink < .3), soft(k, s)[blink < .3]) if (blink < .3).any() else soft(k, s)
            inner = ramp(hold('inner', .2), q['inner'][0], q['inner'][3], q['inner'][7])
            outer = ramp(hold('outer', .2), q['outer'][0], q['outer'][3], q['outer'][7])
            c['inner'] = np.where(inner > 0, .62 * inner, .16 * inner)
            c['outer'] = np.where(outer > 0, .52 * outer, .2 * outer)
            c['knit'] = .5 * np.clip(ramp(hold('knit', .25), q['knit'][0], q['knit'][4], q['knit'][7]), 0, 1.1)
            c['arch'] = np.zeros(n)
            corner = slow(soft('corner', .25), .13)
            corner = ramp(corner, q['corner'][0], q['corner'][4], q['corner'][7])
            c['smile'] = .72 * np.clip(.55 * corner + .45 * cheek, 0, 1.1)
            c['frown'] = .3 * np.clip(-corner - .25, 0, 1)
            c['cheek'] = .6 * happy
            tilt = slow(f['tilt'] - np.median(pool('tilt')), .2)
            c['wry'] = np.clip(tilt * 5, -.2, .2)
            c['pitch'], c['yaw'] = soft('pitch'), soft('yaw')
            # the fitted face mesh sits about six degrees askew on both of them: an upright head has to read as upright
            c['roll'] = 14 * np.tanh((np.median(pool('roll')) - soft('roll')) / 14)
            side = np.sign(r['facing']) or 1.
            a = np.radians(min(abs(r['facing']), 70))
            still = lambda k, s: slow(soft(k, .3), s)
            dx, dy = still('bodyx', .08), still('bodyy', .08)
            near = 6.5 * still('near', .22)
            dy = dy - np.median(dy)
            TORSO = 2.1     # hips to shoulders in face heights
            c['lean'] = moved(np.degrees((np.sin(a) * dx * side + np.cos(a) * near) / TORSO), fps, 6.5)
            c['sway'] = moved(np.degrees(np.cos(a) * dx * .7 / TORSO), fps, 4.5)
            headx, heady = still('headx', .05) - still('bodyx', .08), still('heady', .05) - dy
            headx, heady = headx - np.median(headx), heady - np.median(heady)
            c['thrust'] = moved(100 * side * np.sin(a) * headx, fps, 22)                 # mm, with a face of about 210 mm and half taken by the neck's own turn
            c['lift'] = np.clip(-85 * (heady - slow(heady, 1.6)) - 1.0 * (c['pitch'] - slow(c['pitch'], 1.6)), -9, 13)
            if not r['shoulders']:
                for k in ('lean', 'sway', 'thrust', 'lift'):
                    c[k] = np.zeros(n)
            t = np.arange(int((n - 1) / fps * RATE) + 1) / RATE
            r['c'] = np.stack([np.interp(t, np.arange(n) / fps, c[k]) if k != 'trust' else np.ones(len(t)) for k in FIELDS], 1)
            r['t0'] = r['full'][0] / fps
            r['talk'] = np.interp(t, np.arange(n) / fps, slow(np.abs(np.gradient(library.smooth(f['mouth'], .12, fps))) * fps, .16))


def envelope(path, start=0, length=None):
    """Loudness of a voice, 30 a second."""
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(start), *([] if length is None else ['-t', str(length)]), '-i', str(path), '-ac', '1', '-ar', '9000',
           '-af', 'highpass=f=140', '-f', 'f32le', '-']
    a = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, 'f4')
    a = a[:len(a) // 300 * 300].reshape(-1, 300)
    e = np.log10(np.sqrt((a ** 2).mean(1)) + 1e-4)
    return gaussian_filter1d(e, 1.2)


def bare(w):
    return re.sub(r"[^a-z0-9']", '', w.lower())


def clip_info(stem):
    """Words and voice of a clip."""
    scene, name = stem.split('-', 1)
    path = CLIPS / scene / 'incoming' / (name + '.mp4')
    words = []
    heard = path.with_name(path.name + '.hear.json')
    if heard.exists():
        for w in json.loads(heard.read_text())['words']:
            if bare(w['text']):
                words.append((bare(w['text']), float(w['start']), float(w['end'])))
    return words, envelope(path)


# ------------------------------------------------------------------ our scene
def moods():
    text = (ROOT / 'show/june-felix/intent.hpp').read_text()
    table = {}
    for name, body in re.findall(r'\{"([a-z]+)",\s*\{([^}]*)\}\}', text):
        table[name] = {k: float(v.rstrip('f')) for k, v in re.findall(r'\.(\w+)=(-?[\d.]+f?)', body)}
    return table


def cues(scene, table):
    out = {'JUNE': [], 'FELIX': []}
    for line in (ACTING / f'{scene}.cue').read_text().splitlines():
        p = line.split('#')[0].split()
        if len(p) >= 3 and p[2] in table and p[1] in out:
            out[p[1]].append((float(p[0]), table[p[2]], float(p[3]) if len(p) > 3 else 1., p[2]))
    return out


def feeling(track, t):
    m = {}
    name = 'plain'
    for at, mood, amount, label in track:
        if at > t + .2:
            break
        m, name = {k: v * amount if k != 'energy' else v for k, v in mood.items()}, label
    return m, name


def units(timing, who, end):
    """Everything this person does, as a chain: (start, end, words) with words empty while they listen."""
    phrases = []
    for line in timing['lines']:
        if line['speaker'] != who:
            continue
        run = []
        for w in line['words']:
            if run and w['t0'] - run[-1][2] > PAUSE:
                phrases.append(run)
                run = []
            if bare(w['text']):
                run.append((bare(w['text']), w['t0'], w['t1']))
        if run:
            phrases.append(run)
    # a phrase of a word or two goes with its neighbour when that is close
    joined = []
    for p in phrases:
        if joined and p[0][1] - joined[-1][-1][2] < .7 and (len(p) < 3 or len(joined[-1]) < 3) and p[-1][2] - joined[-1][0][1] < 5.5:
            joined[-1] += p
        else:
            joined.append(p)
    chain, t = [], 0.
    turns = sorted({round(l['t0'], 2) for l in timing['lines']} | {round(l['t1'], 2) for l in timing['lines']})
    def quiet(a, b):
        # long listening is cut where somebody starts or stops, into pieces of two to six seconds
        while b - a > 6:
            cut = [x for x in turns if a + 2.2 < x < min(a + 6, b - 1.5)]
            x = cut[-1] if cut else a + min(4.5, (b - a) / 2)
            chain.append((a, x, []))
            a = x
        if b - a > .05:
            chain.append((a, b, []))
    for p in joined:
        a, b = max(t, p[0][1] - .22), p[-1][2] + .2
        if a - t < .7:
            if chain:
                chain[-1] = (chain[-1][0], a, chain[-1][2])
            else:
                a = t
        else:
            quiet(t, a)
        chain.append((a, b, p))
        t = b
    quiet(t, end)
    return chain


def wordmap(ours, theirs):
    """Longest run of equal words in order: pairs (our index, their index)."""
    n, m = len(ours), len(theirs)
    s = np.zeros((n + 1, m + 1), int)
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            s[i, j] = s[i + 1, j + 1] + 1 if ours[i][0] == theirs[j][0] else max(s[i + 1, j], s[i, j + 1])
    i = j = 0
    pairs = []
    while i < n and j < m:
        if ours[i][0] == theirs[j][0]:
            pairs.append((i, j))
            i, j = i + 1, j + 1
        elif s[i + 1, j] >= s[i, j + 1]:
            i += 1
        else:
            j += 1
    return pairs


AFFECT = [('smile', 1.6), ('inner', 1.1), ('knit', .9), ('wide', 1.), ('droop', .8), ('outer', .7), ('frown', .8)]


class Scene:
    def __init__(self, name, rows, info, used):
        self.name, self.rows, self.info, self.used = name, rows, info, used
        self.timing = json.loads((ROOT / f'public/show/timing/book-{name}.json').read_text())
        self.voice = envelope(ROOT / f'public/show/audio/book-{name}.m4a')
        self.length = self.timing['duration']
        self.cues = cues(name, moods())

    def candidates(self, unit, who):
        a, b, words = unit
        d = b - a
        mood, label = feeling(self.cues[who], (a + min(b, a + 1.2)) / 2)
        want = np.array([w * mood.get(k, 0) * 1.25 for k, w in AFFECT])
        ours = self.voice[int(a * RATE):int(b * RATE)]
        out = []
        for ri, r in enumerate(self.rows):
            if r['who'] != self.cast[who]:
                continue
            said, voice = self.info[r['clip']]
            span = len(r['c']) / RATE
            col = [F[k] for k, _ in AFFECT]
            weight = np.array([w for _, w in AFFECT])
            def score(s, k, pairs, extra):
                """s: seconds into the performance where the unit starts, k: seconds of clip per second of ours."""
                i0, i1 = int(s * RATE), int((s + d * k) * RATE)
                lo, hi = max(i0, 0), min(i1, len(r['c']))
                missing = 1 - (hi - lo) / max(i1 - i0, 1)
                if missing > .22 or hi - lo < 8:
                    return None
                got = r['c'][lo:hi]
                cost = 1.15 * np.abs(got[:, col].mean(0) * weight - want).sum() + 2.4 * missing + extra + .5 * abs(np.log(k))
                talk = r['talk'][lo:hi].mean()
                cost += (1.6 * max(0, 1 - talk / r['loud']) if words else 1.7 * min(1, talk / r['loud']))
                if words and not pairs:
                    j = np.clip(((r['t0'] + s + np.arange(len(ours)) / RATE * k) * RATE).astype(int), 0, len(voice) - 1)
                    x, y = ours - ours.mean(), voice[j] - voice[j].mean()
                    cost += 1.1 * (1 - (x @ y) / (np.sqrt((x @ x) * (y @ y)) + 1e-6))
                near = [u for u in self.used if u[0] == r['clip'] and u[3] == who and min(u[2], (hi / RATE)) - max(u[1], lo / RATE) > .35 * d * k]
                cost += .55 * len(near) + 2.2 * sum(1 for u in near if u[4] == self.name)
                return cost
            if words and said:
                pairs = wordmap(words, said)
                # keep the pairs that sit together in time
                if pairs:
                    lag = np.median([said[j][1] - words[i][1] for i, j in pairs])
                    pairs = [(i, j) for i, j in pairs if abs(said[j][1] - words[i][1] - lag) < 1.6]
                share = len(pairs) / len(words)
                if share >= .6 and len(pairs) >= 3 or share == 1 and len(pairs) > 1:
                    i, j = pairs[0]
                    i2, j2 = pairs[-1]
                    k = np.clip((said[j2][1] - said[j][1]) / max(words[i2][1] - words[i][1], .2), *STRETCH) if i2 > i else 1.
                    s = said[j][1] - r['t0'] - (words[i][1] - a) * k
                    c = score(s, k, pairs, -2.6 * share)
                    if c is not None:
                        out.append((c, ri, s, k, pairs))
            for k in ((.85, 1., 1.15) if words else (1.,)):
                for s in np.arange(-.15 * d, span - .85 * d * k, .3 if words else .45):
                    c = score(s, k, None, 0)
                    if c is not None:
                        out.append((c, ri, s, k, None))
        out.sort(key=lambda c: c[0])
        # a varied handful, not forty neighbours of the best one
        keep = []
        for c in out:
            if sum(1 for o in keep if o[1] == c[1] and abs(o[2] - c[2]) < .8) < 2:
                keep.append(c)
            if len(keep) == 36:
                break
        return keep

    def sample(self, cand, unit, t):
        """The candidate's channels at our times t."""
        c, ri, s, k, pairs = cand
        r = self.rows[ri]
        a, b, words = unit
        x = s + (t - a) * k
        if pairs and len(pairs) > 1:
            said = self.info[r['clip']][0]
            at = np.array([words[i][1] for i, _ in pairs])
            to = np.array([said[j][1] - r['t0'] for _, j in pairs])
            keep = np.r_[True, (np.diff(at) > .02) & (np.diff(to) > .02)]
            at, to = at[keep], to[keep]
            u = np.interp(t, at, to)
            u = np.where(t < at[0], to[0] + (t - at[0]), np.where(t > at[-1], to[-1] + (t - at[-1]), u))
            # word times are a little rough: follow them loosely
            x = gaussian_filter1d(u, 5, mode='nearest') if len(u) > 12 else u
        i = np.clip(x * RATE, 0, len(r['c']) - 1)
        lo = np.floor(i).astype(int)
        hi = np.minimum(lo + 1, len(r['c']) - 1)
        w = (i - lo)[:, None]
        return r['c'][lo] * (1 - w) + r['c'][hi] * w

    def cast_person(self, who, chain, picks):
        n = int(round(self.length * RATE)) + 1
        t = np.arange(n) / RATE
        total, mass = np.zeros((n, len(FIELDS))), np.zeros(n)
        for unit, cand in zip(chain, picks):
            a, b, words = unit
            h = JOIN / 2
            up = np.clip((t - (a - h)) / JOIN, 0, 1) if a > 0 else np.ones(n)
            down = np.clip(((b + h) - t) / JOIN, 0, 1) if b < self.length - .01 else np.ones(n)
            w = np.minimum(up, down)
            w = w * w * (3 - 2 * w)
            on = w > 0
            v = self.sample(cand, unit, t[on])
            trust = .85 if cand[4] else .45
            v[:, F['trust']] = trust
            total[on] += v * w[on, None]
            mass[on] += w[on]
        out = total / np.maximum(mass, 1e-6)[:, None]
        return out

    def kept(self, unit, who):
        """A moment somebody chose by hand: its line in the .takes file ends with `keep`. With --same, every moment."""
        for l in self.before:
            p = l.split()
            if len(p) > 6 and (p[-1] == 'keep' or SAME and p[0] != '#') and p[2] == who and abs(float(p[0]) - unit[0]) < .06:
                clip, at, k = p[3], float(p[4]), float(p[5][1:])
                for ri, r in enumerate(self.rows):
                    if r['clip'] == clip and r['who'] == self.cast[who] and r['t0'] - .5 <= at <= r['t0'] + len(r['c']) / RATE:
                        said = self.info[clip][0]
                        s = at - r['t0']
                        pairs = [(i, j) for i, j in wordmap(unit[2], said) if at - .4 < said[j][1] < at + (unit[1] - unit[0]) * k + .4] if unit[2] and said and (p[-1] == 'keep' or p[6] == 'same') else None
                        return [(-9., ri, s, k, pairs if pairs and len(pairs) >= .6 * len(unit[2]) else None)]
        return None

    def play(self, cast):
        self.cast = cast
        report, result = [], {}
        old = ACTING / f'{self.name}.takes'
        self.before = old.read_text().splitlines() if old.exists() else []
        for who in ('JUNE', 'FELIX'):
            chain = units(self.timing, who, self.length)
            options = [self.kept(u, who) or self.candidates(u, who) for u in chain]
            if any(not o for o in options):
                raise SystemExit(f'{self.name} {who}: nothing fits a unit')
            span = lambda i, c: (self.rows[c[1]]['clip'], c[2], c[2] + (chain[i][1] - chain[i][0]) * c[3])
            shared = lambda x, y: max(0, min(x[2], y[2]) - max(x[1], y[1])) if x[0] == y[0] else 0
            # a join costs what the two moments differ by where they meet, and nobody does the same thing twice running
            scale = np.array([0, .10, .10, .09, .14, .14, .05, .02, 1.2, 1., 0, 1, 1.2, 1, 1, 1.5, 0, 1, 1, 0])
            joins = []
            for i in range(1, len(chain)):
                t = np.array([chain[i][0]])
                tail = np.array([self.sample(c, chain[i - 1], t)[0] for c in options[i - 1]])
                head = np.array([self.sample(c, chain[i], t)[0] for c in options[i]])
                join = .55 * np.abs((tail[:, None] - head[None]) * scale).sum(-1)
                for p, c in enumerate(options[i - 1]):
                    for q, e in enumerate(options[i]):
                        if c[1] == e[1] and abs(c[2] + (chain[i][0] - chain[i - 1][0]) * c[3] - e[2]) < .3:
                            join[p, q] -= .5
                        else:
                            join[p, q] += 2.4 * min(1, shared(span(i - 1, c), span(i, e)) / 1.2)
                joins.append(join)
            again = [np.zeros(len(o)) for o in options]
            for _ in range(5):
                cost = [np.array([c[0] for c in options[0]]) + again[0]]
                back = []
                for i in range(1, len(chain)):
                    m = cost[-1][:, None] + joins[i - 1]
                    back.append(m.argmin(0))
                    cost.append(m.min(0) + np.array([c[0] for c in options[i]]) + again[i])
                pick = [int(cost[-1].argmin())]
                for bk in reversed(back):
                    pick.append(int(bk[pick[-1]]))
                pick = pick[::-1]
                # the same moment elsewhere in the scene: the later one looks for something else
                now = [span(i, options[i][k]) for i, k in enumerate(pick)]
                for i, o in enumerate(options):
                    for q, e in enumerate(o):
                        x = span(i, e)
                        twice = max([shared(x, now[k]) for k in range(i)] or [0]) / max(chain[i][1] - chain[i][0], .5)
                        again[i][q] = max(.8 * again[i][q], 1.3 * min(1, twice))
            chosen = [o[k] for o, k in zip(options, pick)]
            result[who] = self.cast_person(who, chain, chosen)
            for u, c in zip(chain, chosen):
                r = self.rows[c[1]]
                self.used.append((r['clip'], c[2], c[2] + (u[1] - u[0]) * c[3], who, self.name))
                report.append((u[0], f"{u[0]:7.2f} {u[1]:7.2f} {who:5s} {r['clip']:22s} {r['t0'] + c[2]:6.2f} x{c[3]:.2f} {'same words' if c[4] else 'rhythm    ' if u[2] else 'listening '} {c[0]:5.2f}  # {' '.join(w[0] for w in u[2])}"))
        report.sort()
        marks = {(p[0], p[2]) for p in (l.split() for l in self.before) if len(p) > 6 and p[-1] == 'keep'}
        report = [(t, l + ('  keep' if (l.split()[0], l.split()[2]) in marks else '')) for t, l in report]
        if not SAME: old.write_text(
            '# Which captured moment plays where: from, to, who, clip, second in the clip, speed. Written by tools/capture/perform.py.\n'
            + '\n'.join(l for _, l in report) + '\n')
        n = len(result['JUNE'])
        data = np.stack([result['JUNE'], result['FELIX']], 1)      # frame, person, field
        with open(ACTING / f'{self.name}.motion', 'wb') as f:
            np.array([HEADER, n, 2, len(FIELDS)], '<i4').tofile(f)
            np.clip(np.round(data * 500), -32767, 32767).astype('<i2').tofile(f)
        same = sum(1 for _, l in report if 'same words' in l)
        print(f'{self.name}: {len(report)} moments, {same} with the same words')
        return result


def ready():
    rows, _ = library.performances()
    channels(rows)
    rows = [r for r in rows if 'c' in r and r['height'] > 70]
    for who in 'AB':
        loud = np.concatenate([r['talk'] for r in rows if r['who'] == who])
        for r in rows:
            if r['who'] == who:
                r['loud'] = np.percentile(loud, 80)
    info = {c: clip_info(c) for c in {r['clip'] for r in rows}}
    return rows, info


SAME = '--same' in sys.argv      # play the moments already chosen in the .takes files: for when only the measuring changed

if __name__ == '__main__':
    rows, info = ready()
    # June has the narrower jaw
    jaw = {w: np.mean([np.linalg.norm(r['local'][:, 172] - r['local'][:, 397], axis=1).mean() for r in rows if r['who'] == w]) for w in 'AB'}
    cast = {'JUNE': min(jaw, key=jaw.get), 'FELIX': max(jaw, key=jaw.get)}
    print('library', {k: round(sum(len(r['c']) for r in rows if r['who'] == v) / RATE) for k, v in cast.items()}, 'seconds; jaws', jaw)
    used = []
    for name in [a for a in sys.argv[1:] if a != '--same']:
        Scene(name, rows, info, used).play(cast)
