#!/usr/bin/env python3
"""Point the site at a language's released films (tools/i18n/langrelease.sh).
  python3 tools/i18n/film-revs.py <lang> <pages project> <packaged.tsv> <film-revs.json>
packaged.tsv: lines of <song id> <rev>. Adds a language it doesn't know yet, and never touches other languages' films."""
import json
import sys

lang, project, tsv, path = sys.argv[1:5]
data = json.load(open(path))
entry = data.setdefault(lang, {'site': f'https://{project}.pages.dev', 'revs': {}})
for line in open(tsv):
    song, rev = line.split()
    entry['revs'][song] = rev
open(path, 'w').write(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
