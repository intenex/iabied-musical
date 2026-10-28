import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { SONGS } from '../content/catalog.ts';
import { MusicalInvitation } from './MusicalInvitation.tsx';
import './main-landing.css';

const SameAnswerExperiment = lazy(() => import('../observatory/SameAnswerExperiment.tsx').then(module => ({ default: module.SameAnswerExperiment })));

export function MainLanding() {
  const landing = useRef<HTMLElement>(null);
  const [companionOpen, setCompanionOpen] = useState(false);
  useEffect(() => {
    const nav = landing.current?.parentElement?.querySelector<HTMLElement>(':scope > .topbar .companion-site-nav');
    if (!nav) return;
    let frame = 0;
    const revealFocusedLink = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('.navbtn')) return;
      cancelAnimationFrame(frame);
      // Native focus can leave a partly visible link clipped in a scroll rail.
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== target) return;
        const rail = nav.getBoundingClientRect(), item = target.getBoundingClientRect();
        if (item.right > rail.right) nav.scrollBy({ left: item.right - rail.right + 8, behavior: 'instant' });
        else if (item.left < rail.left) nav.scrollBy({ left: item.left - rail.left - 8, behavior: 'instant' });
      });
    };
    nav.addEventListener('focusin', revealFocusedLink);
    return () => { cancelAnimationFrame(frame); nav.removeEventListener('focusin', revealFocusedLink); };
  }, []);
  return <main ref={landing} className="ml-landing" aria-labelledby="ml-title">
    <div className="ml-shell">
      <div className="ml-edition"><span>A brother. A sister. One long night.</span><span>{SONGS.length} original songs</span></div>
      <section className="ml-hero">
        <div className="ml-title-block">
          <p className="ml-kicker"><span aria-hidden="true">✦</span> An original musical</p>
          <h1 id="ml-title"><span>If anyone<br/>{' '}builds it,</span><em>{' '}everyone dies<span className="ml-period">.</span></em></h1>
          <p className="ml-intro">His dream job is building the world’s smartest AI. His sister has until morning to talk him out of it.</p>
          <a className="ml-primary" href="#/show"><span aria-hidden="true">▶</span> Watch the musical <span aria-hidden="true">↗</span></a>
          <p className="ml-watch-note">Follow the story. Lyrics on screen.</p>
        </div>
        <div className="ml-film-block"><div className="ml-scene-setting"><span>Official musical trailer</span><span>Music & visuals</span></div><MusicalInvitation/><p className="ml-film-line">One offer letter.<br/><em>The future of everything.</em></p></div>
      </section>
      <section className="ml-show-pitch" aria-labelledby="ml-show-pitch-title"><div><p className="ml-kicker">An overnight argument. A world of music.</p><h2 id="ml-show-pitch-title">The future is enormous.<br/><em>The night is personal.</em></h2></div><div className="ml-show-copy"><p>Felix wants the job. June wants her brother to hear her out. Between midnight and nine, their kitchen-table argument turns into dark pop, spy-thriller swagger, folk duets and a gospel finale.</p><p className="ml-range-note">Funny, frightened, hopeful. Sometimes in the same song.</p></div></section>
      <div className="ml-music-range" aria-label="A few of the musical’s nineteen songs"><p><span>Dark pop</span><strong>Easy Call</strong></p><p><span>Spy-thriller heist</span><strong>Go Hard</strong></p><p><span>Indie folk duet</span><strong>Correct Nest</strong></p><p><span>Gospel-pop finale</span><strong>Where There’s Life</strong></p></div>
      <p className="ml-credit">Inspired by the book <i>If Anyone Builds It, Everyone Dies.</i>{' '}<a href="/explore/#/sources">About the book & this adaptation ↗</a></p>
      <details className="ml-companion" onToggle={event => setCompanionOpen(event.currentTarget.open)}><summary><span><small>For the curious</small>Explore the ideas behind the show</span><b aria-hidden="true">+</b></summary>{companionOpen ? <div className="ml-companion-body"><nav className="ml-companion-links" aria-label="Explore the musical’s companion"><a href="/explore/#/wish"><strong>Try the Wish Machine</strong><span>Give a machine a goal. See what you left out. ↗</span></a><a href="/explore/#/objections"><strong>Bring your strongest doubt</strong><span>Explore the argument and the objections. ↗</span></a><a href="/explore/#/research"><strong>Look at the evidence</strong><span>Research, real incidents and sources. ↗</span></a></nav><div className="ml-companion-lab"><header><p className="ml-kicker">A two-minute experiment</p><h3>Same answer. Different reasons.</h3><p>Three programs choose the star. Change one detail to uncover their different rules.</p></header><Suspense fallback={<p>Opening the experiment…</p>}><SameAnswerExperiment nextHref="/explore/#/learn/generalization"/></Suspense></div></div> : null}</details>
      <footer className="ml-footer"><span>No technical background needed.</span><a href="#/show">Take your seat <span aria-hidden="true">↗</span></a></footer>
    </div>
  </main>;
}
