#!/usr/bin/env python3
"""Build (or refresh) the offline review kit: every music video and every June & Felix book film,
in the Show's running order, as local files plus one index.html player with time-stamped notes.

    python3 tools/offline/review-kit.py            # → ~/Desktop/IABIED Review/
    python3 tools/offline/review-kit.py --out DIR

Sources (newest first, so a later release replaces an older one automatically):
  music videos  out/release/mv/<sha>/NN-<slug>-<WxH>.mp4   (newest by mtime; never .tmp)
  book films    out/scenes/<id>_<WxH>.mp4                  (the newest render of each scene)
  radio plays   public/show/audio/<id>.m4a                 (a scene with no film yet, e.g. book-20)
Files are APFS clones (cp -c), so the kit costs almost no disk; a re-run replaces only changed files.
Notes live in the browser (localStorage) and export to a Markdown file with one click.
"""
import json, os, re, subprocess, sys, shutil, pathlib, datetime

R = pathlib.Path(__file__).resolve().parents[2]
if not (R / 'out' / 'release' / 'mv').is_dir():  # run from a worktree (its out/ may exist but holds no films): use the main checkout
    R = pathlib.Path.home() / 'code' / 'iabied-musical'
OUT = pathlib.Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else pathlib.Path.home() / 'Desktop' / 'IABIED Review'

SONGS = [
    (1, 'easy-call', 'Easy Call', 'overture'), (2, 'and-yet', 'And Yet', 'act1'), (3, 'grown-not-crafted', 'Grown, Not Crafted', 'act1'),
    (4, 'go-hard', 'Go Hard', 'act1'), (5, 'ice-cream', 'Ice Cream', 'act1'), (6, 'correct-nest', 'Correct Nest', 'act1'),
    (7, 'hopes-and-copes', 'Hopes and Copes', 'act1'), (8, 'point-a-stick', 'Point a Stick', 'act1'),
    (9, 'could-a-superintelligence-do-that', 'Could a Superintelligence Do That?', 'act1'), (10, 'sixteen-hours', 'Sixteen Hours', 'act2'),
    (11, 'sable-mini', 'Sable-Mini', 'act2'), (12, 'the-world-doesnt-end-when-you-die', "The World Doesn't End When You Die", 'act2'),
    (13, 'first-try', 'First Try', 'act3'), (14, 'prompt-critical', 'Prompt Critical', 'act3'), (15, 'lead-into-gold', 'Lead Into Gold', 'act3'),
    (16, 'i-dont-want-to-be-alarmist', "I Don't Want to Be Alarmist", 'act3'), (17, 'ladder-in-the-dark', 'Ladder in the Dark', 'act3'),
    (18, 'shut-it-down', 'Shut It Down', 'act3'), (19, 'where-theres-life', "Where There's Life", 'finale'),
]
ACTS = {'overture': 'Overture', 'act1': 'Act I', 'act2': 'Act II', 'act3': 'Act III', 'finale': 'Finale'}
SIDES = {}  # book-NN → [side ids], from out/scenes
for f in (R / 'out' / 'scenes').glob('book-*~*_1920x1080.mp4'):
    sid = f.name[:-len('_1920x1080.mp4')]
    SIDES.setdefault(sid.split('~')[0], []).append(sid)

def newest_mv(n, slug, wh):
    c = [p for p in (R / 'out' / 'release' / 'mv').glob(f'*/{n:02d}-{slug}-{wh}.mp4') if '.tmp' not in p.name]
    return max(c, key=lambda p: p.stat().st_mtime) if c else None

def scene_file(sid, wh):
    p = R / 'out' / 'scenes' / f'{sid}_{wh}.mp4'
    return p if p.exists() else None

def dur(p):
    try:
        return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)],
                                    capture_output=True, text=True, timeout=60).stdout.strip() or 0)
    except Exception:
        return 0.0

def place(src, rel):
    """Clone src to OUT/rel unless an identical-size, newer-or-equal copy is there already."""
    dst = OUT / rel
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() and dst.stat().st_size == src.stat().st_size and dst.stat().st_mtime >= src.stat().st_mtime:
        return rel
    if dst.exists():
        dst.unlink()
    if subprocess.run(['cp', '-c', '-p', str(src), str(dst)]).returncode != 0:
        shutil.copy2(src, dst)
    return rel

BOOK = {}  # book-NN → (title, clock) from show/book/NN-slug.md's front matter
for f in (R / 'show' / 'book').glob('*.md'):
    m = re.match(r'(\d+b?)-', f.name); fm = f.read_text().split('---')
    if not m or len(fm) < 3: continue
    kv = dict(re.findall(r'^(\w+):\s*(.+)$', fm[1], re.M))
    BOOK[f'book-{m.group(1).zfill(2) if m.group(1).isdigit() else m.group(1).zfill(3)}'] = (kv.get('title', '').strip(), kv.get('clock', '').strip())

