"""Flag framing anomalies. Outside-frame listeners are expected in singles."""
import csv
import collections
import sys
from pathlib import Path

QA = Path('out/june-felix/qa')


def subject(row):
    name, t, role, kind = row['id'], float(row['t']), int(row['role']), int(row['kind'])
    if kind >= 3:
        return role == int(row['lead'])
    if name == '00':
        return role == 1
    if name == '10' and float(row['shot']) < 33:
        # The neighbour exits into the hall. His last view through
        # the open door is at 31.0. Felix holds on the empty doorway.
        return role == 1 or (role == 2 and t <= 31)
    return role in (0, 1) or (name == '19' and t > 60.48 and role == 3)


def issues(row):
    kind = int(row['kind'])
    x, y, b = float(row['x']), float(row['y']), row['block']
    if x < .043 or x > .957 or y < .072 or y > .88:
        yield 'out'
    elif kind >= 3 and (float(row['top']) < -.014 or float(row['bottom']) > 1.026):
        yield 'crop'
    # The cut on "Keep it down" uses June's cardigan wiping across
    # the lens for six frames. Still flag the wall, box or his own arm.
    wipe = (row['id']=='01' and row['role']=='1' and 2.2 <= float(row['t']) < 2.378
            and set(b) <= set('-ACS'))
    if b.count('-') <= 1 and not wipe:
        yield 'behind-' + ''.join(sorted(set(b.replace('-', ''))))
    if kind >= 3 and float(row['facing']) < .26:
        yield 'back'


def report(name):
    problems = collections.defaultdict(list)
    frames = set()
    evaluated = 0
    with (QA / (name+'.csv')).open() as f:
        for row in csv.DictReader(f):
            if subject(row):
                evaluated += 1
                for issue in issues(row):
                    key = (row['id'], float(row['shot']), 'JFOA'[int(row['role'])], issue)
                    problems[key].append(float(row['t']))
                    frames.add((row['id'], row['frame']))
    print(f'{name}   {len(frames)} flagged frames in {evaluated} subject checks')
    for (scene,shot,role,issue), times in problems.items():
        print(f'{scene} {shot:g} {role} {issue} {times[0]:g}–{times[-1]:g} ({len(times)})')


def motion():
    # The last two measurements approximate the table and cups as a
    # square-edged slab and cylinders, ignoring their taper and bevels.
    values = dict(turn=0., twist=0., under=0., near=0., slip=0., ankle=0., knee=0., swivel=0., seat=0.)
    with (QA / 'movement.csv').open() as f:
        rows = csv.DictReader(f)
        has_seat = 'seat' in (rows.fieldnames or [])
        for row in rows:
            for k in values:
                if k in row:
                    values[k] = (min if k == 'near' else max)(values[k], float(row[k]))
    if has_seat:
        print(f"Worst estimated hem overlap with chair {values['seat']:.2f} mm")
    print(f"Peak head motion {values['turn']:.2f}°/frame, head to trunk {values['twist']:.2f}°")
    print(f"Peak planted sole motion {values['slip']:.2f} mm per consecutive contact frame")
    print(f"Peak step motion   ankle {values['ankle']:.2f} mm   knee {values['knee']:.2f} mm   shoe {values['swivel']:.2f}°/frame")
    print(f"Worst estimated finger overlap (mm)    table {values['under']:.2f}   vessel {-values['near']:.2f}")


def contacts():
    limits = dict(finger=2, palm=3, arm=6)
    peaks = collections.defaultdict(lambda: dict.fromkeys(limits, 0.))
    flags = collections.Counter()
    with (QA / 'contacts.csv').open() as f:
        for row in csv.DictReader(f):
            for part, limit in limits.items():
                value = float(row[part])
                prop = row['prop']
                peaks[prop][part] = max(peaks[prop][part], value)
                if value > limit:
                    flags[(row['id'], prop, part)] += 1
    print('Estimated prop overlap in either camera (mm)   finger / palm / forearm')
    for prop, worst in sorted(peaks.items()):
        print(f"  {prop:8s}  " + ' / '.join(f'{v:.2f}' for v in worst.values()))
    print(f"{sum(flags.values())} contacts over review limits")
    for (scene, prop, part), n in flags.most_common():
        print(f'  {scene} {prop} {part} ({n})')


if __name__ == '__main__':
    if (QA / 'movement.csv').exists():
        motion()
    if (QA / 'contacts.csv').exists():
        contacts()
    for name in sys.argv[1:] or ('landscape','portrait'):
        report(name)
