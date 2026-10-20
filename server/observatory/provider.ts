import { readSSE } from './sse.ts';

export type ProviderName = 'anthropic' | 'openai' | 'minimax';
export type ProviderConfig = { name: ProviderName; model: string; key: string; effort?: 'low' | 'medium' };
export type GuideMessage = { role: 'user' | 'assistant'; content: string };
export type GuideMode = 'explain' | 'challenge' | 'socratic';
export type GuideInput = { messages: GuideMessage[]; mode: GuideMode; claimId?: string };
export type Fetcher = typeof fetch;
// One bounded allowance for reasoning/thinking plus the visible answer.
export const MAX_OUTPUT_TOKENS = 4096;
export const MAX_RESPONSE_BYTES = 128 * 1024;

export class GuideError extends Error {
  constructor(public code: string, public status = 503) { super(code); }
}

export function configuredProviders(env: NodeJS.ProcessEnv): ProviderConfig[] {
  const fallbackOrder = env.OBSERVATORY_FALLBACK_ORDER ?? 'openai,minimax';
  const effort = env.OBSERVATORY_REASONING_EFFORT ?? 'medium';
  // An explicitly invalid setting disables the entire paid path, including Claude.
  if (fallbackOrder !== 'openai,minimax' && fallbackOrder !== 'minimax,openai') return [];
  if (effort !== 'low' && effort !== 'medium') return [];
  const providerEfforts: Record<ProviderName, 'low' | 'medium'> = { anthropic: effort, openai: effort, minimax: effort };
  for (const name of ['anthropic', 'openai', 'minimax'] as const) {
    const override = env[`OBSERVATORY_${name.toUpperCase()}_EFFORT`];
    if (override === undefined) continue;
    if (override !== 'low' && override !== 'medium') return [];
    providerEfforts[name] = override;
  }
  const order = ['anthropic', ...fallbackOrder.split(',')];
  const configs: Array<[ProviderName, string, string]> = [
    ['anthropic', 'ANTHROPIC_API_KEY', 'OBSERVATORY_ANTHROPIC_MODEL'],
    ['openai', 'OPENAI_API_KEY', 'OBSERVATORY_OPENAI_MODEL'],
    ['minimax', 'MINIMAX_API_KEY', 'OBSERVATORY_MINIMAX_MODEL'],
  ];
  return configs.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).flatMap(([name, keyVar, modelVar]) => {
    const key = env[keyVar]?.trim();
    const model = env[modelVar]?.trim();
    return key && model && model.length <= 200 && !/[\r\n]/.test(key + model)
      ? [{ name, key, model, effort: providerEfforts[name] }] : [];
  });
}

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};

/** Only provider-defined financial/quota exhaustion can advance the paid chain. */
export function exhausted(provider: ProviderName, status: number, payload: unknown): boolean {
  const data = record(payload);
  const error = record(data.error);
  const code = String(error.code ?? '');
  const type = String(error.type ?? '');
  const message = typeof error.message === 'string' ? error.message : '';
  if (provider === 'openai') {
    if (status !== 429) return false;
    return ['insufficient_quota', 'credit_balance_exhausted', 'organization_spend_limit_exceeded',
      'project_spend_limit_exceeded', 'organization_usage_limit_exceeded'].includes(code)
      || (!code && type === 'insufficient_quota');
  }
  if (provider === 'anthropic') {
    if (![400, 402, 429].includes(status)) return false;
    const details = record(error.details);
    if (details.error_code === 'enforced_spend_limit_reached') return true;
    return /^(?:Your credit balance is too low|You have reached your specified (?:workspace )?API usage limits)/i.test(message);
  }
  if (![200, 400, 402, 429, 500].includes(status)) return false;
  const base = record(data.base_resp);
  const numeric = Number(error.code ?? base.status_code);
  // 2056 is a quota window, while 1002/1039 are traffic/token rate limits.
  return numeric === 1008 || numeric === 2056
    || /\((1008|2056)\)\s*$/.test(message);
}

async function readResponse(response: Response, signal: AbortSignal): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new GuideError('provider_response');
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  const abort = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES) throw new GuideError('provider_response');
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    if (signal.aborted) throw new GuideError('timeout', 504);
    if (error instanceof GuideError) throw error;
    throw new GuideError('provider_response');
  } finally { signal.removeEventListener('abort', abort); reader.releaseLock(); }
}

