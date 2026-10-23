import { useId, useRef, useState, type CSSProperties } from 'react';
import { LearningCheckpoint } from './LearningCheckpoint.tsx';
import { LEARNING_DRILLS, RESEARCH_CHALLENGES } from './learning-model.ts';
import { useLearningProgress } from './learning-store.ts';
import { useDurableNotebook, useNotebook } from './notebook-store.ts';
import { getStudy } from './research/index.ts';
import { getJourney, JOURNEYS, journeyActivity, type JourneyStop, type StopEvidence } from './journey-model.ts';
import { journeyHref } from './routing.ts';
import './journey.css';

type Depth = 'plain' | 'connections' | 'sources';
const kindNames = { experiment: 'Try an experiment', mechanism: 'See how it works', study: 'Inspect a study', argument: 'Question an argument' };
const points = [[100, 240], [300, 120], [500, 240], [700, 120], [900, 240]];
const mobilePoints = [[100, 50], [300, 180], [100, 310], [300, 440], [100, 570]];
const line = 'M100 240 C180 240 220 120 300 120 S420 240 500 240 S620 120 700 120 S820 240 900 240';
const mobileLine = 'M100 50 C300 50 100 180 300 180 C100 180 300 310 100 310 C300 310 100 440 300 440 C100 440 300 570 100 570';

