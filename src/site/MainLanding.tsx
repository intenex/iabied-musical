import { useEffect, useRef } from 'react';
import { SONGS } from '../content/catalog.ts';
import { SameAnswerExperiment } from '../observatory/SameAnswerExperiment.tsx';
import { LuminousField } from '../observatory/LuminousField.tsx';
import './main-landing.css';

const doors = [
  { label: 'Play with an idea', action: 'Try the Wish Machine', href: '/explore/#/wish', detail: 'Give a machine a goal. See what you left out.', symbol: '↗' },
  { label: 'Start with a two-minute experiment', action: 'Explore the companion', href: '/explore/#/home/try', detail: 'Change one example. Uncover three different rules.', symbol: '↗' },
] as const;

export function MainLanding() {
  const landing = useRef<HTMLElement>(null);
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
      <div className="ml-edition"><span>A story about AI. A future about us.</span><span>{SONGS.length} songs · No background needed</span></div>
      <section className="ml-hero">
        <div className="ml-title-block">
          <p className="ml-kicker"><span className="ml-live-mark" aria-hidden="true"/> The interactive musical</p>
          <h1 id="ml-title"><span>If anyone<br/>{' '}builds it,</span><em>{' '}everyone dies<span className="ml-period">.</span></em></h1>
          <p className="ml-intro">We want machines to help us. What if a powerful AI follows the goal we gave it, and misses what we meant?</p>
          <p className="ml-story-note">A big question. Nineteen songs. Come for the story, and decide what you think.</p>
          <a className="ml-primary" href="#/show"><span aria-hidden="true">▶</span> Watch the musical <span aria-hidden="true">↗</span></a>
          <p className="ml-watch-note">Start at the beginning. Follow the words as you listen.</p>
        </div>
        <LuminousField className="ml-future-art"/>
      </section>
      <p className="ml-credit">Inspired by the book <i>If Anyone Builds It, Everyone Dies.</i>{' '}<a href="/explore/#/sources">About the book and this adaptation →</a></p>
      <section className="ml-after-story" aria-labelledby="ml-after-title"><div><p className="ml-kicker">When you want to go further</p><h2 id="ml-after-title">The story opens a question.<br/><em>You can explore it yourself.</em></h2></div><p>No technical background. No required conclusion.<br/>Try one small idea, or follow your curiosity.</p></section>
      <nav className="ml-door-switch" aria-label="Explore the ideas behind the musical">{doors.map((entry) => <a key={entry.href} href={entry.href}><span className="ml-path-copy"><small>{entry.label}</small><strong>{entry.action}</strong><span>{entry.detail}</span></span><b aria-hidden="true">{entry.symbol}</b></a>)}</nav>
      <details className="ml-first-play"><summary><span><small>A two-minute experiment</small><strong>Same answer. Different reasons.</strong></span><span aria-hidden="true">+</span></summary><div className="ml-first-play-body"><header><h2>What did it actually learn?</h2><p>Three programs choose the star. Change one detail to uncover the different rules behind the same answer.</p></header><SameAnswerExperiment nextHref="/explore/#/learn/generalization"/></div></details>
      <details className="ml-invitation"><summary>More questions to explore <span aria-hidden="true">+</span></summary><div className="ml-invitation-links"><a href="/explore/#/learn"><span>How does a neural network learn?</span><small>Build one and see ↗</small></a><a href="/explore/#/objections"><span>What if the argument is wrong?</span><small>Start with your strongest doubt ↗</small></a><a href="/explore/#/research"><span>What have researchers actually found?</span><small>Inspect the evidence ↗</small></a></div></details>
      <footer className="ml-footer"><span>No background required. No required conclusion.</span><a href="/explore/#/journey">Find a place to begin →</a></footer>
    </div>
  </main>;
}
