import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { EventEmitter, once } from 'node:events';
import { createObservatoryHandler } from './handler.ts';
import { streamGuide, GuideError, MAX_RESPONSE_BYTES, type ProviderConfig, type Fetcher, type GuideStreamEvent } from './provider.ts';
import { readSSE, MAX_SSE_EVENT_BYTES, MAX_SSE_EVENTS, StreamFormatError } from './sse.ts';

const access = 'test-stream-only-access-code-0123456789';
const env = { OBSERVATORY_AI_ENABLED: '1', OBSERVATORY_ACCESS_TOKEN: access,
  ANTHROPIC_API_KEY: 'fake-secret-key', OBSERVATORY_ANTHROPIC_MODEL: 'claude-sonnet-5-5',
  OBSERVATORY_ANTHROPIC_EFFORT: 'medium', OBSERVATORY_OPENAI_EFFORT: 'low', OBSERVATORY_MINIMAX_EFFORT: 'low' };
const input = { mode: 'explain' as const, messages: [{ role: 'user' as const, content: 'Explain goal generalization.' }], claimId: 'generalization' };
const providers: ProviderConfig[] = [
  { name: 'anthropic', model: 'claude-sonnet-5-5', effort: 'medium', key: 'fake-secret-key' },
  { name: 'openai', model: 'gpt-6-luna', effort: 'low', key: 'fake-openai' },
  { name: 'minimax', model: 'MiniMax-M3.1-Flash', effort: 'low', key: 'fake-minimax' },
];
const encoder = new TextEncoder();
const sse = (value: unknown, event?: string) => `${event ? `event: ${event}\n` : ''}data: ${typeof value === 'string' ? value : JSON.stringify(value)}\n\n`;
const aStart = () => sse({ type: 'message_start', message: { content: [], stop_reason: null } }, 'message_start');
const aBlock = (index = 0, type = 'text') => sse({ type: 'content_block_start', index, content_block: { type, text: '' } }, 'content_block_start');
const aText = (text: string, index = 0) => sse({ type: 'content_block_delta', index, delta: { type: 'text_delta', text } }, 'content_block_delta');
const aEnd = (reason = 'end_turn', index = 0) => sse({ type: 'content_block_stop', index }, 'content_block_stop')
  + sse({ type: 'message_delta', delta: { stop_reason: reason } }, 'message_delta') + sse({ type: 'message_stop' }, 'message_stop');
const aOkay = (text = 'A visible answer.') => aStart() + aBlock() + aText(text) + aEnd();
const oText = (content: string, extra = {}) => sse({ choices: [{ index: 0, delta: { content, ...extra }, finish_reason: null }] });
const oEnd = (reason = 'stop') => sse({ choices: [{ index: 0, delta: {}, finish_reason: reason }] }) + sse('[DONE]');
const rawStream = (chunks: Array<string | Uint8Array>, onCancel?: () => void) => new ReadableStream<Uint8Array>({
  pull(controller) {
    const chunk = chunks.shift();
    if (chunk === undefined) controller.close();
    else controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
  }, cancel() { onCancel?.(); },
});
const response = (text: string, split = false) => new Response(rawStream(split ? Array.from(encoder.encode(text), b => Uint8Array.of(b)) : [text]), { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });
const mock = (fn: (url: string, init: RequestInit) => Response | Promise<Response>): Fetcher => (url, init) => Promise.resolve(fn(String(url), init ?? {}));
const collect = async (stream: AsyncIterable<GuideStreamEvent>) => { const result: GuideStreamEvent[] = []; for await (const item of stream) result.push(item); return result; };
const guide = (fetcher: Fetcher, configured = providers, signal = new AbortController().signal) => streamGuide(configured, 'system', input.messages, signal, fetcher);

