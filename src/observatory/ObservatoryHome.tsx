import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { SameAnswerExperiment } from './SameAnswerExperiment.tsx';
import { WorkshopInvitation } from './WorkshopInvitation.tsx';
import { LuminousField } from './LuminousField.tsx';
import { HomeRouteIllustration } from './HomeRouteIllustration.tsx';
import './observatory-home.css';

const STOPS = [
  { id: 'build', label: 'Build', preview: 'How does it learn?', x: 10, y: 64, color: '#91d3c5', eyebrow: 'Begin inside the machine', question: 'How does a machine learn?', text: 'Teach one small model with an example. Watch its answer move closer, then try a different input.', main: 'Build your first neuron', href: '#/learn/neuron', related: [{ title: 'Go straight to training', href: '#/learn/training' }, { title: 'Open a transformer', href: '#/learn/transformer' }] },
  { id: 'test', label: 'Test', preview: 'What did it learn?', x: 29, y: 32, color: '#edbd74', eyebrow: 'Look beyond the score', question: 'What did it actually learn?', text: 'Try a new test on two rules that gave the same answer. See how a hidden difference becomes visible.', main: 'Try the Training Mirror', href: '#/mirror', related: [{ title: 'Train away a shortcut', href: '#/learn/generalization' }, { title: 'Inspect the original research', href: '#/research/goal-misgeneralization' }] },
  { id: 'decide', label: 'Decide', preview: 'What did I leave out?', x: 49, y: 60, color: '#a5bddb', eyebrow: 'Take the controls', question: 'What would you ask it to do?', text: 'Choose what a planner must preserve. See what happens when two requests cannot both fit.', main: 'Enter the Wish Machine', href: '#/wish', related: [{ title: 'Make a launch decision', href: '#/deployment' }, { title: 'Build a treaty that holds', href: '#/treaty' }] },
  { id: 'challenge', label: 'Challenge', preview: 'Does that follow?', x: 70, y: 25, color: '#bba4dc', eyebrow: 'Keep your right to disagree', question: 'Does the argument follow?', text: 'Break the argument into small claims. Read both sides and decide which parts make sense to you.', main: 'Unfold the Argument Atlas', href: '#/map', related: [{ title: 'Bring your strongest objection', href: '#/objections' }, { title: 'Put both sides on trial', href: '#/court' }] },
  { id: 'imagine', label: 'Imagine', preview: 'Who gets to benefit?', x: 90, y: 58, color: '#e0a38b', eyebrow: 'Make room for a future', question: 'What is worth preserving?', text: 'If AI helps us create more, who gets to benefit? Change who can use one imagined library.', main: 'Write a letter from tomorrow', href: '#/future', related: [{ title: 'Talk through a question', href: '#/guide' }, { title: 'Keep a private field note', href: '#/notebook' }] },
] as const;
type Stop = typeof STOPS[number];

function StopDetail({ stop }: { stop: Stop }) {
  return <div className="oh-stop-detail" style={{ '--oh-stop': stop.color } as CSSProperties}>
    <a className="oh-route-action" href={stop.href}>{stop.main}<span aria-hidden="true">↗</span></a><details className="oh-related-disclosure"><summary>More on this question <span aria-hidden="true">+</span></summary><div className="oh-related">{stop.related.map(link => <a href={link.href} key={link.href}>{link.title}<span aria-hidden="true">→</span></a>)}</div></details>
  </div>;
}

function LearningLandscape() {
  const [selected, setSelected] = useState(0);
  const stop = STOPS[selected];
  return <section className="oh-landscape-section" aria-labelledby="oh-landscape-title" id="oh-landscape" tabIndex={-1}>
    <div className="oh-section-head"><div><p className="oh-eyebrow">When you’re ready to go further</p><h2 id="oh-landscape-title">Explore the ideas.<br/><em>One question at a time.</em></h2></div><p>Choose a question.<br/> Try a small, working example.</p></div>
    <div className="oh-question-rail" role="group" aria-label="Choose a learning question">{STOPS.map((s,i)=><button key={s.id} className="oh-map-stop" style={{'--oh-stop':s.color} as CSSProperties} onClick={()=>setSelected(i)} aria-label={`0${i+1} ${s.label}`} aria-describedby={`oh-door-${s.id}`} aria-pressed={selected===i} aria-controls="oh-selected-question"><span>0{i+1}</span><strong>{s.label}<small id={`oh-door-${s.id}`}>{s.preview}</small></strong><i aria-hidden="true">{selected===i?'↘':'↗'}</i></button>)}</div>
    <div className="oh-landscape-stage" id="oh-selected-question" style={{'--oh-stop':stop.color} as CSSProperties}><div className="oh-question-intro"><p className="oh-eyebrow">{stop.eyebrow}</p><h3>{stop.question}</h3><p className="oh-stop-description">{stop.text}</p></div><div className="oh-question-art"><HomeRouteIllustration key={stop.id} kind={stop.id}/></div><StopDetail stop={stop}/></div>
    <div className="oh-guided-route"><span><i aria-hidden="true">⌁</i> Prefer a little company along the way?</span><a href="#/journey">Take the guided journey <span aria-hidden="true">→</span></a></div>
  </section>;
}

