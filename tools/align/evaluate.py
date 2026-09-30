#!/usr/bin/env python3
"""Compare a timing.json against the ground truth written by make_synthetic.py.

  python3 tools/align/evaluate.py --truth songs/<dir>/work/test/basic/truth.json --timing songs/<dir>/timing.json
"""
from __future__ import annotations

import argparse
import json

import numpy as np


def stats(x) -> str:
    x = np.abs(np.asarray(x, dtype=float))
    if len(x) == 0:
        return 'n=0'
    return (f'n={len(x):3d}  median {np.median(x) * 1000:6.1f} ms  p90 {np.percentile(x, 90) * 1000:6.1f} ms  '
            f'p95 {np.percentile(x, 95) * 1000:6.1f} ms  max {x.max() * 1000:7.1f} ms  '
            f'<=50ms {np.mean(x <= 0.05) * 100:5.1f}%  <=100ms {np.mean(x <= 0.1) * 100:5.1f}%')


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--truth', required=True)
    ap.add_argument('--timing', required=True)
    ap.add_argument('--show', type=int, default=12, help='print the N worst words')
    ap.add_argument('--json', default=None, help='also write the summary here')
    a = ap.parse_args()
    tr = json.load(open(a.truth))
    tm = json.load(open(a.timing))
    out: dict = {}

    tb = np.array(tr['beatTimes'])
    gb = np.array(tm['beatTimes'])
    inside = gb[(gb > tb[0] - 0.1) & (gb < tb[-1] + 0.1)]
    be = [t - tb[np.argmin(np.abs(tb - t))] for t in inside]
    tdb = np.array(tr['downbeatTimes'])
    gdb = np.array(tm['downbeatTimes'])
    gdb_in = gdb[(gdb > tdb[0] - 0.1) & (gdb < tdb[-1] + 0.1)]
    db_ok = float(np.mean([np.min(np.abs(tdb - t)) < 0.07 for t in gdb_in])) if len(gdb_in) else 0.0
    print(f'tempo: truth {tr["bpm"]:.3f}  est {tm["bpm"]:.3f} BPM')
    print(f'beats      {stats(be)}  (signed median {np.median(be) * 1000:+.1f} ms)')
    print(f'downbeats  {db_ok * 100:.1f}% of estimated downbeats are true downbeats')
    out['beats'] = {'median_ms': float(np.median(np.abs(be)) * 1000), 'downbeat_acc': db_ok}

    ts = {s['id']: s for s in tr['sections']}
    se = []
    for s in tm['sections']:
        if s['id'] in ts:
            se.append(s['t0'] - ts[s['id']]['t0'])
    print(f'sections   {stats(se)}')
    bad_s = [(s['id'], round(s['t0'] - ts[s['id']]['t0'], 3)) for s in tm['sections'] if abs(s['t0'] - ts[s['id']]['t0']) > 0.1]
    if bad_s:
        print(f'           off by >100 ms: {bad_s}')
    out['sections'] = {'median_ms': float(np.median(np.abs(se)) * 1000), 'max_ms': float(np.max(np.abs(se)) * 1000)}

    for kind in ('kick', 'snare'):
        truth_on = np.array(tr.get('onsets', {}).get(kind, []))
        est_on = np.array(tm.get('onsets', {}).get(kind, []))
        if len(truth_on) and len(est_on):
            hit_est = np.array([np.min(np.abs(truth_on - t)) <= 0.03 for t in est_on])
            hit_tru = np.array([np.min(np.abs(est_on - t)) <= 0.03 for t in truth_on])
            print(f'onsets {kind:5s} precision {hit_est.mean() * 100:5.1f}%  recall {hit_tru.mean() * 100:5.1f}%  '
                  f'(+-30 ms; {len(est_on)} detected / {len(truth_on)} true)')

    tl = {l['index']: l for l in tr['lines']}
    rows = []
    for l in tm['lines']:
        t = tl.get(l['index'])
        if not t:
            continue
        for w, g in zip(l['words'], t['words']):
            if not g['sung'] or g['t0'] is None:
                continue
            rows.append({'line': l['index'], 'voice': t['voice'], 'text': w['text'], 'err': w['t0'] - g['t0'],
                         'end_err': w['t1'] - g['t1'], 'method': w['method'], 'conf': w['confidence']})
    err = np.array([r['err'] for r in rows])
    print('\nword starts (all sung words)')
    print(f'  all        {stats(err)}')
    lead = [r['err'] for r in rows if r['voice'] not in ('backing', 'chop', 'robot')]
    print(f'  lead lines {stats(lead)}')
    for m in ('ctc', 'asr', 'interp', 'grid'):
        e = [r['err'] for r in rows if r['method'] == m]
        if e:
            print(f'  {m:10s} {stats(e)}')
    hi = [r['err'] for r in rows if r['conf'] >= 0.5]
    print(f'  conf>=0.5  {stats(hi)}')
    print(f'  signed median {np.median(err) * 1000:+.1f} ms')
    print(f'word ends    {stats([r["end_err"] for r in rows])}')
    ls = []
    for l in tm['lines']:
        t = tl.get(l['index'])
        if t and t['words'][0]['sung'] and t['words'][0]['t0'] is not None:
            ls.append(l['words'][0]['t0'] - t['words'][0]['t0'])
    print(f'line starts  {stats(ls)}')
    out['words'] = {'n': len(err), 'median_ms': float(np.median(np.abs(err)) * 1000),
                    'p90_ms': float(np.percentile(np.abs(err), 90) * 1000),
                    'lead_median_ms': float(np.median(np.abs(lead)) * 1000),
                    'lead_p90_ms': float(np.percentile(np.abs(lead), 90) * 1000)}
    # words the take did not sing but the score has
    unsung = sum(1 for l in tr['lines'] for w in l['words'] if not w['sung'])
    if unsung:
        print(f'({unsung} score words were not sung in this take and are excluded)')
    if a.show:
        print(f'\nworst {a.show} words:')
        for r in sorted(rows, key=lambda r: -abs(r['err']))[:a.show]:
            print(f'  line {r["line"]:3d} {r["voice"]:8s} {r["text"]:14s} err {r["err"] * 1000:+8.1f} ms  '
                  f'{r["method"]:6s} conf {r["conf"]:.2f}')
    if a.json:
        json.dump(out, open(a.json, 'w'), indent=1)


if __name__ == '__main__':
    main()
