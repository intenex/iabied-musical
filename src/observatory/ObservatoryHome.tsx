import { useId, useState, type CSSProperties } from 'react';
import { SameAnswerExperiment } from './SameAnswerExperiment.tsx';
import { WorkshopInvitation } from './WorkshopInvitation.tsx';
import { LuminousField } from './LuminousField.tsx';
import './observatory-home.css';

const STOPS = [
  { id: 'build', label: 'Build', x: 10, y: 64, color: '#91d3c5', eyebrow: 'Begin inside the machine', question: 'How does a machine learn?', text: 'Change a weight. Watch a signal change. Then let examples teach an entire tiny network.', main: 'Build your first neuron', href: '#/learn/neuron', related: [{ title: 'Go straight to training', href: '#/learn/training' }, { title: 'Open a transformer', href: '#/learn/transformer' }] },
  { id: 'test', label: 'Test', x: 29, y: 32, color: '#edbd74', eyebrow: 'Look beyond the score', question: 'What did it actually learn?', text: 'Give four rules a revealing new test. Find out why identical scores can hide very different behavior.', main: 'Try the Training Mirror', href: '#/mirror', related: [{ title: 'Train away a shortcut', href: '#/learn/generalization' }, { title: 'Inspect the original research', href: '#/research/goal-misgeneralization' }] },
  { id: 'decide', label: 'Decide', x: 49, y: 60, color: '#a5bddb', eyebrow: 'Take the controls', question: 'What would you ask it to do?', text: 'Give a machine one simple goal. Discover the gap between a number and what you meant.', main: 'Enter the Wish Machine', href: '#/wish', related: [{ title: 'Make a launch decision', href: '#/deployment' }, { title: 'Build a treaty that holds', href: '#/treaty' }] },
  { id: 'challenge', label: 'Challenge', x: 70, y: 25, color: '#bba4dc', eyebrow: 'Keep your right to disagree', question: 'Does the argument follow?', text: 'Trace each premise. Challenge the strongest version of the case. Keep what persuades you; question the rest.', main: 'Unfold the Argument Atlas', href: '#/map', related: [{ title: 'Bring your strongest objection', href: '#/objections' }, { title: 'Put both sides on trial', href: '#/court' }] },
  { id: 'imagine', label: 'Imagine', x: 90, y: 58, color: '#e0a38b', eyebrow: 'Make room for a future', question: 'What is worth preserving?', text: 'Visit a possible tomorrow. Describe what you hope we keep, and what could change your mind.', main: 'Write a letter from tomorrow', href: '#/future', related: [{ title: 'Talk through a question', href: '#/guide' }, { title: 'Keep a private field note', href: '#/notebook' }] },
] as const;
type Stop = typeof STOPS[number];

