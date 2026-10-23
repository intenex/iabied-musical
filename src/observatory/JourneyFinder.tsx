import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { JOURNEYS, type JourneyStop } from './journey-model.ts';
import { chooseFinderStop, chooseFinderTrail, createFinderSelection, finderPreview } from './journey-finder-model.ts';
import { useLearningProgress } from './learning-store.ts';
import { useDurableNotebook, useNotebook } from './notebook-store.ts';
import { useHomeMotion } from './home-motion.ts';
import './journey-finder.css';

const routeNotes: Record<string, { color: string; through: string }> = {
  'first-steps': { color: '#b9dec1', through: 'A garden, a tiny network, a better test' },
  'inside-networks': { color: '#adc9e5', through: 'Follow information, then test an explanation' },
  'tests-and-trust': { color: '#e6c490', through: 'Try a test, inspect a failure, test a defense' },
  'evidence-and-doubt': { color: '#cdb7e2', through: 'Follow a claim and keep your objections' },
  decisions: { color: '#e7b2a0', through: 'Try goals, safeguards, and cooperation' },
};
const offsets = [0, 23, 7, 25, 15];
const kindLabels = { experiment: 'Try it', mechanism: 'Look inside', study: 'Read the evidence', argument: 'Question the claim' };

export function JourneyFinder({ unknownTrail = false }: { unknownTrail?: boolean }) {
  const { data, durable } = useLearningProgress();
  const notebook = useNotebook();
  const notebookDurable = useDurableNotebook();
  const [selection, setSelection] = useState(() => createFinderSelection('first-steps', data, notebook.completed));
  const [animate, setAnimate] = useState(false);
  const preview = finderPreview(selection, data, notebook.completed);
  const { journey, activity, stop, index, evidence } = preview;
  const notes = routeNotes[journey.id];
  const motion = useHomeMotion<HTMLDivElement>();
  const choiceRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const stopRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const id = `jf-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  function revealHeading(heading: HTMLHeadingElement | null) {
    if (!heading) return;
    const bounds = heading.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
      heading.scrollIntoView({ block: 'start', behavior: 'instant' });
      heading.focus({ preventScroll: true });
    }
  }
  function chooseTrail(trailId: string, reveal = true) {
    if (trailId !== selection.trailId) {
      setAnimate(true);
      setSelection(current => chooseFinderTrail(current, trailId, data, notebook.completed));
    }
    if (reveal) requestAnimationFrame(() => revealHeading(previewHeading.current));
  }
  function chooseStop(stopId: string) {
    setSelection(current => chooseFinderStop(current, stopId));
    requestAnimationFrame(() => revealHeading(questionHeading.current));
  }
  function move(event: KeyboardEvent<HTMLButtonElement>, current: number, refs: typeof choiceRefs, choose: (index: number) => void) {
    const length = refs.current.length;
    const next = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? (current + 1) % length
      : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? (current + length - 1) % length
      : event.key === 'Home' ? 0 : event.key === 'End' ? length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    choose(next);
    refs.current[next]?.focus();
  }

  return <div className="jf-finder" style={{ '--jf-accent': notes.color } as CSSProperties}>
    <header className="jf-intro"><p className="jf-eyebrow">A little company along the way</p><h1>Follow your <em>curiosity.</em></h1><p>Choose a question. Explore five small stops. Start anywhere.</p></header>
    {unknownTrail && <p className="jf-notice" role="status">That trail isn’t in this edition. Choose one of these five paths instead.</p>}
    <div className="jf-layout">
      <section className="jf-choices" aria-labelledby={`${id}-choices`}>
        <h2 id={`${id}-choices`}>Where would you like to begin?</h2>
        <p className="jf-choice-note">Every trail is open. Choose what interests you.</p>
        <div className="jf-choice-list" role="group" aria-label="Choose a learning trail">{JOURNEYS.map((item, choiceIndex) => <button key={item.id} type="button" ref={element => { choiceRefs.current[choiceIndex] = element; }} className="jf-choice" aria-pressed={item.id === journey.id} aria-controls={`${id}-preview`} onClick={() => chooseTrail(item.id)} onKeyDown={event => move(event, choiceIndex, choiceRefs, next => chooseTrail(JOURNEYS[next].id, false))} style={{ '--jf-choice-color': routeNotes[item.id].color } as CSSProperties}><span className="jf-choice-index" aria-hidden="true">0{choiceIndex + 1}</span><span><strong>{item.label}</strong><small>{routeNotes[item.id].through}</small></span><span className="jf-choice-arrow" aria-hidden="true">{item.id === journey.id ? '↘' : '↗'}</span></button>)}</div>
        <p className="jf-permission">No quiz to place you. No right opinion to arrive at.</p>
      </section>
      <section className="jf-preview" id={`${id}-preview`} aria-labelledby={`${id}-title`}>
        <p className="jf-screen-reader" role="status">{journey.label}. Stop {index + 1}: {stop.question}</p>
        <header className="jf-route-heading"><p className="jf-eyebrow">Your chosen trail · five open stops</p><h2 id={`${id}-title`} ref={previewHeading} tabIndex={-1}>{journey.title}</h2><p>{journey.description}</p></header>
        <div className="jf-question" id={`${id}-question`}>
          <p className="jf-eyebrow">At stop {index + 1} · {stop.title}</p>
          <h3 ref={questionHeading} tabIndex={-1}>{stop.question}</h3><p className="jf-question-explanation">{stop.explanation}</p>
          <a className="ob-button ob-button-primary jf-launch" href={preview.href} data-finder-action="true"><span>{stop.actionLabel}</span><span aria-hidden="true">→</span></a>
          <p className="jf-record">{evidence.label}.{activity.recorded > 0 ? ` ${activity.recorded} of 5 stops have activity in this browser.` : ''} Choosing a path adds no activity.</p>
        </div>
        <div className="jf-chart" ref={motion.ref} data-running={motion.running} data-animate={animate}>
          <div className="jf-route-drawing" key={journey.id} aria-hidden="true"><svg viewBox="0 0 100 400" preserveAspectRatio="none"><path className="jf-route-shadow" d="M5 40C5 80 28 80 28 120S12 160 12 200S30 240 30 280S20 320 20 360"/><path className="jf-route-line" d="M5 40C5 80 28 80 28 120S12 160 12 200S30 240 30 280S20 320 20 360"/><path className="jf-route-trace" pathLength="1" d="M5 40C5 80 28 80 28 120S12 160 12 200S30 240 30 280S20 320 20 360"/></svg></div>
          <ol className="jf-stops" aria-label="Preview the five questions. Choose any stop.">{journey.stops.map((item, stopIndex) => <li key={item.id} style={{ '--jf-offset': `${offsets[stopIndex]}%` } as CSSProperties}><button ref={element => { stopRefs.current[stopIndex] = element; }} type="button" aria-pressed={index === stopIndex} aria-controls={`${id}-question`} aria-label={`Stop ${stopIndex + 1}: ${item.title}. ${activity.stops[stopIndex].label}.`} onClick={() => chooseStop(item.id)} onKeyDown={event => move(event, stopIndex, stopRefs, next => setSelection(current => chooseFinderStop(current, journey.stops[next].id)))}><span className="jf-stop-landmark" aria-hidden="true"><FinderGlyph stop={item}/></span><span className="jf-stop-copy"><span className="jf-stop-kind">0{stopIndex + 1} · {kindLabels[item.kind]}</span><strong>{item.title}</strong></span><span className="jf-stop-state" aria-hidden="true">{index === stopIndex ? '←' : activity.stops[stopIndex].status === 'unrecorded' ? '' : '◌'}</span></button></li>)}</ol>
          <p className="jf-map-caption">Choose a stop to see what you’ll try.</p>
        </div>
        <details className="jf-depth" key={journey.id}><summary>Where this trail leads <span aria-hidden="true">+</span></summary><p>{journey.destination}</p><a href={`#/journey/${journey.id}?stop=${stop.id}`}>See the trail overview and optional sources →</a><p>Activity means a room was explored or a related question was attempted. It does not measure mastery or agreement. These are selected routes through this companion.</p></details>
      </section>
    </div>
    <p className="jf-footer">Your choice stays yours. Start anywhere, revisit freely, and keep your right to disagree.</p>
    {(!durable || !notebookDurable) && <p className="jf-notice" role="status">Some activity cannot be saved in this browser. Your local record may not survive a reload.</p>}
  </div>;
}

