import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { buildGuideContext } from './context.ts';
import { configuredProviders, completeGuide, streamGuide, GuideError, type GuideInput, type Fetcher } from './provider.ts';

export const MAX_BODY_BYTES = 24 * 1024;
export const REQUEST_TIMEOUT_MS = 45000;
export const HOURLY_REQUEST_LIMIT = 20;
export const MAX_CONCURRENT = 2;
type Request = IncomingMessage & { body?: unknown };
type Options = { env?: () => NodeJS.ProcessEnv; fetcher?: Fetcher; now?: () => number; timeoutMs?: number };
type Window = { start: number; count: number };
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function validateInput(value: unknown): GuideInput {
  if (!isRecord(value) || Object.keys(value).some(k => !['messages', 'mode', 'claimId'].includes(k))) throw new GuideError('invalid_request', 400);
  if (!['explain', 'challenge', 'socratic'].includes(String(value.mode))) throw new GuideError('invalid_request', 400);
  if (!Array.isArray(value.messages) || value.messages.length < 1 || value.messages.length > 8) throw new GuideError('invalid_request', 400);
  const messages = value.messages.map(m => {
    if (!isRecord(m) || Object.keys(m).some(k => !['role', 'content'].includes(k))
      || !['user', 'assistant'].includes(String(m.role)) || typeof m.content !== 'string'
      || !m.content.trim() || m.content.length > 2000) throw new GuideError('invalid_request', 400);
    return { role: m.role as 'user' | 'assistant', content: m.content };
  });
  if (messages[0].role !== 'user' || messages.at(-1)?.role !== 'user') throw new GuideError('invalid_request', 400);
  if (value.claimId !== undefined && (typeof value.claimId !== 'string' || !/^[a-z][a-z0-9-]{0,79}$/.test(value.claimId))) throw new GuideError('invalid_request', 400);
  // Unknown claim IDs must not silently retrieve unrelated material.
  if (value.claimId !== undefined && !knownClaims.has(value.claimId as string)) throw new GuideError('invalid_claim', 400);
  return { messages, mode: value.mode as GuideInput['mode'], ...(value.claimId ? { claimId: value.claimId as string } : {}) };
}

import { ARGUMENT_CLAIMS } from '../../src/observatory/content.ts';
const knownClaims = new Set(ARGUMENT_CLAIMS.map(c => c.id));

function send(res: ServerResponse, status: number, body: unknown) {
  if (res.destroyed || res.writableEnded) return;
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(JSON.stringify(body));
}

/** Await drain so a slow browser cannot make the server accumulate the provider stream. */
async function writeEvent(res: ServerResponse, event: unknown, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  if (res.destroyed || res.writableEnded) throw new GuideError('timeout', 504);
  if (res.write(`${JSON.stringify(event)}\n`)) return;
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      res.off('drain', drain); res.off('close', fail); res.off('error', fail);
      signal.removeEventListener('abort', fail);
    };
    const drain = () => { cleanup(); resolve(); };
    const fail = () => { cleanup(); reject(new GuideError('timeout', 504)); };
    res.once('drain', drain); res.once('close', fail); res.once('error', fail);
    signal.addEventListener('abort', fail, { once: true });
    if (signal.aborted || res.destroyed) fail();
  });
}

function wantsStream(req: Request): boolean {
  return String(req.headers.accept ?? '').split(',').some(part => {
    const [type, ...parameters] = part.trim().toLowerCase().split(';');
    return type.trim() === 'application/x-ndjson' && !parameters.some(p => /^\s*q\s*=\s*0(?:\.0*)?\s*$/.test(p));
  });
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || req.headers['sec-fetch-site'] === 'cross-site') return false;
  try {
    const url = new URL(origin);
    // Use the actual Host, never a caller-controlled forwarded-host header.
    const secure = Boolean((req.socket as typeof req.socket & { encrypted?: boolean }).encrypted);
    const protocol = req.headers['x-forwarded-proto'] === 'https' || secure ? 'https:' : 'http:';
    return url.origin === origin && url.protocol === protocol && url.host === req.headers.host;
  } catch { return false; }
}

function authenticated(req: Request, token: string): boolean {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ') || header.length > 512) return false;
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(header.slice(7)), hash(token));
}

async function readBody(req: Request, signal: AbortSignal): Promise<unknown> {
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) throw new GuideError('body_too_large', 413);
    try { return typeof raw === 'string' ? JSON.parse(raw) as unknown : JSON.parse(raw.toString('utf8')) as unknown; }
    catch { throw new GuideError('invalid_json', 400); }
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    const cleanup = () => {
      req.off('data', data); req.off('end', end); req.off('error', fail); req.off('aborted', aborted);
      signal.removeEventListener('abort', aborted);
    };
    const fail = () => { cleanup(); reject(new GuideError('invalid_request', 400)); };
    const aborted = () => { cleanup(); reject(new GuideError('timeout', 504)); };
    const data = (chunk: Buffer | string) => {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > MAX_BODY_BYTES) { cleanup(); req.resume(); reject(new GuideError('body_too_large', 413)); }
      else chunks.push(bytes);
    };
    const end = () => {
      cleanup();
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown); }
      catch { reject(new GuideError('invalid_json', 400)); }
    };
    if (signal.aborted) { aborted(); return; }
    req.on('data', data); req.on('end', end); req.on('error', fail); req.on('aborted', aborted);
    signal.addEventListener('abort', aborted, { once: true });
  });
}

