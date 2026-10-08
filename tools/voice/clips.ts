/**
 * Voice clips: the cast, the cache key, the paid ElevenLabs cache
 * (show/voice/<hash>.mp3 + .json, committed: they cost money) and the free
 * scratch voices (macOS `say`, out/voice-scratch/, gitignored).
 *
 * A clip's key is a hash of {model, voice id, settings, tts text} ONLY, so
 * editing one line re-voices that line alone; the neighbouring lines that go
 * along as previous/next context for prosody are deliberately not in the key.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { estimateAlignment } from './align.ts';
import { decode, frameRms, say, silences, SR, toWav } from './audio.ts';
import { ROOT, SFX_MODEL, soundGeneration, tts, type Alignment, type SfxRequest, type TtsRequest, type VoiceSettings } from './eleven.ts';

export const VOICE_DIR = join(ROOT, 'show', 'voice');
export const SCRATCH_DIR = join(ROOT, 'out', 'voice-scratch');

export interface CastMember {
  name: string;
  role: string;
  voice: string;
  voiceName?: string;
  settings: Partial<VoiceSettings>;
  scratch: string;
}

export interface Cast {
  model: string;
  fallbackModel?: string;
  characters: Record<string, CastMember>;
}

export function loadCast(): Cast {
  return JSON.parse(readFileSync(join(ROOT, 'show', 'cast.json'), 'utf8')) as Cast;
}

export function member(cast: Cast, speaker: string): CastMember {
  const c = cast.characters[speaker];
  if (!c) throw new Error(`${speaker} is not in show/cast.json (characters: ${Object.keys(cast.characters).join(', ')})`);
  return c;
}

/** every setting filled in, so the key never changes because a default moved */
export function fullSettings(s: Partial<VoiceSettings>): VoiceSettings {
  return {
    stability: s.stability ?? 0.5,
    similarity_boost: s.similarity_boost ?? 0.75,
    style: s.style ?? 0,
    use_speaker_boost: s.use_speaker_boost ?? true,
    speed: s.speed ?? 1,
  };
}

