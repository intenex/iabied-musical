import { useEffect, useRef, useState } from 'react';
import { songById } from '../content/catalog.ts';
import { Kinetic } from './Kinetic.tsx';
import { splitMeta, streamTalk, type ChatMsg } from './talk.ts';

/**
 * The conversation panel. Replies are typeset kinetically and end with a
 * recommendation card for the song that best answers what you still doubt.
 */
export function Talk({
  songId,
  watched,
  seed,
  onPlay,
}: {
  songId?: string;
  watched: string[];
  /** a message to send immediately (e.g. from the exits panel) */
  seed?: { text: string; nonce: number } | null;
  onPlay: (id: string) => void;
}) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [live, setLive] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [settled, setSettled] = useState<Record<number, boolean>>({});
  const log = useRef<HTMLDivElement>(null);
  const lastSeed = useRef<number>(-1);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    const next: ChatMsg[] = [...msgs, { role: 'user', content: t }];
    setMsgs(next);
    setDraft('');
    setBusy(true);
    setLive('');
    try {
      const raw = await streamTalk(next, { songId, watched }, (r) => setLive(r));
      const { text: body, meta } = splitMeta(raw);
      setMsgs((m) => [...m, { role: 'assistant', content: body, meta }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', content: 'The guide lost the thread for a moment. Try again?' }]);
    } finally {
      setLive(null);
      setBusy(false);
    }
  };

  useEffect(() => {
    if (seed && seed.nonce !== lastSeed.current) {
      lastSeed.current = seed.nonce;
      send(seed.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, live]);

  const liveSplit = live !== null ? splitMeta(live) : null;

  return (
    <div className="talk">
      <div className="talk-log" ref={log}>
        {msgs.length === 0 && live === null && (
          <div className="talk-empty">
            Say what you don’t buy. The guide will answer with the book’s best case, honestly, and point you to the song that meets your doubt.
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="msg-user">
              {m.content}
            </div>
          ) : (
            <div key={i} className="msg-guide">
              <Kinetic text={m.content} streaming={false} onDone={() => setSettled((s) => ({ ...s, [i]: true }))} />
              {settled[i] && m.meta?.next && songById(m.meta.next) && (
                <button className="next-card" onClick={() => onPlay(m.meta!.next!)}>
                  <span className="nn">No. {String(songById(m.meta.next)!.n).padStart(2, '0')}</span>
                  <span>
                    <span className="nt">{songById(m.meta.next)!.title}</span>
                    {m.meta.why && <span className="nw">{m.meta.why}</span>}
                  </span>
                  <span className="np">▶</span>
                </button>
              )}
              {settled[i] && m.meta?.followups && m.meta.followups.length > 0 && i === msgs.length - 1 && (
                <div className="chips">
                  {m.meta.followups.map((f) => (
                    <button key={f} className="chip" onClick={() => send(f)}>
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        {liveSplit && (
          <div className="msg-guide">
            <Kinetic text={liveSplit.text} streaming />
          </div>
        )}
      </div>
      <form
        className="talk-in"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <textarea
          value={draft}
          placeholder="Push back. What doesn’t add up?"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(draft);
            }
          }}
          rows={2}
        />
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? '…' : 'Send'}
        </button>
      </form>
    </div>
  );
}
