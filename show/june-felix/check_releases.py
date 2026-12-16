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
    ('13', 'b649b2e3545097b3', 'Maybe', 'B', 14.1),
    ('15', '5c6437f29cf51358', 'better', 'B', 195.8),
    ('19', 'defea2b499c0ce73', 'about', 'B', 92.1),
)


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
    with (qa/'speech.csv').open() as src:
        for row in csv.DictReader(src):
            samples = tracks.setdefault((row['id'], row['speaker']), {})
            i = int(row['frame'])
            if i in samples:
                raise ValueError(f'Duplicate speech frame {i}')
            samples[i] = float(row['aperture']), float(row['press'])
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
    print(f'{len(report)} labial releases compared with the recording. {len(errors)} to review.')
    if errors:
        raise ValueError('\n'.join(errors))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--qa', type=Path, default=Path('out/june-felix/qa'))
    parser.add_argument('--timing', type=Path, default=Path('public/show/timing'))
    opts = parser.parse_args()
    check(opts.qa, opts.timing)
