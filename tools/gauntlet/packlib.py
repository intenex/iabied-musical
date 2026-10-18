"""The gauntlet review pack's image steps (docs/17-pixar-bar.md). Run with the align venv's Python (it has Pillow):
  ~/.venvs/iabied-align/bin/python -I tools/gauntlet/packlib.py strip <frames-dir> <timing.json> <t0> <out.jpg> [tile_w]
      tiles a moment's 12 fps frames (frames.ts output, sorted by time) 6 across, each captioned with the time,
      the speaker, the word being spoken and the expected mouth shape, so a critic can judge lip-sync without sound
  ~/.venvs/iabied-align/bin/python -I tools/gauntlet/packlib.py pairs <pack-dir> <moments.txt> <set> <ref-dir> <key.json> [seed]
      for each moment, a blind pair of ours against a random Pixar reference of its category (strip with strip,
      still with still), labelled X and Y in random order; the key goes to <key.json>, outside the pack
"""
import glob, json, os, random, re, sys
from PIL import Image, ImageDraw, ImageFont

FONT = '/System/Library/Fonts/Menlo.ttc'
COLS = 6
PAIR_Q = 92  # the JPEG quality both sides of a blind pair are re-saved at

# The mouth shape a letter (or digraph) asks for: what a critic should see on that frame.
DIGRAPH = {'th': 'TH (tongue tip)', 'sh': 'CH (lips forward)', 'ch': 'CH (lips forward)', 'wh': 'OO/W (pucker)',
           'oo': 'OO/W (pucker)', 'ph': 'F/V (lip bite)', 'ee': 'EE (wide)', 'ou': 'O (round)', 'ow': 'O (round)'}
LETTER = {**{c: 'M/B/P (closed)' for c in 'mbp'}, **{c: 'F/V (lip bite)' for c in 'fv'},
          'o': 'O (round)', 'u': 'OO/W (pucker)', 'w': 'OO/W (pucker)', 'q': 'OO/W (pucker)',
          'a': 'A (jaw open)', 'e': 'E (mid open)', 'i': 'EE (wide)', 'y': 'EE (wide)',
          'l': 'L (tongue up)', 'r': 'R (lips forward)', **{c: 'S (teeth)' for c in 'szcx'},
          **{c: 'K/T/D (teeth, small)' for c in 'kgndtj'}, 'h': 'H (open, soft)'}


def at(timing, t):
    """(speaker, word, shape) at time t."""
    for line in timing['lines']:
        if line['t0'] - 0.02 <= t <= line['t1'] + 0.02:
            word = ''
            for w in line.get('words', []):
                if w['t0'] <= t < w['t1']:
                    word = w['text']
            ch = line.get('chars') or {}
            text, t0s, t1s = ch.get('text', ''), ch.get('t0', []), ch.get('t1', [])
            shape = 'rest'
            for i, c in enumerate(text):
                if i < len(t0s) and t0s[i] <= t < t1s[i]:
                    lo = c.lower()
                    pair = text[i:i + 2].lower()
                    prev = text[i - 1:i + 1].lower() if i else ''
                    shape = DIGRAPH.get(pair) or DIGRAPH.get(prev) or LETTER.get(lo, 'rest (between words)')
                    break
            return line['speaker'], word, shape
    return '', '', 'rest (no line)'


def strip(frames_dir, timing_path, t0, out, tile_w=480):
    timing = json.load(open(timing_path))
    files = sorted(glob.glob(os.path.join(frames_dir, '*.png')))
    if not files:
        sys.exit(f'no frames in {frames_dir}')
    times = [float(re.search(r'_(\d+\.\d+)\.png$', f).group(1)) for f in files]
    first = Image.open(files[0])
    tw = tile_w
    th = round(first.height * tw / first.width)
    cap = 44
    rows = (len(files) + COLS - 1) // COLS
    sheet = Image.new('RGB', (COLS * tw, rows * (th + cap)), (12, 12, 14))
    font = ImageFont.truetype(FONT, 15)
    small = ImageFont.truetype(FONT, 13)
    d = ImageDraw.Draw(sheet)
    for k, (f, t) in enumerate(zip(files, times)):
        im = Image.open(f).convert('RGB').resize((tw, th), Image.LANCZOS)
        x, y = (k % COLS) * tw, (k // COLS) * (th + cap)
        sheet.paste(im, (x, y))
        spk, word, shape = at(timing, t)
        d.text((x + 6, y + th + 3), f't={t:6.2f}  {spk[:6]} "{word[:18]}"', fill=(235, 235, 235), font=font)
        d.text((x + 6, y + th + 23), f'mouth: {shape}', fill=(150, 210, 255), font=small)
    sheet.save(out, quality=88)


def parse_moments(path, which):
    out = []
    for line in open(path):
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        f = [x.strip() for x in line.split('|')]
        if which in ('all', f[0]):
            out.append(dict(set=f[0], cat=f[1], video=f[2], t0=float(f[3]), dur=float(f[4]), cam=f[5], aspects=f[6], label=f[7]))
    return out


def reencode(src, dst):
    """Both sides of a pair are re-saved at one quality with no metadata, so neither is byte-identical to its
    source: a checksum against ours/ or ref/ can't tell the critic which side is ours."""
    Image.open(src).convert('RGB').save(dst, 'JPEG', quality=PAIR_Q)


def pairs(pack, moments, which, refdir, keypath, seed='0'):
    rnd = random.Random(seed)
    os.makedirs(os.path.join(pack, 'pairs'), exist_ok=True)
    key = {}
    used = {}  # (cat, kind) -> refs already paired: each moment of a category gets a different ref until they run out
    for m in parse_moments(moments, which):
        asp = 'land' if m['aspects'] in ('land', 'both') else 'port'
        for kind, ours in (('strip', f'{m["label"]}_{asp}_strip.jpg'), ('still', f'{m["label"]}_{asp}.jpg')):
            src = os.path.join(pack, 'ours', ours)
            refs = sorted(glob.glob(os.path.join(refdir, m['cat'], '*_strip.jpg' if kind == 'strip' else '*.jpg')))
            if kind == 'still':
                refs = [r for r in refs if not r.endswith('_strip.jpg')]
            if not os.path.exists(src) or not refs:
                continue
            seen = used.setdefault((m['cat'], kind), set())
            fresh = [r for r in refs if r not in seen] or refs
            ref = rnd.choice(fresh)
            seen.add(ref)
            ours_is = rnd.choice('XY')
            base = os.path.join(pack, 'pairs', f'{m["cat"]}_{m["label"]}_{kind}')
            reencode(src, f'{base}_{ours_is}.jpg')
            reencode(ref, f'{base}_{"Y" if ours_is == "X" else "X"}.jpg')
            key[os.path.basename(base)] = {'ours': ours_is, 'ref': os.path.relpath(ref, refdir)}
    json.dump(key, open(keypath, 'w'), indent=1)
    print(f'{len(key)} pairs; key in {keypath}')


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'strip':
        strip(sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5], int(sys.argv[6]) if len(sys.argv) > 6 else 480)
    elif cmd == 'pairs':
        pairs(*sys.argv[2:7], *(sys.argv[7:8] or ['0']))
    else:
        sys.exit(__doc__)