function RouteGlyph({ id, small = false }: { id: string; small?: boolean }) {
  const key = `route-${useId().replace(/:/g, '')}`;
  return <svg viewBox="0 0 140 140" aria-hidden="true" className={small ? 'oh-route-glyph is-small' : 'oh-route-glyph'}>
    <defs>
      <linearGradient id={`${key}-metal`} x1="0" y1="0" x2="1" y2=".8"><stop stopColor="#f4fdff"/><stop offset=".18" stopColor="#a0c7e2"/><stop offset=".36" stopColor="#263950"/><stop offset=".5" stopColor="#ddf4ff"/><stop offset=".64" stopColor="#668cae"/><stop offset="1" stopColor="#101c35"/></linearGradient>
      <linearGradient id={`${key}-glass`} x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#f0fdff" stopOpacity=".86"/><stop offset=".17" stopColor="currentColor" stopOpacity=".65"/><stop offset=".6" stopColor="#0c1a3b" stopOpacity=".55"/><stop offset="1" stopColor="currentColor" stopOpacity=".9"/></linearGradient>
      <radialGradient id={`${key}-bloom`}><stop stopColor="currentColor" stopOpacity=".35"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="70" cy="75" rx="69" ry="64" fill={`url(#${key}-bloom)`}/>
    {id === 'build' && <g stroke="#d5f7ff" strokeWidth=".6"><path d="m23 78 54-37 42 27-54 38Z" fill={`url(#${key}-glass)`}/><path d="m23 78 42 28v7L23 85Z" fill="#244557"/><path d="m25 52 54-37 42 27-54 38Z" fill={`url(#${key}-glass)`}/><path d="m25 52 42 28v7L25 59Z" fill="#31566b"/><path d="m45 52 34-23 21 14-34 23Z" fill={`url(#${key}-metal)`}/><path d="M79 29v36m-34-13v26m55-35v27" stroke="currentColor" strokeOpacity=".5"/></g>}
    {id === 'test' && <g stroke="#d5f7ff" strokeWidth=".6"><path d="m20 42 40-14 13 71-40 14Z" fill={`url(#${key}-glass)`}/><path d="m70 29 43 20-22 66-42-21Z" fill={`url(#${key}-metal)`}/><path d="m72 35 34 16-18 56-33-16Z" fill={`url(#${key}-glass)`}/><path d="M10 76h119" stroke="currentColor" strokeWidth="1.2"/><circle cx="44" cy="76" r="3" fill="#e9ffff"/><circle cx="90" cy="76" r="3" fill="#e9ffff"/></g>}
    {id === 'decide' && <g stroke="#d5f7ff" strokeWidth=".6"><path d="m70 16 38 73-38 25-38-25Z" fill={`url(#${key}-metal)`}/><path d="m70 16 6 73-6 25-38-25Z" fill={`url(#${key}-glass)`}/><path d="m32 89 38-12 38 12-38 25Z" fill="#16384c" fillOpacity=".8"/><path d="M10 98 63 70l60-37M75 79l45 21" fill="none" stroke="currentColor" strokeWidth="1.5"/><path d="M10 98h15m98-65-4 13m1 54-14 1" fill="none" stroke="#e9ffff"/></g>}
    {id === 'challenge' && <g stroke="#e3eaff" strokeWidth=".6"><path d="m14 53 49-28 64 32-49 32Z" fill={`url(#${key}-metal)`}/><path d="m29 96 19-65 62 18-18 66Z" fill={`url(#${key}-glass)`}/><path d="m43 86 12-42 42 12-13 43Z" fill="#1b2347" fillOpacity=".9"/><path d="m14 53 64 36 49-32M29 96l63 19" fill="none" stroke="#edf5ff" strokeWidth="1.1"/><path d="m55 44 29 55M43 86l54-30" stroke="currentColor" strokeWidth="1.5"/></g>}
    {id === 'imagine' && <g stroke="#f7eeff" strokeWidth=".6"><path d="M20 93c13-57 55-80 99-24l-8 17c-36-43-64-34-84 21Z" fill={`url(#${key}-metal)`}/><path d="M27 107c16-46 49-69 84-21l-7 13c-30-34-50-20-67 18Z" fill={`url(#${key}-glass)`}/><path d="m20 93 7 14m92-38-8 17" stroke="#fff4e7"/><path d="M17 112h106M29 122h82" stroke="currentColor" strokeOpacity=".65"/><circle cx="72" cy="65" r="10" fill={`url(#${key}-glass)`} stroke="#fff0db"/></g>}
  </svg>;
}

