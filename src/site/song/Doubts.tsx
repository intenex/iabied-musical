import { useState } from 'react';
import { songById, type Exit, type Song } from '../../content/catalog.ts';
import { SITE } from '../copy/site.ts';
import { SONG_PAGE } from '../copy/song-page.ts';
import { preview } from '../home/media.ts';
import { hookLine } from '../kit/hook.ts';

const T = SONG_PAGE.doubts;

/**
 * Not convinced? The song's three exits (catalog `exits`) as large "But…" cards: each skeptic's line with the
 * song that answers it (its film's poster, number and title). A doubt this song answers itself, or one that wants
 * a conversation, goes to the guide; "what can I do" goes to What Now. Free text below goes to the guide too.
 */
export function Doubts({ song, onAsk }: { song: Song; onAsk: (text: string) => void }) {
  const [own, setOwn] = useState('');
  return (
    <section className="sp-sec sp-doubts" id="sp-doubts" aria-labelledby="sp-doubts-title">
      <header className="sp-sec-head">
        <h2 id="sp-doubts-title">{T.title}</h2>
        <p>{T.line}</p>
      </header>
      <div className="sp-sec-body">
        <ul className="db-cards">
          {song.exits.map((e) => <li key={e.label}><DoubtCard exit={e} self={song.id} onAsk={onAsk} /></li>)}
        </ul>
        <form
          className="db-own"
          onSubmit={(e) => {
            e.preventDefault();
            if (!own.trim()) return;
            onAsk(own.trim());
            setOwn('');
          }}
        >
          <label htmlFor="db-own-text">{T.ownLabel}</label>
          <div className="db-own-row">
            <input id="db-own-text" value={own} onChange={(e) => setOwn(e.target.value)} placeholder={T.ownPlaceholder} autoComplete="off" maxLength={600} />
            <button type="submit" className="k-btn k-btn-ghost" disabled={!own.trim()}>{T.ownSend}</button>
          </div>
        </form>
      </div>
    </section>
  );
}

function DoubtCard({ exit, self, onAsk }: { exit: Exit; self: string; onAsk: (text: string) => void }) {
  const quote = (
    <>
      <span className="db-but">{T.but}</span>
      <span className="db-doubt">{SITE.quote(exit.label)}</span>
    </>
  );
  const answer = exit.to.startsWith('@') || exit.to === self ? null : songById(exit.to);
  if (answer) {
    return (
      <a className="db-card" href={`/song/${answer.id}`}>
        {quote}
        <span className="db-tile">
          <img src={preview(answer.id).poster} alt="" loading="lazy" decoding="async" />
        </span>
        <span className="db-ans">
          <span className="db-ans-k">{T.answeredBy(answer.n, answer.title)}</span>
          <span className="db-ans-hook">{SITE.quote(hookLine(answer.hook))}</span>
        </span>
      </a>
    );
  }
  if (exit.to === '@act') {
    return (
      <a className="db-card db-alt db-now" href="/now">
        {quote}
        <span className="db-alt-art" aria-hidden="true" />
        <span className="db-ans"><span className="db-ans-k">{T.nowTitle}</span><span className="db-go">{T.nowAction}</span></span>
      </a>
    );
  }
  if (exit.to === '@constellation') {
    return (
      <a className="db-card db-alt db-arg" href="/argument">
        {quote}
        <span className="db-alt-art" aria-hidden="true" />
        <span className="db-ans"><span className="db-ans-k">{T.argumentTitle}</span><span className="db-go">{T.argumentAction}</span></span>
      </a>
    );
  }
  return (
    <button type="button" className="db-card db-alt db-guide" onClick={() => onAsk(exit.label)}>
      {quote}
      <span className="db-alt-art" aria-hidden="true" />
      <span className="db-ans"><span className="db-ans-k">{T.guideTitle}</span><span className="db-go">{T.guideAction}</span></span>
    </button>
  );
}
