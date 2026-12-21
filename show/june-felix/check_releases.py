"""Check visible contacts and releases against the recording, independently of the rig."""
import argparse
import csv
import json
import math
from pathlib import Path


def marks(path=Path(__file__).with_name('release-marks.tsv')):
    """Acoustic attacks in 30 fps frames from the start of the recorded line.

    Use the initial burst before the following vowel or CH. A shared
    contact such as “step by” counts once, on the second consonant.
    Keep this table independent of all adjustments in retakes.mts.
    """
    previous = {}
    with path.open(encoding='utf-8') as src:
        rows = csv.DictReader(src, delimiter='\t')
        for row in rows:
            key, clip, sound = row['id'], row['clip'], row['sound']
            offset = float(row['offset'])
            if (not math.isfinite(offset) or offset < 0 or
                    offset <= previous.get((key, clip), -1) or
                    sound not in ('B', 'M', 'P', 'BV', 'PF')):
                raise ValueError(f'Invalid or repeated release at {path.name} line {rows.line_num}')
            previous[key, clip] = offset
            yield key, clip, row['word'], sound, offset
    if not previous:
        raise ValueError(f'No release marks in {path.name}')


# Mark the middle of each short syllable, in frames from the line's
# original audio start. These are review windows, independent of the
# lip keys. Scene 18 has two “everybody”s with very different timing.
VOWELS = (
    ('09', '62e97a3cfe295445', 'From', 27.2),
    ('14', '7e4ebacde63f06c8', 'everybody', 58.8),
    ('14', '7e4ebacde63f06c8', 'Everybody', 130.3),
    ('17', '239e413efd6ceb0a', 'Everybody', 7.4),
    ('18', '3d87762daf08611e', 'Everybody', 289.8),
    ('18', '3d87762daf08611e', 'everybody’s', 322.3),
    ('18', 'b23e018155a6cf27', 'everybody', 22.9),
    ('18~enforce', '3f1afc637369aa89', 'From', 91.6),
    ('19', 'e3e531ed789672c5', 'Everybody', 6.3),
)


def between_contacts(track, tuck, center):
    """Measure a distinct vowel between two sustained consonants."""
    frames = range(math.ceil(center - 5), math.floor(center + 5) + 1)
    for i in frames:
        if i not in track or i not in tuck or not all(map(math.isfinite, (*track[i], tuck[i]))):
            raise ValueError(f'Missing or invalid lip pose at {i}')
    left = [i for i in frames[1:] if i < center and
            min(tuck[i-1], tuck[i]) >= .8 and max(track[i-1][1], track[i][1]) < .85]
    right = [i for i in frames[:-1] if i > center and
             all(0 <= track[j][0] < .015 and track[j][1] >= .85 for j in (i, i+1))]
    if not left or not right:
        raise ValueError('Missing F/V contact or M/B seal')
    start, stop = left[-1], right[0]
    inside = range(start+1, stop)
    if len(inside) < 2 or any(track[i][0] < 1 for i in inside):
        raise ValueError('Vowel covered by consonants')
    top = max(inside, key=lambda i: track[i][0])
    peak = track[top][0]
    # In the fastest reading only two frames are available for the vowel.
    if abs(top-center) > 1.5 or peak < (3.5 if len(inside) == 2 else 4.5):
        raise ValueError(f'Weak or mistimed vowel at {top} ({peak} mm)')
    if peak - track[start][0] < 1.4 or tuck[top] > .6:
        raise ValueError(f'Lower lip held against teeth through {top}')
    return start, top, stop, peak


def check_vowels(qa, timing, tracks, tucks, scenes, errors):
    report = []
    for key, clip, word, offset in VOWELS:
        if key not in scenes:
            continue
        data = json.loads((timing/f'book-{key}.json').read_bytes())
        for line in data['lines']:
            if line.get('clip') != f'show/voice/{clip}.mp3':
                continue
            role = line['speaker']
            center = round(30 * line['t0'] + offset, 3)
            try:
                result = between_contacts(tracks[key, role], tucks[key, role], center)
            except ValueError as exc:
                errors.append(f'{key} {role} {word} at {center} — {exc}')
                continue
            report.append((key, role, word, center, *result))
    with (qa/'short-vowels.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id','role','word','targetFrame','teeth','peak','sealed','peakMM'))
        writer.writerows(report)
    print(f'{len(report)} short vowels confirmed between F/V and M/B.')