function EvidenceAperture() {
  const key = `evidence-${useId().replace(/:/g, '')}`;
  return <svg viewBox="0 0 320 280" aria-hidden="true"><defs><linearGradient id={`${key}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e8faff" stopOpacity=".9"/><stop offset=".2" stopColor="#93b8ed" stopOpacity=".5"/><stop offset=".5" stopColor="#1a2752" stopOpacity=".4"/><stop offset="1" stopColor="#bcb0f4" stopOpacity=".8"/></linearGradient><linearGradient id={`${key}-rim`}><stop stopColor="#f3feff"/><stop offset=".3" stopColor="#83c7f0"/><stop offset=".6" stopColor="#8f8ddb"/><stop offset="1" stopColor="#d1c4ff"/></linearGradient><radialGradient id={`${key}-bloom`}><stop stopColor="#859dff" stopOpacity=".35"/><stop offset="1" stopColor="#859dff" stopOpacity="0"/></radialGradient></defs><ellipse cx="160" cy="145" rx="150" ry="132" fill={`url(#${key}-bloom)`}/><g stroke={`url(#${key}-rim)`} strokeWidth="1"><path d="m42 81 113-48 122 65-113 58Z" fill={`url(#${key}-glass)`}/><path d="m42 81 3 100 119 65V156Z" fill={`url(#${key}-glass)`}/><path d="m164 156 113-58-3 100-110 48Z" fill={`url(#${key}-glass)`}/></g><path d="m65 88 89-36 99 49-89 44Z" fill="none" stroke="#ecf7ff" strokeOpacity=".6"/><g fill="none" stroke="#d8eaff" strokeWidth="1.1" opacity=".7"><path d="m77 93 74-30m-56 39 74-30m-56 39 74-30m-54 40 74-30"/><path d="m68 120 69 36m-69-20 69 36m-69-20 49 26"/></g><path d="m36 210 255-100" stroke="#b8eaff" strokeOpacity=".4"/><path d="m164 156 113-58m-113 58v90" stroke="#e9f9ff" strokeWidth="1.5"/><circle cx="164" cy="156" r="3" fill="#e8ffff"/></svg>;
}

function StopDetail({ stop }: { stop: Stop }) {
  return <div className="oh-stop-detail" style={{ '--oh-stop': stop.color } as CSSProperties}>
    <p className="oh-eyebrow">{stop.eyebrow}</p><h3>{stop.question}</h3><p className="oh-stop-description">{stop.text}</p><a className="oh-route-action" href={stop.href}>{stop.main}<span aria-hidden="true">↗</span></a><div className="oh-related">{stop.related.map(link => <a href={link.href} key={link.href}>{link.title}<span aria-hidden="true">→</span></a>)}</div>
  </div>;
}

function LearningLandscape() {
  const [selected, setSelected] = useState(0);
  const stop = STOPS[selected];
  return <section className="oh-landscape-section" aria-labelledby="oh-landscape-title" id="oh-landscape" tabIndex={-1}>
    <div className="oh-section-head"><div><p className="oh-eyebrow">Follow your curiosity</p><h2 id="oh-landscape-title">There’s more than<br/><em>one way into the future.</em></h2></div><p>Choose the question<br/>you want to open.</p></div>
    <div className="oh-question-rail" role="group" aria-label="Choose a learning question">{STOPS.map((s,i)=><button key={s.id} className="oh-map-stop" style={{'--oh-stop':s.color} as CSSProperties} onClick={()=>setSelected(i)} aria-pressed={selected===i} aria-controls="oh-selected-question"><span>0{i+1}</span><strong>{s.label}</strong><i aria-hidden="true">{selected===i?'↘':'↗'}</i></button>)}</div>
    <div className="oh-landscape-stage" id="oh-selected-question" style={{'--oh-stop':stop.color} as CSSProperties}><div className="oh-question-art" aria-hidden="true"><span className="oh-question-orbit"/><RouteGlyph id={stop.id}/><span className="oh-question-art-caption">0{selected+1} / {stop.label}</span></div><StopDetail stop={stop}/></div>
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

export function ObservatoryHome() {
  return <div className="oh-home">
    <section className="oh-hero" aria-labelledby="oh-hero-title"><div className="oh-hero-copy"><p className="oh-eyebrow"><span className="oh-small-star" aria-hidden="true">✧</span> Your first encounter</p><h1 id="oh-hero-title">Same answer.<br/><em>Different reasons.</em></h1><p className="oh-hero-lede">Three programs choose the star.<br/>What are they really following?</p><p className="oh-hero-instruction">Change one detail. Run a test.<br/>Find the rule hiding inside the answer.</p><a className="oh-explore-link" href="#/journey">Or find a learning trail <span aria-hidden="true">↗</span></a><figure className="oh-hero-art"><LuminousField/><figcaption>A question taking shape.</figcaption></figure></div><SameAnswerExperiment/></section>
    <div className="oh-inference"><span className="oh-inference-symbol" aria-hidden="true">↳</span><p>A successful answer is a clue.<br/><em>It isn’t the whole explanation.</em></p><a href="#/learn/generalization">Investigate the shortcut <span aria-hidden="true">→</span></a></div>
    <LearningLandscape/>
    <WorkshopInvitation/>
    <section className="oh-evidence"><div className="oh-evidence-art"><EvidenceAperture/><span>Sources. Methods. Limits.</span></div><div><p className="oh-eyebrow">Curiosity needs somewhere to look</p><h2>Go beyond<br/><em>the demonstration.</em></h2><p>The rooms use toy models to open questions. The research collection follows those questions into real experiments—with methods, original sources, and the limits left visible.</p><a className="oh-route-action" href="#/research">Enter the Evidence Observatory <span aria-hidden="true">↗</span></a></div><div className="oh-evidence-side"><span>Start with a question</span><a href="#/research/goal-misgeneralization">Can a system learn the wrong goal? →</a><a href="#/research/toy-superposition">Where do concepts live in a network? →</a><a href="#/sources">How this companion uses its sources →</a></div></section>
    <section className="oh-bottom"><details className="oh-directory"><summary>Every room, at a glance <span aria-hidden="true">+</span></summary><div>{ALL_ROOMS.map(([title, href, description]) => <a key={href} href={href}><strong>{title}</strong><span>{description} <b aria-hidden="true">↗</b></span></a>)}</div></details><div className="oh-bargain"><span aria-hidden="true">✧</span><p>Try the idea. Inspect the evidence.<br/><em>Keep your right to disagree.</em></p><a href="#/notebook">Leave yourself a thought →</a></div></section>
  </div>;
}
