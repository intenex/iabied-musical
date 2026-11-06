#!/usr/bin/env python3
"""The faces the films are rendered with in other languages, kept out of git in the served cache.

  out/i18n/venv/bin/python tools/i18n/fonts.py [lang ...]        (default: every language in FACES below)

For each language it fetches the variable TrueType fonts from the google/fonts repository (all SIL OFL) and writes to
public/.cache/i18n-fonts/ (gitignored; every worktree links public/.cache):
  <Family>-VF.ttf       the variable font, for 2D canvas text (kit/i18n.ts loads it with FontFace; any weight)
  <Family>-<wght>.ttf   static instances for 3D text (troika can't read a variable font's weights)
  <Family>.cmap.json    the codepoints the face covers, for the tofu check (tools/i18n/film-audit.mts)
Nothing here is used at the viewer's end: the faces are burned into the films at render time.
Skips what already exists. Needs fontTools (python3 -m venv out/i18n/venv; out/i18n/venv/bin/pip install fonttools).
To add a language's faces: add it to FACES here, and to FILM_FACES in src/i18n/langs.ts.
"""
import json
import pathlib
import subprocess
import sys
import urllib.parse

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / '.cache' / 'i18n-fonts'
RAW = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'

# family -> (folder in google/fonts, variable file, static weights for 3D text)
FAMILIES = {
    'NotoSansJP': ('notosansjp', 'NotoSansJP[wght].ttf', [300, 500, 700, 900]),
    'NotoSerifJP': ('notoserifjp', 'NotoSerifJP[wght].ttf', [300, 700]),
    'MPLUS1Code': ('mplus1code', 'MPLUS1Code[wght].ttf', [300, 500]),
    'NotoSansSC': ('notosanssc', 'NotoSansSC[wght].ttf', [300, 500, 700, 900]),
    'NotoSerifSC': ('notoserifsc', 'NotoSerifSC[wght].ttf', [300, 700]),
}
FACES = {
    'ja': ['NotoSansJP', 'NotoSerifJP', 'MPLUS1Code'],
    'zh-Hans': ['NotoSansSC', 'NotoSerifSC'],
}


def fetch(folder: str, file: str, to: pathlib.Path):
    if to.exists() and to.stat().st_size > 100_000:
        return
    url = RAW + folder + '/' + urllib.parse.quote(file)
    tmp = to.with_suffix('.tmp')
    print('fetch', url, flush=True)
    subprocess.check_call(['curl', '-fsSL', '--retry', '4', '-o', str(tmp), url])
    tmp.rename(to)


def main():
    langs = sys.argv[1:] or list(FACES)
    OUT.mkdir(parents=True, exist_ok=True)
    for lang in langs:
        for fam in FACES[lang]:
            folder, file, weights = FAMILIES[fam]
            vf = OUT / f'{fam}-VF.ttf'
            fetch(folder, file, vf)
            cmap = OUT / f'{fam}.cmap.json'
            if not cmap.exists():
                cps = sorted(TTFont(vf, lazy=True).getBestCmap().keys())
                cmap.write_text(json.dumps(cps))
            for w in weights:
                to = OUT / f'{fam}-{w}.ttf'
                if to.exists():
                    continue
                f = instantiateVariableFont(TTFont(vf), {'wght': w}, inplace=False)
                f.flavor = None
                f.save(to)
                print('wrote', to.name, to.stat().st_size // 1024, 'KB', flush=True)
    print('done', OUT)


if __name__ == '__main__':
    main()
