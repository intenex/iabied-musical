#!/usr/bin/env python3
"""Point the site at new film folders. revs.tsv lines: <id> <old rev> <new rev>.
  python3 tools/mvqa/catalog-revs.py <revs.tsv> --catalog src/content/catalog.ts
  python3 tools/mvqa/catalog-revs.py <revs.tsv> --lang ja --table src/i18n/film-revs.json
English: both URLs of each film in the catalog. A language: data[lang].revs[id] = rev in the JSON table, adding the language
(with its site) or the film if they're new. Prints each change; exits 1 if an English film isn't found, and then writes nothing."""
import argparse, json, os, re, sys

ap = argparse.ArgumentParser()
ap.add_argument('revs')
ap.add_argument('--lang', default='')
ap.add_argument('--catalog')
ap.add_argument('--table')
a = ap.parse_args()
rows = [l.split() for l in open(a.revs) if l.strip()]
if not a.lang:
    s = open(a.catalog).read()
    for id, old, rev in rows:
        s, k = re.subn(r"(pages\.dev/" + re.escape(id) + r"/)[^/']+(/(landscape|portrait)/master\.m3u8)", r"\g<1>" + rev + r"\2", s)
        if k != 2:
            sys.exit(f'{id}: {k} URLs replaced, expected 2')
        print(f'catalog: {id} -> {rev} (was {old})')
    open(a.catalog, 'w').write(s)
else:
    data = json.load(open(a.table)) if os.path.exists(a.table) and os.path.getsize(a.table) else {}
    entry = data.setdefault(a.lang, {'site': f'https://iabied-films-{a.lang.lower()}.pages.dev', 'revs': {}})
    for id, old, rev in rows:
        entry['revs'][id] = rev
        print(f'table: {id} {a.lang} -> {rev} (was {old})')
    with open(a.table, 'w') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write('\n')
