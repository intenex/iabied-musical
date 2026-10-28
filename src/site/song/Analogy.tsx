import type { SongNote } from '../copy/songs/index.ts';
import { SONG_PAGE } from '../copy/song-page.ts';
import { Play } from './icons.tsx';
import { clockOf } from './lyrics.ts';

const T = SONG_PAGE.analogy;

/**
 * The analogy, decoded: each picture in the song beside what it stands for in AI (SongNote.analogy), with a way
 * to see that moment in the film, and what the book leaves open. Hidden while a song's note is unwritten.
 */
export function Analogy({ note, onJump }: { note: SongNote | null; onJump: (t: number) => void }) {
  if (!note?.analogy?.length) return null;
  return (
    <section className="sp-sec sp-an" aria-labelledby="sp-an-title">
      <header className="sp-sec-head">
        <h2 id="sp-an-title">{T.title}</h2>
        <p>{T.line}</p>
      </header>
      <div className="sp-sec-body">
        <div className="an-cols" aria-hidden="true">
          <span>{T.inSong}</span>
          <span>{T.inAI}</span>
        </div>
        <ol className="an-rows">
          {note.analogy.map((r, i) => (
            <li key={i} className="an-row">
              <p className="an-song"><span className="an-label">{T.inSong}</span>{r.inSong}</p>
              <span className="an-link" aria-hidden="true" />
              <p className="an-ai"><span className="an-label">{T.inAI}</span>{r.inAI}</p>
              {r.at != null && (
                <button type="button" className="an-at" onClick={() => onJump(r.at!)}>
                  <Play size={11} />{T.see(clockOf(r.at))}
                </button>
              )}
            </li>
          ))}
        </ol>
        {note.open && (
          <p className="an-open"><span>{T.open}</span>{note.open}</p>
        )}
      </div>
    </section>
  );
}