export function Journey({ initialId, initialStopId }: { initialId?: string; initialStopId?: string }) {
  const journey = getJourney(initialId);
  const { data, durable } = useLearningProgress();
  const notebook = useNotebook();
  const notebookDurable = useDurableNotebook();
  const activity = journeyActivity(journey, data, notebook.completed);
  const nextStop = journey.stops[Math.max(0, activity.nextIndex)];
  const returnedStop = journey.stops.find(stop => stop.id === initialStopId);
  const returnedEvidence = returnedStop ? activity.stops[journey.stops.indexOf(returnedStop)] : undefined;
  const continueFromAnswered = returnedEvidence?.status === 'answered' && activity.nextIndex >= 0;
  const heroStop = continueFromAnswered ? nextStop : returnedStop ?? nextStop;
  const [selected, setSelected] = useState(() => { const requested = journey.stops.findIndex(stop => stop.id === initialStopId); return requested >= 0 ? requested : Math.max(0, activity.nextIndex); });
  const [depth, setDepth] = useState<Depth>('plain');
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const stop = journey.stops[selected] ?? journey.stops[0];
  const selectedIndex = journey.stops.indexOf(stop);
  const evidence = activity.stops[selectedIndex];
  const checkpoint = [...LEARNING_DRILLS, ...RESEARCH_CHALLENGES].find(item => item.id === stop.challengeId)
    ?? RESEARCH_CHALLENGES.find(item => stop.attemptIds.includes(item.id));

  function selectStop(index: number, focus = false) {
    setSelected(index);
    if (focus) requestAnimationFrame(() => {
      detailHeading.current?.focus({ preventScroll: true });
      detailHeading.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  }

  return <div className="jy-journey">
    <header className="jy-hero">
      <div><p className="ob-kicker">Guided learning · Five steps at your pace</p><h1>Choose a question.<br /><em>Learn by trying.</em></h1></div>
      <div className="jy-hero-start"><p>{continueFromAnswered ? `You have a correct practice answer from “${returnedStop!.title}”. Keep the distinction, then try the next unexplored question.` : 'Start with one small, working example. Follow a trail at your own pace, or jump to any step.'}</p><label className="jy-trail-picker">Choose a trail<select aria-label="Choose a learning journey" value={journey.id} onChange={event => { location.hash = `/journey/${event.target.value}`; }}>{JOURNEYS.map(path => <option key={path.id} value={path.id}>{path.label}</option>)}</select></label><a className="ob-button ob-button-primary jy-quick-start" href={journeyHref(heroStop.href,journey.id,heroStop.id)}><span>{continueFromAnswered ? `Continue: ${heroStop.title}` : heroStop.actionLabel}</span><span aria-hidden="true">↗</span></a><p className="jy-quick-question"><span>{continueFromAnswered ? `Next unexplored · Stop ${journey.stops.indexOf(heroStop) + 1} of ${journey.stops.length}` : returnedStop ? `${returnedEvidence?.status === 'answered' ? 'Revisit' : 'Resume'} stop ${journey.stops.indexOf(returnedStop) + 1} of ${journey.stops.length}` : activity.nextIndex === -1 ? 'Revisit this trail' : activity.recorded ? 'Continue your trail' : 'Begin this trail'}</span>{heroStop.question}</p>{continueFromAnswered && returnedStop ? <a className="ob-text-link jy-hero-revisit" href={journeyHref(returnedStop.href,journey.id,returnedStop.id)}>Revisit {returnedStop.id === 'wish' ? 'the garden' : `“${returnedStop.title}”`} ↗</a> : null}</div>
    </header>
    {initialId && !JOURNEYS.some(path => path.id === initialId) && <p className="ob-small" role="status">That trail isn’t in this edition. Here is a place to begin.</p>}
    <section className="jy-path" aria-labelledby="jy-path-title">
      <div className="jy-path-heading"><div><p className="ob-kicker">Your five-stop trail</p><h2 id="jy-path-title">{journey.title}</h2><p>{journey.description}</p></div><details className="jy-destination"><summary>Where this trail leads</summary><p>{journey.destination}</p></details></div>
      <div className="jy-body">
        <section className="jy-inspector" aria-labelledby="jy-stop-title">
          <div className="jy-selected-action">
          <div className="jy-stop-meta"><span>{String(selectedIndex + 1).padStart(2, '0')} / 05 · {kindNames[stop.kind]}</span><span className={`jy-evidence ${evidence.status}`}>{evidence.label}</span></div>
          <h3 id="jy-stop-title" ref={detailHeading} tabIndex={-1}>{stop.question}</h3>
          <div className="jy-small-move"><span className="ob-kicker">What to try</span><p>{stop.action}</p></div>
          <a className="ob-button ob-button-primary jy-open" href={journeyHref(stop.href,journey.id,stop.id)}>{stop.actionLabel} <span aria-hidden="true">↗</span></a>
          {stop.prerequisite && <p className="jy-prerequisite">Useful first: <a href={journeyHref(stop.prerequisite.href,journey.id,stop.id)}>{stop.prerequisite.label}</a>. You can also jump straight in.</p>}
          <div className="jy-stop-controls"><button disabled={selectedIndex === 0} onClick={() => selectStop(selectedIndex - 1, true)}>← Previous stop</button><button disabled={selectedIndex === journey.stops.length - 1} onClick={() => selectStop(selectedIndex + 1, true)}>Next stop →</button></div>
          </div>
          <div className="jy-selected-detail">
          <div className="jy-depth" role="group" aria-label="Journey explanation depth">{([{ id: 'plain', label: 'Start simply' }, { id: 'connections', label: 'Why it matters' }, { id: 'sources', label: 'Check the research' }] as const).map(option => <button key={option.id} aria-pressed={depth === option.id} onClick={() => setDepth(option.id)}>{option.label}</button>)}</div>
          <div className="jy-explanation" key={stop.id}>
            <p>{stop.explanation}</p>
            {depth !== 'plain' && <div className="jy-connection"><p className="ob-kicker">How this connects</p><p>{stop.connection}</p><a className="ob-text-link" href={journeyHref(stop.objection.href,journey.id,stop.id)}>{stop.objection.label} →</a></div>}
            {depth === 'sources' && <SourceTrail stop={stop} journeyId={journey.id} />}
          </div>
          <p className="jy-boundary">{stop.boundary}</p>
          </div>
        </section>
      </div>
      <details className="jy-route-panel">
        <summary><span>See all five steps<span className="jy-route-selected">Selected: {selectedIndex + 1}. {stop.title}</span></span><span aria-hidden="true">+</span></summary>
        <div className="jy-map-heading"><span className="ob-kicker">Every step is open</span><span className="jy-count">{activity.recorded} / {journey.stops.length} with local activity</span></div>
        <TrailMap stops={journey.stops} evidence={activity.stops} selected={selectedIndex} onSelect={index => selectStop(index, true)} />
        <div className="jy-legend"><span><i>○</i> No record</span><span><i>◌</i> Activity tried</span><span><i>✓</i> Practice answer correct</span></div>
        <div className="jy-next-question"><span className="ob-kicker">{activity.nextIndex === -1 ? 'A question worth revisiting' : 'Your next unexplored question'}</span><p>{journey.stops[Math.max(0, activity.nextIndex)].question}</p><button className="ob-text-link" onClick={() => selectStop(Math.max(0, activity.nextIndex), true)}>{activity.nextIndex === -1 ? 'Revisit the start' : 'See this step'} →</button></div>
      </details>
      {checkpoint && <TransferQuestion key={`${journey.id}-${stop.id}`} challenge={checkpoint} />}
    </section>
    <footer className="jy-method"><div><p className="ob-kicker">What the progress markers mean</p><p>Markers use existing practice answers and completed room activities saved in this browser. Opening a page does not earn a marker. A correct answer is evidence about that question, not mastery of a subject or agreement with the book.</p>{(!durable || !notebookDurable) && <p className="jy-storage" role="status">Browser storage is unavailable for some activity. Export your learning record and notes to keep a copy; this tab’s activity may not survive a reload.</p>}</div><div><a href={journeyHref('#/progress',journey.id,stop.id)}>Inspect or export your learning record →</a><a href="#/notebook">Keep a private question in your notes →</a><a href="#/research">Explore beyond these selected trails →</a><p>These are curated paths through this edition, with room to branch. They are not an exhaustive course or a research consensus.</p></div></footer>
  </div>;
}

function TrailMap({ stops, evidence, selected, onSelect }: { stops: JourneyStop[]; evidence: StopEvidence[]; selected: number; onSelect: (index: number) => void }) {
  const id = useId().replace(/:/g, '');
  return <div className="jy-map" role="group" aria-label="Interactive learning trail. The line shows a suggested order, not a causal relationship.">
    <svg className="jy-map-desktop" viewBox="0 0 1000 390" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id={`${id}-route`}><stop stopColor="#e3b56c" /><stop offset="1" stopColor="#8ed8cb" /></linearGradient></defs><path className="jy-map-guide" d="M0 120H1000M0 240H1000" /><path className="jy-route-shadow" d={line} /><path className="jy-route-line" stroke={`url(#${id}-route)`} d={line} />{points.map(([x, y], index) => <circle key={index} cx={x} cy={y} r={selected === index ? 42 : 30} className={selected === index ? 'jy-map-halo selected' : 'jy-map-halo'} />)}</svg>
    <svg className="jy-map-mobile" viewBox="0 0 400 650" preserveAspectRatio="none" aria-hidden="true"><path className="jy-route-shadow" d={mobileLine} /><path className="jy-route-line" d={mobileLine} stroke="#8ed8cb" />{mobilePoints.map(([x, y], index) => <circle key={index} cx={x} cy={y} r={selected === index ? 39 : 29} className={selected === index ? 'jy-map-halo selected' : 'jy-map-halo'} />)}</svg>
    {stops.map((stop, index) => <button key={stop.id} className={`jy-stop ${selected === index ? 'is-selected' : ''} ${evidence[index].status}`} style={{ '--step-index': index, '--stop-x': `${points[index][0] / 10}%`, '--stop-y': `${points[index][1] / 3.9}%`, '--mobile-x': `${mobilePoints[index][0] / 4}%`, '--mobile-y': `${mobilePoints[index][1] / 6.5}%` } as CSSProperties} aria-pressed={selected === index} aria-label={`Stop ${index + 1}: ${stop.title}. ${evidence[index].label}.`} onClick={() => onSelect(index)}><span className="jy-stop-orb" aria-hidden="true">{evidence[index].status === 'answered' ? '✓' : String(index + 1).padStart(2, '0')}</span><span className="jy-stop-kind">{stop.kind === 'mechanism' ? 'Inside the model' : stop.kind === 'study' ? 'Research' : stop.kind === 'experiment' ? 'Experiment' : 'An open question'}</span><strong>{stop.title}</strong>{selected === index && <span className="jy-selected-label">Selected ↓</span>}</button>)}
  </div>;
}

function SourceTrail({ stop, journeyId }: { stop: JourneyStop; journeyId: string }) {
  return <section className="jy-source-trail" aria-label="Original sources and evidence limits"><p className="ob-kicker">A route to the original evidence</p>{stop.reference && <div><a href={stop.reference.url} target="_blank" rel="noreferrer">{stop.reference.label} ↗</a><p>{stop.reference.scope}</p></div>}{stop.sourceIds.map(id => {
    const study = getStudy(id);
    return study ? <div key={id}><a href={journeyHref(`#/research/${study.id}`,journeyId,stop.id)}>{study.shortTitle} →</a><p>{study.takeaway}</p><p className="jy-source-limit"><strong>Limit:</strong> {study.limitation}</p><a className="jy-original" href={study.source.url} target="_blank" rel="noreferrer">Original source · {study.year} ↗</a></div> : null;
  })}</section>;
}

function TransferQuestion({ challenge }: { challenge: (typeof LEARNING_DRILLS)[number] }) {
  const [open, setOpen] = useState(false);
  return <details className="jy-transfer" onToggle={event => setOpen(event.currentTarget.open)}><summary><span>Try the idea in a new situation</span><span>Optional · use the idea in a new setting +</span></summary>{open && <LearningCheckpoint {...challenge} />}</details>;
}
