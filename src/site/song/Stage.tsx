import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { Film, Song } from '../../content/catalog.ts';
import { langFilm } from '../../i18n/films.ts';
import { englishSong } from '../copy/i18n.ts';
import { SITE } from '../copy/site.ts';
import { SONG_PAGE } from '../copy/song-page.ts';
import { dragSeek } from '../drag-seek.ts';
import { lowBandwidth, preview } from '../home/media.ts';
import { songLength } from '../home/programme.ts';
import { hookLine } from '../kit/hook.ts';
import { LangSwitch } from '../LangSwitch.tsx';
import { FilmPlayer, type PlayerHandle } from '../Player.tsx';
import { useClock, useClockEffect, useReducedMotion, type FilmClock } from './clock.ts';
import { ArrowLeft, ArrowRight, Enlarge, Pause, Play, Shrink, Up } from './icons.tsx';
import { clockOf } from './lyrics.ts';
import { whenSettled } from '../kit/settle.ts';

const T = SONG_PAGE;
const cls = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export type StageProps = {
  song: Song;
  clock: FilmClock;
  player: RefObject<PlayerHandle | null>;
  /** the full-screen target: the screen and its transport */
  frame: RefObject<HTMLDivElement | null>;
  started: boolean;
  ended: boolean;
  docked: boolean;
  fs: boolean;
  idle: boolean;
  wake: () => void;
  lang: string;
  setLang: (id: string) => void;
  clean: Film | null;
  /** section starts, for the scrub bar's ticks */
  ticks: number[];
  prev?: Song;
  next?: Song;
  nextClock?: string;
  onPlay: () => void;
  onToggle: () => void;
  onToggleFs: () => void;
  onEnded: () => void;
  onDoubts: () => void;
  onBack: () => void;
};

/**
 * The stage: the film at the top of the page. Before it plays, its lyric-free poster (the homepage's living
 * preview loop) with the title set on it, the kicker, the hook and one Play. On play the house lights go down
 * (SongPage dims the sky and the header) and the screen grows; the transport sits under it in the kit's pills.
 * On a phone held upright the screen is 9:16 and FilmPlayer plays the portrait cut. Once the page scrolls past
 * a playing film, the screen docks in a corner (desktop) so the libretto can be read along with it.
 */