def release(track, sound, teeth=None):
    """First visible opening after a full seal near the audible release."""
    def sealed(i):
        gap, pressure = track.get(i, (math.inf, 0))
        return 0 <= gap < .015 and pressure >= .85

    hits = []
    for i in range(math.floor(sound)-6, math.ceil(sound)+7):
        if sealed(i-2) and sealed(i-1) and not sealed(i):
            for j in (i, i+1):
                gap = track.get(j, (0, 0))[0]
                if not math.isfinite(gap):
                    raise ValueError('Invalid aperture')
                if teeth is not None:
                    # In “obviously” and “helpful” the lower lip travels
                    # straight to the upper incisors. No intervening vowel.
                    contact = teeth.get(j, 0)
                    if not math.isfinite(contact):
                        raise ValueError('Invalid lower lip contact')
                    if gap < .6 or contact < .8:
                        continue
                elif gap < 1:
                    continue
                hits.append(j)
                break
    return min(hits, key=lambda t: abs(t-sound), default=None)


def recorded_cues(scene, role):
    """Use the line start in the final mix, including any overlapping dialogue."""
    folder = Path(__file__).resolve().parents[2]/'public/show/timing'
    lines = json.loads((folder/f'book-{scene}.json').read_bytes())['lines']
    for key, clip, word, sound, offset in marks():
        if key == scene:
            for line in lines:
                if line['speaker']==role and line.get('clip')==f'show/voice/{clip}.mp3':
                    yield word, sound, round(30 * line['t0'] + offset, 3)


def profile_releases(track, depth, cues):
    """Play the releases on the reopened lips, in scene frames.

    A single Blender slider cannot describe the change from B to V.
    On the two leads, full tucks put the lower pad more than 4 mm behind
    the upper. Allow for the measured fit tolerance on both surfaces.
    """
    if (track.keys()!=depth.keys() or
            any(not all(map(math.isfinite, (*track[i],depth[i]))) for i in track)):
        raise ValueError('Invalid profile samples')
    tucked = {i: float(d >= 3.8) for i,d in depth.items()}
    events = []
    for word, sound, at in cues:
        opening = release(track, at, tucked if sound in ('BV','PF') else None)
        if opening is None or abs(opening-at)>1:
            raise ValueError(f'{word} ({sound}) sound {at}, profile release {opening}')
        events.append((word,sound,at,opening))
    return events


def closure(track, vowel_end):
    """First full contact after a readable vowel. Do not use the rig's key or hold duration."""
    if not math.isfinite(vowel_end):
        raise ValueError('Invalid vowel time')
    first, last = math.ceil(vowel_end-1), math.floor(vowel_end+1)
    for i in range(first-3, last+2):
        if i not in track or not all(map(math.isfinite, track[i])):
            raise ValueError(f'Missing or invalid pose at {i}')

    def shut(f):
        gap, pressure = track[f]
        return 0 <= gap < .015 and pressure >= .85

    for i in range(first, last+1):
        if not shut(i-1) and shut(i) and shut(i+1):
            opening = max(track[j][0] for j in range(i-3, i))
            if opening < 1:
                raise ValueError(f'Preceding vowel covered at {i}')
            return i, opening
    raise ValueError('Missing or mistimed contact')


def give_me(track, tuck, meet):
    """The lower lip makes a quick, distinct V between the vowel and M."""
    if track[meet-2][0] < 2.5 or tuck[meet-2] >= .68:
        raise ValueError('V covered the vowel in “give”')
    if tuck[meet-1] < .8 or track[meet-1][1] >= .85 or track[meet-1][0] >= 1:
        raise ValueError('V lost before “me”')