const ALL_ROOMS = [
  ['The Neural Workshop', '#/learn', 'Build & train a tiny network'],
  ['The Wish Machine', '#/wish', 'Specify a goal'],
  ['The Decision Room', '#/deployment', 'Choose the safeguards'],
  ['The Training Mirror', '#/mirror', 'Design a revealing test'],
  ['The Treaty Table', '#/treaty', 'Change the incentives'],
  ['The Argument Atlas', '#/map', 'Inspect every premise'],
  ['The Skeptic’s Desk', '#/objections', 'Bring your strongest doubt'],
  ['The Court of Possible Futures', '#/court', 'Build both sides of the case'],
  ['A Letter from Tomorrow', '#/future', 'Describe a possible future'],
  ['The Evidence Observatory', '#/research', 'Follow original sources'],
  ['The Dialogue Room', '#/guide', 'Talk through a question'],
  ['Your Field Notes', '#/notebook', 'Keep a private thought'],
  ['Your Learning Constellation', '#/progress', 'Revisit your discoveries'],
  ['The Reading Room', '#/sources', 'Book, sources & method'],
] as const;

export function ObservatoryHome({ startAtExperiment = false }: { startAtExperiment?: boolean }) {
  const [experimentOpen, setExperimentOpen] = useState(startAtExperiment);
  const firstExperiment = useRef<HTMLElement>(null);
  useEffect(() => {
    setExperimentOpen(startAtExperiment);
    if (!startAtExperiment) return;
    // Let the route's own scroll reset finish before honoring this explicit entry.
    const frame = requestAnimationFrame(() => {
      firstExperiment.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      firstExperiment.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [startAtExperiment]);
  function exploreBelow() {
    setExperimentOpen(true);
    requestAnimationFrame(() => {
      firstExperiment.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      firstExperiment.current?.focus({ preventScroll: true });
    });
  }
  return <div className="oh-home">
    <section className="oh-hero" aria-labelledby="oh-hero-title"><div className="oh-hero-copy"><p className="oh-eyebrow">An original musical</p><h1 id="oh-hero-title">If anyone<br/>{' '}builds it,<br/><em>{' '}everyone dies.</em></h1><p className="oh-hero-lede">Nineteen songs about powerful AI, human hopes, and the future we’re building.</p><p className="oh-hero-story">Come for the story. Decide what you think.</p><a className="oh-watch-musical" href="/#/show"><span aria-hidden="true">▶</span> Watch the musical <span aria-hidden="true">↗</span></a><button className="oh-explore-below" onClick={exploreBelow}>Or explore the ideas below <span aria-hidden="true">↓</span></button></div><LuminousField className="oh-hero-art" presentation="story"/></section>
    <details className="oh-experiment-disclosure" open={experimentOpen} onToggle={event => setExperimentOpen(event.currentTarget.open)}><summary><span><small>A two-minute experiment</small><strong>Can the same answer hide different rules?</strong></span><span className="oh-disclosure-state"><span>{experimentOpen ? 'Close' : 'Try it'}</span><b aria-hidden="true">+</b></span></summary>
    <section ref={firstExperiment} className="oh-first-experiment" id="oh-first-experiment" aria-labelledby="oh-first-title" tabIndex={-1}><header><p className="oh-eyebrow">Start with one small question</p><h2 id="oh-first-title">Same answer.<br/><em>Different reasons.</em></h2><p>Three programs choose the star. Change one detail to uncover the different rules behind the same answer.</p><span>Two minutes. No background needed.</span>{startAtExperiment && <a className="oh-entry-story" href="/#/show">Watch the musical instead <span aria-hidden="true">↗</span></a>}</header><SameAnswerExperiment/></section>
    <div className="oh-inference"><p>A good answer doesn’t tell you<br/><em>what a machine actually learned.</em></p><a href="#/learn/generalization">Investigate the shortcut <span aria-hidden="true">→</span></a></div>
    </details>
    <LearningLandscape/>
    <details className="oh-deeper-workshop"><summary><span><small>Go deeper, one step at a time</small><strong>Build your own tiny neural network.</strong></span><span aria-hidden="true">+</span></summary><WorkshopInvitation/></details>
    <details className="oh-source-disclosure"><summary><span><small>Research & real incidents</small><strong>What has happened beyond the examples?</strong></span><span aria-hidden="true">+</span></summary><section className="oh-evidence"><div><p className="oh-eyebrow">Beyond the demonstration</p><h2>Read the research.<br/><em>Inspect the sources.</em></h2><p>Small examples help us ask questions. Real experiments give us evidence. Read what happened, where it came from, and what it can tell us.</p><a className="oh-route-action" href="#/research">Explore the research <span aria-hidden="true">↗</span></a></div><div className="oh-evidence-side"><span>Start with a question</span><a href="#/research/goal-misgeneralization">Can a system learn the wrong goal? →</a><a href="#/research/toy-superposition">How does a network store what it learns? →</a><a href="#/sources">How this companion uses its sources →</a></div></section></details>
    <section className="oh-bottom"><details className="oh-directory"><summary>Every room, at a glance <span aria-hidden="true">+</span></summary><div>{ALL_ROOMS.map(([title, href, description]) => <a key={href} href={href}><strong>{title}</strong><span>{description} <b aria-hidden="true">↗</b></span></a>)}</div></details><div className="oh-bargain"><span aria-hidden="true">✧</span><p>Try the idea. Inspect the evidence.<br/><em>Keep your right to disagree.</em></p><a href="#/notebook">Leave yourself a thought →</a></div></section>
  </div>;
}