export function Stage(p: StageProps) {
  const { song } = p;
  const reduced = useReducedMotion();
  // a slow or data-saving connection gets the small still, never the loop
  const [slow] = useState(lowBandwidth);
  const large = !slow;
  const media = preview(song.id, large);
  // the poster stays until the film has drawn frames of its own
  const shown = useClock(p.clock, (s) => s.playing || s.t > 0.05);
  const [framed, setFramed] = useState(false);
  useEffect(() => { if (shown) setFramed(true); }, [shown]);
  const playing = useClock(p.clock, (s) => s.playing);
  const film = song.film;
  // every libretto is translated; a film shows other languages once it's rendered in one, or its clean cut is out
  const burned = langFilm(song, p.lang);
  const englishFilm = !!film && p.lang !== 'en' && !p.clean && !burned;
  // in another language the title is translated, with the English (the film's own title) beneath it
  const enTitle = p.lang !== 'en' ? englishSong(song.id)?.title : undefined;
  const wide = [...song.title].reduce((a, c) => a + (/[\u3000-\u9fff\uff00-\uffef]/.test(c) ? 2 : 1), 0);
  // the card's Play leaves with the card: focus goes on to the transport's play and pause, or it stays on a button nobody
  // can see, and Space presses it (play, then the click reaches the screen behind it, which pauses: it could never resume)
  useEffect(() => {
    if (p.started && document.activeElement?.classList.contains('sp-play')) p.frame.current?.querySelector<HTMLElement>('.sp-pp')?.focus({ preventScroll: true });
  }, [p.started]);

  return (
    <section className="sp-stage" aria-label={T.stage.label(song.title)}>
      <div ref={p.frame} className={cls('sp-frame', p.fs && 'is-fs', p.idle && 'is-idle')} onPointerMove={p.wake} onPointerDown={p.wake}>
        <div className="sp-slot">
          <div
            className={cls('sp-screen', p.docked && 'is-docked', p.started && 'is-started')}
            onClick={p.started && !p.ended ? p.onToggle : undefined}
            onDoubleClick={p.started && !p.docked ? p.onToggleFs : undefined}
          >
            {film && (
              <FilmPlayer
                ref={p.player}
                film={film}
                poster={media.poster}
                score={false}
                preload="none"
                autoPlay={false}
                lyrics={{ song: song.id, lang: p.lang, clean: p.clean, burned }}
                onState={p.clock.set}
                onEnded={p.onEnded}
              />
            )}
            <Poster media={media} live={!reduced && !slow && !p.started} hidden={framed} />
            <div className={cls('sp-card', p.started && 'is-gone')}>
              <p className="k-kicker sp-kicker">{T.kicker(song.n, T.actShort[song.act], song.genre)}</p>
              <h1 id="sp-title" className="sp-title" data-long={wide > 22 ? '' : undefined}>
                <TitleWords text={song.title} still={reduced} />
              </h1>
              {enTitle && enTitle !== song.title && <p className="sp-title-lang" lang="en">{enTitle}</p>}
              <p className="sp-hook">{SITE.quote(hookLine(song.hook))}</p>
              <div className="sp-actions">
                <button type="button" className="k-btn k-btn-primary sp-play" onClick={p.onPlay} disabled={!film} tabIndex={p.started ? -1 : 0}>
                  <Play />
                  {T.stage.play}
                  <span className="k-btn-time">{songLength(song.id)}</span>
                </button>
              </div>
            </div>
            {p.started && !framed && !p.ended && <span className="sp-wait" role="status" aria-label={T.stage.loading} />}
            {p.started && framed && !playing && !p.ended && !p.docked && (
              <span className="sp-paused" aria-hidden="true"><Play size={30} /></span>
            )}
            {p.ended && <EndCard {...p} />}
            {p.docked && <DockBar playing={playing} onToggle={p.onToggle} onBack={p.onBack} title={song.title} />}
          </div>
        </div>
        {p.started && (
          <Transport clock={p.clock} player={p.player} ticks={p.ticks} playing={playing} onToggle={p.onToggle} fs={p.fs} onToggleFs={p.onToggleFs}>
            {film && <LangSwitch value={p.lang} onChange={p.setLang} available />}
          </Transport>
        )}
        {p.started && !p.fs && englishFilm && <p className="sp-langnote">{T.stage.filmEnglish}</p>}
      </div>
      <nav className={cls('sp-near', p.started && 'is-quiet')} aria-label={T.neighbours.label}>
        {p.prev ? <Neighbour song={p.prev} dir="prev" /> : <span />}
        {!p.started && film && (
          <div className="sp-near-lang">
            <span>{T.transport.lyrics}</span>
            <LangSwitch value={p.lang} onChange={p.setLang} available />
          </div>
        )}
        {p.next ? <Neighbour song={p.next} dir="next" /> : <span />}
        {!p.started && englishFilm && <p className="sp-langnote">{T.stage.filmEnglish}</p>}
      </nav>
    </section>
  );
}

/** the title, set word by word once (the homepage's landing), or still under reduced motion */
function TitleWords({ text, still }: { text: string; still: boolean }) {
  if (still) return <>{text}</>;
  return (
    <>
      {text.split(' ').map((w, i) => (
        <span key={i} className="sp-w" style={{ '--i': i } as CSSProperties}>{w} </span>
      ))}
    </>
  );
}

/** the lyric-free poster: the song's preview loop while the stage waits (a still under reduced motion) */
function Poster({ media, live, hidden }: { media: { video: string; poster: string }; live: boolean; hidden: boolean }) {
  const v = useRef<HTMLVideoElement>(null);
  // the still first (the page's head preloads it); the living loop once the page has settled (kit/settle.ts), so
  // its few megabytes never hold up the page's code, type and picture on a slow connection
  const [loop, setLoop] = useState(false);
  useEffect(() => (live ? whenSettled(() => setLoop(true)) : undefined), [live]);
  useEffect(() => {
    const el = v.current;
    if (!el) return;
    if (live && loop && !document.hidden) void el.play().catch(() => {});
    else el.pause();
  }, [live, loop]);
  return (
    <div className={cls('sp-poster', hidden && 'is-hidden')} aria-hidden="true">
      {live ? (
        <video ref={v} src={loop ? media.video : undefined} poster={media.poster} muted loop playsInline autoPlay preload="auto" tabIndex={-1} />
      ) : (
        <img src={media.poster} alt="" decoding="async" />
      )}
      <div className="sp-poster-shade" />
    </div>
  );
}

function Neighbour({ song, dir }: { song: Song; dir: 'prev' | 'next' }) {
  return (
    <a className={`sp-nb sp-nb-${dir}`} href={`/song/${song.id}`}>
      <span className="sp-nb-film"><img src={preview(song.id).poster} alt="" loading="lazy" decoding="async" /></span>
      <span className="sp-nb-text">
        <span className="sp-nb-dir">
          {dir === 'prev' && <ArrowLeft size={12} />}
          {dir === 'prev' ? T.neighbours.prev : T.neighbours.next}
          {dir === 'next' && <ArrowRight size={12} />}
        </span>
        <span className="sp-nb-title"><span className="sp-nb-n">{song.n}</span>{song.title}</span>
      </span>
    </a>
  );
}

