#!/usr/bin/env python3
# python3 tools/toyface/lipscmp.py <metrics dir> [<metrics dir> ...]   (pixar-lips, 2026-10-29)
# The headline numbers of tools/toyface/lipsmetrics.sh runs side by side, one column per run (main first, say).
import re, sys, os

def grab(d, f, pat, g=1, cast=float):
    p = os.path.join(d, f + '.txt')
    if not os.path.exists(p):
        return None
    m = re.search(pat, open(p).read(), re.M)
    return cast(m.group(g)) if m else None

ROWS = [
    ('accents: func J p50', 'lipsprobe', r'^  func +n=\s*\d+ p25/p50/p75/p90 [\d.]+/([\d.]+)'),
    ('accents: unstressed J p50', 'lipsprobe', r'^  weak +n=\s*\d+ p25/p50/p75/p90 [\d.]+/([\d.]+)'),
    ('accents: stressed J p50', 'lipsprobe', r'^  strong +n=\s*\d+ p25/p50/p75/p90 [\d.]+/([\d.]+)'),
    ('accents: stressed / func', 'lipsprobe', r'strong/func median ([\d.]+)x'),
    ('accents: line peak / median p50', 'lipsprobe', r'peak J / median J p10/p25/p50/p75 [\d.]+/[\d.]+/([\d.]+)'),
    ('accents: line peak / median p25', 'lipsprobe', r'peak J / median J p10/p25/p50/p75 [\d.]+/([\d.]+)'),
    ('played: func peak p50', 'lipsprobe', r'== accents: the played[\s\S]*?func +p25/p50/p75 [\d.]+/([\d.]+)'),
    ('played: unstressed peak p50', 'lipsprobe', r'== accents: the played[\s\S]*?weak +p25/p50/p75 [\d.]+/([\d.]+)'),
    ('played: stressed peak p50', 'lipsprobe', r'== accents: the played[\s\S]*?strong +p25/p50/p75 [\d.]+/([\d.]+)'),
    ('pauses: short gaps shut share', 'lipsprobe', r'short \(0.2-0.6 s\): \d+, shut \(jaw < 0.03\) a frame or more \d+ \(([\d.]+)\)'),
    ('pauses: short gaps median jaw', 'lipsprobe', r'short \(0.2-0.6 s\):.*median jaw p25/p50/p75 [\d.]+/([\d.]+)'),
    ('pauses: long gaps shut share', 'lipsprobe', r'long \(0.6\+ s\): \d+, shut \(jaw < 0.03\) a frame or more \d+ \(([\d.]+)\)'),
    ('corners: switches/min (0.2+)', 'lipsprobe', r'side switches \(a lead corner 0.2\+\) \d+, ([\d.]+) a minute'),
    ('corners: switches/min (L-R)', 'lipsprobe', r'switches \d+ of \d+, ([\d.]+) a minute'),
    ('lip keys', 'lipsprobe', r'^  (\d+) keys, ', 1, int),
    ('lip keys: L share %', 'lipsprobe', r'L keys \d+ \(([\d.]+)%\)'),
    ('moves>0.1 jawOpen', 'lipsprobe', r'^  jawOpen +(\d+) /', 1, int),
    ('moves>0.1 lipStretch', 'lipsprobe', r'^  lipStretchL +(\d+) /', 1, int),
    ('moves>0.1 upperLipRaise', 'lipsprobe', r'^  upperLipRaiseL +(\d+) /', 1, int),
    ('moves>0.1 lowerLipDepress', 'lipsprobe', r'^  lowerLipDepressL +(\d+) /', 1, int),
    ('moves>0.1 lipPucker', 'lipsprobe', r'^  lipPucker +(\d+) /', 1, int),
    ('moves>0.1 lipFunnel', 'lipsprobe', r'^  lipFunnel +(\d+) /', 1, int),
    ('moves>0.1 tongueUp', 'lipsprobe', r'^  tongueUp +(\d+) /', 1, int),
    ('flicks jawOpen', 'lipsprobe', r'^  jawOpen +\d+ / +\d+ / +(\d+)', 1, int),
    ('flicks lipStretch', 'lipsprobe', r'^  lipStretchL +\d+ / +\d+ / +(\d+)', 1, int),
    ('flicks upperLipRaise', 'lipsprobe', r'^  upperLipRaiseL +\d+ / +\d+ / +(\d+)', 1, int),
    ('flicks tongueUp', 'lipsprobe', r'^  tongueUp +\d+ / +\d+ / +(\d+)', 1, int),
    ('visible tongue flicks', 'lipsprobe', r'visible tongue flicks .*?: (\d+)', 1, int),
    ('jaw reversals >= 0.08 /s', 'lipsprobe', r'reversals >= 0.08: ([\d.]+)/s'),
    ('jaw reversals >= 0.4 /s', 'lipsprobe', r'reversals >= 0.4: ([\d.]+)/s'),
    ('anticipation: forms over p50 (frames)', 'lipsprobe', r'forms over .*? p25/p50/p75 [\d.]+/([\d.]+)'),
    ('snaps: jaw turns /s', 'snaps', r'jaw turns per second of speech ([\d.]+)'),
    ('snaps: >0.3 lipPucker', 'snaps', r'"lipPucker":(\d+)', 1, int),
    ('snaps: >0.3 lipFunnel', 'snaps', r'"lipFunnel":(\d+)', 1, int),
    ('snaps: >0.3 mouthClose', 'snaps', r'"mouthClose":(\d+)', 1, int),
    ('snaps: >0.3 lipTuckD', 'snaps', r'"lipTuckD":(\d+)', 1, int),
    ('snaps: >0.3 jawOpen', 'snaps', r'"jawOpen":(\d+)', 1, int),
    ('snaps: >0.3 upperLipRaise', 'snaps', r'"upperLipRaiseL":(\d+)', 1, int),
    ('snaps: >0.3 lipStretch', 'snaps', r'"lipStretchL":(\d+)', 1, int),
    ('vowelvis: vowels', 'vowelvis', r'^(\d+) vowels', 1, int),
    ('vowelvis: seen < 0.5', 'vowelvis', r'seen < 0.5 of asked: (\d+)', 1, int),
    ('vowelvis: seen < 0.7', 'vowelvis', r'seen < 0.5 of asked: \d+, < 0.7: (\d+)', 1, int),
    ('vowelvis: mean', 'vowelvis', r'< 0.7: \d+; mean ([\d.]+)'),
    ('shut: closures 0 / 1 frame', 'shut', r'shut 0 frames (\d+), 1 frame (\d+)', 0, str),
    ('shut: vowels on grid < 0.7', 'shut', r'seen on the grid < 0.5 \d+, < 0.7 (\d+)', 1, int),
    ('closures: never / one frame', 'closures', r'never shut (\d+), shut one frame (\d+)', 0, str),
    ('lowpeaks: words under 0.12', 'lowpeaks', r'^(\d+) of \d+ words', 1, int),
    ('mouthpeak: spread (s)', 'mouthpeak', r'spread mean ([\d.]+) s'),
    ('mouthpeak: within 1 frame', 'mouthpeak', r'within 1 frame of the median ([\d.]+)'),
    ('envcorr: mean r', 'envcorr', r'\): ([\d.]+); lines whose'),
    ('envcorr: lag (ms)', 'envcorr', r'best common lag \((-?\d+) ms', 1, int),
    # (pixar-lips r2: the voice at each line's true placement; the wrong-mouth spans; the syllabic consonants' beats)
    ('envcorr (offset map): mean r', 'envcorr-o', r'\): ([\d.]+); lines whose'),
    ('envcorr (offset map): lag (ms)', 'envcorr-o', r'best common lag \((-?\d+) ms', 1, int),
    ('sweep: SHUT spans', 'lipssweep', r'SHUT \(the voice [\d.]+\+ s, the mouth shut\): (\d+) spans', 1, int),
    ('sweep: SHUT seconds', 'lipssweep', r'SHUT \(the voice [\d.]+\+ s, the mouth shut\): \d+ spans, ([\d.]+) s'),
    ('sweep: OPEN spans', 'lipssweep', r'OPEN \(the mouth open [\d.]+\+ s in silence\): (\d+) spans', 1, int),
    ('sweep: OPEN seconds', 'lipssweep', r'OPEN \(the mouth open [\d.]+\+ s in silence\): \d+ spans, ([\d.]+) s'),
    ('accents: syllabic beats J p50', 'lipsprobe', r'^  syl +n=\s*\d+ p25/p50/p75/p90 [\d.]+/([\d.]+)'),
]
dirs = sys.argv[1:]
w = max(len(r[0]) for r in ROWS) + 2
print(''.join(['metric'.ljust(w)] + [os.path.basename(d.rstrip('/')).rjust(14) for d in dirs]))
for r in ROWS:
    name, f, pat = r[:3]
    g = r[3] if len(r) > 3 else 1
    cast = r[4] if len(r) > 4 else float
    vals = []
    for d in dirs:
        p = os.path.join(d, f + '.txt')
        m = re.search(pat, open(p).read(), re.M) if os.path.exists(p) else None
        if not m:
            vals.append('-')
        elif g == 0:
            vals.append('/'.join(m.groups()))
        else:
            v = cast(m.group(g))
            vals.append(str(v) if not isinstance(v, float) else f'{v:.4f}' if 'envcorr' in name else f'{v:.3f}' if v < 1 else f'{v:.2f}')
    print(''.join([name.ljust(w)] + [v.rjust(14) for v in vals]))
