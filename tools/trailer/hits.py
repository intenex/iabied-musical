#!/usr/bin/env python3
"""Which trailer shots, hero shots and programme tiles a film re-release touches ("shot hits"), from the release queue.

    python3 -I tools/trailer/hits.py [--queue DIR] [--json] [--compare]   # tables + summary (+ the round 9 hand log check)
    python3 -I tools/trailer/hits.py --selftest                           # hand-checked windows (+ build2 itself, if numpy imports)

Reads json and text only: no rendering, no browser, no server, and it never writes to the queue.

Windows, in FILM time, computed as the builders compute them:
  trailer  edit5.json laid out on its spine's bar/beat grid exactly as build2.Edit2.layout_shots (mirrored below: build2
           imports numpy/scipy, so it can't be imported under -I). A shot's plate is `frames` grabs from t0 = in rounded to
           the 30 fps grid, one every speed/30 s (plates.ts: frame k = from + k*step), so the plate covers
           [t0, t0 + frames*speed/30). `bars`/`beats` count the spine's grid, `untilSrc` is a time on the SPINE (No. 01's
           title song or the score), never the shot's own film. A `sync` shot's film is the spine's song at the same moment
           (build2.spine_src): in = seg.from + (shot start - seg.T). `landscape`/`portrait` blocks override per aspect.
           No handles or pre-roll: the plate is exactly the shown window. ja and zh-Hans use the same windows, with plates
           and shot caches of their own (`_<lang>` suffix).
  hero     hero.json through hero.plate_job (imported): round(dur*30) frames from `in`, step speed/30; one window for both
           aspects (sizes 1920x1080, 1080x1920; `reuse` 4K plates stand in when they exist). Rendered once, in English.
  tiles    previews.json through hero.plate_job as previews.py calls it: in .. in + dur + 0.6 (the loop's cross-fade is cut
           from the same plate, so all of it shows). 1280x720, picture only, English only.
  (loop.json is r1's silent loop, read only by package.sh: not part of the next build.)

The queue (tools/mvqa/rolling.sh): out/queue/rolling.txt, one job a line "<NN> <sha> [langs]" (no language = en); job number =
the line number counting every line; a job-language is pending unless rolling.state/<line>-<lang>.done or .failed exists.
Its ranges are out/queue/ranges/<NN>-<sha8>.txt for every language of the line and both aspects (half a second of margin is
already inside); no file = a FULL render. ja and zh-Hans share their lines. out/queue/faults/ is not read: those are render
faults of the released masters, and the trailer's plates are fresh renders of the code.

Plate cache keys (build2.plate_path, hero.plate_job) and shot cache keys (build2.render_shot) hold the film's id, the window,
size, speed, hud and language: no film rev or code sha. A cached plate is reused after a film changes. The queued build
(tools/trailer/queue17-trailer.sh, step 2) moves every plate and shot cache aside before it renders, so it reuses nothing;
for any other build, delete the listed paths first.
"""
from __future__ import annotations

import argparse, hashlib, json, os, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import hero  # stdlib only; main() is guarded, so importing it renders nothing

FPS = 30                                                        # build.py line 39
SIZES = {'landscape': (1920, 1080), 'portrait': (1080, 1920)}   # build.py line 40
TILE_X = 0.6                                                    # previews.py X (the loop cross-fade)
TILE_SIZE = (1280, 720)                                         # previews.py: hero.plate_job(..., 1280, 720, hud=False)
LANGS = ('en', 'ja', 'zh-Hans')
GROUP = {'en': 'en', 'ja': 'jz', 'zh-Hans': 'jz'}               # ja and zh-Hans share their queue lines and ranges
EPS = 1e-6