/** the transport: play, the scrub bar (the night's colours; ticks at each section), time, language, full screen */
function Transport(p: { clock: FilmClock; player: RefObject<PlayerHandle | null>; ticks: number[]; playing: boolean; onToggle: () => void; fs: boolean; onToggleFs: () => void; children?: ReactNode }) {
  const secs = useClock(p.clock, (s) => Math.floor(s.t));
  const dur = useClock(p.clock, (s) => (Number.isFinite(s.duration) ? Math.round(s.duration) : 0));
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  useClockEffect(p.clock, (s) => {
    const k = s.duration > 1 ? Math.min(1, Math.max(0, s.t / s.duration)) : 0;
    if (fill.current) fill.current.style.transform = `scaleX(${k})`;
    if (head.current) head.current.style.left = `${k * 100}%`;
  });
  const seekTo = (t: number) => p.player.current?.seek(Math.max(0, Math.min(dur || 0, t)));
  return (
    <div className="sp-bar" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="sp-pp" onClick={p.onToggle} aria-label={p.playing ? T.transport.pause : T.transport.play}>
        {p.playing ? <Pause /> : <Play />}
      </button>
      <div
        ref={bar}
        className="sp-scrub"
        role="slider"
        tabIndex={0}
        aria-label={T.transport.seek}
        aria-valuemin={0}
        aria-valuemax={dur}
        aria-valuenow={secs}
        aria-valuetext={T.transport.time(clockOf(secs), clockOf(dur))}
        onPointerDown={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          dragSeek(e, (x) => seekTo(((x - r.left) / r.width) * dur));
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 15 : 5;
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') seekTo(p.clock.get().t - step);
          else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') seekTo(p.clock.get().t + step);
          else if (e.key === 'Home') seekTo(0);
          else if (e.key === 'End') seekTo(dur - 1);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <div className="sp-scrub-track" />
        {dur > 0 && p.ticks.map((t, i) => <div key={i} className="sp-scrub-tick" style={{ left: `${(t / dur) * 100}%` }} />)}
        <div ref={fill} className="sp-scrub-fill" />
        <div ref={head} className="sp-scrub-head" />
      </div>
      <span className="sp-time">{clockOf(secs)}<span> / {clockOf(dur)}</span></span>
      {p.children}
      <button type="button" className="sp-fsb" onClick={p.onToggleFs} aria-label={p.fs ? T.transport.exitFullscreen : T.transport.fullscreen} title={p.fs ? T.transport.exitFullscreen : T.transport.fullscreen}>
        {p.fs ? <Shrink /> : <Enlarge />}
      </button>
    </div>
  );
}

/** over the film when it ends: the next song at its hour, again, or the doubts */
function EndCard(p: StageProps) {
  return (
    <div className="sp-end" onClick={(e) => e.stopPropagation()}>
      {p.next ? (
        <>
          <p className="sp-end-k">{T.ended.next(SITE.clock(p.nextClock ?? ''))}</p>
          <p className="sp-end-t">{p.next.title}</p>
          <div className="sp-end-actions">
            <a className="k-btn k-btn-primary" href={`/song/${p.next.id}`}><Play />{T.ended.playNext}</a>
            <button type="button" className="k-btn k-btn-ghost" onClick={p.onPlay}>{T.ended.again}</button>
          </div>
        </>
      ) : (
        <>
          <p className="sp-end-t">{T.ended.last}</p>
          <div className="sp-end-actions">
            <a className="k-btn k-btn-primary" href="/now">{T.ended.now}</a>
            <button type="button" className="k-btn k-btn-ghost" onClick={p.onPlay}>{T.ended.again}</button>
          </div>
        </>
      )}
      <button type="button" className="sp-end-doubt" onClick={p.onDoubts}>{T.ended.doubt}</button>
    </div>
  );
}

/** the docked film's own small controls */
function DockBar({ playing, onToggle, onBack, title }: { playing: boolean; onToggle: () => void; onBack: () => void; title: string }) {
  return (
    <div className="sp-dockbar" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="sp-pp" onClick={onToggle} aria-label={playing ? T.transport.pause : T.transport.play}>
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </button>
      <span className="sp-dock-title">{title}</span>
      <button type="button" className="sp-dock-back" onClick={onBack}><Up size={12} />{T.dock.back}</button>
    </div>
  );
}
