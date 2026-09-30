// Streaming client for the conversational guide (POST /api/talk).
// The reply streams as text and ends with <<<{"next","why","followups"}>>>.

export interface GuideMeta {
  next?: string;
  why?: string;
  followups?: string[];
}

export interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  meta?: GuideMeta;
}

export function splitMeta(raw: string): { text: string; meta?: GuideMeta; pending: boolean } {
  const i = raw.indexOf('<<<');
  if (i < 0) return { text: raw, pending: false };
  const text = raw.slice(0, i).trimEnd();
  const j = raw.indexOf('>>>', i);
  if (j < 0) return { text, pending: true };
  try {
    return { text, meta: JSON.parse(raw.slice(i + 3, j)), pending: false };
  } catch {
    return { text, pending: false };
  }
}

export async function streamTalk(
  messages: ChatMsg[],
  ctx: { songId?: string; watched: string[] },
  onChunk: (raw: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const r = await fetch('/api/talk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: messages.map((m) => ({ role: m.role, content: m.content })), songId: ctx.songId, watched: ctx.watched }),
    signal,
  });
  if (!r.ok || !r.body) throw new Error(`talk ${r.status}`);
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let raw = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    raw += dec.decode(value, { stream: true });
    onChunk(raw);
  }
  return raw;
}
