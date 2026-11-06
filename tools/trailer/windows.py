#!/usr/bin/env python3
"""Keep the trailer's shots, the hero's shots and the programme tiles inside their films' takes after a film's cuts move.
build2.py caches plates by window, not by film code, and every window is fixed film time, so a film re-edit can leave a
sliver of the next take at a shot's edge (the one- and two-frame flashes of r4) or a hard cut in the middle of a hero shot
or a tile. This renders what's missing, finds the cuts in each plate (flash.py's measure) and moves the window clear.

    python tools/trailer/windows.py edit  --edit tools/trailer/edit5.json --base URL [--baseline DIR] [--fixes F] [--log L]
    python tools/trailer/windows.py hero  --base URL [--baseline DIR] [--fixes F] [--log L]
    python tools/trailer/windows.py tiles --base URL [--baseline DIR] [--fixes F] [--log L]
    python tools/trailer/windows.py apply F ROOT       (re-applies a run's moves to another checkout's json files)
    python tools/trailer/windows.py probe --edit tools/trailer/edit5.json --base URL --out DIR [--aspects landscape,portrait]
                                                       (a low-resolution look at every shot's edges and middle, no plates)

--baseline: the previous rev's plates. A cut the same plate already had (within 3 frames) isn't new: r8 shipped it, and the
measure also fires on a lit sign's bang. Rules:
  edit   a new cut within EDGE frames of a shot's head or tail is a sliver: the window moves clear, keeping its length.
         A cut further in stays (the film cuts inside the shot; the edit's rhythm isn't touched). A `sync` shot can't move.
  hero, tiles   any new cut is one too many (each is a single take): the window moves to the nearer side.
The json files are edited in this tree and every move is recorded in F. Exit 0; what couldn't be fixed is in F's "left".
"""
from __future__ import annotations

import argparse, json, subprocess, sys, time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
ROOT = Path(__file__).resolve().parents[2]
FPS = 30
EDGE = 8        # frames: closer than this to a shot's edge is a sliver (flash.py's QA uses 0.25 s)
MARGIN = 3      # frames clear of the cut, in the plate's own frames
SAME = 3        # frames: a cut this close to one in the baseline plate is that cut
TILE_X = 0.6    # previews.py's loop cross-fade