def check_closures(qa, lines, tracks, tucks, errors):
    # The audio measurement stays fixed when the approach, final hold
    # or the preceding consonant is revised. Ignore replacement voices.
    report = []
    with Path(__file__).with_name('seal-marks.tsv').open(encoding='utf-8') as src:
        for row in csv.DictReader(src, delimiter='\t'):
            key, word = row['id'], row['word']
            for line in lines.get(key, []):
                if line.get('clip') != 'show/voice/'+row['clip']+'.mp3':
                    continue
                who = line['speaker']
                at = round(30*line['t0']+float(row['vowelEnd']), 3)
                try:
                    track = tracks[key, who]
                    meet, opening = closure(track, at)
                    if word == 'me' and row['clip'] in ('ace94cf09a9137ba', '719a3fc1c850e879'):
                        give_me(track, tucks[key, who], meet)
                    report.append((key, who, word, at, meet, opening))
                except ValueError as exc:
                    errors.append(f'{key} {who} {word} at {at} — {exc}')
    with (qa/'labial-contacts.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id','role','word','vowelEnd','contactFrame','openingMM'))
        writer.writerows(report)
    print(f'{len(report)} vowel endings checked against the first full lip contact.')


def cluster(track, tuck, sounds, first, last):
    """Test both sides of a transition. A correct release can hide an early seal."""
    if not (math.isfinite(first) and math.isfinite(last) and 0 < last-first < 10):
        raise ValueError('Invalid timing')
    for i in range(math.floor(first)-3, math.ceil(last)+3):
        if i not in track or i not in tuck or not all(map(math.isfinite, (*track[i], tuck[i]))):
            raise ValueError(f'Missing or invalid pose at {i}')
    if sounds == 'SM':
        # The S ends as the lips meet for M. The second cue is the
        # onset of the following oral vowel, after the nasal murmur.
        opening = release(track, last)
        if opening is None or abs(opening-last) > 1:
            raise ValueError(f'Mistimed M release at {opening}')
        start = opening-1
        if track[start][1] < .85:
            start -= 1
        while start-1 in track and track[start-1][1] >= .85:
            start -= 1
        if abs(start-first) > 1.5 or track.get(start-2, (0, 0))[0] < 1:
            raise ValueError(f'S covered by M at {start}')
        return start, opening
    if sounds not in ('IF', 'FA'):
        raise ValueError(f'Unknown transition {sounds}')
    # In “if” the first cue is the short voiced nucleus. In “fable”
    # and “vest” it is the frication. Check the actual opening and the
    # lower lip rolling to the teeth in the correct order.
    center, bite = (first, last) if sounds == 'IF' else (last, first)
    peak = max(range(math.ceil(center-1.5), math.floor(center+1.5)+1),
               key=lambda i: track[i][0])
    if track[peak][0] < 3 or tuck[peak] >= .68 or track[round(center)][0] < 2.3:
        raise ValueError(f'Vowel lost next to F at {center}')
    contact = [i for i in range(math.ceil(bite-1.5), math.floor(bite+1.5)+1)
               if tuck[i] >= .8 and track[i][1] < .85 and (i-peak)*(bite-center) > 0]
    if not contact:
        raise ValueError(f'F missed at {bite}')
    at = min(contact, key=lambda i: abs(i-bite))
    if sounds == 'FA':
        # The peak of a long vowel may be well placed even when the
        # lower lip has left the incisors several frames too early.
        # Measure its withdrawal independently of the jaw peak.
        off = next((i for i in range(at+1, peak+1)
                    if tuck[i] < .67 and track[i][1] < .85), None)
        if off is None or abs(off-center) > 1:
            raise ValueError(f'Mistimed F/V release at {off}')
        return at, off
    return min(peak, at), max(peak, at)


