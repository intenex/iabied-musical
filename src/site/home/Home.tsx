import { useEffect, useRef, useState } from 'react';
import { SONGS } from '../../content/catalog.ts';
import { HOME, type Rich } from '../copy/home.ts';
import { HeroLoop } from '../kit/HeroLoop.tsx';
import { onPageScroll, pageScroll } from '../kit/page.ts';
import { PlayIcon, Sky } from '../kit/parts.tsx';
import { SongTile } from '../kit/SongTile.tsx';
import { TRAILER_LENGTH } from './media.ts';
import { ACT_COPY, ACTS_IN_ORDER, IDEAS, TOTAL_MINUTES } from './programme.ts';
import { TrailerDialog } from './TrailerDialog.tsx';
import { NAV } from '../copy/nav.ts';
import './home.css';

/** The homepage: one night at the theatre. It opens in the dark on the trailer, and the light
 * moves from midnight toward dawn as you scroll down the running order to the finale. */
export function Home() {
  const page = useRef<HTMLElement>(null);
  const [trailerOpen, setTrailerOpen] = useState(false);

  // night -> dawn: --dawn runs 0..1 over the page's scroll; the header turns solid past the hero
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    return onPageScroll(() => {
      const y = pageScroll.y();
      el.style.setProperty('--dawn', Math.min(1, y / pageScroll.max()).toFixed(4));
      el.classList.toggle('hm-scrolled', y > innerHeight * 0.6);
    }, el);
  }, []);

  return (
    <main ref={page} id="main" className="hm" aria-labelledby="hm-title">
      <Sky />

      <section className="hm-hero">
        <HeroLoop paused={trailerOpen} />
        <div className="hm-hero-copy">
          <h1 id="hm-title" className="hm-title" aria-label={HOME.title}>
            <span className="hm-title-a" aria-hidden="true">
              {HOME.titleA.map((w, i) => <span key={w} className="hm-w" style={{ '--i': i } as React.CSSProperties}>{w}{gap(w)}</span>)}
            </span>
            <span className="hm-title-b" aria-hidden="true">
              {HOME.titleB.map((w, i) => <span key={w} className="hm-w" style={{ '--i': i + 4.6 } as React.CSSProperties}>{w}{gap(w)}</span>)}
            </span>
          </h1>
          <p className="hm-musical">{HOME.musical}</p>
          <p className="hm-lede">{HOME.lede}</p>
          <div className="hm-actions">
            <button className="k-btn k-btn-primary" onClick={() => setTrailerOpen(true)}>
              <PlayIcon />
              {HOME.trailer} <span className="k-btn-time">{TRAILER_LENGTH}</span>
            </button>
            <a className="k-btn k-btn-ghost" href="/show">{HOME.watch}</a>
          </div>
          <p className="hm-facts">{HOME.facts(TOTAL_MINUTES)}</p>
        </div>
      </section>

      <section className="hm-premise" aria-labelledby="hm-premise-title">
        <h2 id="hm-premise-title" className="hm-premise-title">
          {HOME.premiseTitle[0]}
          <span>{HOME.premiseTitle[1]}</span>
        </h2>
        <div className="hm-premise-body">
          {HOME.premise.map((p, i) => <p key={i}><Words parts={p} /></p>)}
        </div>
      </section>

      <section className="hm-ideas" aria-labelledby="hm-ideas-title">
        <div className="hm-ideas-head">
          <h2 id="hm-ideas-title">{HOME.ideasTitle}</h2>
          <p>{HOME.ideasLine}</p>
        </div>
        <ol className="hm-ideas-list">
          {IDEAS.map((idea, k) => (
            <li key={k}>
              <p>{idea.line}</p>
              <span className="hm-ideas-songs">
                {idea.songs.map(id => {
                  const song = SONGS.find(s => s.id === id)!;
                  return <a key={id} href={`/song/${id}`}>{song.title}</a>;
                })}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="hm-programme" aria-labelledby="hm-programme-title">
        <header className="hm-programme-head">
          <h2 id="hm-programme-title">{HOME.programmeTitle}</h2>
          <p>{HOME.programmeLine}</p>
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
        <h2 id="hm-dawn-title">{HOME.dawnTitle[0]}<br />{HOME.dawnTitle[1]}</h2>
        <p>{HOME.dawnLine}</p>
        <div className="hm-actions hm-actions-center">
          <a className="k-btn k-btn-primary" href="/show">{HOME.watch}</a>
          <button className="k-btn k-btn-ghost" onClick={() => setTrailerOpen(true)}>{HOME.trailer}</button>
        </div>
      </section>

      <footer className="hm-foot">
        <p><Words parts={HOME.credit} /></p>
        <nav aria-label={HOME.footLabel}>
          <a href="/explore/">{HOME.footBackstage}</a>
          <a href="/explore/#/research">{HOME.footResearch}</a>
          <a href="/map">{HOME.footMap}</a>
          <a href="/credits">{NAV.creditsLabel}</a>
        </nav>
      </footer>

      {trailerOpen && <TrailerDialog onClose={() => setTrailerOpen(false)} />}
    </main>
  );
}

/** the space after a word of the title (none after Japanese or Chinese, which set words solid) */
const gap = (w: string) => (/[\u3000-\u9fff\uff00-\uffef]$/.test(w) ? '' : ' ');

/** a line of copy with its emphasis and cited titles (copy/home.ts Rich) */
function Words({ parts }: { parts: Rich }) {
  return <>{parts.map((p, i) => (typeof p === 'string' ? p : 'em' in p ? <em key={i}>{p.em}</em> : <cite key={i}>{p.cite}</cite>))}</>;
}
