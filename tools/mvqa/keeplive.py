#!/usr/bin/env python3
"""Put the versions of a song that are live now beside the new ones, before its own Pages project is deployed again.

  python3 tools/mvqa/keeplive.py sixteen-hours

A deploy is the whole folder: without the version the site still points to, that film stops playing until the site is
deployed too, and for anyone watching just then. So the folder goes out with both; the next release leaves the older one
out (delete it from out/pages/iabied-SONG first). Reads the live versions from the site's own code, all three languages;
a film that isn't in the song's own project is left alone. Files already here are kept.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
if len(sys.argv) != 2 or not re.fullmatch(r'[a-z0-9-]+', sys.argv[1]): sys.exit(__doc__)
song = sys.argv[1]; host = f'https://iabied-{song}.pages.dev'; root = f'out/pages/iabied-{song}'


def get(path):
    to = f'{root}/{path}'
    if os.path.exists(to): return
    os.makedirs(os.path.dirname(to), exist_ok=True)
    subprocess.run(['curl', '-sf', '--retry', '5', '--retry-all-errors', '--max-time', '180', f'{host}/{path}', '-o', to + '.part'], check=True); os.replace(to + '.part', to)


src = open('src/content/catalog.ts').read(); revs = json.load(open('src/i18n/film-revs.json')); live = {}
m = re.search(rf"{re.escape(host)}/{song}/(r\d+)/landscape", src)
if m: live['en'] = f'{song}/{m[1]}'
for l, tr in revs.items():
    if isinstance(tr, dict) and str(tr.get('moved', {}).get(song, '')).startswith(host): live[l] = f"{l.lower()}/{song}/{tr['revs'][song]}"
if not live: sys.exit(f'{song} has no film in its own project yet: nothing to keep')
for l, at in live.items():
    jobs = []
    for v in ('landscape', 'portrait'):
        get(f'{at}/{v}/master.m3u8')
        for rung in re.findall(r'^(v\d+)/index\.m3u8$', open(f'{root}/{at}/{v}/master.m3u8').read(), re.M):
            get(f'{at}/{v}/{rung}/index.m3u8'); p = open(f'{root}/{at}/{v}/{rung}/index.m3u8').read()
            jobs += [f'{at}/{v}/{rung}/{f}' for f in sorted(set(re.findall(r'\b(?:seg_\d+\.m4s|init_\d+\.mp4)\b', p)))]
    with ThreadPoolExecutor(12) as ex: list(ex.map(get, jobs))
    print(f'{l}: {root}/{at}, {len(jobs)} pieces', flush=True)