async function serve(handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>, run: (origin: string) => Promise<void>) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`); }
  finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
}
const request = (origin: string, signal?: AbortSignal) => fetch(`${origin}/api/observatory`, { method: 'POST',
  headers: { origin, 'content-type': 'application/json', accept: 'application/x-ndjson', authorization: `Bearer ${access}` },
  body: JSON.stringify(input), signal,
});
async function* readEvents(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      while (buffer.includes('\n')) {
        const end = buffer.indexOf('\n');
        yield JSON.parse(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
      }
    }
  } finally { reader.releaseLock(); }
}

test('SSE framing handles fragmented UTF-8, CRLF, multiline data, comments and unknown fields', async () => {
  const bytes = encoder.encode(': keepalive\r\nevent: custom\r\nid: ignored\r\ndata: {"text":\r\ndata: "日本語 🪐"}\r\n\r\n');
  const events = [];
  for await (const item of readSSE(rawStream(Array.from(bytes, b => Uint8Array.of(b))), new AbortController().signal, MAX_RESPONSE_BYTES)) events.push(item);
  assert.deepEqual(events, [{ event: 'custom', data: '{"text":\n"日本語 🪐"}' }]);
});

test('Claude and MiniMax stream text only and preserve model, effort, credentials, token and redirect controls', async () => {
  const hidden = aStart() + aBlock(0, 'thinking')
    + sse({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'PRIVATE THOUGHT' } })
    + sse({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'MALFORMED THINKING' } })
    + sse({ type: 'content_block_stop', index: 0 }) + sse({ type: 'future_event', private: 'PRIVATE FUTURE' })
    + aBlock(1) + aText('Hello 日本語 🪐', 1) + aText(' again.', 1) + aEnd('end_turn', 1);
  for (const configured of [providers[0], providers[2]]) {
    const events = await collect(guide(mock((url, init) => {
      const body = JSON.parse(String(init.body));
      assert.equal(body.stream, true); assert.equal(body.max_tokens, 4096);
      assert.equal(body.model, configured.model); assert.deepEqual(body.output_config, { effort: configured.effort });
      assert.equal(body.thinking, undefined); assert.equal(init.redirect, 'error');
      assert.ok(url.endsWith('/v1/messages'));
      if (configured.name === 'minimax') {
        assert.equal(url, 'https://api.minimax.io/anthropic/v1/messages');
        assert.equal((init.headers as Record<string, string>).authorization, 'Bearer fake-minimax');
      }
      return response(hidden.replaceAll('\n', '\r\n'), true);
    }), [configured]));
    assert.deepEqual(events, [
      { type: 'meta', provider: configured.name, model: configured.model, fallbackUsed: false },
      { type: 'delta', text: 'Hello 日本語 🪐' }, { type: 'delta', text: ' again.' }, { type: 'done' },
    ]);
    assert.ok(!JSON.stringify(events).includes('PRIVATE'));
  }
});

test('OpenAI streams only content, ignores reasoning and usage, and requires stop plus DONE', async () => {
  const events = await collect(guide(mock((url, init) => {
    const body = JSON.parse(String(init.body));
    assert.equal(url, 'https://api.openai.com/v1/chat/completions');
    assert.equal(body.stream, true); assert.equal(body.store, false); assert.equal(body.reasoning_effort, 'low');
    assert.equal(body.max_completion_tokens, 4096); assert.equal(body.tools, undefined);
    return response(sse({ choices: [{ index: 0, delta: { role: 'assistant', reasoning_content: 'HIDDEN' }, finish_reason: null }] })
      + oText('Visible') + oText(' answer') + sse({ choices: [], usage: { completion_tokens: 40 } }) + oEnd(), true);
  }), [providers[1]]));
  assert.deepEqual(events.map(e => e.type), ['meta', 'delta', 'delta', 'done']);
  assert.equal(events.filter(e => e.type === 'delta').map(e => e.text).join(''), 'Visible answer');
  assert.ok(!JSON.stringify(events).includes('HIDDEN'));
});

test('financial exhaustion before visible output selects fallback once; thinking never selects a provider', async () => {
  let calls = 0;
  const events = await collect(guide(mock(() => {
    calls++;
    if (calls === 1) return response(aStart() + aBlock(0, 'thinking') + sse({ type: 'error', error: { message: 'Your credit balance is too low' } }, 'error'));
    if (calls === 2) return new Response(JSON.stringify({ error: { code: 'insufficient_quota' } }), { status: 429 });
    return response(aOkay('Fallback answer'));
  })));
  assert.equal(calls, 3);
  assert.deepEqual(events[0], { type: 'meta', provider: 'minimax', model: 'MiniMax-M3.1-Flash', fallbackUsed: true });
  assert.equal(events.filter(e => e.type === 'meta').length, 1);
});

test('authentication, ordinary rate limits, outages and refusals do not fallback', async () => {
  const cases = [
    () => new Response(JSON.stringify({ error: { message: 'fake-secret-key' } }), { status: 401 }),
    () => new Response(JSON.stringify({ error: { type: 'rate_limit_error' } }), { status: 429 }),
    () => new Response(JSON.stringify({ error: { type: 'overloaded_error' } }), { status: 529 }),
    () => response(aStart() + sse({ type: 'error', error: { type: 'overloaded_error' } }, 'error')),
    () => response(aStart() + sse({ type: 'message_delta', delta: { stop_reason: 'refusal' } }) + sse({ type: 'message_stop' })),
  ];
  for (const make of cases) {
    let calls = 0;
    await assert.rejects(() => collect(guide(mock(() => { calls++; return make(); }))), GuideError);
    assert.equal(calls, 1);
  }
});

test('no fallback after a text delta, even if a later event reports financial exhaustion', async () => {
  const events: GuideStreamEvent[] = [];
  let calls = 0;
  await assert.rejects(async () => {
    for await (const item of guide(mock(() => {
      calls++; return response(aStart() + aBlock() + aText('Partial') + sse({ type: 'error', error: { message: 'Your credit balance is too low' } }, 'error'));
    }))) events.push(item);
  }, (error: unknown) => error instanceof GuideError && error.code === 'credits_exhausted');
  assert.equal(calls, 1); assert.deepEqual(events.map(e => e.type), ['meta', 'delta']);
});

test('truncation, malformed events and missing completion signals never produce done or fallback', async () => {
  for (const item of [
    { provider: providers[0], stream: aStart() + aBlock() + aText('Partial') },
    { provider: providers[0], stream: aStart() + aBlock() + aText('Partial') + aEnd('max_tokens') },
    { provider: providers[0], stream: aStart() + aBlock() + aText('Partial') + 'data: {broken}\n\n' },
    { provider: providers[0], stream: aStart() + aBlock() + aText('Partial') + 'data: {"type":"message_stop"}\n' },
    { provider: providers[1], stream: oText('Partial') + oEnd('length') },
    { provider: providers[1], stream: oText('Partial') + sse('[DONE]') },
    { provider: providers[1], stream: oText('Partial') + sse({ choices: [{ delta: {}, finish_reason: 'stop' }] }) },
  ]) {
    let calls = 0;
    const events: GuideStreamEvent[] = [];
    await assert.rejects(async () => {
      for await (const event of guide(mock(() => { calls++; return response(item.stream); }), [item.provider, ...providers])) events.push(event);
    }, GuideError);
    assert.equal(calls, 1); assert.ok(events.some(e => e.type === 'delta')); assert.ok(!events.some(e => e.type === 'done'));
  }
});

test('upstream framing, byte, event and visible text bounds fail closed and cancel the source', async () => {
  for (const chunks of [
    ['data: ' + 'x'.repeat(MAX_SSE_EVENT_BYTES + 1)],
    Array(MAX_SSE_EVENTS + 1).fill(':\n\n'),
    Array(10).fill(':'.repeat(14000) + '\n\n'),
    [Uint8Array.of(0xff)],
  ]) {
    let cancelled = false;
    await assert.rejects(async () => {
      for await (const _event of readSSE(rawStream([...chunks], () => { cancelled = true; }), new AbortController().signal, MAX_RESPONSE_BYTES)) { /* consume */ }
    }, (error: unknown) => error instanceof StreamFormatError || error instanceof TypeError);
    assert.equal(cancelled, true);
  }
  await assert.rejects(() => collect(guide(mock(() => response(aOkay('x'.repeat(16001)))))), GuideError);
});

test('cancellation releases a pending SSE read even when the source does not implement fetch abort', async () => {
  let cancel = false;
  const abort = new AbortController();
  const body = new ReadableStream<Uint8Array>({ cancel() { cancel = true; } });
  const pending = collect(guide(mock(() => new Response(body, { headers: { 'content-type': 'text/event-stream' } })), [providers[0]], abort.signal));
  setTimeout(() => abort.abort(), 10);
  await assert.rejects(() => pending, (error: unknown) => error instanceof GuideError && error.code === 'timeout');
  assert.equal(cancel, true);
});

test('real HTTP sends status and first delta before the upstream completes, with authored sources and safe headers', async () => {
  let complete: (() => void) | undefined;
  let upstreamComplete = false;
  await serve(async (req, res) => {
    for await (const _ of req) { /* drain request */ }
    res.setHeader('content-type', 'text/event-stream');
    res.write(aStart() + aBlock() + aText('First visible text'));
    complete = () => { upstreamComplete = true; res.end(aEnd()); };
  }, async upstream => {
    await serve(createObservatoryHandler({ env: () => env, fetcher: (url, init) => fetch(upstream, init) }), async origin => {
      const result = await request(origin);
      assert.equal(result.status, 200);
      assert.match(result.headers.get('content-type') ?? '', /application\/x-ndjson/);
      assert.equal(result.headers.get('cache-control'), 'no-store, no-transform');
      const events = readEvents(result.body!);
      assert.equal((await events.next()).value.type, 'status');
      const meta = (await events.next()).value;
      assert.equal(meta.type, 'meta'); assert.equal(meta.provider, 'anthropic');
      assert.ok(meta.sources.some((source: { id: string }) => source.id === 'C:generalization'));
      assert.deepEqual((await events.next()).value, { type: 'delta', text: 'First visible text' });
      assert.equal(upstreamComplete, false);
      complete!();
      assert.deepEqual((await events.next()).value, { type: 'done' });
      assert.equal((await events.next()).done, true);
    });
  });
});

test('status is flushed immediately while the provider connection is still pending', async () => {
  let connected = false;
  let release: (() => void) | undefined;
  await serve(createObservatoryHandler({ env: () => env, fetcher: mock(() => new Promise(resolve => {
    release = () => { connected = true; resolve(response(aOkay())); };
  })) }), async origin => {
    const result = await request(origin);
    const events = readEvents(result.body!);
    assert.equal((await events.next()).value.type, 'status'); assert.equal(connected, false);
    release!();
    const tail = []; for await (const event of events) tail.push(event);
    assert.equal(tail.at(-1).type, 'done');
  });
});

test('real HTTP marks partial truncated output unfinished and redacts upstream errors', async () => {
  for (const ending of [aEnd('max_tokens'), sse({ type: 'error', error: { message: 'fake-secret-key /Users/private' } }, 'error'), '']) {
    await serve(createObservatoryHandler({ env: () => env, fetcher: mock(() => response(aStart() + aBlock() + aText('Partial answer') + ending)) }), async origin => {
      const result = await request(origin);
      const events = []; for await (const item of readEvents(result.body!)) events.push(item);
      assert.deepEqual(events.map(e => e.type), ['status', 'meta', 'delta', 'error']);
      assert.ok(!JSON.stringify(events).includes('fake-secret-key')); assert.ok(!JSON.stringify(events).includes('/Users/'));
    });
  }
});

test('disconnect after a delta aborts the upstream stream and frees the concurrency slot', async () => {
  let aborted = 0;
  await serve(createObservatoryHandler({ env: () => env, fetcher: mock((_url, init) => {
    init.signal?.addEventListener('abort', () => { aborted++; }, { once: true });
    return new Response(new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(encoder.encode(aStart() + aBlock() + aText('Partial'))); } }),
      { headers: { 'content-type': 'text/event-stream' } });
  }) }), async origin => {
    const controller = new AbortController();
    const result = await request(origin, controller.signal);
    const events = readEvents(result.body!);
    for (let i = 0; i < 3; i++) await events.next();
    controller.abort();
    await assert.rejects(() => events.next());
    for (let i = 0; i < 40 && !aborted; i++) await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal(aborted, 1);
    await new Promise(resolve => setTimeout(resolve, 5));
    const one = new AbortController(); const two = new AbortController();
    const nextOne = await request(origin, one.signal);
    const nextTwo = await request(origin, two.signal);
    assert.equal(nextOne.status, 200); assert.equal(nextTwo.status, 200);
    one.abort(); two.abort();
  });
});

test('the total deadline ends a stalled partial stream with a safe timeout and no fallback', async () => {
  let calls = 0;
  let aborted = false;
  await serve(createObservatoryHandler({ env: () => env, timeoutMs: 35, fetcher: mock((_url, init) => {
    calls++;
    init.signal?.addEventListener('abort', () => { aborted = true; }, { once: true });
    return new Response(new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(encoder.encode(aStart() + aBlock() + aText('Partial'))); } }),
      { headers: { 'content-type': 'text/event-stream' } });
  }) }), async origin => {
    const result = await request(origin);
    const events = []; for await (const item of readEvents(result.body!)) events.push(item);
    assert.deepEqual(events.map(e => e.type), ['status', 'meta', 'delta', 'error']);
    assert.equal(events.at(-1).code, 'timeout'); assert.equal(calls, 1); assert.equal(aborted, true);
  });
});

test('stream opt-in cannot bypass validation and rejected requests remain non-2xx JSON before paid work', async () => {
  let calls = 0;
  await serve(createObservatoryHandler({ env: () => env, fetcher: mock(() => { calls++; return response(aOkay()); }) }), async origin => {
    for (const item of [
      { body: input, headers: { authorization: 'Bearer wrong' }, status: 401 },
      { body: input, headers: { origin: 'https://other.example' }, status: 403 },
      { body: { ...input, claimId: 'unknown-claim' }, headers: {}, status: 400 },
      { body: ' '.repeat(24577), headers: {}, status: 413 },
    ]) {
      const result = await fetch(origin, { method: 'POST', headers: { origin, 'content-type': 'application/json',
        accept: 'application/x-ndjson', authorization: `Bearer ${access}`, ...item.headers },
      body: typeof item.body === 'string' ? item.body : JSON.stringify(item.body) });
      assert.equal(result.status, item.status); assert.match(result.headers.get('content-type') ?? '', /application\/json/);
      assert.equal(typeof (await result.json()).code, 'string');
    }
    assert.equal(calls, 0);
  });
});

test('handler waits for downstream drain before consuming the next visible delta', async () => {
  let pulls = 0;
  const req = Object.assign(new EventEmitter(), { method: 'POST', headers: { host: 'localhost', origin: 'http://localhost',
    'content-type': 'application/json', accept: 'application/x-ndjson', authorization: `Bearer ${access}` }, socket: {}, body: input }) as unknown as IncomingMessage;
  const output: Array<{ type: string; text?: string }> = [];
  const res = Object.assign(new EventEmitter(), { destroyed: false, writableEnded: false, statusCode: 200,
    setHeader() {}, flushHeaders() {},
    write(raw: string) { const value = JSON.parse(raw); output.push(value); return value.type !== 'delta'; },
    end() { this.writableEnded = true; },
  }) as unknown as ServerResponse;
  const chunks = [aStart() + aBlock(), aText('First'), aText('Second'), aEnd()];
  const done = createObservatoryHandler({ env: () => env, fetcher: mock(() => new Response(new ReadableStream<Uint8Array>({
    pull(controller) { pulls++; const chunk = chunks.shift(); if (chunk) controller.enqueue(encoder.encode(chunk)); else controller.close(); },
  }, { highWaterMark: 0 }), { headers: { 'content-type': 'text/event-stream' } })) })(req, res);
  for (let i = 0; i < 30 && output.filter(e => e.type === 'delta').length < 1; i++) await new Promise(resolve => setTimeout(resolve, 2));
  assert.equal(pulls, 2); assert.equal(output.filter(e => e.type === 'delta').length, 1);
  res.emit('drain');
  for (let i = 0; i < 30 && output.filter(e => e.type === 'delta').length < 2; i++) await new Promise(resolve => setTimeout(resolve, 2));
  assert.equal(pulls, 3);
  res.emit('drain');
  await done;
  assert.equal(output.at(-1)?.type, 'done');
});