def check_clusters(qa, lines, tracks, tucks, errors):
    rows = []
    with Path(__file__).with_name('soft-marks.tsv').open(encoding='utf8') as src:
        for r in csv.DictReader(src, delimiter='\t'):
            key = r['id']
            for line in lines.get(key, []):
                if line.get('clip') != f"show/voice/{r['clip']}.mp3":
                    continue
                role = line['speaker']
                times = [round(line['t0']*30 + float(r[k]), 3) for k in ('first', 'last')]
                try:
                    actual = cluster(tracks[key, role], tucks[key, role], r['sounds'], *times)
                except ValueError as exc:
                    errors.append(f"{key} {role} {r['word']} {times} {exc}")
                    actual = (None, None)
                rows.append((key, role, r['word'], r['sounds'], *times, *actual))
    with (qa/'clusters.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id', 'role', 'word', 'sounds', 'first', 'last', 'pose1', 'pose2'))
        writer.writerows(rows)
    print(f'{len(rows)} S-to-M and vowel-to-F or F-to-vowel transitions checked.')


def sibilant(track, tuck, incisors, first, last):
    """The lips part while the two cutting edges leave a narrow channel."""
    if not (math.isfinite(first) and math.isfinite(last) and .5 <= last-first <= 10):
        raise ValueError('Invalid sibilant timing')
    center = (first+last)/2 - .8
    candidates = []
    # A short sound can occupy just one exposure. Check the lips and
    # the incisors simultaneously, in the middle of the sound, allowing
    # a small anticipation. Teeth in contact behind an M do not count.
    for i in range(math.ceil(first-1.25), math.floor(last-.45)+1):
        if abs(i-center) > 1.5:
            continue
        if i not in track or i not in tuck:
            raise ValueError(f'Missing face at {i}')
        if i not in incisors:
            continue
        lips, pressure = track[i]
        channel, tips = incisors[i]
        if not all(map(math.isfinite, (lips, pressure, tuck[i], channel, tips))):
            raise ValueError(f'Invalid sibilant pose at {i}')
        if (pressure < .85 and tuck[i] < .85 and 1 <= lips <= 8 and
                channel >= .3 and .2 <= tips <= 2.6):
            candidates.append((i, lips, tips, channel))
    if not candidates:
        raise ValueError('No open sibilant between the incisors')
    return min(candidates, key=lambda row: abs(row[0]-center))


def check_sibilants(qa, lines, tracks, tucks, incisors, errors):
    report = []
    with Path(__file__).with_name('sibilants.tsv').open(encoding='utf-8') as src:
        for row in csv.DictReader(src, delimiter='\t'):
            key = row['id']
            for line in lines.get(key, []):
                if line.get('clip') != 'show/voice/'+row['clip']+'.mp3':
                    continue
                who, word = line['speaker'], row['word']
                first, last = (round(line['t0']*30+float(row[k]), 3) for k in ('first','last'))
                try:
                    hit = sibilant(tracks[key, who], tucks[key, who],
                                   incisors.get((key, who), {}), first, last)
                except ValueError as exc:
                    errors.append(f'{key} {who} {word} at {first}–{last} — {exc}')
                    continue
                report.append((key, who, word, row['sound'], first, last, *hit))
    with (qa/'sibilants.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id','role','word','sound','first','last','frame','lipsMM','incisorsMM','weight'))
        writer.writerows(report)
    print(f'{len(report)} sibilants checked against the lip and tooth meshes.')


def dental_after_m(track, tongue, start, end):
    """The tip reaches the teeth as the M opens, before the next vowel."""
    if not (math.isfinite(start) and math.isfinite(end) and end > start):
        raise ValueError('Invalid word timing')
    # A word boundary can fall inside its first syllable. Find the
    # release on the mesh, allowing for this lead at the start.
    off = release(track, start + .4 * (end-start))
    if off is None or not start-2 <= off < end:
        raise ValueError('Missing M or release')
    hits = []
    for i in range(off, min(off+3, math.ceil(end))):
        if i not in track:
            raise ValueError(f'Missing dental pose at {i}')
        gap, pressure = track[i]
        if pressure >= .85:
            break
        if i not in tongue:
            continue
        depth, space = tongue[i]
        if not all(map(math.isfinite, (gap, pressure, depth, space))):
            raise ValueError(f'Invalid dental pose at {i}')
        # Positive depth projects beyond the edge of the upper incisors.
        if 1 <= gap <= 8 and 1 <= space <= 6 and -2.5 <= depth <= 1.5:
            hits.append((off, i, gap, space, depth))
    if not hits:
        raise ValueError(f'No tongue near the open incisors on release at {off}')
    return min(hits, key=lambda row: abs(row[-1]))


