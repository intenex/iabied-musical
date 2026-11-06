#!/usr/bin/env python3
"""Make room under Cloudflare's 20,000-file cap: move superseded revs to the Dropbox archive (move, never delete;
docs/13-handoff.md, "How to continue", steps 3 and 4). Only music-video folders are touched.
  python3 tools/mvqa/filmroom.py --need 1500 [--lang ja] [--site out/films-site] [--keep id/rN ...] [--dry]
Films site: moves a film's revs other than the one origin/main's catalog points at, oldest first, until files + need is
under the cap. A language (--lang ja): the same under out/i18n/films/<id>/ja, keeping the live rev (src/i18n/films.ts on
origin/main, when it lists the language) and the newest rev. --keep protects the revs a run in progress has picked.
Prints what it did; exits 1 if the site still can't fit."""
import argparse, os, pathlib, re, shutil, subprocess, sys

R = '/Users/intenex/code/iabied-musical'
DROP = pathlib.Path('/Users/intenex/Dropbox/code/iabied-musical/out')
CAP = 20000
ap = argparse.ArgumentParser()
ap.add_argument('--need', type=int, default=0)
ap.add_argument('--lang', default='')
ap.add_argument('--site')
ap.add_argument('--keep', nargs='*', default=[])
ap.add_argument('--dry', action='store_true')
a = ap.parse_args()


def show(path):
    return subprocess.run(['git', '-C', R, 'show', f'origin/main:{path}'], capture_output=True, text=True).stdout


def count(p):
    return sum(len(f) for _, _, f in os.walk(p, followlinks=True))


catalog = show('src/content/catalog.ts')
live = dict(re.findall(r"pages\.dev/([a-z0-9-]+)/(r\d+)/landscape", catalog))
assert len(live) >= 19, 'could not read the live revs from origin/main\'s catalog'
keep = {tuple(k.split('/')) for k in a.keep}
if a.lang:
    site = pathlib.Path(a.site or f'{R}/out/i18n/films')
    arch = DROP / 'clean-archive'
    table = show('src/i18n/films.ts')
    # the language's live revs, once src/i18n/films.ts lists them: 'id/lang/rN' or a per-language table of 'id': 'rN'
    lang_live = set(re.findall(rf"([a-z0-9-]+)/{re.escape(a.lang)}/(r\d+)", table))
    def revs_of(i):
        return site / i / a.lang, arch / i / a.lang
else:
    site = pathlib.Path(a.site or f'{R}/out/films-site')
    arch = DROP / 'films-archive'
    lang_live = set()
    def revs_of(i):
        return site / i, arch / i

now = count(site)
print(f'{site}: {now} files; need room for {a.need} more (cap {CAP})')
moves = []
for i in sorted(live):
    d, ar = revs_of(i)
    if not d.is_dir():
        continue
    revs = sorted((r for r in os.listdir(d) if re.fullmatch(r'r\d+', r)), key=lambda r: int(r[1:]))
    newest = revs[-1] if revs else None
    for r in revs:
        protected = (i, r) in keep or (i, r) in lang_live or (not a.lang and r == live[i]) or (a.lang and r == newest)
        # a film's rev above the live one may be a release in progress: move those last
        if not protected:
            moves.append((int(r[1:]) > int(live[i][1:]) if not a.lang else False, int(r[1:]), i, r, d / r, ar / r))
moves.sort()
moved = 0
for _, _, i, r, src, dst in moves:
    if now + a.need < CAP - 100:
        break
    n = count(src)
    if dst.exists():
        print(f'  {i}/{r}: already in the archive, left alone')
        continue
    print(f'  {"would move" if a.dry else "moved"} {i}/{r} ({n} files) to {dst}')
    if not a.dry:
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(src), str(dst))
    now -= n
    moved += 1
print(f'{"would have" if a.dry else "now"} {now} files after moving {moved} folders')
sys.exit(0 if now + a.need < CAP else 1)