function FinderGlyph({ stop }: { stop: JourneyStop }) {
  return <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    {stop.id === 'wish' ? <><path className="jf-glyph-ground" d="m5 35 19-9 19 9-19 9Z"/><path d="M24 34V18m0 7c-10 1-13-8-13-8s12-3 13 8Zm0-5c0-10 12-12 12-12s2 12-12 12Z"/><path d="m11 36 5-2m15 3 5-2"/></>
      : stop.id === 'neuron' ? <><path d="M17 29c0-4-6-6-6-13a13 13 0 0 1 26 0c0 7-6 9-6 13Zm2 6h10m-8 6h6M19 18l5 4 5-4m-5 4v7"/><path className="jf-glyph-ground" d="M18 30h12v4H18Z"/></>
      : stop.kind === 'mechanism' ? <><path d="M8 11 22 23M8 37l14-12m5-1h13"/><circle className="jf-glyph-ground" cx="24" cy="24" r="8"/><circle cx="7" cy="10" r="4"/><circle cx="7" cy="38" r="4"/><circle cx="41" cy="24" r="4"/>{stop.id === 'training' && <path d="m20 24 3 3 6-7"/>}</>
      : stop.kind === 'study' ? <><path className="jf-glyph-ground" d="M9 7h26v33H9Z"/><path d="M15 14h13m-13 7h9m-9 7h6"/><circle cx="31" cy="31" r="9"/><path d="m37 38 6 6"/></>
      : stop.kind === 'argument' ? <><path className="jf-glyph-ground" d="M5 8h29v21H20l-8 7v-7H5Z"/><path d="M20 35h11l7 6v-6h5V19h-4M12 16h14m-14 6h9"/></>
      : <><path className="jf-glyph-ground" d="m24 5 17 10v19l-17 10L7 34V15Z"/><path d="m7 15 17 10 17-10M24 25v19"/><circle cx="24" cy="25" r="4"/></>}
  </svg>;
}
