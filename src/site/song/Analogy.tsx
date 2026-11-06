import { useEffect, useRef, useState } from 'react';
import type { Song } from '../../content/catalog.ts';
import type { SongNote } from '../copy/songs/index.ts';
import { langFilm } from '../../i18n/films.ts';
import { useLang } from '../LangSwitch.tsx';
import { SONG_PAGE } from '../copy/song-page.ts';
import { lowBandwidth } from '../home/media.ts';
import { whenSettled } from '../kit/settle.ts';
import { Play } from './icons.tsx';
import { clockOf } from './sheet.ts';
import { filmStill } from './stills.ts';

const T = SONG_PAGE.analogy;

/**
 * The analogy, decoded: each picture in the song beside what it stands for in AI (SongNote.analogy), with the film's
 * own frame at that moment (stills.ts: taken from the streamed film when the section comes near, once the page has
 * settled, never on a slow connection) and a way to watch it, then what the book leaves open. Hidden while a song's
 * note is unwritten.
 */
export function Analogy({ song, note, onJump }: { song: Song; note: SongNote | null; onJump: (t: number) => void }) {
  const box = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || lowBandwidth() || !song.film) return;
    // the margin reaches ahead of the reader down the page; and the stills (a stream segment each, about 650 KB)
    // wait until the page has settled (kit/settle.ts), so they never compete with its code, type and poster
    const io = new IntersectionObserver((es) => { if (es[es.length - 1].isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '900px 0px' });
    const cancel = whenSettled(() => io.observe(el));
    return () => { cancel(); io.disconnect(); };
  }, [song.id]);
  // the stills come from the film the viewer will watch: its words on screen in their language, once it's out
  const lang = useLang();
  if (!note?.analogy?.length) return null;
  const master = song.film ? langFilm(song, lang)?.landscape ?? song.film.landscape : '';
  return (
    <section ref={box} className="sp-sec sp-an" aria-labelledby="sp-an-title">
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
              {r.at != null && song.film && (
                <Still master={master} at={r.at} load={near} onPlay={() => onJump(r.at!)} label={T.see(clockOf(r.at))} />
              )}
              <p className="an-song"><span className="an-label">{T.inSong}</span>{r.inSong}</p>
              <span className="an-link" aria-hidden="true" />
              <p className="an-ai"><span className="an-label">{T.inAI}</span>{r.inAI}</p>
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

/** the film's frame at `at`: a button that plays the film from there (the frame appears once it's been taken) */
function Still({ master, at, load, onPlay, label }: { master: string; at: number; load: boolean; onPlay: () => void; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!load) return;
    let alive = true;
    filmStill(master, at).then((u) => alive && setSrc(u));
    return () => { alive = false; };
  }, [master, at, load]);
  return (
    <button type="button" className={`an-still${src ? ' has-frame' : ''}`} onClick={onPlay} aria-label={label}>
      {src && <img src={src} alt="" />}
      <span className="an-at"><Play size={11} />{label}</span>
    </button>
  );
}
