#!/usr/bin/env python3
"""point.py SONG en=r16 [ja=r5] [zh-Hans=r5] [tile=r1] : point the site at a song's films in its own Pages project (iabied-SONG).

Changes the song's `film` URLs (src/content/catalog.ts), its tile (PREVIEWS_MOVED, src/site/home/media.ts) and the
translated films (src/i18n/film-revs.json), and nothing else. First it asks the live host for every playlist and tile
it is about to use, and stops if one isn't there: deploy the project and run tools/mvqa/checklive.sh before this.
Credits are by hand: assets/models.json and MODEL_WORDS in src/site/copy/lang/*/credits.ts.
"""
import json, re, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
song, want = sys.argv[1], dict(a.split('=') for a in sys.argv[2:])
host = f'https://iabied-{song}.pages.dev'
base = {'en': host, 'ja': f'{host}/ja', 'zh-Hans': f'{host}/zh-hans'}
assert want and set(want) <= {*base, 'tile'} and all(re.fullmatch(r'r\d+', r) for r in want.values()), __doc__

urls = [f'{base[l]}/{song}/{r}/{shape}/master.m3u8' for l, r in want.items() if l != 'tile' for shape in ('landscape', 'portrait')]
urls += [f"{host}/tile/{want['tile']}/{song}{size}.{kind}" for size in ('', '-sm') for kind in ('mp4', 'jpg')] if 'tile' in want else []
for u in urls:
    code = subprocess.run(['curl', '-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '40', u], capture_output=True, text=True).stdout
    if code != '200': sys.exit(f'{code} {u}: not live, nothing changed')

if 'en' in want:
    p = root / 'src/content/catalog.ts'; s = p.read_text()
    s, n = re.subn(rf'https://[a-z0-9-]+\.pages\.dev/{song}/r\d+/(landscape|portrait)/master', lambda m: f"{host}/{song}/{want['en']}/{m[1]}/master", s)
    assert n == 2, f'{n} film URLs in the catalogue'
    p.write_text(s)
if 'tile' in want:
    p = root / 'src/site/home/media.ts'; s = p.read_text()
    a, rest = s.split('export const PREVIEWS_MOVED: Record<string, string> = {\n', 1); body, b = rest.split('};', 1)
    body = ''.join(l for l in body.splitlines(True) if f"'{song}'" not in l) + f"  '{song}': '{want['tile']}',\n"
    p.write_text(a + 'export const PREVIEWS_MOVED: Record<string, string> = {\n' + body + '};' + b)
p = root / 'src/i18n/film-revs.json'; d = json.loads(p.read_text())
for l in ('ja', 'zh-Hans'):
    if l in want: d[l]['revs'][song] = want[l]; d[l].setdefault('moved', {})[song] = base[l]
p.write_text(json.dumps(d, indent=2, ensure_ascii=False) + '\n')
print(subprocess.run(['git', '-C', str(root), 'diff', '--stat'], capture_output=True, text=True).stdout or 'nothing changed (already so)')
