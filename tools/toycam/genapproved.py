# usage: python3 -I tools/toycam/genapproved.py [--check]
#
# Writes the released toy films' pinned cameras (APPROVED_PLANS, APPROVED_WIDES) into
# src/cinema/look/toy/look-approved.ts, under the file's hand-kept header (everything above APPROVED_PLANS: the types,
# APPROVED_T0, APPROVED_RULES).
#
# It reads only the films listed in tools/toycam/released.json, each from its read-back in
# tools/toycam/readback/<film>/ (written by readback.sh at the film's release commit):
#   commit          the commit the read-back was made at; it must match the list's
#   shots.txt       the shot list at that commit (SHOT t0 t1 kind subject other)
#   plans-land.txt  each planned shot's [toy-plan] line at its first frame, landscape
#   plans-port.txt  the same, portrait
#   masters.jsonl   each establish/wide master (relwide.mts), both aspects
#   retimed.json    the film's timing's `retimed` passes at that commit (readback.sh since the release freeze of
#                   b1a79a09). The pins match a shot by its start in the timing the film was first released in (look.ts
#                   maps a shot's start back through beforeRetime, src/show/retime-map.ts), so the read-back's starts,
#                   logged in the commit's timing, are mapped back through these passes. A read-back without the file
#                   (made before the retime) is already in the released timing.
# A film missing from the list is never pinned, whatever folders exist; a listed film with no read-back, or one made
# at another commit, stops the run.
#
# --check: change nothing; exit 1 if the tables in look-approved.ts differ from what the list and read-backs make.
import json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'src/cinema/look/toy/look-approved.ts')
CUT = 'export const APPROVED_PLANS'


def r4(v):
    return round(v, 4)


def before_retime(passes, at):
    # (src/show/retime-map.ts beforeRetime, line for line)
    x = at
    for p in reversed(passes):
        removed = 0
        for a, b in p['cuts']:
            if x + removed < a - 1e-6:
                break
            removed += b - a
        x += removed
    return math.floor(x * 1000 + 0.5) / 1000


def retimed(d):
    f = os.path.join(d, 'retimed.json')
    return json.load(open(f)) if os.path.exists(f) else []


def plan_entries(film, d):
    rt = retimed(d)
    out = []
    for asp in ('land', 'port'):
        # (a 9:16 list of its own where the script has `@shot port …` cuts, PORT_SHOT: readback.sh's shots-port.txt)
        sf = os.path.join(d, 'shots-port.txt') if asp == 'port' and os.path.exists(os.path.join(d, 'shots-port.txt')) else os.path.join(d, 'shots.txt')
        ss = [l.split() for l in open(sf) if l.startswith('SHOT')]
        for l in open(os.path.join(d, f'plans-{asp}.txt')):
            m = re.match(r'\[toy-plan\] (\w+) (\w+) ([\d.]+) (.*)', l.strip())
            if not m or m.group(4).startswith('resumes'):
                continue  # (a part resumed after a reaction cut replays its first part's plan, RESUME_CUT: nothing of its own to pin)
            t0 = float(m.group(3))
            i = next((k for k, s in enumerate(ss) if abs(float(s[1]) - t0) < 0.006), None)
            if i is None:
                sys.exit(f'{film}: a {asp} plan at {t0} matches no shot in shots.txt')
            pl = json.loads(re.sub(r'\}\s+approved$', '}', m.group(4)))  # (a pinned plan logs ' approved' after it)
            pl.pop('approved', None)  # (the log's marker that a pin applied, not part of the plan)
            # (the search's working values, ots.clear/err/fgOut, aren't the plan)
            if 'ots' in pl:
                pl['ots'] = {k: r4(pl['ots'][k]) for k in ('D', 'th', 'hk', 'fov', 'third') if k in pl['ots']}
            if 'adj' in pl:
                a = pl['adj']
                if 'keys' in a:
                    a['keys'] = [{'dt': r4(k['t'] - t0), 'ang': r4(k['ang'])} for k in a['keys']]
                for k in ('ang', 'k', 'dy', 'lead', 'z'):
                    if k in a:
                        a[k] = r4(a[k])
            for k in ('sideAt', 'otsHold'):
                if k in pl:
                    pl[k] = {c: r4(pl[k][c]) for c in 'xyz'}
            if 'base' in pl:
                b = pl['base']
                pl['base'] = {'pos': [r4(b['pos'][c]) for c in 'xyz'], 'target': [r4(b['target'][c]) for c in 'xyz'], 'fov': round(b['fov'], 3)}
            s = ss[i]
            out.append({'i': i, 'asp': asp, 'kind': s[3], 'subject': s[4] if len(s) > 4 and s[4] != 'push' else '', 't0': round(before_retime(rt, t0) if rt else t0, 3), 'plan': pl})
    return out


def wide_entries(d):
    rt = retimed(d)
    out = []
    for l in open(os.path.join(d, 'masters.jsonl')):
        w = json.loads(l)
        out.append({'i': w['i'], 'asp': w['asp'], 'kind': w['kind'], 't0': before_retime(rt, w['t0']) if rt else w['t0'], 'pos': w['pos'], 'target': w['target'], 'fov': w['fov']})
    return out


def table(name, typ, d):
    s = f'export const {name}: Record<string, {typ}[]> = {{\n'
    for k in sorted(d):
        s += f'  {json.dumps(k)}: [\n'
        for e in sorted(d[k], key=lambda e: (e['asp'], e['i'])):
            s += '    ' + json.dumps(e, separators=(', ', ': ')) + ',\n'
        s += '  ],\n'
    return s + '};\n'


def main():
    films = json.load(open(os.path.join(HERE, 'released.json')))['films']
    plans, wides = {}, {}
    for e in films:
        film = e['film']
        d = os.path.join(HERE, 'readback', film)
        if not os.path.isdir(d):
            sys.exit(f'{film}: no read-back in {d} (readback.sh)')
        got = open(os.path.join(d, 'commit')).read().strip()
        if got != e['commit']:
            sys.exit(f'{film}: read back at {got}, listed at {e["commit"]}')
        if e.get('plans', True):
            p = plan_entries(film, d)
            if p:
                plans[film] = p
        if e.get('wides', True):
            w = wide_entries(d)
            if w:
                wides[film] = w
    src = open(OUT).read()
    if CUT not in src:
        sys.exit(f'{OUT}: no {CUT}')
    new = src[: src.index(CUT)] + table('APPROVED_PLANS', 'ApprovedPlan', plans) + table('APPROVED_WIDES', 'ApprovedWide', wides)
    n = f'{sum(len(x) for x in plans.values())} plans, {sum(len(x) for x in wides.values())} masters, {len(films)} films'
    if '--check' in sys.argv:
        print(('unchanged: ' if new == src else 'DIFFERS: ') + n)
        sys.exit(0 if new == src else 1)
    open(OUT, 'w').write(new)
    print(n)


main()
