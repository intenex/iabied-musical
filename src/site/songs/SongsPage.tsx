import { useRef } from 'react';
import { SONGS_PAGE } from '../copy/songs-index.ts';
import { ACT_COPY, ACTS_IN_ORDER } from '../home/programme.ts';
import { songClock, SHOW_MINUTES } from '../kit/night.ts';
import { useScrollDawn } from '../kit/page.ts';
import { ButtonLink, PlayIcon, Sky } from '../kit/parts.tsx';
import { SongTile } from '../kit/SongTile.tsx';
import './songs.css';

/** #/songs: the programme as its own page. Every song as a live tile, by act, each act with its hours
 * of the night; the sky warms from midnight to dawn as you scroll. Words: copy/songs-index.ts, the catalog. */
export function SongsPage() {
  const page = useRef<HTMLElement>(null);
  useScrollDawn(page, 0.02, 1);
  return (
    <main ref={page} className="k-page sg" aria-labelledby="sg-title">
      <Sky />
      <header className="sg-head">
        <p className="k-kicker">{SONGS_PAGE.kicker}</p>
        <h1 id="sg-title" className="k-display sg-title">{SONGS_PAGE.title}</h1>
        <p className="sg-deck">{SONGS_PAGE.deck}</p>
        <div className="sg-actions">
          <ButtonLink href="#/show"><PlayIcon />{SONGS_PAGE.watchAll}</ButtonLink>
          <span className="sg-length">{SONGS_PAGE.length(SHOW_MINUTES)}</span>
        </div>
      </header>
      {ACTS_IN_ORDER.map(({ act, songs }) => {
        const first = songClock(songs[0].id), last = songClock(songs[songs.length - 1].id);
        return (
          <section key={act} className="sg-act" aria-labelledby={`sg-${act}`}>
            <div className="sg-act-head">
              <p className="sg-hours">{first === last ? first : `${first} – ${last}`}</p>
              <h2 id={`sg-${act}`}>{ACT_COPY[act].name}</h2>
              <p>{ACT_COPY[act].line}</p>
            </div>
            <ol className="sg-tiles" start={songs[0].n}>
              {songs.map((s) => <SongTile key={s.id} song={s} feature={songs.length === 1} />)}
            </ol>
          </section>
        );
      })}
    </main>
  );
}
