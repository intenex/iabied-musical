#!/usr/bin/env python3
"""Make room under Cloudflare's per-project cap before a films deploy: move superseded music-video revs to the
archive (move, never delete; docs/13-handoff.md, "How to continue", steps 3 and 4). Book films and the trailer are never touched.
  python3 tools/mvqa/filmroom.py [--need N] [--cap 19900] [--lang ja] [--site DIR] [--keep id/rN ...] [--flipped revs.tsv] [--dry]

English (out/films-site, archive out/films-archive/<id>/<rev>): every rev below the one origin/main's catalog points at is
moved. A rev above it may be a release on its way, so those move only if the site still can't fit --need, oldest first.
A language (--lang ja: out/i18n/sites/ja, archive out/lang-archive/ja/<id>/<rev>, its own project and its own cap): the same,
with the live rev from origin/main's src/i18n/film-revs.json, and a film's newest rev always stays.
--keep protects revs a run in progress has picked. --flipped (with --dry) treats a revs.tsv's new revs as live, to rehearse
later batches. The last line says "<count> files"; exit 1 if the site can't fit --need under --cap."""
import argparse, json, os, pathlib, re, shutil, subprocess, sys

R = '/Users/intenex/code/iabied-musical'
DROP = pathlib.Path(R, 'out')  # the main checkout's out/: films-archive and lang-archive live there
ap = argparse.ArgumentParser()
ap.add_argument('--need', type=int, default=0)
ap.add_argument('--cap', type=int, default=19900)
ap.add_argument('--lang', default='')
ap.add_argument('--site')
ap.add_argument('--keep', nargs='*', default=[])
ap.add_argument('--flipped')
ap.add_argument('--dry', action='store_true')
a = ap.parse_args()


def show(path):
    return subprocess.run(['git', '-C', R, 'show', f'origin/main:{path}'], capture_output=True, text=True).stdout


def count(p):
    return sum(len(f) for _, _, f in os.walk(p, followlinks=True))


films = dict(re.findall(r"pages\.dev/([a-z0-9-]+)/(r\d+)/landscape", show('src/content/catalog.ts')))
assert len(films) >= 19, "could not read the live revs from origin/main's catalog"
if a.lang:
    site = pathlib.Path(a.site or f'{R}/out/i18n/sites/{a.lang}')
    arch = DROP / 'lang-archive' / a.lang
    raw = show('src/i18n/film-revs.json')
    live = json.loads(raw).get(a.lang, {}).get('revs', {}) if raw.strip() else {}
else:
    site = pathlib.Path(a.site or f'{R}/out/films-site')
    arch = DROP / 'films-archive'
    live = dict(films)
if a.flipped and os.path.exists(a.flipped):
    if not a.dry:
        sys.exit('--flipped is only for --dry')
    for line in open(a.flipped):
        p = line.split()
        if len(p) >= 3:
            live[p[0]] = p[2]
keep = {tuple(k.split('/')) for k in a.keep}
if not site.is_dir():
    print(f'{site} does not exist yet')
    print('0 files')
    sys.exit(0 if a.need < a.cap else 1)

now = count(site)
print(f'{site}: {now} files; need room for {a.need} more (cap {a.cap})')
below, above = [], []
for i in sorted(films):
    d = site / i
    if not d.is_dir():
        continue
    revs = sorted((r for r in os.listdir(d) if re.fullmatch(r'r\d+', r)), key=lambda r: int(r[1:]))
    lv = live.get(i)
    for r in revs:
        if (i, r) in keep or r == lv or (a.lang and r == revs[-1]):
            continue
        # no live rev yet (a language's first release): nothing is superseded, everything is on its way
        if lv and int(r[1:]) < int(lv[1:]):
            below.append((i, r))
        else:
            above.append((i, r))
moved = 0


def move(i, r):
    global now, moved
    src, dst = site / i / r, arch / i / r
    n = count(src)
    if dst.exists():
        print(f'  {i}/{r}: already in the archive, left alone')
        return
    print(f'  {"would move" if a.dry else "moved"} {i}/{r} ({n} files) to {dst}')
    if not a.dry:
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(src), str(dst))
    now -= n
    moved += 1


for i, r in below:
    move(i, r)
for i, r in above:
    if now + a.need <= a.cap:
        break
    move(i, r)
print(f'{"would move" if a.dry else "moved"} {moved} folders')
print(f'{now} files')
sys.exit(0 if now + a.need <= a.cap else 1)