def check_dentals(qa, lines, tracks, tongues, errors):
    report = []
    for key, scene in sorted(lines.items()):
        for line in scene:
            who = line['speaker']
            if who not in ('JUNE', 'FELIX'):
                continue
            for word in line['words']:
                if ''.join(c for c in word['text'] if c.isalpha()).lower() != 'something':
                    continue
                start, end = (round(word[t]*30, 3) for t in ('t0','t1'))
                try:
                    hit = dental_after_m(tracks[key, who], tongues.get((key, who), {}), start, end)
                except ValueError as exc:
                    errors.append(f'{key} {who} something at {start} — {exc}')
                    continue
                report.append((key, who, start, end, *hit))
    with (qa/'dentals.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id','role','start','end','release','frame','lipsMM','incisorsMM','tipDepthMM'))
        writer.writerows(report)
    print(f'{len(report)} M-to-TH transitions in “something” confirmed on the mesh.')


def rounded_onset(track, rounded, vowel):
    """Compare the actual opening on W and the following vowel."""
    if not all(map(math.isfinite, (rounded, vowel))) or not .6 <= vowel-rounded <= 6:
        raise ValueError('Invalid W timing')

    def window(start, end):
        for i in range(math.ceil(start), math.floor(end)+1):
            if i not in track or not all(map(math.isfinite, track[i])):
                raise ValueError(f'Missing or invalid mouth measurement at {i}')
            yield (i, *track[i])

    # W can already be visible during the preceding sound. Find the
    # narrowest opening up to the resonance, then the largest area on
    # the vowel. In "we'd be" the *widest* frame is already closing.
    a, w0, area0, p0, contact0 = min(window(rounded-2, rounded), key=lambda x: x[1])
    b, w1, area1, p1, contact1 = max(window(vowel-1.5, vowel+.33), key=lambda x: x[2])
    if b <= a or max(contact0, contact1) >= .8 or min(w0, area0) <= 0:
        raise ValueError('Missing two distinct open poses on W and the vowel')
    if w0 > 34 or p0 < .55 or p0-p1 < .12 or w1-w0 < 3 or area1-area0 < 15:
        raise ValueError(f'Weak W transition at {a}–{b} ({w0:.1f} to {w1:.1f} mm, '
                         f'{area0:.1f} to {area1:.1f} mm²)')
    return a, b, w0, w1, area0, area1


def vowel_before_f(track, tuck, peak, edge):
    """Read the posed mouth at the vowel and find its own F/V onset.

    Each exposure covers [i,i+1). The acoustic cue is the drop at the
    end of the vowel, independent of the chosen contact in the bake.
    """
    if not all(map(math.isfinite,(peak,edge))) or not 0 <= peak < edge <= peak+5:
        raise ValueError('Invalid vowel timing')
    at = math.floor(peak)
    last = math.floor(edge+1)
    for i in range(at, last+2):
        if i not in track or i not in tuck or not all(map(math.isfinite, (*track[i],tuck[i]))):
            raise ValueError(f'Missing or invalid visible sample {i}')
    gap, pressure = track[at]
    if gap < 2.5 or pressure >= .85 or tuck[at] >= .68:
        raise ValueError(f'Vowel covered at {at}')
    first = next((i for i in range(at+1,last+1) if tuck[i] >= .85), None)
    if first is None or abs(first-edge) > 1:
        raise ValueError(f'Mistimed F/V at {first}')
    if tuck[first+1] < .85 or max(track[first][1],track[first+1][1]) >= .85:
        raise ValueError(f'Incomplete F/V contact at {first}')
    return at, gap, first


