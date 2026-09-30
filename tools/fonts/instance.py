"""Static TTF instances of the variable WOFF2 fonts, for 3D text (troika / extrusion
need static TrueType). python3 tools/fonts/instance.py"""
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'public' / 'fonts'
OUT = SRC / 'static'
OUT.mkdir(exist_ok=True)
JOBS = [
    ('BigShouldersDisplay-normal.woff2', {'wght': 900}, 'BigShoulders-900.ttf'),
    ('BigShouldersDisplay-normal.woff2', {'wght': 700}, 'BigShoulders-700.ttf'),
    ('Fraunces-normal.woff2', {'wght': 300}, 'Fraunces-300.ttf'),
    ('Fraunces-normal.woff2', {'wght': 700}, 'Fraunces-700.ttf'),
    ('Fraunces-italic.woff2', {'wght': 300}, 'Fraunces-300i.ttf'),
    ('MartianMono-normal.woff2', {'wght': 300}, 'MartianMono-300.ttf'),
    ('MartianMono-normal.woff2', {'wght': 500}, 'MartianMono-500.ttf'),
    ('InterTight-normal.woff2', {'wght': 500}, 'InterTight-500.ttf'),
    ('InterTight-normal.woff2', {'wght': 800}, 'InterTight-800.ttf'),
]
for src, axes, out in JOBS:
    f = TTFont(SRC / src)
    if 'fvar' in f:
        have = {a.axisTag: (a.minValue, a.maxValue) for a in f['fvar'].axes}
        loc = {k: v for k, v in axes.items() if k in have}
        # pin every other axis at its default
        for tag, (lo, hi) in have.items():
            if tag not in loc:
                loc[tag] = None
        f = instantiateVariableFont(f, {k: v for k, v in loc.items() if v is not None}, inplace=False)
        # remaining axes (opsz etc.) collapse to defaults
        if 'fvar' in f:
            f = instantiateVariableFont(f, {a.axisTag: a.defaultValue for a in f['fvar'].axes}, inplace=False)
    f.flavor = None
    f.save(OUT / out)
    print('wrote', out, (OUT / out).stat().st_size // 1024, 'KB')
