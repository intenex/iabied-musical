import { useEffect, useRef, useState } from 'react';
import { SONGS, type Song } from '../../content/catalog.ts';
import { bandwidthGuess, hero, lowBandwidth, preview, trailer } from './media.ts';
import { ACT_COPY, ACTS_IN_ORDER, IDEAS, TOTAL_MINUTES, songLength } from './programme.ts';
import { TrailerDialog } from './TrailerDialog.tsx';
import './home.css';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const tall = () => matchMedia('(max-aspect-ratio: 4/5)').matches;

/** The homepage: one night at the theatre. It opens in the dark on the trailer, and the light
 * moves from midnight toward dawn as you scroll down the running order to the finale. */
export function Home() {
  const page = useRef<HTMLElement>(null);
  const [trailerOpen, setTrailerOpen] = useState(false);

  // night -> dawn: --dawn runs 0..1 over the page's scroll
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = Math.max(1, el.scrollHeight - el.clientHeight);
      el.style.setProperty('--dawn', (el.scrollTop / max).toFixed(4));
      el.classList.toggle('hm-scrolled', el.scrollTop > el.clientHeight * 0.6);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    el.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, []);

  return (
    <main ref={page} className="hm" aria-labelledby="hm-title">
      <div className="hm-sky" aria-hidden="true"><div className="hm-stars" /><div className="hm-horizon" /></div>

      <section className="hm-hero">
        <HeroLoop paused={trailerOpen} />
        <div className="hm-hero-copy">
          <h1 id="hm-title" className="hm-title" aria-label="If anyone builds it, everyone dies.">
            <span className="hm-title-a" aria-hidden="true">
              {['If', 'anyone', 'builds', 'it,'].map((w, i) => <span key={w} className="hm-w" style={{ '--i': i } as React.CSSProperties}>{w} </span>)}
            </span>
            <span className="hm-title-b" aria-hidden="true">
              {['everyone', 'dies.'].map((w, i) => <span key={w} className="hm-w" style={{ '--i': i + 4.6 } as React.CSSProperties}>{w} </span>)}
            </span>
          </h1>
          <p className="hm-musical">The Musical</p>
          <p className="hm-lede">Nineteen songs about the race to build a mind smarter than ours: how these machines get made, why they could end us, and why we still get a say.</p>
          <div className="hm-actions">
            <button className="hm-btn hm-btn-primary" onClick={() => setTrailerOpen(true)}>
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 3.5v13l11-6.5z" fill="currentColor" /></svg>
              Play the trailer <span className="hm-btn-time">1:58</span>
            </button>
            <a className="hm-btn hm-btn-ghost" href="#/show">Watch the musical</a>
          </div>
          <p className="hm-facts">{TOTAL_MINUTES} minutes of music. Free to watch. No technical background needed.</p>
        </div>
      </section>

      <section className="hm-premise" aria-labelledby="hm-premise-title">
        <h2 id="hm-premise-title" className="hm-premise-title">
          Some calls about the future are hard.
          <span>This one is easy.</span>
        </h2>
        <div className="hm-premise-body">
          <p>Nobody can tell you <em>when</em>. But companies are racing to build an AI smarter than every human alive, and nobody, including them, knows how to make it want what we want. Build it, and we don’t get a second try.</p>
          <p>That is the argument of the book <cite>If Anyone Builds It, Everyone Dies</cite>. The musical takes it one idea per song, with the lyrics on screen, and makes each one something you can hum: dark pop, a spy-thriller heist, a Victorian patter song, a game show, gospel.</p>
        </div>
      </section>

      <section className="hm-ideas" aria-labelledby="hm-ideas-title">
        <div className="hm-ideas-head">
          <h2 id="hm-ideas-title">What you’ll understand by dawn</h2>
          <p>The whole argument, in order. Each step gets its own song, and each song explains itself.</p>
        </div>
        <ol className="hm-ideas-list">
          {IDEAS.map(idea => (
            <li key={idea.line}>
              <p>{idea.line}</p>
              <span className="hm-ideas-songs">
                {idea.songs.map(id => {
                  const song = SONGS.find(s => s.id === id)!;
                  return <a key={id} href={`#/song/${id}/show`}>{song.title}</a>;
                })}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="hm-programme" aria-labelledby="hm-programme-title">
        <header className="hm-programme-head">
          <h2 id="hm-programme-title">Tonight’s programme</h2>
          <p>Every song is its own short film in its own world. Pick any one, or watch the whole night in order.</p>
        </header>
        {ACTS_IN_ORDER.map(({ act, songs }) => (
          <div key={act} className={`hm-act hm-act-${act}`}>
            <div className="hm-act-head">
              <h3>{ACT_COPY[act].name}</h3>
              <p>{ACT_COPY[act].line}</p>
            </div>
            <ol className="hm-songs" start={songs[0].n}>
              {songs.map(s => <SongTile key={s.id} song={s} feature={songs.length === 1} />)}
            </ol>
          </div>
        ))}
      </section>

      <section className="hm-dawn" aria-labelledby="hm-dawn-title">
        <h2 id="hm-dawn-title">Where there’s life,<br />there’s hope.</h2>
        <p>Nobody has built it yet. Take your seat for the whole night: nineteen songs and the story between them, overture to curtain call.</p>
        <div className="hm-actions hm-actions-center">
          <a className="hm-btn hm-btn-primary" href="#/show">Watch the musical</a>
          <button className="hm-btn hm-btn-ghost" onClick={() => setTrailerOpen(true)}>Play the trailer</button>
        </div>
      </section>

      <footer className="hm-foot">
        <p>Inspired by the book <cite>If Anyone Builds It, Everyone Dies</cite>. An independent, non-commercial adaptation.</p>
        <nav aria-label="More from the musical">
          <a href="/explore/">Explore the ideas</a>
          <a href="/explore/#/research">Research and sources</a>
          <a href="#/map">The argument, mapped</a>
        </nav>
      </footer>

      {trailerOpen && <TrailerDialog onClose={() => setTrailerOpen(false)} />}
    </main>
  );
}

/** The silent hero film behind the title (the 9:16 cut on tall screens). It streams as adaptive HLS: Safari plays
 * it natively, other browsers through hls.js, capped to the player's real pixel size and climbing to 4K when
 * the connection can carry it. Falls back to the plain MP4 loop. */
function HeroLoop({ paused }: { paused: boolean }) {
  const v = useRef<HTMLVideoElement>(null);
  const [aspect, setAspect] = useState<'landscape' | 'portrait'>(() => (tall() ? 'portrait' : 'landscape'));
  const [still] = useState(reducedMotion);
  useEffect(() => {
    const mq = matchMedia('(max-aspect-ratio: 4/5)');
    const on = () => setAspect(mq.matches ? 'portrait' : 'landscape');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  useEffect(() => {
    const el = v.current;
    if (!el || still) return;
    let hls: { destroy(): void } | null = null, gone = false;
    const mp4 = () => { if (!gone) { el.src = trailer.loop[aspect]; void el.play().catch(() => {}); } };
    if (lowBandwidth()) mp4();
    else if (el.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari's own HLS: if the stream can't load, fall back to the MP4 loop
      el.addEventListener('error', () => { if (el.src.endsWith('.m3u8')) mp4(); }, { once: true });
      el.src = hero.hls[aspect]; void el.play().catch(() => {});
    }
    else {
      import('hls.js').then(({ default: Hls }) => {
        if (gone) return;
        if (!Hls.isSupported()) return mp4();
        const h = new Hls({
          capLevelToPlayerSize: true, // never fetch more pixels than the screen shows
          abrEwmaDefaultEstimate: bandwidthGuess(), // start near the connection's real speed, then adapt
          backBufferLength: 120, maxBufferLength: 40, // keep the whole loop, so it wraps without a stall
          startFragPrefetch: true,
        });
        h.on(Hls.Events.ERROR, (_e, data) => { if (data.fatal) { h.destroy(); hls = null; mp4(); } });
        h.loadSource(hero.hls[aspect]);
        h.attachMedia(el);
        hls = h;
        void el.play().catch(() => {});
      }).catch(mp4);
    }
    return () => { gone = true; hls?.destroy(); el.removeAttribute('src'); el.load(); };
  }, [aspect, still]);
  useEffect(() => {
    const el = v.current;
    if (!el || still) return;
    const vis = () => { if (paused || document.hidden) el.pause(); else void el.play().catch(() => {}); };
    vis();
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [paused, still, aspect]);
  return (
    <div className="hm-hero-film">
      <video ref={v} key={aspect} muted loop playsInline autoPlay={!still} preload={still ? 'none' : 'auto'}
        poster={hero.poster[aspect]} aria-hidden="true" tabIndex={-1} />
      <div className="hm-hero-shade" />
    </div>
  );
}

/** One song in the programme: its film plays silently while it's on screen. */
function SongTile({ song, feature }: { song: Song; feature: boolean }) {
  const li = useRef<HTMLLIElement>(null), v = useRef<HTMLVideoElement>(null);
  const [large] = useState(() => !lowBandwidth() && (feature ? 600 : 420) * devicePixelRatio > 700);
  const media = preview(song.id, large);
  useEffect(() => {
    const el = li.current, vid = v.current;
    if (!el || !vid || reducedMotion()) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && e.intersectionRatio > 0.45) { if (!vid.src) vid.src = media.video; void vid.play().catch(() => {}); }
      else vid.pause();
    }, { threshold: [0, 0.45, 0.8] });
    io.observe(el);
    return () => io.disconnect();
  }, [media.video]);
  return (
    <li ref={li} className={`hm-song${feature ? ' hm-song-feature' : ''}`}>
      <a className="hm-song-link" href={`#/song/${song.id}/show`}>
        <span className="hm-song-film">
          <video ref={v} muted loop playsInline preload="none" poster={media.poster} aria-hidden="true" tabIndex={-1} />
          <span className="hm-song-play" aria-hidden="true">
            <svg viewBox="0 0 20 20" width="14" height="14"><path d="M5 3.5v13l11-6.5z" fill="currentColor" /></svg>
            Watch
          </span>
        </span>
        <span className="hm-song-text">
          <span className="hm-song-meta"><span className="hm-song-n">{song.n}</span>{song.genre}<span className="hm-song-len">{songLength(song.id)}</span></span>
          <span className="hm-song-title">{song.title}</span>
          <span className="hm-song-hook">“{song.hook.replace(/\s*\([^)]*\)/g, '').replace(/\s+([.,!?])/g, '$1').trim()}”</span>
          <span className="hm-song-line">{song.logline}</span>
        </span>
      </a>
    </li>
  );
}
