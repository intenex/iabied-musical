#!/usr/bin/env python3
"""point-show.py HOST [--from current.json] : point the show at a new release of the June and Felix films.

HOST is the Pages project they are in, e.g. iabied-interludes-2. Its own list (current.json) gives the revision of every
scene, conversation and the curtain call; all of them must be there, in both shapes, with a phone copy, or nothing changes.
Sets SCENE_FILMS, CURTAIN_CALL and the host in src/show/scene-films.ts, and the host in the player and the release checks.
--from tries it with a list on disk, without asking the host. Then: node_modules/.bin/tsx show/june-felix/check-streams.mts --live
"""
import json, re, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
args = sys.argv[1:]
assert args and re.fullmatch(r'iabied-interludes(-\d+)?', args[0]), __doc__
host, films = f'https://{args[0]}.pages.dev', root / 'src/show/scene-films.ts'
curl = lambda *a: subprocess.run(['curl', '-s', '--max-time', '60', *a], capture_output=True, text=True).stdout
index = json.loads(Path(args[2]).read_text() if args[1:2] == ['--from'] else curl(host + '/current.json'))
assert index['version'] == 1
s = films.read_text()
ids = re.findall(r"^  '(book-[0-9a-z~-]+)': 'jf-[0-9a-f]{12}',$", s, re.M)
want = {**{k: index['films'].get(k, {}) for k in [*ids, 'book-20']}}
bad = [k for k, v in want.items() if not re.fullmatch(r'jf-[0-9a-f]{12}', v.get('revision', '')) or v.get('backup') is not True]
assert len(ids) == 36 and not bad, f'missing from the list: {bad}'
if '--from' not in args:
    urls = [u for k, v in want.items() for side in ('landscape', 'portrait')
            for u in (f"{host}/{k}/{v['revision']}/{side}/master.m3u8", f"{host}/play/{k}-{v['revision']}-{side}.mp4")]
    for i in range(0, len(urls), 40):
        codes = curl('-I', *[x for u in urls[i:i + 40] for x in ('-o', '/dev/null', u)], '-w', '%{http_code} %{url}\n').splitlines()
        gone = [c for c in codes if not c.startswith('200 ')]
        assert len(codes) == len(urls[i:i + 40]) and not gone, f'not live, nothing changed: {gone}'
for k in ids: s = re.sub(rf"^(  '{re.escape(k)}': ')jf-[0-9a-f]{{12}}", lambda m: m[1] + want[k]['revision'], s, flags=re.M)
s, n = re.subn(r"(const CURTAIN_CALL = ')jf-[0-9a-f]{12}", lambda m: m[1] + want['book-20']['revision'], s); assert n == 1
films.write_text(s)
for f in ('src/show/scene-films.ts', 'src/site/Player.tsx', 'show/june-felix/check-streams.mts', 'show/june-felix/test-current.mts',
          'show/june-felix/phone/check-release.mjs', 'show/june-felix/RELEASE.md', 'docs/13-handoff.md'):
    p = root / f; t = p.read_text(); t, n = re.subn(r'iabied-interludes(-\d+)?(?=[.`*])', args[0], t); assert n, f'{f} no longer names the host'
    p.write_text(t)
print(subprocess.run(['git', '-C', str(root), 'diff', '--stat'], capture_output=True, text=True).stdout or 'nothing changed (already so)')
