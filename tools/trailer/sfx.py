"""Generate the trailer's sound-design kit with ElevenLabs (sound effects + score beds).

Usage: python3 tools/trailer/sfx.py [name ...]     (no names = everything missing)
Reads ELEVENLABS_API_KEY from .env.local. Writes out/trailer/sfx/<name>.<ext>; existing files are kept,
so delete one to regenerate it. Prompts live here so the kit can be remade or extended.
"""
import json, os, sys, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/trailer/sfx'

# name: (kind, prompt, seconds)
KIT = {
    'braam_big':    ('sfx', 'Massive cinematic movie trailer braam, huge distorted low brass blast layered with sub bass, long dark reverb tail', 7),
    'braam_short':  ('sfx', 'Short punchy movie trailer braam hit, low brass stab with sub boom, tight decay', 3),
    'impact_a':     ('sfx', 'Deep cinematic trailer impact hit, giant orchestral bass drum and metal slam, huge hall reverb tail', 5),
    'impact_b':     ('sfx', 'Huge trailer boom, massive taiko hit with sub drop, dark reverb tail', 5),
    'impact_tight': ('sfx', 'Tight punchy cinematic hit, low tom and snare slam, short room reverb', 2),
    'riser_4':      ('sfx', 'Rising tension riser for a movie trailer, building strings and white noise sweep, accelerating, ends abruptly at the peak', 4),
    'riser_8':      ('sfx', 'Long cinematic tension riser, swelling orchestra strings, rising pitch and noise, accelerating pulse, ends abruptly at the peak', 8),
    'rev_swell':    ('sfx', 'Reverse cymbal swell sucking into a hard cut, cinematic', 2),
    'whoosh':       ('sfx', 'Fast deep cinematic whoosh pass-by transition, airy', 1.2),
    'sub_drop':     ('sfx', 'Deep clean sub bass drop, cinematic boom, no other sounds', 3),
    'clock_tick':   ('sfx', 'Old mechanical pocket clock ticking steadily in a silent room, close and dry', 10),
    'heartbeat':    ('sfx', 'Slow deep cinematic heartbeat, low thumps, very sparse', 6),
    'glitch':       ('sfx', 'Short digital glitch stutter, computer data corruption, crisp', 1.5),
    'chime':        ('sfx', 'Soft modern smartphone notification chime, single gentle ping', 1),
    'drone':        ('sfx', 'Dark ominous cinematic drone, low strings and deep synth pad, slow tension, no percussion', 20),
    'choir_swell':  ('sfx', 'Ethereal choir swell rising slowly, hopeful and luminous, cinematic', 7),
    'piano_low':    ('sfx', 'A single low grand piano note struck softly with long natural decay in a large room', 6),
    'tape_stop':    ('sfx', 'Tape stop effect, music slowing down to a halt', 1.5),
    'lighter':      ('sfx', 'Theatre house lights hum and a single heavy stage light switching on with a clunk', 3),
    'teletype':     ('sfx', 'An old teletype printer typing a short message, fast rhythmic mechanical key strikes and carriage clatter, close and dry, no bell', 6),
    'glass_shatter': ('sfx', 'A drinking glass of water tipping over and shattering on a wooden table, crisp shards and a small splash, close and clean', 3),
    'glass_burst':  ('sfx', 'A huge glass dome shattering outward, a cinematic glass explosion with tinkling shards and a deep impact, big hall reverb', 4),
    'bed_build':    ('music', 'Epic hybrid movie trailer music, instrumental. D minor, 118 BPM. Starts sparse with a ticking pulse and low pulsing string ostinato, adds taiko drums and booming low brass, steadily builds intensity and density over the whole length, huge final crescendo that stops dead on the last beat. No melody, no vocals, no choir words.', 40),
    'bed_build_b':  ('music', 'Dark cinematic trailer percussion build, instrumental only. D minor, 118 BPM, steady four-on-the-floor heartbeat kick, staccato low strings ostinato, metallic hits and taiko growing louder every 8 bars, brass swells, relentless and urgent, climaxes and cuts to silence at the end. No vocals.', 40),
    'bed_open':     ('music', 'Intimate cinematic opening for a movie trailer, instrumental. D minor, slow and quiet: solo felt piano playing a few sparse low notes, soft ticking clock, warm low drone, lots of space and silence, mysterious and tender. No drums, no vocals.', 24),
}

def key():
    for line in (ROOT / '.env.local').read_text().splitlines():
        if line.startswith('ELEVENLABS_API_KEY='):
            return line.split('=', 1)[1].strip().strip('"')
    sys.exit('no ELEVENLABS_API_KEY in .env.local')

def post(url, body, k):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={'xi-api-key': k, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=300) as r:
        return r.read()

def gen(name, k):
    kind, prompt, secs = KIT[name]
    if list(OUT.glob(name + '.*')):
        print('keep', name); return
    tries = []
    if kind == 'sfx':
        for model in ('eleven_text_to_sound_v3', 'eleven_text_to_sound_v2'):
            for fmt, ext in (('wav_48000', 'wav'), ('mp3_44100_192', 'mp3'), ('mp3_44100_128', 'mp3')):
                tries.append((f'https://api.elevenlabs.io/v1/sound-generation?output_format={fmt}', {'text': prompt, 'duration_seconds': secs, 'prompt_influence': 0.55, 'model_id': model}, ext))
    else:
        for model in ('music_v2_5', 'music_v2', 'music_v1'):
            for fmt, ext in (('wav_48000', 'wav'), ('mp3_44100_192', 'mp3')):
                tries.append((f'https://api.elevenlabs.io/v1/music?output_format={fmt}', {'prompt': prompt, 'music_length_ms': int(secs * 1000), 'model_id': model, 'force_instrumental': True}, ext))
    for url, body, ext in tries:
        try:
            data = post(url, body, k)
            (OUT / f'{name}.{ext}').write_bytes(data)
            print('made', name, body.get('model_id'), url.split('=')[-1], len(data)); return
        except urllib.error.HTTPError as e:
            print('  retry', name, body.get('model_id'), url.split('=')[-1], e.code, e.read()[:160])
    print('FAILED', name)

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    k = key()
    for n in (sys.argv[1:] or KIT):
        gen(n, k)
