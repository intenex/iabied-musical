"""A second pair of ears for a trailer mix: an audio-capable model reviews out/trailer/<name>-mix.wav
against the edit's timeline (cuts, songs, lyrics) and reports problems with timestamps.
    python3 tools/trailer/listen.py <name> [model]      (OPENAI_API_KEY from .env.local)"""
import base64, json, subprocess, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
name = sys.argv[1] if len(sys.argv) > 1 else 'trailer'
model = sys.argv[2] if len(sys.argv) > 2 else 'gpt-audio-1.5'
key = next(l.split('=', 1)[1].strip().strip('"') for l in (ROOT / '.env.local').read_text().splitlines() if l.startswith('OPENAI_API_KEY='))
mp3 = ROOT / f'out/trailer/{name}-review.mp3'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(ROOT / f'out/trailer/{name}-mix.wav'), '-ac', '2', '-b:a', '160k', str(mp3)], check=True)
tl = json.loads((ROOT / f'out/trailer/{name}-timeline.json').read_text())
cuts = '\n'.join(f"{s['start']:6.2f}s  {s['id']:12s} {s.get('src') or s.get('card') or ''}  {s.get('line') or ''}" for s in tl)
prompt = f"""You are a senior movie-trailer music editor and mixer. This is the audio of a ~2-minute trailer for a stage musical,
cut from 15+ different songs (different keys, tempos and genres) plus trailer sound design (braams, impacts, risers).
Edit decision list (time in the trailer, shot id, source, sung line):
{cuts}

Listen to the whole thing carefully and report, with timestamps:
1. Any word or syllable that is clipped at a cut (starts late or is cut off), any click/pop, any obviously wrong level jump.
2. Transitions that sound jarring in a BAD way (clashing keys/tempos with nothing masking them) versus deliberate hard cuts that work.
3. Whether the overall arc builds: does it feel like a real trailer (cold open, build, climax, title, button)? Where does energy sag?
4. The 5 most valuable concrete fixes (e.g. 'move the cut at 44.6 s 0.2 s later', 'add an impact to mask 52.3 s', 'lower 61 s by 3 dB').
Be specific and terse. Do not praise; find problems."""
body = {'model': model, 'modalities': ['text'], 'messages': [{'role': 'user', 'content': [
    {'type': 'text', 'text': prompt},
    {'type': 'input_audio', 'input_audio': {'data': base64.b64encode(mp3.read_bytes()).decode(), 'format': 'mp3'}}]}]}
req = urllib.request.Request('https://api.openai.com/v1/chat/completions', data=json.dumps(body).encode(),
                             headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'})
try:
    out = json.loads(urllib.request.urlopen(req, timeout=600).read())
    print(out['choices'][0]['message']['content'])
except urllib.error.HTTPError as e:
    print(e.code, e.read()[:800])
