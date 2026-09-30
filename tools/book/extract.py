#!/usr/bin/env python3
"""
Split the book into one text file per chapter so builders can read exactly the
sections a song draws on.

  python3 tools/book/extract.py [path/to/book.epub]

Default epub: ref/book/if-anyone-builds-it-everyone-dies.epub
Writes:       ref/book/chapters/NN-slug.md   (00 = Introduction ... 14, 15 = Closing Words, 99 = Notes)

ref/ is gitignored on purpose: the book is copyrighted, so neither the epub nor
its text is ever committed. If ref/book/ is missing, ask the user for the epub.
"""
import os
import re
import sys
import zipfile

from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EPUB = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'ref/book/if-anyone-builds-it-everyone-dies.epub')
OUT = os.path.join(ROOT, 'ref/book/chapters')

# spine file -> output name (the epub numbers the Coda as chapter010, so Part III is off by one)
NAMES = {
    'introduction': '00-introduction-hard-calls-and-easy-calls',
    'chapter001': '01-humanitys-special-power', 'chapter002': '02-grown-not-crafted',
    'chapter003': '03-learning-to-want', 'chapter004': '04-you-dont-get-what-you-train-for',
    'chapter005': '05-its-favorite-things', 'chapter006': '06-wed-lose',
    'chapter007': '07-realization', 'chapter008': '08-expansion', 'chapter009': '09-ascension',
    'chapter010': '09b-coda', 'chapter011': '10-a-cursed-problem', 'chapter012': '11-an-alchemy-not-a-science',
    'chapter013': '12-i-dont-want-to-be-alarmist', 'chapter014': '13-shut-it-down',
    'chapter015': '14-where-theres-life-theres-hope', 'appendix001': '15-closing-words', 'appendix003': '99-notes',
}


def main() -> None:
    z = zipfile.ZipFile(EPUB)
    opf_path = next(n for n in z.namelist() if n.endswith('.opf'))
    opf = BeautifulSoup(z.read(opf_path), 'xml')
    base = os.path.dirname(opf_path)
    man = {i['id']: i['href'] for i in opf.find_all('item')}
    os.makedirs(OUT, exist_ok=True)
    for ref in opf.find('spine').find_all('itemref'):
        href = man[ref['idref']]
        key = os.path.splitext(os.path.basename(href))[0]
        if key not in NAMES:
            continue
        s = BeautifulSoup(z.read(os.path.join(base, href) if base else href), 'html.parser')
        out = []
        for el in s.body.find_all(['h1', 'h2', 'h3', 'h4', 'p', 'li', 'blockquote', 'img', 'tr']):
            if el.name == 'img':
                out.append(f"[figure: {el.get('src')}]")
                continue
            # dialogue and chat transcripts are set as tables: keep each row as "speaker | line"
            if el.name == 'tr':
                cells = [re.sub(r'\s+', ' ', td.get_text(' ')).strip() for td in el.find_all(['td', 'th'], recursive=False)]
                cells = [x for x in cells if x]
                if cells:
                    out.append('| ' + ' | '.join(cells) + ' |')
                continue
            if el.find_parent(['td', 'th']):
                continue
            if el.name == 'p' and el.find_parent(['li', 'blockquote']):
                continue
            txt = re.sub(r'\s+', ' ', el.get_text(' ')).strip()
            if not txt:
                continue
            out.append({'h1': f'# {txt}', 'h2': f'# {txt}', 'h3': f'## {txt}', 'h4': f'## {txt}',
                        'li': f'- {txt}', 'blockquote': f'> {txt}'}.get(el.name, txt))
        path = os.path.join(OUT, NAMES[key] + '.md')
        with open(path, 'w') as f:
            f.write('\n\n'.join(out) + '\n')
        print(f'{os.path.relpath(path, ROOT):60s} {sum(len(x.split()) for x in out):6d} words')


if __name__ == '__main__':
    main()