function providerRequest(provider: ProviderConfig, system: string, messages: GuideMessage[], stream: boolean) {
  const isOpenAI = provider.name === 'openai';
  const endpoint = isOpenAI ? 'https://api.openai.com/v1/chat/completions'
    : provider.name === 'anthropic' ? 'https://api.anthropic.com/v1/messages'
    : 'https://api.minimax.io/anthropic/v1/messages';
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (stream) headers.accept = 'text/event-stream';
  if (provider.name === 'anthropic') {
    headers['x-api-key'] = provider.key;
    headers['anthropic-version'] = '2023-06-01';
  } else headers.authorization = `Bearer ${provider.key}`;
  const body = isOpenAI
    ? { model: provider.model, messages: [{ role: 'system', content: system }, ...messages], max_completion_tokens: MAX_OUTPUT_TOKENS, stream, store: false,
      ...(provider.model === 'gpt-6-luna' ? { reasoning_effort: provider.effort ?? 'medium' } : {}) }
    : { model: provider.model, system, messages, max_tokens: MAX_OUTPUT_TOKENS, stream,
      ...((provider.name === 'anthropic' && ['claude-sonnet-5-5', 'claude-opus-5-5'].includes(provider.model))
        || (provider.name === 'minimax' && provider.model === 'MiniMax-M3.1-Flash')
        ? { output_config: { effort: provider.effort ?? 'medium' } } : {}) };
  return { endpoint, headers, body: JSON.stringify(body) };
}

export async function completeGuide(
  providers: ProviderConfig[], system: string, messages: GuideMessage[], signal: AbortSignal,
  fetcher: Fetcher = fetch,
): Promise<{ text: string; provider: ProviderName; model: string; fallbackUsed: boolean }> {
  for (let i = 0; i < providers.length; i++) {
    signal.throwIfAborted();
    const provider = providers[i];
    const isOpenAI = provider.name === 'openai';
    const request = providerRequest(provider, system, messages, false);
    let response: Response;
    try {
      response = await fetcher(request.endpoint, { method: 'POST', headers: request.headers, body: request.body, signal, redirect: 'error' });
    } catch {
      throw new GuideError(signal.aborted ? 'timeout' : 'provider_unavailable', signal.aborted ? 504 : 503);
    }
    const payload = await readResponse(response, signal);
    const data = record(payload);
    const baseError = Number(record(data.base_resp).status_code ?? 0);
    if (!response.ok || data.error || baseError !== 0) {
      if (exhausted(provider.name, response.status, payload)) {
        if (i < providers.length - 1) continue;
        throw new GuideError('credits_exhausted');
      }
      throw new GuideError(response.status === 429 ? 'provider_rate_limit' : 'provider_unavailable');
    }
    let text = '';
    if (isOpenAI) {
      const first = Array.isArray(data.choices) ? record(data.choices[0]) : {};
      // Never show a partial answer as if it completed, or silently pay to continue it.
      if (first.finish_reason === 'length' || first.finish_reason === 'tool_calls'
        || first.finish_reason === 'function_call' || first.finish_reason === 'content_filter') {
        throw new GuideError('provider_incomplete', 502);
      }
      if (first.finish_reason !== 'stop') throw new GuideError('provider_response');
      text = typeof record(first.message).content === 'string' ? String(record(first.message).content) : '';
    } else if (Array.isArray(data.content)) {
      if (['max_tokens', 'model_context_window_exceeded', 'pause_turn', 'tool_use'].includes(String(data.stop_reason))) {
        throw new GuideError('provider_incomplete', 502);
      }
      if (!['end_turn', 'stop_sequence', 'refusal'].includes(String(data.stop_reason))) throw new GuideError('provider_response');
      text = data.content.flatMap(block => {
        const value = record(block);
        return value.type === 'text' && typeof value.text === 'string' ? [value.text] : [];
      }).join('\n');
    }
    // A refusal, empty output, or token-limited reasoning is never a fallback trigger.
    if (!text.trim()) throw new GuideError('provider_empty');
    if (text.length > 16000) throw new GuideError('provider_response');
    return { text: text.trim(), provider: provider.name, model: provider.model, fallbackUsed: i > 0 };
  }
  throw new GuideError('not_configured');
}

export type GuideStreamEvent =
  | { type: 'meta'; provider: ProviderName; model: string; fallbackUsed: boolean }
  | { type: 'delta'; text: string }
  | { type: 'done' };

function providerFailure(provider: ProviderName, status: number, payload: unknown): GuideError {
  if (exhausted(provider, status, payload)) return new GuideError('credits_exhausted');
  return new GuideError(status === 429 ? 'provider_rate_limit' : 'provider_unavailable');
}