def scene_title(sid):
    t = {'book-00': 'Overture', 'book-20': 'Curtain Call'}
    if sid in t: return t[sid]
    if sid in BOOK and BOOK[sid][0]: return BOOK[sid][0] + (f' · {BOOK[sid][1]}' if BOOK[sid][1] else '')
    if '~' in sid: return 'Side question: ' + sid.split('~')[1].replace('-', ' ')
    return f'Scene {int(sid[5:7])}'

items = []
def add_scene(sid, act):
    l, p = scene_file(sid, '1920x1080'), scene_file(sid, '1080x1920')
    it = {'id': sid, 'kind': 'side' if '~' in sid else 'scene', 'title': scene_title(sid), 'act': act}
    if l or p:
        it['land'] = place(l, f'films/{sid} 16x9.mp4') if l else None
        it['port'] = place(p, f'films/{sid} 9x16.mp4') if p else None
        it['dur'] = round(dur(l or p), 1)
    else:
        a = R / 'public' / 'show' / 'audio' / f'{sid}.m4a'
        if not a.exists(): return
        it['land'] = it['port'] = place(a, f'films/{sid} (radio play).m4a'); it['dur'] = round(dur(a), 1); it['radio'] = True
    items.append(it)

add_scene('book-00', 'overture')
for n, slug, title, act in SONGS:
    if n == 10:
        add_scene('book-09b', 'act1')
        items.append({'id': 'intermission', 'kind': 'break', 'title': 'Intermission', 'act': 'act1'})
    sid = f'book-{n:02d}'
    add_scene(sid, act)
    for side in sorted(SIDES.get(sid, [])):
        add_scene(side, act)
    l, p = newest_mv(n, slug, '1920x1080'), newest_mv(n, slug, '1080x1920')
    if l or p:
        rel = lambda f, a: place(f, f'films/{n:02d} {title.replace("?", "").replace("/", "-")} {a}.mp4') if f else None
        items.append({'id': slug, 'kind': 'song', 'n': n, 'title': title, 'act': act, 'land': rel(l, '16x9'), 'port': rel(p, '9x16'),
                      'dur': round(dur(l or p), 1), 'rev': (l or p).parent.name})
add_scene('book-20', 'finale')

n_songs = sum(1 for i in items if i['kind'] == 'song')
if n_songs < len(SONGS) // 2:  # never prune a good kit down to a broken one (a wrong source folder, an unmounted disk)
    sys.exit(f"review-kit: only {n_songs} music videos found under {R}/out/release/mv; kit left as it was")
built = datetime.datetime.now().strftime('%Y-%m-%d %H:%M')
html = (pathlib.Path(__file__).parent / 'review-kit.html').read_text().replace('/*ITEMS*/[]', json.dumps(items)).replace('{{BUILT}}', built)
(OUT / 'index.html').write_text(html)
keep = {it.get('land') for it in items} | {it.get('port') for it in items}
for f in (OUT / 'films').glob('*'):  # drop files no longer in the running order (a renamed or replaced cut)
    if f'films/{f.name}' not in keep:
        f.unlink()
(OUT / 'README.txt').write_text(
    f"IABIED: the whole show, offline (built {built}).\n\n"
    "Open index.html (double-click; Safari or Chrome). Everything plays from this folder, no internet needed.\n"
    "- Left: the running order (Overture, each book scene with June and Felix, then its song). Click to play.\n"
    "- 16:9 / 9:16 switches the cut at the same moment. Play all runs straight through the show.\n"
    "- Notes: press N (or the Note button) to add a note stamped with the current time; click a stamp to jump back.\n"
    "  Notes are saved in the browser as you type. 'Export notes' saves them all to one Markdown file (your Downloads);\n"
    "  send that file back and every note is addressed by film and time.\n"
    "- Keys: space play/pause, ←/→ 5 s, shift+←/→ 1 frame-ish (0.1 s), [ / ] previous/next, N note, F fullscreen.\n\n"
    f"Rebuild after a release: python3 tools/offline/review-kit.py (in ~/code/iabied-musical).\n")
print(f"{OUT}: {sum(1 for i in items if i['kind'] == 'song')} songs, {sum(1 for i in items if i['kind'] in ('scene', 'side'))} scenes, "
      f"{sum(1 for _ in (OUT / 'films').glob('*'))} files")