def cuts_in(path: Path) -> tuple[int, list[int]]:
    """(frames, the frame indices that start a new picture): flash.py's measure."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-vf', 'scale=96:96,format=gray', '-f', 'rawvideo', '-'],
                         capture_output=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(-1, 96, 96).astype(np.float32)
    n = len(F)
    if n < 2: return n, []
    B = F.reshape(n, 12, 8, 12, 8).mean((2, 4))
    d = np.abs(np.diff(B, axis=0)).mean((1, 2))
    return n, [int(i) + 1 for i in np.where(d > max(12, 6 * np.median(d)))[0]]


def new_cuts(path: Path, baseline: Path | None) -> tuple[int, list[int]]:
    n, c = cuts_in(path)
    old: list[int] = []
    if baseline is not None and (baseline / path.name).exists():
        old = cuts_in(baseline / path.name)[1]
    return n, [x for x in c if not any(abs(x - o) <= SAME for o in old)]


def say(log, m):
    line = time.strftime('%H:%M ') + m
    print(line, flush=True)
    if log:
        with open(log, 'a') as f: f.write(line + '\n')


def dump(p: Path, d):
    text = json.dumps(d, indent=1, ensure_ascii=False)
    raw = p.read_text()
    p.write_text(text + ('\n' if raw.endswith('\n') else ''))


def record(F, moves, left, kind):
    if not F: return
    p = Path(F)
    old = json.loads(p.read_text()) if p.exists() else {'moves': [], 'left': []}
    old['moves'] += moves
    old['left'] = [x for x in old['left'] if x['kind'] != kind] + left
    p.write_text(json.dumps(old, indent=1, ensure_ascii=False) + '\n')


def edit_pass(a):
    import build2
    moves, left = [], []
    path = (ROOT / a.edit) if not Path(a.edit).is_absolute() else Path(a.edit)
    base = Path(a.baseline) if a.baseline else None
    for rnd in range(1, a.rounds + 2):
        ed = build2.Edit2(path, 'en')
        for asp in ('landscape', 'portrait'): ed.render_plates(asp, a.base)
        spec = json.loads(path.read_text())
        by_id = {s['id']: s for s in spec['shots']}
        changed, left = False, []
        for s in ed.shots:
            if 'src' not in s or 'card' in s or 'black' in s: continue
            want = {}
            for asp in ('landscape', 'portrait'):
                v = ed.view(s, asp)
                p, _ = ed.plate_path(v, asp)
                n, c = new_cuts(p, base)
                step = v.get('speed', 1.0) / FPS
                head = [x for x in c if x <= EDGE]; tail = [x for x in c if n - x <= EDGE]
                if not head and not tail: continue
                if s.get('sync'):
                    left.append({'kind': 'edit', 'id': s['id'], 'aspect': asp, 'cuts': c, 'n': n, 'why': 'a sync shot cannot move'}); continue
                if head and tail:
                    left.append({'kind': 'edit', 'id': s['id'], 'aspect': asp, 'cuts': c, 'n': n, 'why': 'a take shorter than the shot'}); continue
                # past the last head cut, or before the first tail cut
                d = (max(head) + MARGIN) * step if head else -(n - min(tail) + MARGIN) * step
                want[asp] = (round((v['in'] + d) * FPS) / FPS, c, n)
            if not want or rnd > a.rounds:
                if want: left.append({'kind': 'edit', 'id': s['id'], 'cuts': {k: v[1] for k, v in want.items()}, 'why': f'still a sliver after {a.rounds} moves'})
                continue
            sp = by_id[s['id']]
            same = len(want) == 2 and want['landscape'][0] == want['portrait'][0] and not any(x in sp for x in want)
            for asp, (t, c, n) in want.items():
                if same: was = sp['in']; sp['in'] = t
                elif asp in sp: was = sp[asp].get('in', sp['in']); sp[asp]['in'] = t
                else: was = sp['in']; sp[asp] = {'in': t}
                moves.append({'file': a.edit, 'kind': 'edit', 'id': s['id'], 'aspect': None if same else asp, 'in': t, 'was': was})
                say(a.log, f"note window {s['id']}{'' if same else ' ' + asp}: in {was} -> {t:.3f} (cuts at frames {c} of {n})")
                if same: break
            changed = True
        if not changed: break
        dump(path, spec)
    record(a.fixes, moves, left, 'edit')
    say(a.log, f"ok windows edit: {len(moves)} moved, {len(left)} left" + (f" ({', '.join(x['id'] for x in left)})" if left else ''))


def film_time_move(t0: float, length: float, times: list[float], gap: float) -> float:
    """The window's new start, clear of every cut in `times`, on whichever side moves it least."""
    fwd = max(times) + gap
    back = min(times) - gap - length
    return fwd if back < 0 or abs(fwd - t0) <= abs(back - t0) else back


