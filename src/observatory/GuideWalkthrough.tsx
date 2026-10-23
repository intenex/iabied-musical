import { useId, useRef, useState } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { walkthroughContext, walkthroughIndex, walkthroughSteps, WALKTHROUGH_APPROACHES, WALKTHROUGH_DESTINATIONS, WALKTHROUGH_STARTERS, type WalkthroughApproach } from './guide-walkthrough-model.ts';
import './guide-walkthrough.css';

const stepLabels = { claim: 'The claim', premise: 'An assumption it uses', challenge: 'The strongest challenge', evidence: 'Evidence that could change the picture' };

/** Finite editorial reading guidance. No request, scoring, persistence, or generated reply. */
export function GuideWalkthrough({ initialClaim, onLive, onClaimChange }: { initialClaim?: string; onLive: () => void; onClaimChange: (claimId: string) => void }) {
  const context = walkthroughContext(initialClaim);
  const [claimId, setClaimId] = useState(context.claim?.id ?? '');
  const [approach, setApproach] = useState<WalkthroughApproach>('explain');
  const [index, setIndex] = useState(0);
  const [premise, setPremise] = useState(0);
  const [setAside, setSetAside] = useState(false);
  const [moving, setMoving] = useState(false);
  const card = useRef<HTMLElement>(null);
  const questionMenu = useRef<HTMLDetailsElement>(null);
  const motion = useRef<HTMLDivElement>(null);
  const id = useId();
  const claim = ARGUMENT_CLAIMS.find(item => item.id === claimId);
  const steps = walkthroughSteps(approach);
  const step = steps[index];
  const destination = claim ? WALKTHROUGH_DESTINATIONS[claim.id] : undefined;
  function focusCard() { requestAnimationFrame(() => {
    const element = card.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    const bounds = element.getBoundingClientRect();
    if (bounds.top < 0 || bounds.top > window.innerHeight - 120) element.scrollIntoView({ block: 'start', behavior: 'instant' });
  }); }
  function chooseClaim(next: string) {
    if (questionMenu.current) questionMenu.current.open = false;
    setClaimId(next); onClaimChange(next); setIndex(0); setPremise(0); setSetAside(false); setMoving(false); focusCard();
  }
  function move(next: number) {
    setIndex(next); setMoving(!matchMedia('(prefers-reduced-motion: reduce)').matches); focusCard();
  }
  function cancelMotion() { setMoving(false); motion.current?.getAnimations({ subtree: true }).forEach(animation => animation.cancel()); }
  return <section className="gw-walkthrough" aria-labelledby={`${id}-title`}>
    <header className="gw-intro"><p className="ob-kicker">Authored walkthrough — no AI or code needed</p><h2 id={`${id}-title`}>One question.<br/><em>Room to think.</em></h2><p>Follow a claim, examine an assumption, then keep the challenge. These are this companion’s written explanations, not a generated conversation.</p></header>
    {context.neural && <aside className="gw-origin"><strong>From your workshop: {context.neural.label}</strong><p>This walkthrough examines a related question about {context.neural.claimId === 'generalization' ? 'what a changed test can reveal' : 'what understanding a model requires'}. For the calculation itself, return to your experiment. Your prepared question is also available in the optional live conversation.</p><a href={`#/learn/${context.neural.chapter}`}>Return to {context.neural.label} →</a></aside>}
    {context.unknown && <p className="gw-origin" role="status">There is no authored walkthrough for that topic in this edition. Choose a question below, or {initialClaim?.startsWith('neural-') ? <a href="#/learn">return to the workshop</a> : <a href="#/map">inspect the argument</a>}.</p>}
    {!claim ? <div className="gw-start"><p>Choose a question to begin.</p>{WALKTHROUGH_STARTERS.map(item => <button key={item.id} type="button" onClick={() => chooseClaim(item.id)}><span>{item.question}</span><b aria-hidden="true">↗</b></button>)}</div> : <>
      <div className="gw-topic"><p><span>Question in view</span><strong>{claim.title}</strong></p><details ref={questionMenu}><summary>Change question</summary><div>{ARGUMENT_CLAIMS.map(item => <button key={item.id} type="button" aria-pressed={claim.id === item.id} onClick={() => chooseClaim(item.id)}>{item.title}</button>)}</div></details></div>
      <div className="gw-approaches" role="group" aria-label="Choose your walkthrough approach">{WALKTHROUGH_APPROACHES.map(item => <button key={item.id} type="button" aria-pressed={approach === item.id} onClick={() => { setApproach(item.id); setIndex(0); setMoving(false); focusCard(); }}><strong>{item.label}</strong><span>{item.hint}</span></button>)}</div>
      <div ref={motion} className={`gw-stage${moving ? ' is-moving' : ''}`} onAnimationEnd={() => setMoving(false)}>
        <div className="gw-step-line"><span>Step {index + 1} / {steps.length}</span><span>{WALKTHROUGH_APPROACHES.find(item => item.id === approach)?.label}</span></div>
        <article ref={card} className="gw-card" tabIndex={-1} aria-labelledby={`${id}-step-title`}>
          <p className="ob-kicker">{step === 'claim' ? 'The book’s case, in this companion’s words' : step === 'challenge' || step === 'evidence' ? 'Editorial analysis · keep the question open' : 'A premise to examine, not a proven fact'}</p>
          <h3 id={`${id}-step-title`}>{stepLabels[step]}</h3>
          <p className="gw-statement">{step === 'claim' ? claim.claim : step === 'premise' ? 'Choose an assumption below. Set it aside and notice which supporting link is now in question.' : step === 'challenge' ? claim.challenge : claim.evidenceWouldChange}</p>
          {step === 'premise' && <div className="gw-premises" role="group" aria-label="Choose an assumption">{claim.premises.map((text, number) => <button key={text} type="button" aria-pressed={premise === number} onClick={() => { setPremise(number); setSetAside(false); setMoving(false); }}>Assumption {number + 1}</button>)}</div>}
          {(step === 'claim' || step === 'premise') && <div className={`gw-relation${setAside ? ' is-questioned' : ''}`}>
            <div className="gw-relation-node"><span>ASSUMPTION {premise + 1}</span><p>{claim.premises[premise]}</p></div>
            <div className="gw-connector" aria-hidden="true"><i/><span>{setAside ? '?' : '↓'}</span><i/></div>
            <div className="gw-relation-node gw-claim-node"><span>SUPPORTS THE CASE FOR</span><p>{claim.summary}</p></div>
            <button className="gw-assumption-toggle" type="button" aria-pressed={setAside} onClick={() => { setSetAside(value => !value); setMoving(!matchMedia('(prefers-reduced-motion: reduce)').matches); }}>{setAside ? 'Restore this assumption' : 'Set this assumption aside'}</button>
            <p className="gw-relation-reading" role="status">{setAside ? 'This supporting link is now in question. That weakens this route to the claim; it does not prove the opposite.' : 'The argument uses this assumption. The line shows proposed support, not a proof or a probability.'}</p>
          </div>}
          {step === 'challenge' && <div className="gw-boundary"><strong>What remains open</strong><p>{claim.uncertainty}</p></div>}
          {step === 'evidence' && <p className="gw-boundary">This is evidence to look for, not a report that the test has already succeeded. Follow the original sources to check what was actually established.</p>}
          <details className="gw-sources" key={`${claim.id}-${step}`}><summary>Optional: sources &amp; where this comes from</summary><p>These references locate the reasoning. They do not independently establish the whole claim.</p>{claim.locators.map((locator, number) => <p key={number}>{locator.chapter}{locator.section ? ` · ${locator.section}` : ''}</p>)}{claim.sources.map(source => <a key={`${source.url}-${source.label}`} href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗</a>)}<a href={`#/map/${claim.id}`}>Inspect the full claim in the Argument Atlas →</a></details>
        </article>
        <div className="gw-controls"><button type="button" disabled={index === 0} onClick={() => move(walkthroughIndex(index, -1))}>← Previous</button>{index < steps.length - 1 ? <button className="ob-button ob-button-primary" type="button" onClick={() => move(walkthroughIndex(index, 1))}>Next: {stepLabels[steps[index + 1]].toLowerCase()} →</button> : destination && <a className="ob-button ob-button-primary" href={destination.href}>{destination.label} →</a>}</div>
        {moving && <button type="button" className="gw-stop-motion" onClick={cancelMotion}>Stop this transition</button>}
      </div>
    </>}
    <footer className="gw-live-invitation"><div><strong>Want to ask in your own words?</strong><p>The optional live AI guide needs the host’s invitation code. You choose what to send.</p></div><button type="button" onClick={onLive}>Open live conversation →</button></footer>
    <p className="gw-privacy">This walkthrough sends no question, records no belief, and adds no practice score. Your choices last while this room stays open.</p>
  </section>;
}
