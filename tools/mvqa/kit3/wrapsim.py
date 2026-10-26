#!/usr/bin/env python3
"""mv-kit3: replay the read-along's wraps offline from a wraps.mts dump (exact word widths): the greedy wrap vs the kit's
balanced wrap (WRAP in kit/lyrics.ts), with costs you can vary. Prints every line whose rows differ, flags lone words.
usage: wrapsim.py <dump.jsonl>... [--plain 0.62 --clause 0.05 --lean 0.25 --lone 0.5] [--all]"""
import json, re, sys
args = sys.argv[1:]
opt = lambda k, d: float(args[args.index(k) + 1]) if k in args else d
PLAIN, CLAUSE, LEAN, LONE = opt('--plain', 0.62), opt('--clause', 0.05), opt('--lean', 0.25), opt('--lone', 0.5)
files = [a for a in args if a.endswith('.jsonl')]
LEANW = {'a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'into', 'onto', 'and', 'or', 'but', 'nor', 'as', 'if', 'than', 'my', 'your', 'our', 'their', 'his', 'its', 'i', 'no', 'some', 'every', 'each', 'these', 'those'}
def greedy(ws, sp, mx):
    st, cw = [0], 0
    for k, w in enumerate(ws):
        first = k == st[-1]
        if not first and cw + sp + w > mx: st.append(k); cw = w
        else: cw += w if first else sp + w
    return st
def rowW(ws, sp, a, b): return sum(ws[a:b]) + sp * (b - a - 1)
def cost(raw, k):
    t = re.sub(r'["\'”’)\]]+$', '', raw[k - 1])
    if re.search(r'[.!?…]$', t): return 0
    lean = LEAN if re.sub(r'^["\'“‘(]+', '', t).lower() in LEANW else 0
    return (CLAUSE if re.search(r'[,;:—–]$', t) else PLAIN) + lean
def balanced(ws, raw, sp, mx):
    g = greedy(ws, sp, mx); N = len(g); n = len(ws)
    if N < 2: return g
    even = rowW(ws, sp, 0, n) / N
    best = [g, float('inf')]
    def rec(start, left, longest, pen, cur):
        if left == 1:
            w = rowW(ws, sp, start, n)
            if n - start > 1 and w > mx: return
            s = max(longest, w) / even + pen + (LONE if n - start == 1 and n >= 3 else 0)
            if s < best[1] - 1e-9: best[0], best[1] = cur[:], s
            return
        for e in range(start + 1, n - (left - 1) + 1):
            w = rowW(ws, sp, start, e)
            if e - start > 1 and w > mx: break
            rec(e, left - 1, max(longest, w), pen + cost(raw, e) + (LONE if e - start == 1 and n >= 3 else 0), cur + [e])
    rec(0, N, 0, 0, [0])
    return best[0]
def rows(words, st): return [' '.join(words[a:b]) for a, b in zip(st, st[1:] + [len(words)])]
def lone(rs, n): return n >= 3 and len(rs) > 1 and any(len(r.split()) == 1 for r in rs)
for f in files:
    seen = set(); ch = wg = wb = 0
    print(f'== {f.split("/")[-1]}')
    for s in open(f):
        if not s.startswith('{'): continue
        r = json.loads(s)
        if 'ws' not in r: continue
        raw = r['line'].split(' ')
        if len(raw) != len(r['ws']): continue
        disp = ' '.join(r['rows']).split(' ')
        key = (r['line'], r['max'])
        if key in seen: continue
        seen.add(key)
        g = rows(disp, greedy(r['ws'], r['sp'], r['max'])); b = rows(disp, balanced(r['ws'], raw, r['sp'], r['max']))
        lg, lb = lone(g, len(raw)), lone(b, len(raw)); wg += lg; wb += lb
        if g != b or '--all' in args:
            ch += g != b
            print(f'{r["t"]:7.2f} G{"*" if lg else " "} {" / ".join(g)}\n{"":7} B{"*" if lb else " "} {" / ".join(b)}')
        elif lb: print(f'{r["t"]:7.2f} =* {" / ".join(b)}')
    print(f'-- {ch} changed; lone words greedy {wg}, balanced {wb}')
