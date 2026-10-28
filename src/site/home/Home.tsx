import { useEffect, useRef, useState } from 'react';
import { SONGS } from '../../content/catalog.ts';
import { HeroLoop } from '../kit/HeroLoop.tsx';
import { PlayIcon, Sky } from '../kit/parts.tsx';
import { SongTile } from '../kit/SongTile.tsx';
import { TRAILER_LENGTH } from './media.ts';
import { ACT_COPY, ACTS_IN_ORDER, IDEAS, TOTAL_MINUTES } from './programme.ts';
import { TrailerDialog } from './TrailerDialog.tsx';
import './home.css';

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
      <Sky />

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
            <button className="k-btn k-btn-primary" onClick={() => setTrailerOpen(true)}>
              <PlayIcon />
              Play the trailer <span className="k-btn-time">{TRAILER_LENGTH}</span>
            </button>
            <a className="k-btn k-btn-ghost" href="#/show">Watch the musical</a>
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
          <a className="k-btn k-btn-primary" href="#/show">Watch the musical</a>
          <button className="k-btn k-btn-ghost" onClick={() => setTrailerOpen(true)}>Play the trailer</button>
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
