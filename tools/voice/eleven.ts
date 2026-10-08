/**
 * ElevenLabs client for the voice tool: the key, credits, models, voices and
 * text-to-speech with character timestamps.
 *
 * The key is ELEVENLABS_API_KEY, from the environment or .env.local (gitignored).
 * It is only ever put in the `xi-api-key` request header: never print, log or
 * write it anywhere.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ROOT = join(import.meta.dirname, '..', '..');
const API = 'https://api.elevenlabs.io';

let cachedKey: string | null | undefined;

/** the API key, or undefined when none is set up (the tool then voices in scratch mode) */
export function apiKey(): string | undefined {
  if (cachedKey !== undefined) return cachedKey ?? undefined;
  let key = process.env.ELEVENLABS_API_KEY?.trim();
  for (const f of ['.env.local', '.env']) {
    if (key) break;
    const p = join(ROOT, f);
    if (!existsSync(p)) continue;
    for (const raw of readFileSync(p, 'utf8').split('\n')) {
      const m = /^\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*(.*?)\s*$/.exec(raw);
      if (m) key = m[1].replace(/^(['"])(.*)\1$/, '$2').trim();
    }
  }
  cachedKey = key || null;
  return key || undefined;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
    path: string,
  ) {
    super(`ElevenLabs ${path}: HTTP ${status}: ${body.slice(0, 400)}`);
  }
}

async function request(path: string, init: { method?: string; body?: unknown; accept?: string } = {}) {
  const key = apiKey();
  if (!key) throw new Error('no ELEVENLABS_API_KEY (set it in .env.local); use --scratch for the free macOS voices');
  const res = await fetch(API + path, {
    method: init.method ?? 'GET',
    headers: { 'xi-api-key': key, ...(init.body ? { 'content-type': 'application/json' } : {}), accept: init.accept ?? 'application/json' },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) throw new ApiError(res.status, (await res.text()).split(key).join('<key>'), path.split('?')[0]);
  return res;
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  return JSON.parse(await (await request(path, init)).text()) as T;
}

// ---------------------------------------------------------------- account

export interface Subscription {
  tier: string;
  character_count: number;
  character_limit: number;
  next_character_count_reset_unix?: number;
  status?: string;
}

export const subscription = () => call<Subscription>('/v1/user/subscription');

export function remaining(s: Subscription) {
  return s.character_limit - s.character_count;
}

export interface Model {
  model_id: string;
  name: string;
  can_do_text_to_speech?: boolean;
  maximum_text_length_per_request?: number;
  description?: string;
  languages?: { language_id: string }[];
}

export const models = () => call<Model[]>('/v1/models');

export interface Voice {
  voice_id: string;
  name: string;
  category?: string;
  description?: string | null;
  labels?: Record<string, string>;
  preview_url?: string;
}

/** every voice the account can use (its own and the premade ones), optionally filtered by a search string */
export async function voices(search?: string): Promise<Voice[]> {
  const out: Voice[] = [];
  let token: string | undefined;
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ page_size: '100' });
    if (search) q.set('search', search);
    if (token) q.set('next_page_token', token);
    const r = await call<{ voices: Voice[]; has_more?: boolean; next_page_token?: string | null }>(`/v2/voices?${q}`);
    out.push(...r.voices);
    if (!r.has_more || !r.next_page_token) break;
    token = r.next_page_token;
  }
  return out;
}

// ---------------------------------------------------------------- text to speech

export interface VoiceSettings {
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
  speed: number;
}

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export interface TtsRequest {
  voice: string;
  text: string;
  model_id: string;
  voice_settings: VoiceSettings;
  seed: number;
  previous_text?: string;
  next_text?: string;
  apply_text_normalization: 'auto' | 'on' | 'off';
}

export interface TtsResult {
  audio: Buffer;
  alignment: Alignment | null;
  normalized_alignment: Alignment | null;
  /** the model that actually voiced it (the fallback model if the main one refused) */
  model: string;
  /** whether previous/next context went with the request */
  context: boolean;
}

export const OUTPUT_FORMAT = 'mp3_44100_128';

/** the request body exactly as sent (minus the key, which only ever travels in the header) */
export function requestBody(r: TtsRequest) {
  const { voice: _voice, ...body } = r;
  if (!body.previous_text) delete body.previous_text;
  if (!body.next_text) delete body.next_text;
  return body;
}

export function requestPath(voice: string) {
  return `/v1/text-to-speech/${voice}/with-timestamps?output_format=${OUTPUT_FORMAT}`;
}

/**
 * One line of speech with character timestamps. Falls back to `fallbackModel`
 * when the model is refused, and retries without previous/next context when
 * the model refuses those. (Rejected requests cost no credits.)
 */
export async function tts(r: TtsRequest, fallbackModel?: string): Promise<TtsResult> {
  const attempt = async (req: TtsRequest) => {
    const res = await call<{ audio_base64: string; alignment: Alignment | null; normalized_alignment: Alignment | null }>(
      requestPath(req.voice),
      { method: 'POST', body: requestBody(req) },
    );
    return {
      audio: Buffer.from(res.audio_base64, 'base64'),
      alignment: res.alignment,
      normalized_alignment: res.normalized_alignment,
      model: req.model_id,
      context: !!(req.previous_text || req.next_text),
    };
  };
  const refused = (e: unknown, re: RegExp) => e instanceof ApiError && e.status >= 400 && e.status < 500 && re.test(e.body);
  let req = r;
  for (let tries = 0; tries < 3; tries++) {
    try {
      return await attempt(req);
    } catch (e) {
      if ((req.previous_text || req.next_text) && refused(e, /previous_text|next_text|context|stitch/i)) {
        console.warn(`  [voice] ${req.model_id} refused previous/next context; retrying without it`);
        req = { ...req, previous_text: undefined, next_text: undefined };
        continue;
      }
      if (fallbackModel && req.model_id !== fallbackModel && refused(e, /model/i)) {
        console.warn(`  [voice] ${req.model_id} refused (${(e as ApiError).status}); falling back to ${fallbackModel}`);
        req = { ...req, model_id: fallbackModel };
        continue;
      }
      if (e instanceof ApiError && (e.status === 429 || e.status >= 500) && tries < 2) {
        console.warn(`  [voice] HTTP ${e.status}; retrying in ${3 * (tries + 1)} s`);
        await new Promise((ok) => setTimeout(ok, 3000 * (tries + 1)));
        continue;
      }
      throw e;
    }
  }
  throw new Error('unreachable');
}

// ---------------------------------------------------------------- sound effects

export const SFX_MODEL = 'eleven_text_to_sound_v2';

export interface SfxRequest {
  text: string;
  /** 0.5–30 s */
  duration_seconds: number;
  /** 0–1: higher follows the prompt more literally */
  prompt_influence: number;
  /** a seamless loop (room tone) */
  loop: boolean;
  model_id: string;
}

export const sfxPath = () => `/v1/sound-generation?output_format=${OUTPUT_FORMAT}`;

/** ElevenLabs sound generation: the mp3 bytes */
export async function soundGeneration(r: SfxRequest): Promise<Buffer> {
  for (let tries = 0; ; tries++) {
    try {
      const res = await request(sfxPath(), { method: 'POST', body: r, accept: 'audio/mpeg' });
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (e instanceof ApiError && (e.status === 429 || e.status >= 500) && tries < 2) {
        console.warn(`  [sfx] HTTP ${e.status}; retrying in ${3 * (tries + 1)} s`);
        await new Promise((ok) => setTimeout(ok, 3000 * (tries + 1)));
        continue;
      }
      throw e;
    }
  }
}
