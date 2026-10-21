/** Explicit, one-call live verification. No retries, fallback, logging of reasoning, or credential output. */
import { loadEnv } from 'vite';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createObservatoryHandler } from './handler.ts';
import type { Fetcher } from './provider.ts';

if (!process.argv.includes('--run-one-paid-call')) {
  console.log('Manual Sonnet streaming smoke: explicitly pass --run-one-paid-call to authorize at most one provider request.');
  process.exit(0);
}
const vars = loadEnv('observatory', process.cwd(), '');
const model = 'claude-sonnet-5-5';
if (!vars.ANTHROPIC_API_KEY?.trim() || vars.OBSERVATORY_ANTHROPIC_MODEL !== model) {
  console.log('Missing expected Sonnet configuration; no provider call made.'); process.exit(1);
}
const output = new URL('../../out/observatory-qa/sonnet-streaming-smoke.json', import.meta.url);
await mkdir(new URL('.', output), { recursive: true });
const metrics: Record<string, unknown> = { timestamp: new Date().toISOString(), requestedModel: model, effort: 'medium',
  requests: 0, retries: 0, fallbacks: 0, maxCompletionTokens: 4096, deadlineMs: 45000, status: 'reserved' };
try { await writeFile(output, JSON.stringify(metrics, null, 2), { flag: 'wx' }); }
catch { console.log('Smoke output already exists or cannot be reserved; no provider call made.'); process.exit(1); }
const persist = () => writeFile(output, JSON.stringify(metrics, null, 2));
let attempts = 0;
const fetcher: Fetcher = async (url, init) => {
  const body = JSON.parse(String(init?.body));
  if (attempts || String(url) !== 'https://api.anthropic.com/v1/messages' || body.model !== model || body.stream !== true
    || body.max_tokens !== 4096 || body.output_config?.effort !== 'medium') throw new Error('smoke_guard');
  attempts++; metrics.requests = attempts; metrics.status = 'dispatched'; await persist();
  const upstream = await fetch(url, init);
  metrics.upstreamStatus = upstream.status;
  let pending = '';
  const decoder = new TextDecoder();
  const bodyStream = upstream.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(chunk, controller) {
    // Inspect only the message_start model field, forwarding the original bytes unchanged.
    if (!metrics.returnedModel) {
      pending += decoder.decode(chunk, { stream: true });
      let newline: number;
      while ((newline = pending.indexOf('\n')) !== -1) {
        const line = pending.slice(0, newline).replace(/\r$/, ''); pending = pending.slice(newline + 1);
        if (line.startsWith('data: ')) {
          try {
            const value = JSON.parse(line.slice(6));
            if (value.type === 'message_start' && typeof value.message?.model === 'string') metrics.returnedModel = value.message.model.slice(0, 200);
          } catch { /* The real bounded provider parser handles malformed frames. */ }
        }
      }
      if (pending.length > 32768) pending = '';
    }
    controller.enqueue(chunk);
  } }));
  return new Response(bodyStream, { status: upstream.status, headers: upstream.headers });
};
const token = randomBytes(32).toString('hex');
const localEnv = { OBSERVATORY_AI_ENABLED: '1', OBSERVATORY_ACCESS_TOKEN: token, ANTHROPIC_API_KEY: vars.ANTHROPIC_API_KEY,
  OBSERVATORY_ANTHROPIC_MODEL: model, OBSERVATORY_ANTHROPIC_EFFORT: 'medium' };
const server = createServer(createObservatoryHandler({ env: () => localEnv, fetcher }));
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const started = performance.now();
let text = '';
try {
  const result = await fetch(origin, { method: 'POST', headers: { origin, authorization: `Bearer ${token}`,
    'content-type': 'application/json', accept: 'application/x-ndjson' }, body: JSON.stringify({ mode: 'explain', claimId: 'generalization',
    messages: [{ role: 'user', content: 'In about 80 words, explain why becoming more intelligent does not automatically make an AI kinder. Give one simple example and acknowledge the limits of this claim.' }] }) });
  if (!result.ok || !result.body) throw new Error('local_http_error');
  const reader = result.body.getReader(); const decoder = new TextDecoder(); let pending = ''; let done = false;
  while (true) {
    const chunk = await reader.read(); if (chunk.done) break;
    pending += decoder.decode(chunk.value, { stream: true });
    let newline: number;
    while ((newline = pending.indexOf('\n')) !== -1) {
      const value = JSON.parse(pending.slice(0, newline)); pending = pending.slice(newline + 1);
      const elapsed = Math.round(performance.now() - started);
      if (value.type === 'status') metrics.connectionMs ??= elapsed;
      if (value.type === 'delta') { metrics.firstTextMs ??= elapsed; text += value.text; }
      if (value.type === 'error') { metrics.errorCode = String(value.code).slice(0, 80); throw new Error('safe_provider_error'); }
      if (value.type === 'done') { done = true; metrics.completionMs = elapsed; }
    }
  }
  reader.releaseLock();
  if (!done || !text.trim()) throw new Error('incomplete_smoke');
  metrics.visibleWords = text.trim().split(/\s+/).length;
  metrics.visibleCharacters = text.length;
  metrics.incremental = Number(metrics.firstTextMs) < Number(metrics.completionMs);
  metrics.modelConfirmed = typeof metrics.returnedModel === 'string' && String(metrics.returnedModel).startsWith(model);
  metrics.visibleText = text; metrics.status = 'success';
} catch { metrics.status = 'failure'; metrics.errorCode ??= 'smoke_failed'; }
finally {
  server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
  await persist();
}
console.log(JSON.stringify(metrics, null, 2));
if (metrics.status !== 'success') process.exitCode = 1;
