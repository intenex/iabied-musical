import { useEffect, useRef } from 'react';
import { SONGS } from '../content/catalog.ts';
import { SameAnswerExperiment } from '../observatory/SameAnswerExperiment.tsx';
import { LuminousField } from '../observatory/LuminousField.tsx';
import './main-landing.css';

const doors = [
  { label: 'The musical', action: 'Take your seat', href: '#/show', detail: 'Songs, scenes, and a future still unwritten.', symbol: '♪' },
  { label: 'Try an experiment', action: 'Play the Wish Machine', href: '/explore/#/wish', detail: 'Give a machine a goal. See what you left out.', symbol: '⌁' },
  { label: 'Learn at your pace', action: 'Find a learning trail', href: '/explore/#/journey', detail: 'Start with one neuron or your strongest doubt.', symbol: '✧' },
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
      <div className="ml-edition"><span>Music. Machines. Possible futures.</span><span>{SONGS.length} songs · A world of questions</span></div>
      <section className="ml-hero">
        <div className="ml-title-block">

          <p className="ml-kicker"><span className="ml-live-mark" aria-hidden="true"/> A musical about the future of intelligence</p>
          <h1 id="ml-title"><span>If anyone<br/>{' '}builds it,</span><em>everyone dies<span className="ml-period">.</span></em></h1>
          <p className="ml-intro">An extraordinary claim deserves more than a chorus. Enter the story. Play with the ideas. Decide what you think.</p>
          <a className="ml-primary" href="#/show"><span aria-hidden="true">▶</span> Watch the musical <span aria-hidden="true">↗</span></a><figure className="ml-future-art"><LuminousField className="ml-title-sculpture"/><figcaption><span aria-hidden="true"/>A future still unwritten.</figcaption></figure>
        </div>
        <div className="ml-first-play">
          <header><span className="ml-kicker"><b className="ml-experiment-index">00</b> Your first encounter</span><h2>Same answer.<br/><em>Different reasons.</em></h2><p>Three programs. One answer. Change the example and discover what each one follows.</p></header>
          <SameAnswerExperiment nextHref="/explore/#/learn/generalization"/>
        </div>
      </section>
      <p className="ml-credit">Inspired by the book <i>If Anyone Builds It, Everyone Dies.</i>{' '}<a href="/explore/#/sources">About the book and this adaptation →</a></p>
      <nav className="ml-door-switch" aria-label="Choose your way into the experience">{doors.map((entry, index) => <a key={entry.href} href={entry.href}><span className="ml-path-symbol" aria-hidden="true">{entry.symbol}</span><span className="ml-path-copy"><small>0{index + 1} · {entry.label}</small><strong>{entry.action}</strong><span>{entry.detail}</span></span><b aria-hidden="true">↗</b></a>)}</nav>
      <section className="ml-invitation" aria-labelledby="ml-invitation-title"><div><p className="ml-kicker">Bring your curiosity. Keep your skepticism.</p><h2 id="ml-invitation-title">You don’t have to arrive<br /><em>with an answer.</em></h2></div><div className="ml-invitation-links"><a href="/explore/#/learn"><span>How does a neural network learn?</span><small>Build one and see ↗</small></a><a href="/explore/#/objections"><span>What if the argument is wrong?</span><small>Start with your strongest doubt ↗</small></a><a href="/explore/#/research"><span>What have researchers actually found?</span><small>Inspect the evidence ↗</small></a></div></section>
      <footer className="ml-footer"><span>No background required. No required conclusion.</span><a href="/explore/#/journey">Find a place to begin →</a></footer>
    </div>
  </main>;
}