def check_frication(qa, lines, tracks, tucks, errors):
    report = []
    with Path(__file__).with_name('frication.tsv').open(encoding='utf-8') as src:
        for row in csv.DictReader(src, delimiter='\t', quoting=csv.QUOTE_NONE):
            key, word = row['id'], row['word']
            for line in lines.get(key, []):
                if line.get('clip') != 'show/voice/'+row['clip']+'.mp3':
                    continue
                who = line['speaker']
                peak, edge = (round(line['t0']*30+float(row[k]), 3) for k in ('peak','edge'))
                try:
                    hit = vowel_before_f(tracks[key,who], tucks[key,who], peak, edge)
                except ValueError as exc:
                    errors.append(f'{key} {who} {word} at {peak}–{edge} — {exc}')
                    continue
                report.append((key, who, word, peak, edge, *hit))
    with (qa/'before-teeth.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id','role','word','peak','edge','vowelFrame','gapMM','teethFrame'))
        writer.writerows(report)
    print(f'{len(report)} vowels and following F/V contacts confirmed.')


def check_rounding(qa, lines, apertures, errors):
    report = []
    with Path(__file__).with_name('round-marks.tsv').open(encoding='utf-8') as src:
        for row in csv.DictReader(src, delimiter='\t', quoting=csv.QUOTE_NONE):
            key, word = row['id'], row['word']
            for line in lines.get(key, []):
                if line.get('clip') != 'show/voice/'+row['clip']+'.mp3':
                    continue
                who = line['speaker']
                at, vowel = (round(line['t0']*30+float(row[k]), 3) for k in ('rounded','vowel'))
                try:
                    hit = rounded_onset(apertures[key, who], at, vowel)
                except ValueError as exc:
                    errors.append(f'{key} {who} {word} at {at}–{vowel} — {exc}')
                    continue
                report.append((key, who, word, at, vowel, *hit))
    with (qa/'rounded-onsets.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id','role','word','rounded','vowel','narrow','open',
                         'widthW','widthVowel','areaW','areaVowel'))
        writer.writerows(report)
    print(f'{len(report)} W-to-vowel transitions confirmed by mouth width and opening area.')