const messages: Record<string, string> = {
  invalid_request: 'Please send a valid question and conversation.', invalid_claim: 'Choose a topic from the argument map.',
  invalid_json: 'The request could not be read.', body_too_large: 'The conversation is too long. Start a shorter exchange.',
  timeout: 'The guide took too long. Please try again later.', credits_exhausted: 'The configured providers have no remaining credits or quota.',
  provider_rate_limit: 'The provider is temporarily rate limited. Please wait before trying again.',
  provider_empty: 'The provider returned no answer. Please try again later.',
  provider_incomplete: 'The answer reached its limit before it finished. Try a narrower question.',
  provider_refused: 'The provider could not answer this question. Try a different question.',
};

/** A manual private preview, with process-local guards; not a public multi-instance budget service. */
export function createObservatoryHandler(options: Options = {}) {
  const env = options.env ?? (() => process.env);
  const now = options.now ?? Date.now;
  let active = 0;
  const windows = new Map<string, Window>();
  return async function handle(req: Request, res: ServerResponse): Promise<void> {
    if (!['GET', 'POST'].includes(req.method ?? '')) {
      res.setHeader('allow', 'GET, POST'); send(res, 405, { error: 'Use GET or POST.', code: 'method_not_allowed' }); return;
    }
    const vars = env();
    const providers = configuredProviders(vars);
    const token = vars.OBSERVATORY_ACCESS_TOKEN?.trim() ?? '';
    const enabled = vars.OBSERVATORY_AI_ENABLED === '1' && token.length >= 24 && token.length <= 256 && providers.length > 0;
    if (req.method === 'GET') {
      send(res, 200, { enabled, availableProviders: enabled ? providers.map(p => p.name) : [], requiresAccessCode: true }); return;
    }
    if (!enabled) { send(res, 503, { error: 'The private AI guide is not enabled.', code: 'disabled' }); return; }
    if (!sameOrigin(req)) { send(res, 403, { error: 'Open the guide on this site before sending a question.', code: 'origin_required' }); return; }
    if (!authenticated(req, token)) { send(res, 401, { error: 'Enter the private access code.', code: 'unauthorized' }); return; }
    if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] ?? ''))) {
      send(res, 400, { error: 'Send a JSON request.', code: 'invalid_request' }); return;
    }
    const declared = req.headers['content-length'];
    if (declared !== undefined && (!/^\d+$/.test(String(declared)) || Number(declared) > MAX_BODY_BYTES)) {
      send(res, 413, { error: messages.body_too_large, code: 'body_too_large' }); return;
    }
    if (active >= MAX_CONCURRENT) { send(res, 429, { error: 'The guide is busy. Please wait for an answer to finish.', code: 'busy' }); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(options.timeoutMs ?? REQUEST_TIMEOUT_MS, REQUEST_TIMEOUT_MS));
    const disconnect = () => { if (!res.writableEnded) controller.abort(); };
    req.once('aborted', disconnect); res.once('close', disconnect);
    active++;
    let streaming = false;
    try {
      const input = validateInput(await readBody(req, controller.signal));
      controller.signal.throwIfAborted();
      // Hashes only: no access codes, conversations, IP addresses, or provider errors are logged/stored.
      const key = createHash('sha256').update(token).digest('hex');
      const time = now();
      for (const [id, window] of windows) if (time - window.start >= 3600000) windows.delete(id);
      const window = windows.get(key) ?? { start: time, count: 0 };
      if (window.count >= HOURLY_REQUEST_LIMIT) {
        res.setHeader('retry-after', String(Math.max(1, Math.ceil((window.start + 3600000 - time) / 1000))));
        send(res, 429, { error: 'This private guide has reached its hourly question limit.', code: 'hourly_limit' }); return;
      }
      window.count++; windows.set(key, window); // Attempts count even if the provider fails.
      const context = buildGuideContext(input);
      if (wantsStream(req)) {
        res.statusCode = 200;
        res.setHeader('content-type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('cache-control', 'no-store, no-transform');
        res.setHeader('x-content-type-options', 'nosniff');
        res.setHeader('x-accel-buffering', 'no');
        res.flushHeaders();
        streaming = true;
        await writeEvent(res, { type: 'status', message: 'Connecting to the guide…' }, controller.signal);
        for await (const event of streamGuide(providers, context.system, input.messages, controller.signal, options.fetcher)) {
          await writeEvent(res, event.type === 'meta' ? { ...event, sources: context.sources } : event, controller.signal);
        }
        res.end();
      } else {
        const result = await completeGuide(providers, context.system, input.messages, controller.signal, options.fetcher);
        controller.signal.throwIfAborted();
        send(res, 200, { ...result, sources: context.sources });
      }
    } catch (error) {
      const safe = controller.signal.aborted ? new GuideError('timeout', 504)
        : error instanceof GuideError ? error : new GuideError('provider_unavailable');
      const body = { error: messages[safe.code] ?? 'The guide is unavailable. Please try again later.', code: safe.code };
      if (streaming) {
        if (!res.destroyed && !res.writableEnded) res.end(`${JSON.stringify({ type: 'error', ...body })}\n`);
      } else send(res, safe.status, body);
    } finally {
      clearTimeout(timer); req.off('aborted', disconnect); res.off('close', disconnect); active--;
    }
  };
}

export const handleObservatory = createObservatoryHandler();
