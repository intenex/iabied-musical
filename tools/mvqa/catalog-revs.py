#!/usr/bin/env python3
"""Point the site at new film folders. revs.tsv lines: <id> <old rev> <new rev>.
  python3 tools/mvqa/catalog-revs.py <revs.tsv> [--lang ja] --catalog src/content/catalog.ts --table src/i18n/films.ts
English: both URLs of each film in the catalog. A language: the rev in the live table of src/i18n/films.ts, in whichever
form the table has: a '<id>/<lang>/rN' string, or a <LANG>_LIVE (or LANG_LIVE['ja']) block of  'id': 'rN'  entries. Prints
each change; exits 1 if a film isn't found, and then writes nothing."""
import argparse, re, sys

ap = argparse.ArgumentParser()
ap.add_argument('revs')
ap.add_argument('--lang', default='')
ap.add_argument('--catalog', required=True)
ap.add_argument('--table', required=True)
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
    s = open(a.table).read()
    key = a.lang.replace('-', '_').upper()
    # the language's block: const JA_LIVE = {...}  or  ja: {...}  or  'zh-Hans': {...}
    m = re.search(r"(?:\b" + key + r"_LIVE\b[^=]*=\s*|['\"]?\b" + re.escape(a.lang) + r"\b['\"]?\s*:\s*)\{(.*?)\n?\s*\}", s, re.S)
    for id, old, rev in rows:
        s2, k = re.subn(r"(" + re.escape(id) + "/" + re.escape(a.lang) + r"/)r\d+", r"\g<1>" + rev, s)
        if k:
            s = s2
        elif m:
            body = m.group(1)
            if re.search(r"['\"]?" + re.escape(id) + r"['\"]?\s*:\s*['\"]r\d+['\"]", body):
                body2 = re.sub(r"(['\"]?" + re.escape(id) + r"['\"]?\s*:\s*['\"])r\d+(['\"])", r"\g<1>" + rev + r"\2", body)
            else:
                indent = re.search(r"\n(\s*)\S", body)
                body2 = body.rstrip() + f"\n{indent.group(1) if indent else '  '}'{id}': '{rev}',"
            s = s[:m.start(1)] + body2 + s[m.end(1):]
            m = re.search(r"(?:\b" + key + r"_LIVE\b[^=]*=\s*|['\"]?\b" + re.escape(a.lang) + r"\b['\"]?\s*:\s*)\{(.*?)\n?\s*\}", s, re.S)
        else:
            sys.exit(f'{id}: no live table for {a.lang} in {a.table}; add one, or set the rev by hand')
        print(f'table: {id} {a.lang} -> {rev}')
    open(a.table, 'w').write(s)
