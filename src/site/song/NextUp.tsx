import { nextInShow, type Song } from '../../content/catalog.ts';
import { SITE } from '../copy/site.ts';
import { SONG_PAGE } from '../copy/song-page.ts';
import { songClock } from '../kit/night.ts';
import { ButtonLink, PlayIcon } from '../kit/parts.tsx';
import { SongTile } from '../kit/SongTile.tsx';

const T = SONG_PAGE.next;

/** Continue the night: the next song as a large live tile at its hour, or, after the finale, dawn and What Now. */
export function NextUp({ song }: { song: Song }) {
  const next = nextInShow(song.id);
  if (!next) {
    return (
      <section className="sp-next is-last" aria-labelledby="sp-next-title">
        <h2 id="sp-next-title" className="sp-next-dawn">{T.lastTitle}</h2>
        <p className="sp-next-line">{T.lastLine}</p>
        <div className="sp-next-actions">
          <ButtonLink href="/now">{T.lastNow}</ButtonLink>
          <ButtonLink look="ghost" href="/show">{T.lastAgain}</ButtonLink>
        </div>
      </section>
    );
  }
  return (
    <section className="sp-next" aria-labelledby="sp-next-title">
      <header className="sp-next-head">
        <h2 id="sp-next-title">{T.title}</h2>
        <p className="sp-next-at">{T.at(SITE.clock(songClock(next.id)))}</p>
      </header>
      <ol className="sp-next-tile" start={next.n}>
        <SongTile song={next} feature watchLabel={T.watchLabel} />
      </ol>
      <div className="sp-next-actions">
        <ButtonLink look="ghost" href="/songs">{T.back}</ButtonLink>
        <ButtonLink look="ghost" href="/show"><PlayIcon size={14} />{T.whole}</ButtonLink>
      </div>
    </section>
  );
}
