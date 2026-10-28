#!/usr/bin/env python3
"""Write (or refresh) a language's lyric files: public/lyrics/<lang>/<song-id>.json, one entry per line of
songs/NN-<song-id>/timing.json with the English reference (`en`, `voice`) and the translation (`text`).
Existing `text`, `units`, `at`, `w` and `title` are kept, matched by line index; `en`/`voice` are refreshed.

  python3 tools/i18n/skeleton.py <lang> [song-id ...]

Format: public/lyrics/README.md.
"""
import glob
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KEEP = ('text', 'units', 'at', 'w', 'note')


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    lang = sys.argv[1]
    only = set(sys.argv[2:])
    out_dir = os.path.join(ROOT, 'public', 'lyrics', lang)
    os.makedirs(out_dir, exist_ok=True)
    for path in sorted(glob.glob(os.path.join(ROOT, 'songs', '[0-9][0-9]-*', 'timing.json'))):
        timing = json.load(open(path))
        song = timing['songId']
        if only and song not in only:
            continue
        dest = os.path.join(out_dir, f'{song}.json')
        old = json.load(open(dest)) if os.path.exists(dest) else {}
        prev = {l['i']: l for l in old.get('lines', [])}
        lines = []
        for l in timing['lines']:
            e = {'i': l['index'], 'voice': l.get('voice', 'lead'), 'en': l['text']}
            if l.get('detected') is False:
                e['unsung'] = True
            p = prev.get(l['index'], {})
            e['text'] = p.get('text', '')
            for k in KEEP[1:]:
                if k in p:
                    e[k] = p[k]
            lines.append(e)
        doc = {'lang': lang, 'song': song, 'title': old.get('title', ''), 'lines': lines}
        with open(dest, 'w') as f:
            f.write(dumps(doc))
        print(dest, len(lines))


def dumps(doc):
    """one line per lyric line, so diffs stay readable"""
    head = {k: v for k, v in doc.items() if k != 'lines'}
    s = json.dumps(head, ensure_ascii=False)[:-1] + ', "lines": [\n'
    s += ',\n'.join('  ' + json.dumps(l, ensure_ascii=False) for l in doc['lines'])
    return s + '\n]}\n'


if __name__ == '__main__':
    main()