def check(qa, timing):
    tracks = {}
    tucks = {}
    incisors = {}
    tongues = {}
    apertures = {}
    with (qa/'speech.csv').open() as src:
        rows = csv.DictReader(src)
        if not {'sibilant', 'incisors', 'tipDepth', 'openingWidth', 'openingArea'}.issubset(rows.fieldnames or ()):
            raise ValueError('Missing mouth measurements. Rebuild speech.csv with audit.sh.')
        for row in rows:
            samples = tracks.setdefault((row['id'], row['speaker']), {})
            i = int(row['frame'])
            if i in samples:
                raise ValueError(f'Duplicate speech frame {i}')
            gap, pressure, tuck = (float(row[k]) for k in ('aperture', 'press', 'tuck'))
            if not all(map(math.isfinite, (gap, pressure, tuck))):
                raise ValueError(f'Invalid speech sample at frame {i}')
            samples[i] = gap, pressure
            apertures.setdefault((row['id'], row['speaker']), {})[i] = (
                float(row['openingWidth']), float(row['openingArea']), float(row['rounding']),
                max(pressure, tuck))
            tucks.setdefault((row['id'], row['speaker']), {})[i] = tuck
            if row['incisors'] or row['tipDepth']:
                depth, space = float(row['tipDepth']), float(row['incisors'])
                if not all(map(math.isfinite, (depth, space))):
                    raise ValueError(f'Invalid oral section at frame {i}')
                incisors.setdefault((row['id'], row['speaker']), {})[i] = (
                    float(row['sibilant']), space)
                tongues.setdefault((row['id'], row['speaker']), {})[i] = depth, space
    scenes = {k for k, _ in tracks}
    errors = []
    report = []
    lines = {key: json.loads((timing/f'book-{key}.json').read_bytes())['lines'] for key in scenes}
    for key, clip, word, sound, offset in marks():
        if key not in scenes:
            continue
        for line in lines[key]:
            if line.get('clip') != f'show/voice/{clip}.mp3':
                continue  # A replacement recording needs its own cue.
            who = line['speaker']
            at = round(30 * line['t0'] + offset, 3)
            contact = tucks[key, who] if sound in ('BV', 'PF') else None
            visible = release(tracks[key, who], at, contact)
            if visible is None or abs(visible-at) > 1:
                errors.append(f'{key} {who} {word} ({sound}) sound {at}, lip release {visible}')
            if clip == '2142f6d05b53bada' and word == 'some':
                # “Some of our” has an audible vowel before the V.
                i = round(30 * line['t0'] + 22.8)
                gap = tracks[key, who]
                teeth = tucks[key, who]
                if not (gap[i-1][0] >= 1 and gap[i][0] >= 2.5 and
                        teeth[i] < .7 and teeth[i+1] >= .8 and teeth[i+2] >= .8):
                    errors.append(f'{key} {who} missing vowel or V in “of” near {i}')
            if clip == '186a62cf393b73f7' and word == 'tomorrow':
                # The unstressed syllable in “tomorrow” needs room
                # before the M, but the stronger vowel follows it.
                i = round(30 * line['t0'] + 116.0)
                gap = tracks[key, who]
                if not (3 <= gap[i][0] < gap[i+9][0] and gap[i+1][0] >= 2):
                    errors.append(f'{key} {who} weak first vowel in “tomorrow” near {i}')
            if clip == '3596a953e961d9f9' and word == 'up':
                # The vowel peaks 116–117 frames into June’s recording.
                # She starts forming the P just before the sound cuts off.
                # A release alone also passed with four closed frames.
                vowel = round(30 * line['t0'] + 115.6)
                opening = tracks[key, who].get(vowel, (0, 0))[0]
                if not math.isfinite(opening) or opening < 2.5:
                    errors.append(f'{key} {who} {word} vowel covered by P at {vowel}')
            if clip == '09fcef6c1f7c714b' and word == 'Maybe' and sound == 'M':
                # Keep the stress between M and B, even at this speed.
                i = round(30 * line['t0'] + 41.0)
                gap = tracks[key, who]
                if gap[i][0] < 4.5 or min(gap[i-1][0], gap[i+1][0]) < 2.5:
                    errors.append(f'{key} {who} weak first vowel in “Maybe” near {i}')
            if clip == 'b4b4fbb962d4ee27' and word == 'building':
                # Her L has just four frames between the second P of
                # “people” and this B. Both holds must survive the swell.
                i = round(30 * line['t0'] + 125.0)
                gap = tracks[key, who]
                if (max(gap[f][0] for f in range(i-1, i+2)) < 2.6 or
                        any(gap[f][1] < .85 for f in (i-3, i-2, i+3, i+4))):
                    errors.append(f'{key} {who} lost contact or vowel in “people building” near {i}')
            report.append((key, who, word, sound, at, visible))
    with (qa/'labial-releases.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id','role','word','sound','audibleFrame','openFrame'))
        writer.writerows(report)
    check_vowels(qa, timing, tracks, tucks, scenes, errors)
    check_clusters(qa, lines, tracks, tucks, errors)
    check_closures(qa, lines, tracks, tucks, errors)
    check_sibilants(qa, lines, tracks, tucks, incisors, errors)
    check_dentals(qa, lines, tracks, tongues, errors)
    check_frication(qa, lines, tracks, tucks, errors)
    check_rounding(qa, lines, apertures, errors)
    print(f'{len(report)} labial releases compared with the recording. {len(errors)} cues to review.')
    for role in ('JUNE', 'FELIX'):
        delta = [row[-1]-row[-2] for row in report if row[1] == role and row[-1] is not None]
        if delta:
            mean = sum(map(abs, delta)) / len(delta)
            print(f'{role}  {len(delta)} measured releases, mean absolute error {mean:.2f} frames.')
    if errors:
        raise ValueError('\n'.join(errors))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--qa', type=Path, default=Path('out/june-felix/qa'))
    parser.add_argument('--timing', type=Path, default=Path('public/show/timing'))
    opts = parser.parse_args()
    check(opts.qa, opts.timing)