def hero_pass(a):
    import hero
    file = ROOT / 'tools/trailer/hero.json'
    edit2 = json.loads((ROOT / 'tools/trailer/edit2.json').read_text())
    songs = edit2['songs']
    base = Path(a.baseline) if a.baseline else None
    moves, left = [], []
    for rnd in range(1, a.rounds + 2):
        spec = json.loads(file.read_text())
        made = {}
        jobs = []
        for asp in ('landscape', 'portrait'):
            w, h = spec['sizes'][asp]
            for s in spec['shots']:
                so = songs[s['src']]
                args = (f"{so['n']:02d}", so['video'], s['in'], s['dur'], s.get('speed', 1.0))
                hud = s.get('hud', spec.get('hud', True))
                bigger = [hero.plate_job(*args, bw, bh, hud) for bw, bh in spec.get('reuse', {}).get(asp, []) if bw * h == bh * w and bw > w]
                p, j = next((pj for pj in bigger if pj[0].exists()), hero.plate_job(*args, w, h, hud))
                made[(s['id'], asp)] = (s, p)
                if j not in jobs: jobs.append(j)
        hero.render_jobs(jobs, a.base, a.pages)
        changed, left = False, []
        for s in spec['shots']:
            step = s.get('speed', 1.0) / FPS
            times = []
            for asp in ('landscape', 'portrait'):
                n, c = new_cuts(made[(s['id'], asp)][1], base)
                times += [s['in'] + x * step for x in c]
            if not times: continue
            if rnd > a.rounds:
                left.append({'kind': 'hero', 'id': s['id'], 'cuts_film_time': times, 'why': f'still a cut after {a.rounds} moves'}); continue
            t = round(film_time_move(s['in'], s['dur'] * s.get('speed', 1.0), times, MARGIN * step) * FPS) / FPS
            moves.append({'file': 'tools/trailer/hero.json', 'kind': 'hero', 'id': s['id'], 'aspect': None, 'in': t, 'was': s['in']})
            say(a.log, f"note window hero {s['id']}: in {s['in']} -> {t:.3f} (a cut at film time {min(times):.2f})")
            s['in'] = t
            changed = True
        if not changed: break
        dump(file, spec)
    record(a.fixes, moves, left, 'hero')
    say(a.log, f"ok windows hero: {len(moves)} moved, {len(left)} left" + (f" ({', '.join(x['id'] for x in left)})" if left else ''))


def tiles_pass(a):
    import hero
    file = ROOT / 'tools/trailer/previews.json'
    S2 = {v['id']: v for v in json.loads((ROOT / 'tools/trailer/edit2.json').read_text())['songs'].values()}
    base = Path(a.baseline) if a.baseline else None
    moves, left = [], []
    for rnd in range(1, a.rounds + 2):
        picks = json.loads(file.read_text())
        ids = [i for i in picks if not a.only or i in a.only]
        job = {i: hero.plate_job(f"{S2[i]['n']:02d}", S2[i]['video'], picks[i]['in'], picks[i].get('dur', 5.0) + TILE_X, 1.0, 1280, 720, hud=False) for i in ids}
        hero.render_jobs([j for _, j in job.values()], a.base, a.pages)
        changed, left = False, []
        for i in ids:
            n, c = new_cuts(job[i][0], base)
            if not c: continue
            times = [picks[i]['in'] + x / FPS for x in c]
            if rnd > a.rounds:
                left.append({'kind': 'tiles', 'id': i, 'cuts_film_time': times, 'why': f'still a cut after {a.rounds} moves'}); continue
            t = round(film_time_move(picks[i]['in'], picks[i].get('dur', 5.0) + TILE_X, times, MARGIN / FPS) * FPS) / FPS
            moves.append({'file': 'tools/trailer/previews.json', 'kind': 'tiles', 'id': i, 'aspect': None, 'in': t, 'was': picks[i]['in']})
            say(a.log, f"note window tile {i}: in {picks[i]['in']} -> {t:.3f} (a cut at film time {min(times):.2f})")
            picks[i]['in'] = t
            changed = True
        if not changed: break
        dump(file, picks)
    record(a.fixes, moves, left, 'tiles')
    say(a.log, f"ok windows tiles: {len(moves)} moved, {len(left)} left" + (f" ({', '.join(x['id'] for x in left)})" if left else ''))


