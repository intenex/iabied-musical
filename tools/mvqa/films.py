#!/usr/bin/env python3
"""Print the 19 films as JSON for the review site and renderall.sh: n, id (slug), title, act, video id.
Read from src/content/catalog.ts. Usage: python3 tools/mvqa/films.py > films.json  (or --tsv for the render script)"""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'src/content/catalog.ts')).read()
STR = r"""('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")"""
films = []
for m in re.finditer(r"id: '([^']+)', n: (\d+), title: " + STR + r", act: '(\w+)'.*?video: '([^']+)'", src, re.S):
    i, n, t, a, v = m.groups()
    films.append({'n': int(n), 'id': i, 'title': t[1:-1].replace("\\'", "'"), 'act': a, 'video': v})
films.sort(key=lambda f: f['n'])
assert len(films) == 19, f'expected 19 films, found {len(films)}'
if '--tsv' in sys.argv:
    for f in films:
        print(f"{f['n']:02d}\t{f['id']}\t{f['video']}")
else:
    print(json.dumps(films, indent=1))
