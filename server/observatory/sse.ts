/** Bounded SSE framing shared by the direct provider adapters. No provider data is logged. */
export type SSEEvent = { event: string; data: string };
export const MAX_SSE_EVENT_BYTES = 32 * 1024;
export const MAX_SSE_EVENTS = 8192;

export class StreamFormatError extends Error {}

export async function* readSSE(
  body: ReadableStream<Uint8Array>, signal: AbortSignal, maxBytes: number,
): AsyncGenerator<SSEEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '';
  let bytes = 0;
  let eventBytes = 0;
  let count = 0;
  let event = 'message';
  let data: string[] = [];
  const abort = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const chunk = await reader.read();
      signal.throwIfAborted();
      if (chunk.value) {
        bytes += chunk.value.byteLength;
        if (bytes > maxBytes) throw new StreamFormatError();
        buffer += decoder.decode(chunk.value, { stream: true });
      }
      if (chunk.done) buffer += decoder.decode();
      while (true) {
        const match = /[\r\n]/.exec(buffer);
        if (!match || (match[0] === '\r' && match.index === buffer.length - 1 && !chunk.done)) break;
        const line = buffer.slice(0, match.index);
        const width = match[0] === '\r' && buffer[match.index + 1] === '\n' ? 2 : 1;
        buffer = buffer.slice(match.index + width);
        eventBytes += Buffer.byteLength(line) + width;
        if (eventBytes > MAX_SSE_EVENT_BYTES) throw new StreamFormatError();
        if (!line) {
          if (++count > MAX_SSE_EVENTS) throw new StreamFormatError();
          if (data.length) yield { event, data: data.join('\n') };
          event = 'message'; data = []; eventBytes = 0;
          continue;
        }
        if (line.startsWith(':')) continue;
        const colon = line.indexOf(':');
        const field = colon < 0 ? line : line.slice(0, colon);
        const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
        if (field === 'event') event = value;
        if (field === 'data') data.push(value);
      }
      if (eventBytes + Buffer.byteLength(buffer) > MAX_SSE_EVENT_BYTES) throw new StreamFormatError();
      // SSE requires a blank line to dispatch an event. An unfinished final event is discarded.
      if (chunk.done) return;
    }
  } finally {
    signal.removeEventListener('abort', abort);
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