def apply_fixes(fixes: str, root: str):
    """Replay a run's moves on another checkout's json (the commit is made from a fresh worktree at origin/main)."""
    moves = json.loads(Path(fixes).read_text())['moves'] if Path(fixes).exists() else []
    edits: dict[str, dict] = {}
    for m in moves:
        p = Path(root) / m['file']
        d = edits.setdefault(m['file'], json.loads(p.read_text()))
        if m['kind'] == 'tiles': d[m['id']]['in'] = m['in']; continue
        s = next(x for x in d['shots'] if x['id'] == m['id'])
        if m['aspect']: s.setdefault(m['aspect'], {})['in'] = m['in']
        else: s['in'] = m['in']
    for f, d in edits.items(): dump(Path(root) / f, d)
    print(f'applied {len(moves)} moves to {", ".join(edits) or "nothing"}')


def probe(a):
    """Sparse, low-resolution frames of every shot at the current code: the first and last frames at the plate's own step
    (a sliver shows as a cut there) and one from the middle (is the picture still what the edit meant?). Fast enough to
    run on a loaded Mac before any plate exists."""
    import build2
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    ed = build2.Edit2((ROOT / a.edit) if not Path(a.edit).is_absolute() else Path(a.edit), 'en')
    aspects = a.aspects.split(',')
    jobs, parts = [], []
    k = EDGE + 3
    for asp in aspects:
        w, h = (640, 360) if asp == 'landscape' else (360, 640)
        for s in ed.shots:
            if 'src' not in s or 'card' in s or 'black' in s: continue
            v = ed.view(s, asp)
            step = v.get('speed', 1.0) / FPS; t0 = round(v['in'] * FPS) / FPS; n = s['frames']
            q = '' if ed.hud(v) else '&hud=0'
            for tag, f0, count in (('head', 0, min(k, n)), ('tail', max(0, n - k), min(k, n)), ('mid', int(n * 0.6), 1)):
                o = out / f"{s['id']}-{asp}-{tag}.mp4"
                parts.append((s['id'], asp, tag, o, f0, n))
                if not o.exists() or a.fresh:
                    j = {'video': ed.songs[s['src']].video_id, 'w': w, 'h': h, 'from': t0 + f0 * step, 'frames': count, 'step': step, 'out': str(o)}
                    if q: j['q'] = q
                    jobs.append(j)
    if jobs:
        jf = out / 'jobs.json'; jf.write_text(json.dumps(jobs))
        print(f'{len(jobs)} clips, {sum(j["frames"] for j in jobs)} frames')
        r = subprocess.run(['npx', 'tsx', 'tools/trailer/plates.ts', str(jf), '--base', a.base, '--pages', str(a.pages)], cwd=ROOT)
        if r.returncode: sys.exit('probe rendering failed')
    bad = 0
    for sid, asp, tag, o, f0, n in parts:
        if tag == 'mid': continue
        m, c = cuts_in(o)
        if c:
            at = [f0 + x for x in c]
            near = [x for x in at if x <= EDGE or n - x <= EDGE]
            print(f"{'SLIVER' if near else 'cut'} {sid} {asp} {tag}: frames {at} of {n}")
            bad += bool(near)
    print(f'{bad} slivers')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('what', choices=['edit', 'hero', 'tiles', 'apply', 'probe'])
    ap.add_argument('args', nargs='*')
    ap.add_argument('--edit', default='tools/trailer/edit5.json')
    ap.add_argument('--base', default='http://127.0.0.1:5264')
    ap.add_argument('--baseline')
    ap.add_argument('--fixes')
    ap.add_argument('--log')
    ap.add_argument('--rounds', type=int, default=3)
    ap.add_argument('--pages', type=int, default=3)
    ap.add_argument('--only', nargs='*')
    ap.add_argument('--out')
    ap.add_argument('--aspects', default='landscape,portrait')
    ap.add_argument('--fresh', action='store_true')
    a = ap.parse_args()
    if a.what == 'edit': edit_pass(a)
    elif a.what == 'hero': hero_pass(a)
    elif a.what == 'tiles': tiles_pass(a)
    elif a.what == 'apply': apply_fixes(a.args[0], a.args[1])
    else: probe(a)


if __name__ == '__main__':
    main()
