/**
 * Voice Design: make a new voice for a character from a description
 * (ElevenLabs text-to-voice), then save the one you like to the account's
 * voice library and put its id in show/cast.json.
 *
 *   npx tsx tools/voice/design.ts preview ADA --desc "…" [--text "…"] [--seed 7] [--model eleven_ttv_v3]
 *       → out/voice-design/ADA/<n>.mp3 (+ previews.json with each preview's generated id)
 *   npx tsx tools/voice/design.ts save ADA <generated_voice_id> [--name "IABIED · Ada"]
 *       → creates the voice in the library and sets cast.json's ADA.voice to its id
 *
 * Uses the same key as voice.ts (ELEVENLABS_API_KEY, .env.local); never prints it.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { apiKey, ROOT } from './eleven.ts';

const API = 'https://api.elevenlabs.io';
const CAST = join(ROOT, 'show', 'cast.json');

async function post<T>(path: string, body: unknown): Promise<T> {
  const key = apiKey();
  if (!key) throw new Error('no ELEVENLABS_API_KEY in .env.local');
  const res = await fetch(API + path, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`ElevenLabs ${path}: HTTP ${res.status}: ${text.split(key).join('<key>').slice(0, 500)}`);
  return JSON.parse(text) as T;
}

const args = process.argv.slice(2);
const flag = (k: string) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const [cmd, who] = args;
const cast = JSON.parse(readFileSync(CAST, 'utf8'));

if (cmd === 'preview' && who) {
  const desc = flag('desc');
  if (!desc) throw new Error('--desc "…" is required');
  const text = flag('text');
  const r = await post<{ previews: { audio_base_64: string; generated_voice_id: string; duration_secs: number }[]; text: string }>(
    '/v1/text-to-voice/design?output_format=mp3_44100_128',
    {
      voice_description: desc,
      model_id: flag('model') ?? 'eleven_ttv_v3',
      ...(text ? { text } : { auto_generate_text: true }),
      ...(flag('seed') ? { seed: Number(flag('seed')) } : {}),
    },
  );
  const dir = join(ROOT, 'out', 'voice-design', who);
  mkdirSync(dir, { recursive: true });
  r.previews.forEach((p, k) => writeFileSync(join(dir, `${k + 1}.mp3`), Buffer.from(p.audio_base_64, 'base64')));
  writeFileSync(join(dir, 'previews.json'), JSON.stringify({ desc, text: r.text, previews: r.previews.map((p, k) => ({ file: `${k + 1}.mp3`, id: p.generated_voice_id, secs: p.duration_secs })) }, null, 2));
  for (const [k, p] of r.previews.entries()) console.log(`${join('out/voice-design', who, `${k + 1}.mp3`)}  ${p.generated_voice_id}  ${p.duration_secs.toFixed(1)} s`);
} else if (cmd === 'save' && who && args[2]) {
  const c = cast.characters[who];
  if (!c) throw new Error(`${who} is not in show/cast.json`);
  const r = await post<{ voice_id: string }>('/v1/text-to-voice', {
    voice_name: flag('name') ?? `IABIED · ${c.name}`,
    voice_description: (c.role as string).slice(0, 500),
    generated_voice_id: args[2],
  });
  c.voice = r.voice_id;
  c.voiceName = `${flag('name') ?? `IABIED · ${c.name}`} (designed)`;
  writeFileSync(CAST, JSON.stringify(cast, null, 2) + '\n');
  console.log(`saved ${who} → ${r.voice_id} (show/cast.json updated)`);
} else {
  console.log('usage: design.ts preview <CHAR> --desc "…" [--text "…"] [--seed N] | design.ts save <CHAR> <generated_voice_id> [--name "…"]');
}
