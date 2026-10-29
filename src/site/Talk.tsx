import { useEffect, useRef, useState } from 'react';
import { songById } from '../content/catalog.ts';
import { SONG_PAGE } from './copy/song-page.ts';
import { Kinetic } from './Kinetic.tsx';
import { PlayIcon } from './kit/parts.tsx';
import { splitMeta, streamTalk, type ChatMsg } from './talk.ts';

const T = SONG_PAGE.guide;

/**
 * The conversation with the guide (POST /api/talk). Replies are typeset kinetically and end with a card for the
 * song that best answers what you still doubt. Empty, it says what the guide is and offers `starters` (a song's
 * exits) as one-tap questions. Words: copy/song-page.ts (`guide`).
 */
export function Talk({
  songId,
  watched,
  seed,
  onPlay,
  starters = [],
  inputId,
  prefill,
}: {
  songId?: string;
  watched: string[];
  /** a message to send immediately: only for the visitor's own action on our page (a doubt, a chip, their own words) */
  seed?: { text: string; nonce: number } | null;
  /** text to put in the box WITHOUT sending (a question arriving in a link): the visitor reads it and presses Send */
  prefill?: { text: string; nonce: number } | null;
  onPlay: (id: string) => void;
  /** one-tap questions for the empty state */
  starters?: string[];
  /** an id for the text box, so a label or a sheet can point at it */
  inputId?: string;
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
    } catch {
      setMsgs((m) => [...m, { role: 'assistant', content: T.error }]);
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

  // a question from a link only fills the box; nothing is sent until the visitor sends it
  const lastPrefill = useRef<number>(-1);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (prefill && prefill.nonce !== lastPrefill.current) {
      lastPrefill.current = prefill.nonce;
      setDraft(prefill.text);
      requestAnimationFrame(() => box.current?.focus({ preventScroll: true }));
    }
  }, [prefill]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [msgs, live]);

  const liveSplit = live !== null ? splitMeta(live) : null;

  return (
    <div className="talk">
      <div className="talk-log" ref={log} aria-live="polite">
        {msgs.length === 0 && live === null && (
          <div className="talk-empty">
            <p>{T.empty}</p>
            {starters.length > 0 && (
              <>
                <p className="talk-starters-k">{T.starters}</p>
                <div className="chips">
                  {starters.map((s) => (
                    <button key={s} type="button" className="chip" onClick={() => send(s)}>{s}</button>
                  ))}
                </div>
              </>
            )}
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
                <button type="button" className="next-card" onClick={() => onPlay(m.meta!.next!)}>
                  <span className="nn">{SONG_PAGE.number(songById(m.meta.next)!.n)}</span>
                  <span>
                    <span className="nt">{songById(m.meta.next)!.title}</span>
                    {m.meta.why && <span className="nw">{m.meta.why}</span>}
                  </span>
                  <span className="np"><PlayIcon size={12} />{T.watch}</span>
                </button>
              )}
              {settled[i] && m.meta?.followups && m.meta.followups.length > 0 && i === msgs.length - 1 && (
                <div className="chips">
                  {m.meta.followups.map((f) => (
                    <button key={f} type="button" className="chip" onClick={() => send(f)}>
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
          ref={box}
          id={inputId}
          value={draft}
          placeholder={T.placeholder}
          aria-label={T.placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(draft);
            }
          }}
          rows={2}
          maxLength={2000}
        />
        <button className="k-btn k-btn-primary k-btn-small" type="submit" disabled={busy || !draft.trim()} aria-label={busy ? T.busy : T.send}>
          {busy ? <span className="talk-busy" aria-hidden="true" /> : T.send}
        </button>
      </form>
      <p className="talk-caveat">{T.caveat}</p>
    </div>
  );
}