# ---- the trailer: build2.Edit2's layout, mirrored (build2.py lines 120-193, 303-327, 348-353)
class Trailer:
    def __init__(self, path: Path):
        self.spec = json.loads(path.read_text())
        self.songs = self.spec['songs']
        t, self.segs = 0.0, []
        for s in self.spec['spine']:  # Edit2.__init__
            s = dict(s); s['T'] = t; s['len'] = s['to'] - s['from']; t += s['len']
            self.segs.append(s)
        self.duration = t
        self.seg_by_id = {s['id']: s for s in self.segs}
        self.downbeats, self.beats = [], []
        for s in self.segs:
            tm = self.timing(s['src'])
            if s.get('silence'):
                self.downbeats.append(s['T']); self.beats += [s['T'] + k * s['len'] / 4 for k in range(4)]; continue
            self.downbeats += [s['T'] + d - s['from'] for d in tm['downbeatTimes'] if s['from'] - 1e-3 <= d < s['to'] - 1e-3]
            self.beats += [s['T'] + d - s['from'] for d in tm['beatTimes'] if s['from'] - 1e-3 <= d < s['to'] - 1e-3]
        self.downbeats.sort(); self.beats.sort()
        self.layout()

    def timing(self, key):
        v = self.songs[key]
        if 'file' in v:  # build2.Score: a fixed grid from the tempo
            beat = 60 / v['bpm']; off = v.get('offset', 0.0); n = int(v['dur'] / beat) + 8
            return {'beatTimes': [off + k * beat for k in range(n)], 'downbeatTimes': [off + k * 4 * beat for k in range(n // 4)]}
        return json.loads((ROOT / f"songs/{v['n']:02d}-{v['id']}/timing.json").read_text())  # build.Song

    def seg_at(self, t):
        for s in self.segs:
            if s['T'] - 1e-6 <= t < s['T'] + s['len'] - 1e-6: return s
        return self.segs[-1]

    def spine_src(self, t):
        s = self.seg_at(t + 0.5 / FPS)
        return s['src'], max(s['from'], s['from'] + (t - s['T']))

    def trailer_t_of_src(self, src_t):
        for s in self.segs:
            if s['from'] - 1e-6 <= src_t <= s['to'] + 1e-6: return s['T'] + src_t - s['from']
        sys.exit(f'spine time {src_t} is not in any segment')

    def grid_after(self, grid, start, n):
        i = next(k for k, g in enumerate(grid) if g >= start - 0.05)
        return grid[i + n] if i + n < len(grid) else self.duration

    def layout(self):
        cards = {c['id']: c for c in self.spec.get('cards', [])}
        t, self.shots = 0.0, []
        for s in self.spec['shots']:
            s = dict(s); s['start'] = t
            if 'bars' in s: end = self.grid_after(self.downbeats, t, s['bars'])
            elif 'beats' in s: end = self.grid_after(self.beats, t, s['beats'])
            elif 'until' in s: end = self.duration if s['until'] == 'end' else self.seg_by_id[s['until']]['T']
            elif 'untilSrc' in s: end = self.trailer_t_of_src(s['untilSrc'])
            elif 'dur' in s: end = t + s['dur']
            elif 'card' in s: end = t + cards[s['card']]['dur']
            else: sys.exit(f'shot {s["id"]} has no length')
            f0, f1 = round(t * FPS), round(end * FPS)
            s['frames'] = f1 - f0; s['dur'] = s['frames'] / FPS; s['start'] = f0 / FPS
            if s.get('sync'): s['src'], s['in'] = self.spine_src(s['start'])
            t = f1 / FPS
            self.shots.append(s)

    def hud(self, s):
        return s.get('hud', self.spec.get('hud', True))

    def rows(self):
        out = []
        for s in self.shots:
            if 'src' not in s or 'card' in s or 'black' in s: continue
            row = {'group': 'trailer', 'id': s['id'], 'film': self.songs[s['src']]['n'], 'sync': bool(s.get('sync')),
                   'trailer_t': [round(s['start'], 3), round(s['start'] + s['dur'], 3)], 'aspects': {}}
            for asp in SIZES:
                v = {**s, **s.get(asp, {})}  # build2.view
                w, h = SIZES[asp]; sp = v.get('speed', 1.0)
                t0 = round(v['in'] * FPS) / FPS
                shown = [v['in'], v['in'] + v['frames'] * sp / FPS]
                plate = [t0, t0 + v['frames'] * sp / FPS]
                name = f"{self.songs[v['src']]['id']}_{t0:.3f}_{v['frames']}_{w}x{h}"  # build2.plate_path
                if sp != 1.0: name += f'_x{sp:.2f}'
                if not self.hud(v): name += '_nohud'
                if v.get('lyrics'): name += '_lyrics'
                caches = {}
                for lg in LANGS:
                    key = hashlib.sha1(json.dumps([{k: v.get(k) for k in ('src', 'in', 'frames', 'card', 'black', 'fade', 'speed', 'lyrics')},
                                                   self.hud(v), asp, False, {}] + ([lg] if lg != 'en' else []),
                                                  sort_keys=True, default=str).encode()).hexdigest()[:10]  # build2.render_shot
                    caches[lg] = [f"out/trailer/plates/{name}{'' if lg == 'en' else '_' + lg}.mp4", f"out/trailer/shots/{v['id']}-{asp}-{key}.mov"]
                row['aspects'][asp] = {'shown': shown, 'plate': plate, 'caches': caches}
            out.append(row)
        return out


# ---- the hero and the tiles: hero.plate_job itself
def hero_rows():
    spec = json.loads((HERE / 'hero.json').read_text())
    songs = json.loads((HERE / 'edit2.json').read_text())['songs']  # hero.py maps src through edit2.json
    out = []
    for s in spec['shots']:
        so = songs[s['src']]
        args = (f"{so['n']:02d}", so['video'], s['in'], s['dur'], s.get('speed', 1.0))
        hud = s.get('hud', spec.get('hud', True))
        row = {'group': 'hero', 'id': 'hero:' + s['id'], 'film': so['n'], 'aspects': {}}
        for asp in ('landscape', 'portrait'):
            w, h = spec['sizes'][asp]
            sizes = [(w, h)] + [(bw, bh) for bw, bh in spec.get('reuse', {}).get(asp, []) if bw * h == bh * w and bw > w]
            jobs = [hero.plate_job(*args, sw, sh, hud) for sw, sh in sizes]
            j = jobs[0][1]
            win = [j['from'], j['from'] + j['frames'] * j['step']]
            paths = [str(p.relative_to(ROOT)) for p, _ in jobs]
            row['aspects'][asp] = {'shown': win, 'plate': win, 'caches': {'en': paths}}
        out.append(row)
    return out


def tile_rows():
    picks = json.loads((HERE / 'previews.json').read_text())
    songs = {v['id']: v for v in json.loads((HERE / 'edit2.json').read_text())['songs'].values()}
    out = []
    for sid, p in picks.items():
        so = songs[sid]
        path, j = hero.plate_job(f"{so['n']:02d}", so['video'], p['in'], p.get('dur', 5.0) + TILE_X, 1.0, *TILE_SIZE, hud=False)
        win = [j['from'], j['from'] + j['frames'] * j['step']]
        out.append({'group': 'tiles', 'id': 'tile:' + sid, 'film': so['n'],
                    'aspects': {'tile': {'shown': win, 'plate': win, 'caches': {'en': [str(path.relative_to(ROOT))]}}}})
    return out


# ---- the queue
def default_queue():
    q = ROOT / 'out/queue'
    if ROOT.parent.name == 'out':  # a worktree under the main checkout's out/: the queue state lives in the main checkout
        q = ROOT.parent.parent / 'out/queue'
    return q


def read_ranges(f: Path):
    rs = []
    for line in f.read_text().splitlines():
        line = line.split('#', 1)[0].strip()
        for part in filter(None, (x.strip() for x in line.split(','))):
            a, b = part.split('-')
            rs.append((float(a), float(b)))
    return rs


def union(rs):
    out = []
    for a, b in sorted(rs):
        if out and a <= out[-1][1] + EPS: out[-1] = (out[-1][0], max(out[-1][1], b))
        else: out.append((a, b))
    return out


def sha8_of(sha):
    if len(sha) >= 8: return sha[:8]
    r = subprocess.run(['git', '-C', str(ROOT), 'rev-parse', sha], capture_output=True, text=True)
    return r.stdout.strip()[:8]


def read_queue(q: Path):
    """{(film, group): {'full': bool, 'ranges': [(a, b)], 'jobs': [...]}} for every pending job."""
    st = q / 'rolling.state'
    pend = {}
    for n, line in enumerate((q / 'rolling.txt').read_text().splitlines(), 1):
        parts = line.split()
        if not parts or parts[0].startswith('#'): continue
        nn, sha, langs = int(parts[0], 10), parts[1], parts[2:] or ['en']
        rf = q / 'ranges' / f'{nn:02d}-{sha8_of(sha)}.txt'
        for lg in langs:
            if (st / f'{n}-{lg}.done').exists() or (st / f'{n}-{lg}.failed').exists(): continue
            e = pend.setdefault((nn, GROUP[lg]), {'full': False, 'ranges': [], 'jobs': []})
            e['jobs'].append(f'{n} {lg} {sha[:9]} ' + (rf.name if rf.exists() else 'FULL'))
            if rf.exists(): e['ranges'] += read_ranges(rf)
            else: e['full'] = True
    for e in pend.values():
        e['ranges'] = union(e['ranges'])
    return pend


def hit(win, film, grp, pend):
    """None (clear), 'FULL', or the overlapping ranges."""
    e = pend.get((film, grp))
    if not e: return None
    if e['full']: return 'FULL'
    o = [r for r in e['ranges'] if win[0] < r[1] - EPS and r[0] < win[1] - EPS]
    return o or None


def evaluate(rows, pend):
    for r in rows:
        r['hits'] = {}
        for grp in ('en', 'jz'):
            hs = {}
            for asp, a in r['aspects'].items():
                h = hit(a['plate'], r['film'], grp, pend)
                if h: hs[asp] = h
            r['hits'][grp] = hs
    return rows


# ---- the round 9 hand log (docs/progress/mv/sweep10/README.md, "### Round 9", waves 1-25): what each wave named
# (en, jz = ja/zh-Hans; a wave that named no language counts for both). WHOLE: films a wave declared whole in a language.
HAND = [
    # round 8's list, which round 9's wave 6 entry says "still applies" (README, the round 8 lander's state, 'trailer r13 must show')
    ('r8', 'c-stadium', 'en jz'), ('r8', 'c-globe', 'en jz'), ('r8', 'm-card', 'en jz'), ('r8', 'b-queen', 'en jz'),
    ('r8', 'b-blue', 'en jz'), ('r8', 'e-cheat', 'en jz'), ('r8', 'c-try', 'en jz'), ('r8', 'c-qed', 'en jz'),
    ('r8', 'o-chaos', 'en jz'), ('r8', 'o-ice', 'en jz'), ('r8', 'hero:candle', 'en jz'), ('r8', 'hero:sphere', 'en jz'),
    ('r8', 'hero:sunrise', 'en jz'), ('r8', 'hero:probes', 'en jz'), ('r8', 'tile:ice-cream', 'en jz'), ('r8', 'tile:sable-mini', 'en jz'),
    ('r8', 'tile:the-world-doesnt-end-when-you-die', 'en jz'), ('r8', 'tile:first-try', 'en jz'),
    (2, 'e-log2', 'en'), (2, 'c-world', 'en jz'), (2, 'e-cheat', 'en jz'),
    (3, 'o-fall', 'en jz'), (3, 'b-out', 'en jz'), (3, 'hero:lightsout', 'en jz'),
    (4, 'r-chips', 'en jz'), (4, 'r-hours', 'en jz'), (4, 'r-tunnel', 'en jz'), (4, 'r-sable', 'en jz'), (4, 'b-spiral', 'en'),
    (5, 'b-probes', 'jz'),
    (7, 'c-globe', 'en jz'), (7, 'hero:king', 'en jz'), (7, 'tile:hopes-and-copes', 'en jz'),
    (8, 'r-sable', 'en jz'), (8, 'r-hours', 'en jz'), (8, 'hero:tunnel', 'en jz'),
    (12, 'b-out', 'jz'), (12, 'hero:lightsout', 'jz'), (12, 'hero:glider', 'jz'), (12, 'c-try', 'jz'), (12, 'c-qed', 'jz'),
    (12, 'hero:sphere', 'jz'), (12, 'tile:first-try', 'jz'), (12, 'hero:moon', 'jz'),
    (13, 'b-probes', 'jz'), (13, 'hero:sunrise', 'jz'), (13, 'hero:burst', 'jz'), (13, 'hero:probes', 'jz'),
    (13, 'tile:the-world-doesnt-end-when-you-die', 'jz'),
    (14, 'r-sable', 'jz'), (14, 'r-chips', 'jz'), (14, 'r-hours', 'jz'), (14, 'r-tunnel', 'jz'), (14, 'b-spiral', 'jz'),
    (14, 'hero:tunnel', 'jz'), (14, 'hero:grid', 'jz'), (14, 'tile:sixteen-hours', 'jz'), (14, 'hero:marquee', 'jz'),
    (14, 'tile:could-a-superintelligence-do-that', 'jz'), (14, 'tile:ice-cream', 'jz'),
    (16, 'c-hot', 'jz'), (16, 'b-core', 'jz'), (16, 'b-race', 'jz'), (16, 'hero:nixie', 'jz'), (16, 'hero:core', 'jz'),
    (16, 'tile:prompt-critical', 'jz'), (16, 'hero:smiley', 'jz'),
    (21, 'c-hot', 'jz'), (21, 'b-core', 'jz'), (21, 'hero:rods', 'jz'), (21, 'hero:core', 'jz'), (21, 'c-fire', 'jz'),
    (21, 'tile:and-yet', 'jz'),
    (24, 'hero:heart', 'en jz'), (24, 'c-board', 'jz'), (24, 'c-earth', 'jz'), (24, 'n-call', 'jz'),
    (25, 'b-core', 'en jz'), (25, 'hero:core', 'en jz'),
]
RETRACTED = {('c-pawn', 'jz')}  # wave 14 named it (read untilSrc as film time); wave 24 withdrew it
WHOLE = {'en': {13}, 'jz': {1, 10, 12, 13}}  # waves 4 (13), 3 (01 ja/zh), 13 (12 ja/zh), 14 (10 ja/zh)


def compare(rows):
    by = {r['id']: r for r in rows}
    out = {}
    for grp in ('en', 'jz'):
        named = {}
        for w, i, langs in HAND:
            if grp in langs.split(): named.setdefault(i, []).append(w)
        # the hero and tiles have no ja/zh version (English plates): in ja/zh only the trailer counts
        scope = {r['id'] for r in rows if grp == 'en' or r['group'] == 'trailer'}
        claimed = (set(named) | {r['id'] for r in rows if r['film'] in WHOLE[grp]}) & scope
        computed = {r['id'] for r in rows if r['hits'][grp]} & scope
        out[grp] = {
            'missed': [{'id': i, 'film': by[i]['film'], 'why': fmt_hit(by[i]['hits'][grp])} for i in sorted(computed - claimed)],
            'not_hits': [{'id': i, 'film': by[i]['film'], 'waves': named.get(i, ['whole film'])} for i in sorted(claimed - computed)],
            'moot': sorted(set(named) - scope),
            'retracted': sorted(i for i, g in RETRACTED if g == grp),
        }
    return out


# ---- output
def fmt_w(w): return f'{w[0]:.2f}-{w[1]:.2f}'


def fmt_hit(hs):
    if not hs: return 'clear'
    parts = []
    for asp, h in hs.items():
        tag = {'landscape': '16:9', 'portrait': '9:16', 'tile': ''}[asp]
        parts.append((tag + ' ' if tag else '') + ('FULL' if h == 'FULL' else ', '.join(fmt_w(r) for r in h)))
    if len(parts) == 2 and parts[0][5:] == parts[1][5:]: parts = [parts[0][5:]]  # the same in both aspects
    return 'HIT ' + '; '.join(parts)


def markdown(rows, pend, q, cmp):
    L = [f'Queue: `{q}` (pending jobs only; ranges as filed, margins included).', '']
    L += ['| film | English | ja / zh-Hans |', '|---|---|---|']
    for nn in range(1, 20):
        cell = lambda g: ('FULL' if pend[(nn, g)]['full'] else ', '.join(fmt_w(r) for r in pend[(nn, g)]['ranges'])) if (nn, g) in pend else 'nothing pending'
        L.append(f'| {nn:02d} | {cell("en")} | {cell("jz")} |')
    for grp, title in (('trailer', 'Trailer (edit5.json)'), ('hero', 'Hero (hero.json)'), ('tiles', 'Tiles (previews.json)')):
        L += ['', f'### {title}', '']
        if grp == 'trailer':
            L += ['| shot | film | shown 16:9 | plate 16:9 | shown 9:16 | plate 9:16 | en | ja / zh-Hans |', '|---|---|---|---|---|---|---|---|']
        else:
            L += ['| shot | film | shown | plate | en | ja / zh-Hans |', '|---|---|---|---|---|---|']
        for r in (x for x in rows if x['group'] == grp):
            a = r['aspects']
            idt = r['id'] + (' (sync)' if r.get('sync') else '')
            if grp == 'trailer':
                ws = ' | '.join(f"{fmt_w(a[k]['shown'])} | {fmt_w(a[k]['plate'])}" for k in ('landscape', 'portrait'))
                L.append(f"| {idt} | {r['film']:02d} | {ws} | {fmt_hit(r['hits']['en'])} | {fmt_hit(r['hits']['jz'])} |")
            else:
                k = next(iter(a))
                jz = fmt_hit(r['hits']['jz'])
                L.append(f"| {idt} | {r['film']:02d} | {fmt_w(a[k]['shown'])} | {fmt_w(a[k]['plate'])} | {fmt_hit(r['hits']['en'])} | "
                         f"{'(no ja/zh version) ' + jz if jz != 'clear' else 'n/a'} |")
    L += ['', '### Summary: shots to re-render', '']
    s = summary(rows)
    for lg in LANGS:
        L.append(f"- **{lg}**: trailer {' '.join(s[lg]['trailer']) or 'none'}" + (
            f"; hero {' '.join(s[lg]['hero']) or 'none'}; tiles {' '.join(s[lg]['tiles']) or 'none'}" if lg == 'en' else '; (the hero and tiles are English only)'))
    L += ['', 'Cache keys hold no film rev or code sha: a cached plate or shot is reused after its film changes. '
          '`queue17-trailer.sh` step 2 moves every plate and shot aside first (nothing is reused, the hit list only predicts which '
          'shots differ from r12). For any other build, remove these first (paths relative to the main checkout):', '']
    for lg in LANGS:
        L.append(f'- {lg}: ' + (' '.join(f'`{p}`' for p in s[lg]['caches']) or 'none'))
    if cmp:
        L += ['', '### Against the round 9 hand log (waves 1-25, plus the round 8 list it carries)', '']
        for grp, name in (('en', 'English'), ('jz', 'ja / zh-Hans')):
            c = cmp[grp]
            L.append(f'- **{name}, hits the log missed:** ' + ('; '.join(f"`{m['id']}` ({m['film']:02d}, {m['why']})" for m in c['missed']) or 'none'))
            L.append(f'- **{name}, named by the log but not a hit now:** ' + ('; '.join(
                f"`{m['id']}` ({m['film']:02d}, wave {', '.join(map(str, m['waves']))})" for m in c['not_hits']) or 'none'))
            if c['moot']: L.append(f"- {name}, hero/tile shots the log named for ja/zh (moot: the hero and tiles are English only): " + ' '.join(f'`{i}`' for i in c['moot']))
            if c['retracted']: L.append(f"- {name}, withdrawn by the log itself (wave 24): {', '.join('`' + i + '`' for i in c['retracted'])}")
    return '\n'.join(L) + '\n'


def summary(rows):
    s = {}
    for lg in LANGS:
        g = GROUP[lg]
        d = {'trailer': [], 'hero': [], 'tiles': [], 'caches': []}
        for r in rows:
            if r['group'] != 'trailer' and lg != 'en': continue  # the hero and tiles are rendered once, in English
            if not r['hits'][g]: continue
            d[r['group']].append(r['id'])
            for a in r['aspects'].values(): d['caches'] += a['caches'].get(lg, [])
        s[lg] = d
    return s


def selftest():
    tr = {r['id']: r for r in Trailer(HERE / 'edit5.json').rows()}
    he = {r['id']: r for r in hero_rows()}
    checks = [('trailer n-end', tr['n-end']['aspects']['landscape']['plate'], (171.4, 173.93)),
              ('trailer c-pawn', tr['c-pawn']['aspects']['landscape']['plate'], (123.6, 125.6)),
              ('trailer b-core', tr['b-core']['aspects']['landscape']['plate'], (180.2, 181.2)),
              ('hero heart', he['hero:heart']['aspects']['landscape']['plate'], (183.77, 185.97)),
              # the log says 180.0-183.4 (4.25 s x 0.8 nominal); hero.plate_job takes round(4.25*30) = 128 frames, so 183.413
              ('hero core', he['hero:core']['aspects']['landscape']['plate'], (180.0, 183.413))]
    bad = 0
    for name, got, want in checks:
        ok = abs(got[0] - want[0]) < 0.006 and abs(got[1] - want[1]) < 0.006
        bad += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}: {got[0]:.3f}-{got[1]:.3f} (log {want[0]}-{want[1]})")
    try:  # the builder itself, where numpy/scipy import (the align venv, without -I)
        import build2
    except Exception as e:
        print(f'skip build2 cross-check ({type(e).__name__}: run with ~/.venvs/iabied-align/bin/python to include it)')
    else:
        for lg in LANGS:
            ed = build2.Edit2(HERE / 'edit5.json', lg); n = 0; bad0 = bad
            for s in ed.shots:
                if 'src' not in s or 'card' in s or 'black' in s: continue
                for asp in SIZES:
                    p, job = ed.plate_path(ed.view(s, asp), asp)
                    mine = tr[s['id']]['aspects'][asp]
                    want_end = job['from'] + job['frames'] * job.get('step', 1 / FPS)
                    if str(p.relative_to(build2.ROOT)) != mine['caches'][lg][0] or abs(mine['plate'][0] - job['from']) > 1e-9 or abs(mine['plate'][1] - want_end) > 1e-9:
                        bad += 1; print(f"FAIL build2 {lg} {s['id']} {asp}: {p.name} {job['from']}+{job['frames']}f vs {mine}")
                    n += 1
            print(f'ok   build2 cross-check {lg}: {n} plates, same paths and windows' if bad == bad0 else f'build2 cross-check {lg}: see FAIL lines')
    sys.exit(1 if bad else 0)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--queue', type=Path, default=None, help='the release queue folder (read only); default: the main checkout\'s out/queue')
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--compare', action='store_true', help='also check the round 9 hand log (README "### Round 9", waves 1-25)')
    ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args()
    if a.selftest: selftest()
    q = a.queue or default_queue()
    pend = read_queue(q)
    rows = evaluate(Trailer(HERE / 'edit5.json').rows() + hero_rows() + tile_rows(), pend)
    cmp = compare(rows) if a.compare else None
    if a.json:
        json.dump({'queue': str(q), 'pending': {f'{nn:02d}-{g}': {**e, 'ranges': e['ranges']} for (nn, g), e in sorted(pend.items())},
                   'shots': rows, 'summary': summary(rows), **({'compare': cmp} if cmp else {})}, sys.stdout, indent=1)
        print()
    else:
        sys.stdout.write(markdown(rows, pend, q, cmp))


if __name__ == '__main__':
    main()
