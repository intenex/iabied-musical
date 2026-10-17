#!/usr/bin/env python3
"""qadiff.py <base-dir[,base-dir...]> <new-dir> <film> [film...]: what a finalqa5 run (new) has that the baseline run (base) doesn't.
(Several base dirs, comma-separated, are pooled: the first speaks for its kinds, each later one adds the kinds the ones
before it lack: e.g. the full baseline, then a scan-only run of the newer kinds.)

Both dirs as finalqa5.sh writes them (<dir>/<film>/<film>-qa.json for the landscape run, <dir>/<film>-port/ for the
portrait scan). An issue is NEW when no baseline issue of the same kind and parties overlaps it in time (within SLACK s),
WORSE when one does but the new worst is deeper by more than WORSE_ABS (and WORSE_REL of it). The informational kinds
(cut-jump, overspeed, cam-overspeed) are left out, as qasum5.py does; the portrait scan keeps only the on-screen kinds.
Prints one line per item (film, aspect run, kind, parties, times, amount, note, crop) and a per-kind count table
(base -> new) per film. Env: SLACK (0.3), WORSE_ABS (0.005 m; px kinds 1.0), WORSE_REL (0.25).
"""
import json, os, sys

SLACK = float(os.environ.get('SLACK', 0.3))
WORSE_ABS = float(os.environ.get('WORSE_ABS', 0.005))
WORSE_REL = float(os.environ.get('WORSE_REL', 0.25))
INFO = {'cut-jump', 'overspeed', 'cam-overspeed'}
PORT_DROP = {'jump', 'cam-jump', 'strobe', 'snap', 'skin-through', 'cloth-through', 'face-away', 'iris-hidden'}
PX = {'strobe', 'snap'}


def load(d, film, sub):
    if ',' in d:
        # (the first dir speaks for its kinds; each later one adds only kinds none before it has)
        parts = [load(x, film, sub) for x in d.split(',')]
        if all(p is None for p in parts):
            return None
        out, kinds = [], set()
        for p in parts:
            if not p:
                continue
            new = [i for i in p if i['kind'] not in kinds]
            out += new
            kinds |= {i['kind'] for i in p}
        return out
    f = f'{d}/{sub}/{film}-qa.json'
    if not os.path.exists(f):
        return None
    its = [i for i in json.load(open(f))['issues'] if i['kind'] not in INFO]
    if sub.endswith('-port'):
        its = [i for i in its if i['kind'] not in PORT_DROP]
    return its


def amount(i):
    w = i['worst']['depth']
    k = i['kind']
    if k in PX:
        return f'{w:.1f}px'
    if k in ('twin-hands', 'twin-pose'):
        return f"{i['t1'] - i['t0']:.1f}s {w * 100:.0f}%alike"
    if k in ('framing', 'other-in-single', 'occluder', 'foreground', 'lens-near', 'face-hidden', 'edge-prop'):
        return f'{w * 100:.0f}%'
    if k == 'iris-hidden':
        return f'{w * 100:.0f}%hidden'
    if k == 'tilt':
        return f'{w:.2f}rad'
    return f'{w * 100:.1f}cm'


def main():
    base, new, films = sys.argv[1], sys.argv[2], sys.argv[3:]
    for film in films:
        counts = {}
        for sub in (film, film + '-port'):
            B, N = load(base, film, sub), load(new, film, sub)
            if N is None:
                print(f'{film} {sub}: MISSING in new')
                continue
            B = B or []
            for i in B:
                counts.setdefault((sub, i['kind']), [0, 0])[0] += 1
            for i in N:
                counts.setdefault((sub, i['kind']), [0, 0])[1] += 1
            for i in N:
                match = [b for b in B if b['kind'] == i['kind'] and b['a'] == i['a'] and b['b'] == i['b'] and b['t0'] - SLACK <= i['t1'] and i['t0'] <= b['t1'] + SLACK]
                tag = None
                if not match:
                    tag = 'NEW'
                else:
                    bw = max(b['worst']['depth'] for b in match)
                    nw = i['worst']['depth']
                    absd = 1.0 if i['kind'] in PX else WORSE_ABS
                    if nw - bw > absd and nw > bw * (1 + WORSE_REL):
                        tag = f'WORSE (was {amount(max(match, key=lambda b: b["worst"]["depth"]))})'
                if tag:
                    crop = i.get('crop') or ''
                    asp = 'port' if sub.endswith('-port') else 'land'
                    print(f"{tag:5s} {film} [{asp} run] {i['kind']} {i['a']} | {i['b']} {i['t0']:.2f}-{i['t1']:.2f} s {amount(i)} :: {(i['worst'].get('note') or '')[:150]} {crop}")
        print(f'-- {film} counts (base -> new): ' + '; '.join(f"{('port ' if s.endswith('-port') else '')}{k} {a}->{b}" for (s, k), (a, b) in sorted(counts.items()) if a != b or True))


main()
