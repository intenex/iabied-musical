#!/usr/bin/env python3
"""mv-kit3: compare two wraps dumps (wraps.mts) of one film/aspect: every line whose rows changed, and every widow
(a row of one word in a line of 3+ words) in either. usage: wrapdiff.py <a.jsonl> <b.jsonl>"""
import json, sys
def load(p):
    d = {}
    for s in open(p):
        s = s.strip()
        if not s.startswith('{'): continue
        r = json.loads(s)
        d.setdefault(r['line'], []).append(r)
    return d
A, B = load(sys.argv[1]), load(sys.argv[2])
def widow(r):
    n = len(r['line'].split())
    return n >= 3 and len(r['rows']) > 1 and any(len(x.split()) == 1 for x in r['rows'])
changed = widA = widB = 0
for line in sorted(set(A) | set(B), key=lambda k: min(r['t'] for r in A.get(k, B.get(k)))):
    ra, rb = A.get(line, []), B.get(line, [])
    sa = sorted({' / '.join(r['rows']) for r in ra}); sb = sorted({' / '.join(r['rows']) for r in rb})
    wa = any(widow(r) for r in ra); wb = any(widow(r) for r in rb)
    widA += wa; widB += wb
    if sa != sb:
        changed += 1
        t = min(r['t'] for r in ra + rb)
        print(f'{t:7.2f}  A{" WIDOW" if wa else ""}: {" | ".join(sa)}')
        print(f'{"":7}  B{" WIDOW" if wb else ""}: {" | ".join(sb)}')
    elif wb:
        t = min(r['t'] for r in rb)
        print(f'{t:7.2f}  same, WIDOW in both: {" | ".join(sb)}')
print(f'-- {changed} lines changed; widows A {widA}, B {widB}; lines A {len(A)}, B {len(B)}')
