"""Check the timing of labial releases against the recording, independently of the rig."""
import argparse
import csv
import json
import math
from pathlib import Path


# Audible releases in the finished dialogue, in 30 fps frames from the
# start of each line. Keep these independent of the animator's phonetic
# clock so a late hold cannot also move its own target. The M and B in
# “numbers” share a single hold. The final E in “some” has no new attack.
RELEASES = (
    ('02', '6620c775b1d574b8', 'Maybe', 'B', 22.0),
    ('02', '2e7c5d329b221924', 'nobody', 'B', 21.2),
    ('05', '3596a953e961d9f9', 'up', 'P', 120.0),
    ('06', 'b4294db7b9a2d04a', 'numbers', 'B', 50.5),
    ('09~speed-limits', '09fcef6c1f7c714b', 'Maybe', 'M', 40.3),
    ('09~speed-limits', '09fcef6c1f7c714b', 'Maybe', 'B', 44.8),
    ('12', '2142f6d05b53bada', 'some', 'M', 22.0),
    ('13', 'b649b2e3545097b3', 'Maybe', 'B', 14.1),
    ('15', '5c6437f29cf51358', 'better', 'B', 195.8),
    ('17', '186a62cf393b73f7', 'tomorrow', 'M', 122.0),
    ('19', 'defea2b499c0ce73', 'about', 'B', 92.1),
)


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


def release(track, sound):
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
                if gap >= 1:
                    hits.append(j)
                    break
    return min(hits, key=lambda t: abs(t-sound), default=None)


def check(qa, timing):
    tracks = {}
    tucks = {}
    with (qa/'speech.csv').open() as src:
        for row in csv.DictReader(src):
            samples = tracks.setdefault((row['id'], row['speaker']), {})
            i = int(row['frame'])
            if i in samples:
                raise ValueError(f'Duplicate speech frame {i}')
            samples[i] = float(row['aperture']), float(row['press'])
            tucks.setdefault((row['id'], row['speaker']), {})[i] = float(row['tuck'])
    scenes = {k for k, _ in tracks}
    errors = []
    report = []
    for key, clip, word, sound, offset in RELEASES:
        if key not in scenes:
            continue
        data = json.loads((timing/f'book-{key}.json').read_bytes())
        for line in data['lines']:
            if line.get('clip') != f'show/voice/{clip}.mp3':
                continue  # A replacement recording needs its own cue.
            who = line['speaker']
            at = round(30 * line['t0'] + offset, 3)
            visible = release(tracks[key, who], at)
            # The lower lip can lead the sound, especially on a fast M.
            # Flag a hold that covers the vowel, or a release much too early.
            if visible is None or not -2 <= visible-at <= 1:
                errors.append(f'{key} {who} {word} ({sound}) sound {at}, lip release {visible}')
            if clip == '2142f6d05b53bada':
                # “Some of our” has an audible vowel before the V.
                i = round(30 * line['t0'] + 22.8)
                gap = tracks[key, who]
                teeth = tucks[key, who]
                if not (gap[i-1][0] >= 1 and gap[i][0] >= 2.5 and
                        teeth[i] < .7 and teeth[i+1] >= .8 and teeth[i+2] >= .8):
                    errors.append(f'{key} {who} missing vowel or V in “of” near {i}')
            if clip == '186a62cf393b73f7':
                # The unstressed syllable in “tomorrow” needs room
                # before the M, but the stronger vowel follows it.
                i = round(30 * line['t0'] + 116.0)
                gap = tracks[key, who]
                if not (3 <= gap[i][0] < gap[i+9][0] and gap[i+1][0] >= 2):
                    errors.append(f'{key} {who} weak first vowel in “tomorrow” near {i}')
            if clip == '3596a953e961d9f9':
                # The vowel peaks 116–117 frames into June’s recording.
                # She starts forming the P just before the sound cuts off.
                # A release alone also passed with four closed frames.
                vowel = round(30 * line['t0'] + 115.6)
                opening = tracks[key, who].get(vowel, (0, 0))[0]
                if not math.isfinite(opening) or opening < 2.5:
                    errors.append(f'{key} {who} {word} vowel covered by P at {vowel}')
            report.append((key, who, word, sound, at, visible))
    with (qa/'labial-releases.csv').open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(('id','role','word','sound','audibleFrame','openFrame'))
        writer.writerows(report)
    check_vowels(qa, timing, tracks, tucks, scenes, errors)
    print(f'{len(report)} labial releases compared with the recording. {len(errors)} cues to review.')
    if errors:
        raise ValueError('\n'.join(errors))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--qa', type=Path, default=Path('out/june-felix/qa'))
    parser.add_argument('--timing', type=Path, default=Path('public/show/timing'))
    opts = parser.parse_args()
    check(opts.qa, opts.timing)
