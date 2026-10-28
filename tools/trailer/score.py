"""Compose the trailer's own score with ElevenLabs Music: a section-by-section plan sized to the story,
in the title song's key and tempo (D minor, 120 BPM), so the real song can take over at the climax.

    python3 tools/trailer/score.py <variant> [<variant> ...]      (variants are defined in SCORES below)

Writes out/trailer/score/<variant>.mp3 (kept: generations aren't reproducible). Then pick one by ear and
analysis (tools/trailer/score_check.py) and name it in edit3.json.
"""
import json, sys, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/trailer/score'
BAR = 2000  # ms: one bar at 120 BPM

GLOBAL = ['cinematic hybrid trailer score', 'D minor', '120 BPM', 'instrumental', 'dark, urgent, emotional, prestige film trailer',
          'clean modern mix, wide stereo, deep low end', 'consistent tempo throughout']
NEG = ['vocals', 'singing', 'lyrics', 'spoken words', 'choir words', 'tempo changes', 'key changes', 'comedy', 'lo-fi', 'EDM drop']

SECTIONS = {
    # name: (bars, local styles)  — the trailer's story beats; narration sits on top, so the mids stay open
    'cold open': (8, ['a slow ticking clock', 'single low felt piano notes', 'deep sub drone', 'intimate, lots of silence and space', 'no drums']),
    'the race': (8, ['low staccato string ostinato enters', 'soft heartbeat kick on every beat', 'tension creeping up', 'minimal, leaves room for a narrator']),
    'the machine': (8, ['cold pulsing analog synth arpeggio joins the strings', 'glassy pads', 'steady build', 'no lead melody, room for a narrator']),
    'the evidence': (12, ['driving taiko and floor toms', 'low brass swells every four bars', 'urgent but controlled', 'midrange kept sparse for a narrator']),
    'the revelation': (6, ['the drums fall away', 'huge sustained string and brass chords', 'awe, vastness, slow', 'wordless choir pad swelling (no words)']),
    'the build': (6, ['relentless accelerating riser', 'the ticking clock returns, faster', 'snare roll and rising strings', 'builds to a peak, then stops dead on the last beat']),
}

SCORES = {
    'a': {'model': 'music_v2_5', 'extra': []},
    'b': {'model': 'music_v2_5', 'extra': ['big hybrid orchestral trailer sound', 'pulsing string ostinatos', 'massive low brass']},
    'c': {'model': 'music_v2_5', 'extra': ['dark synthwave meets orchestra', 'analog synth bass, cinematic strings']},
}


def key():
    for line in (ROOT / '.env.local').read_text().splitlines():
        if line.startswith('ELEVENLABS_API_KEY='):
            return line.split('=', 1)[1].strip().strip('"')
    sys.exit('no ELEVENLABS_API_KEY')


def plan(extra):
    """music_v2+ plans are chunks: each carries the whole style (key and tempo repeated so they hold)."""
    return {'chunks': [{'text': f'[{n.title()}]', 'duration_ms': b * BAR, 'positive_styles': GLOBAL + extra + st,
                        'negative_styles': NEG, 'context_adherence': 'high'} for n, (b, st) in SECTIONS.items()]}


def compose(name):
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f'{name}.mp3'
    if out.exists():
        print('keep', out); return
    cfg = SCORES[name]
    body = {'composition_plan': plan(cfg['extra']), 'model_id': cfg['model']}
    req = urllib.request.Request('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192', data=json.dumps(body).encode(),
                                 headers={'xi-api-key': key(), 'Content-Type': 'application/json'})
    try:
        data = urllib.request.urlopen(req, timeout=600).read()
    except urllib.error.HTTPError as e:
        sys.exit(f'{name}: {e.code} {e.read()[:600]}')
    out.write_bytes(data)
    (OUT / f'{name}.json').write_text(json.dumps(body, indent=1))
    print('made', out, len(data))


if __name__ == '__main__':
    for n in sys.argv[1:] or SCORES:
        compose(n)
