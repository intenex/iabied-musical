#!/usr/bin/env python3
"""Print the 19 films as JSON for the review site and renderall.sh: n, id (slug), title, act, video id.
Read from src/content/catalog.ts. Usage: python3 tools/mvqa/films.py > films.json  (or --tsv for the render script)"""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'src/content/catalog.ts')).read()
STR = r"""('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")"""
films = []
heads = list(re.finditer(r"id: '([^']+)', n: (\d+), title: " + STR + r", act: '(\w+)'", src))
for k, m in enumerate(heads):
    i, n, t, a = m.groups()
    block = src[m.end():heads[k + 1].start() if k + 1 < len(heads) else len(src)]
    # The film that is rendered and released is the Cinema video, the release's `score:` id. The entry's own `video:`
    # can still name an older 2D version (No. 03: video 'grown-not-crafted' is the 2D scenes, score 'grown-3d' the film).
    sc = re.search(r"score: '([^']+)'", block); vd = re.search(r"video: '([^']+)'", block)
    films.append({'n': int(n), 'id': i, 'title': t[1:-1].replace("\\'", "'"), 'act': a, 'video': (sc or vd).group(1)})
films.sort(key=lambda f: f['n'])
assert len(films) == 19, f'expected 19 films, found {len(films)}'
if '--tsv' in sys.argv:
    for f in films:
        print(f"{f['n']:02d}\t{f['id']}\t{f['video']}")
else:
    print(json.dumps(films, indent=1))