export interface ClipSpec {
  model: string;
  voice: string;
  settings: VoiceSettings;
  tts: string;
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function clipKey(spec: ClipSpec): string {
  const s = spec.settings;
  return sha(
    JSON.stringify({
      model: spec.model,
      voice: spec.voice,
      settings: [s.stability, s.similarity_boost, s.style, s.use_speaker_boost, s.speed],
      tts: spec.tts,
    }),
  ).slice(0, 16);
}

/** deterministic per clip, so a forced re-voice is as close to the original take as the model allows */
export const seedFor = (key: string) => parseInt(key.slice(0, 8), 16);

export interface ClipMeta {
  key: string;
  /** the model asked for (the key's model) */
  model: string;
  /** the model that voiced it (differs when the fallback model was used) */
  modelUsed: string;
  voice: string;
  voiceName?: string;
  speaker?: string;
  settings: VoiceSettings;
  tts: string;
  seed: number;
  previous_text?: string;
  next_text?: string;
  alignment: Alignment | null;
  normalized_alignment: Alignment | null;
  createdAt: string;
}

/** a voiced clip ready to place: audio path + clip-local character alignment */
export interface Voiced {
  key: string;
  /** absolute path of the audio */
  path: string;
  /** repo-relative path (timing.json `clip`) */
  rel: string;
  /** alignment of the text the voice was given (tts for ElevenLabs, display text for scratch) */
  alignment: Alignment;
  scratch: boolean;
}

export const clipPaths = (key: string) => ({ mp3: join(VOICE_DIR, `${key}.mp3`), json: join(VOICE_DIR, `${key}.json`) });

export function cachedClip(key: string): ClipMeta | undefined {
  const p = clipPaths(key);
  if (!existsSync(p.mp3) || !existsSync(p.json)) return undefined;
  return JSON.parse(readFileSync(p.json, 'utf8')) as ClipMeta;
}

export function voicedFromCache(meta: ClipMeta): Voiced {
  const p = clipPaths(meta.key);
  if (!meta.alignment) throw new Error(`clip ${meta.key} has no alignment (re-voice it with --force)`);
  return { key: meta.key, path: p.mp3, rel: relative(ROOT, p.mp3), alignment: meta.alignment, scratch: false };
}

export interface VoiceJob {
  spec: ClipSpec;
  key: string;
  speaker?: string;
  voiceName?: string;
  previous_text?: string;
  next_text?: string;
  /** a retake's seed (default: derived from the key) */
  seed?: number;
}

export function ttsRequest(job: VoiceJob): TtsRequest {
  return {
    voice: job.spec.voice,
    text: job.spec.tts,
    model_id: job.spec.model,
    voice_settings: job.spec.settings,
    seed: job.seed ?? seedFor(job.key),
    previous_text: job.previous_text || undefined,
    next_text: job.next_text || undefined,
    apply_text_normalization: 'auto',
  };
}

/** call ElevenLabs and write the clip into the cache (or to `to` for auditions) */
export async function voiceJob(job: VoiceJob, fallbackModel?: string, to?: { mp3: string; json: string }): Promise<ClipMeta> {
  const req = ttsRequest(job);
  const res = await tts(req, fallbackModel);
  const meta: ClipMeta = {
    key: job.key,
    model: job.spec.model,
    modelUsed: res.model,
    voice: job.spec.voice,
    voiceName: job.voiceName,
    speaker: job.speaker,
    settings: job.spec.settings,
    tts: job.spec.tts,
    seed: req.seed,
    previous_text: res.context ? req.previous_text : undefined,
    next_text: res.context ? req.next_text : undefined,
    alignment: res.alignment,
    normalized_alignment: res.normalized_alignment,
    createdAt: new Date().toISOString(),
  };
  const p = to ?? clipPaths(job.key);
  mkdirSync(join(p.mp3, '..'), { recursive: true });
  // write both, then move them into place: a clip is never half-written
  writeFileSync(p.mp3 + '.tmp', res.audio);
  writeFileSync(p.json + '.tmp', JSON.stringify(meta, null, 1) + '\n');
  renameSync(p.mp3 + '.tmp', p.mp3);
  renameSync(p.json + '.tmp', p.json);
  return meta;
}

// ---------------------------------------------------------------- scratch (macOS say)

/** `say` speaks ~175 words a minute at rate 1 */
const SAY_WPM = 175;

export function scratchVoice(speaker: string, text: string, scratchName: string, speed = 1): Voiced {
  const key = sha(JSON.stringify({ scratch: scratchName, speed, text })).slice(0, 16);
  const wav = join(SCRATCH_DIR, `${key}.wav`);
  const json = join(SCRATCH_DIR, `${key}.json`);
  if (!existsSync(wav) || !existsSync(json)) {
    const aiff = join(SCRATCH_DIR, `${key}.aiff`);
    say(scratchName, text.replace(/—/g, ', '), aiff, SAY_WPM * speed);
    toWav(aiff, wav);
    // the voiced span(s): everything between silences
    const dur = decode(wav).length / SR;
    const sil = silences(wav, -40, 0.12).map((s) => ({ start: s.start, end: Math.min(dur, s.end) }));
    const voiced: { start: number; end: number }[] = [];
    let t = 0;
    for (const s of sil) {
      if (s.start > t + 0.02) voiced.push({ start: t, end: s.start });
      t = s.end;
    }
    if (dur > t + 0.02) voiced.push({ start: t, end: dur });
    const alignment = estimateAlignment(text, voiced);
    writeFileSync(json, JSON.stringify({ key, speaker, scratch: scratchName, speed, text, voiced, alignment }, null, 1) + '\n');
  }
  const meta = JSON.parse(readFileSync(json, 'utf8')) as { alignment: Alignment };
  return { key, path: wav, rel: relative(ROOT, wav), alignment: meta.alignment, scratch: true };
}

/** RMS of the active frames, dB (for gentle per-clip levelling) */
export function activeLevel(x: Float32Array): number {
  const rms = frameRms(x);
  let peak = 0;
  for (const v of rms) peak = Math.max(peak, v);
  const thr = peak * 0.05;
  let s = 0;
  let n = 0;
  for (const v of rms)
    if (v > thr) {
      s += v * v;
      n++;
    }
  return 20 * Math.log10(Math.sqrt(s / Math.max(1, n)) + 1e-9);
}

// ---------------------------------------------------------------- sound effects (ElevenLabs sound generation)

/** how literally the sound model follows the prompt (0–1; the API's default is 0.3) */
export const SFX_INFLUENCE = 0.5;
/** the room-tone loop generated for a scene's `ambience:` (it loops under the whole scene) */
export const AMBIENCE_SECONDS = 20;
/** the API generates 0.5–30 s; shorter effects are generated at 0.5 s and cut */
const SFX_MIN = 0.5;
const SFX_MAX = 30;

export interface SfxSpec {
  prompt: string;
  /** the length asked for in the script (the clip is cut or padded to it) */
  seconds: number;
  loop: boolean;
}

export interface SfxMeta extends SfxSpec {
  key: string;
  kind: 'sfx';
  model: string;
  prompt_influence: number;
  duration_seconds: number;
  createdAt: string;
}

export interface SfxClip {
  key: string;
  path: string;
  rel: string;
  spec: SfxSpec;
  /** not generated yet (scratch run): silence holds its place */
  placeholder: boolean;
}

/** keyed on the prompt, the length and whether it loops (plus the model and influence, which rarely change) */
export function sfxKey(s: SfxSpec): string {
  return sha(JSON.stringify({ sfx: SFX_MODEL, influence: SFX_INFLUENCE, prompt: s.prompt, seconds: s.seconds, loop: s.loop })).slice(0, 16);
}

export const sfxPaths = (key: string) => ({ mp3: join(VOICE_DIR, `sfx-${key}.mp3`), json: join(VOICE_DIR, `sfx-${key}.json`) });

export function sfxRequest(s: SfxSpec): SfxRequest {
  return {
    text: s.prompt,
    duration_seconds: Math.min(SFX_MAX, Math.max(SFX_MIN, s.seconds)),
    prompt_influence: SFX_INFLUENCE,
    loop: s.loop,
    model_id: SFX_MODEL,
  };
}

/** what ElevenLabs charges for one effect: 40 credits a second when the length is given (an estimate) */
export const sfxCost = (s: SfxSpec) => Math.ceil(40 * Math.min(SFX_MAX, Math.max(SFX_MIN, s.seconds)));

export function cachedSfx(s: SfxSpec): SfxClip | undefined {
  const key = sfxKey(s);
  const p = sfxPaths(key);
  if (!existsSync(p.mp3) || !existsSync(p.json)) return undefined;
  return { key, path: p.mp3, rel: relative(ROOT, p.mp3), spec: s, placeholder: false };
}

export function placeholderSfx(s: SfxSpec): SfxClip {
  const key = sfxKey(s);
  return { key, path: '', rel: '', spec: s, placeholder: true };
}

export async function generateSfx(s: SfxSpec): Promise<SfxClip> {
  const key = sfxKey(s);
  const req = sfxRequest(s);
  const audio = await soundGeneration(req);
  const meta: SfxMeta = { ...s, key, kind: 'sfx', model: req.model_id, prompt_influence: req.prompt_influence, duration_seconds: req.duration_seconds, createdAt: new Date().toISOString() };
  const p = sfxPaths(key);
  mkdirSync(VOICE_DIR, { recursive: true });
  writeFileSync(p.mp3 + '.tmp', audio);
  writeFileSync(p.json + '.tmp', JSON.stringify(meta, null, 1) + '\n');
  renameSync(p.mp3 + '.tmp', p.mp3);
  renameSync(p.json + '.tmp', p.json);
  return { key, path: p.mp3, rel: relative(ROOT, p.mp3), spec: s, placeholder: false };
}