/** Emits only visible answer text; reasoning, signatures, tool arguments and raw errors stay upstream. */
export async function* streamGuide(
  providers: ProviderConfig[], system: string, messages: GuideMessage[], signal: AbortSignal,
  fetcher: Fetcher = fetch,
): AsyncGenerator<GuideStreamEvent> {
  for (let i = 0; i < providers.length; i++) {
    const provider = providers[i];
    let visible = false;
    let textLength = 0;
    let nonblank = false;
    try {
      signal.throwIfAborted();
      const request = providerRequest(provider, system, messages, true);
      let response: Response;
      try {
        response = await fetcher(request.endpoint, { method: 'POST', headers: request.headers, body: request.body, signal, redirect: 'error' });
      } catch {
        throw new GuideError(signal.aborted ? 'timeout' : 'provider_unavailable', signal.aborted ? 504 : 503);
      }
      if (!response.ok || !/^text\/event-stream(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
        const payload = await readResponse(response, signal);
        const data = record(payload);
        if (!response.ok || data.error || Number(record(data.base_resp).status_code ?? 0) !== 0) {
          throw providerFailure(provider.name, response.status, payload);
        }
        throw new GuideError('provider_response');
      }
      if (!response.body) throw new GuideError('provider_response');
      let finish: string | undefined;
      let terminal = false;
      let started = false;
      const blocks = new Map<number, string>();
      for await (const event of readSSE(response.body, signal, MAX_RESPONSE_BYTES)) {
        signal.throwIfAborted();
        if (provider.name === 'openai' && event.data === '[DONE]') {
          if (finish !== 'stop') throw new GuideError('provider_response');
          terminal = true; break;
        }
        let payload: unknown;
        try { payload = JSON.parse(event.data) as unknown; }
        catch { throw new GuideError('provider_response'); }
        const data = record(payload);
        if (data.error || Number(record(data.base_resp).status_code ?? 0) !== 0 || event.event === 'error' || data.type === 'error') {
          // In-band errors have no HTTP error status; apply the same explicit financial classifier.
          if (exhausted(provider.name, 429, payload)) throw new GuideError('credits_exhausted');
          const type = String(record(data.error).type ?? record(data.error).code ?? '');
          throw new GuideError(['rate_limit_error', 'rate_limit_exceeded'].includes(type) ? 'provider_rate_limit' : 'provider_unavailable');
        }
        let text = '';
        if (provider.name === 'openai') {
          const choices = Array.isArray(data.choices) ? data.choices : [];
          const choice = record(choices.find(value => record(value).index === 0) ?? choices[0]);
          const delta = record(choice.delta);
          if (typeof delta.refusal === 'string' && delta.refusal) throw new GuideError('provider_refused', 502);
          if (choice.finish_reason != null) {
            finish = String(choice.finish_reason);
            if (['length', 'tool_calls', 'function_call', 'content_filter'].includes(finish)) throw new GuideError('provider_incomplete', 502);
            if (finish !== 'stop') throw new GuideError('provider_response');
          }
          text = typeof delta.content === 'string' ? delta.content : '';
        } else {
          if (data.type === 'message_start') {
            if (started) throw new GuideError('provider_response');
            started = true;
          } else if (data.type === 'content_block_start') {
            if (!started || !Number.isInteger(data.index) || blocks.has(Number(data.index))) throw new GuideError('provider_response');
            const block = record(data.content_block);
            blocks.set(Number(data.index), String(block.type));
            if (block.type === 'text' && typeof block.text === 'string') text = block.text;
          } else if (data.type === 'content_block_delta') {
            const delta = record(data.delta);
            if (blocks.get(Number(data.index)) === 'text' && delta.type === 'text_delta' && typeof delta.text === 'string') text = delta.text;
          } else if (data.type === 'content_block_stop') {
            blocks.delete(Number(data.index));
          } else if (data.type === 'message_delta' && record(data.delta).stop_reason != null) {
            finish = String(record(data.delta).stop_reason);
            if (['max_tokens', 'model_context_window_exceeded', 'pause_turn', 'tool_use'].includes(finish)) throw new GuideError('provider_incomplete', 502);
            if (!['end_turn', 'stop_sequence', 'refusal'].includes(finish)) throw new GuideError('provider_response');
          } else if (data.type === 'message_stop') {
            if (!started || !finish || blocks.size) throw new GuideError('provider_response');
            terminal = true; break;
          }
        }
        if (text) {
          textLength += text.length;
          if (textLength > 16000) throw new GuideError('provider_response');
          nonblank ||= Boolean(text.trim());
          if (!visible) {
            visible = true;
            yield { type: 'meta', provider: provider.name, model: provider.model, fallbackUsed: i > 0 };
          }
          yield { type: 'delta', text };
        }
      }
      signal.throwIfAborted();
      if (!terminal) throw new GuideError('provider_incomplete', 502);
      if (!nonblank) throw new GuideError('provider_empty');
      yield { type: 'done' };
      return;
    } catch (error) {
      if (signal.aborted) throw new GuideError('timeout', 504);
      if (!visible && error instanceof GuideError && error.code === 'credits_exhausted' && i < providers.length - 1) continue;
      if (error instanceof GuideError) throw error;
      throw new GuideError('provider_response');
    }
  }
  throw new GuideError('not_configured');
}
