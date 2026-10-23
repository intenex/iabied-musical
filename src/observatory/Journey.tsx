import { useRef, useState, type CSSProperties } from 'react';
import { LearningCheckpoint } from './LearningCheckpoint.tsx';
import { LEARNING_DRILLS, RESEARCH_CHALLENGES } from './learning-model.ts';
import { useLearningProgress } from './learning-store.ts';
import { useDurableNotebook, useNotebook } from './notebook-store.ts';
import { getStudy } from './research/index.ts';
import { getJourney, JOURNEYS, journeyActivity, journeyArrival, type JourneyStop, type StopEvidence } from './journey-model.ts';
import { journeyHref } from './routing.ts';
import { JourneyFinder } from './JourneyFinder.tsx';
import './journey.css';

const kindNames = { experiment: 'Try an experiment', mechanism: 'See how it works', study: 'Inspect a study', argument: 'Question an argument' };
const kindApproaches = {
  experiment: ['Choose a change', 'Try it', 'Compare the result'],
  mechanism: ['Give an input', 'Follow the calculation', 'Inspect the output'],
  study: ['Ask a question', 'Inspect the test', 'Check the claim'],
  argument: ['State the claim', 'Keep the objection', 'Look for a test'],
};

export function Journey({ initialId, initialStopId }: { initialId?: string; initialStopId?: string }) {
  if (!initialId || !JOURNEYS.some(path => path.id === initialId)) return <JourneyFinder unknownTrail={!!initialId} />;
  return <JourneyTrail initialId={initialId} initialStopId={initialStopId} />;
}

function JourneyTrail({ initialId, initialStopId }: { initialId: string; initialStopId?: string }) {
  const journey = getJourney(initialId);
  const { data, durable } = useLearningProgress();
  const notebook = useNotebook();
  const notebookDurable = useDurableNotebook();
  const activity = journeyActivity(journey, data, notebook.completed);
  const [arrival] = useState(() => journeyArrival(journey, activity, initialStopId));
  const [selected, setSelected] = useState(arrival.index);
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
    <header className="jy-orientation">
      <div><p className="ob-kicker">Your learning trail · Five questions at your pace</p><p className="jy-trail-title">{journey.title}</p><p className="jy-trail-description">{journey.description}</p></div>
      <label className="jy-trail-picker">Choose your starting point<select aria-label="Choose a learning journey" value={journey.id} onChange={event => { location.hash = `/journey/${event.target.value}`; }}>{JOURNEYS.map(path => <option key={path.id} value={path.id}>{path.label}</option>)}</select></label>
    </header>
    {initialId && !JOURNEYS.some(path => path.id === initialId) && <p className="ob-small" role="status">That trail isn’t in this edition. Here is a place to begin.</p>}
    {arrival.advancedFrom && <div className="jy-arrival"><span aria-hidden="true">✓</span><p>A related practice question from <strong>{arrival.advancedFrom.title}</strong> was answered correctly. {selectedIndex === arrival.index ? 'Here is the next question with no recorded activity.' : 'Every step remains open to revisit.'}</p><a href={journeyHref(arrival.advancedFrom.href,journey.id,arrival.advancedFrom.id)}>Revisit that step ↗</a></div>}
    <TrailMap stops={journey.stops} evidence={activity.stops} selected={selectedIndex} onSelect={index => selectStop(index, true)} />
    <section className="jy-stage" aria-labelledby="jy-stop-title">
      <div className="jy-question" key={stop.id}>
        <p className="jy-stop-meta"><span>Question {String(selectedIndex + 1).padStart(2, '0')} / {String(journey.stops.length).padStart(2, '0')}</span><span>{kindNames[stop.kind]}</span></p>
        <h1 id="jy-stop-title" ref={detailHeading} tabIndex={-1}>{stop.question}</h1>
        <p className="jy-explanation">{stop.explanation}</p>
        <a className="ob-button ob-button-primary jy-open" data-journey-action="true" href={journeyHref(stop.href,journey.id,stop.id)}><span>{stop.actionLabel}</span><span aria-hidden="true">↗</span></a>
        {stop.prerequisite && <p className="jy-prerequisite">Useful first: <a href={journeyHref(stop.prerequisite.href,journey.id,stop.id)}>{stop.prerequisite.label}</a>. You can also jump straight in.</p>}
        <p className={`jy-evidence ${evidence.status}`}><span aria-hidden="true">{evidence.status === 'answered' ? '✓' : evidence.status === 'unrecorded' ? '○' : '◌'}</span>{evidence.label}</p>
      </div>
      <aside className="jy-field-card" aria-label="A small action to begin with" key={`action-${stop.id}`}>
        <div className="jy-field-heading"><span className="jy-field-glyph" aria-hidden="true"><StopGlyph stop={stop}/></span><span className="ob-kicker">What to try</span><span className="jy-field-index" aria-hidden="true">{String(selectedIndex + 1).padStart(2,'0')}</span></div>
        <p className="jy-small-move">{stop.action}</p>
        <ol className="jy-approach" aria-label="A way to approach this step">{kindApproaches[stop.kind].map((label,index)=><li key={label}><span aria-hidden="true">{index+1}</span>{label}</li>)}</ol>
        <p className="jy-boundary">{stop.boundary}</p>
      </aside>
    </section>
    <div className="jy-stop-controls"><button disabled={selectedIndex === 0} onClick={() => selectStop(selectedIndex - 1, true)}>← Previous question</button><span>Every step is open. Start anywhere.</span><button disabled={selectedIndex === journey.stops.length - 1} onClick={() => selectStop(selectedIndex + 1, true)}>Next question →</button></div>
    <details className="jy-context" key={`context-${stop.id}`}>
      <summary><span>Why this question matters<small>Connections, original sources &amp; limits</small></span><span aria-hidden="true">+</span></summary>
      <div className="jy-context-body"><section className="jy-connection"><p className="ob-kicker">How this connects</p><p>{stop.connection}</p><a className="ob-text-link" href={journeyHref(stop.objection.href,journey.id,stop.id)}>{stop.objection.label} →</a><div className="jy-destination"><p className="ob-kicker">Where this trail leads</p><p>{journey.destination}</p></div></section><SourceTrail stop={stop} journeyId={journey.id} /></div>
    </details>
    {checkpoint && <TransferQuestion key={`${journey.id}-${stop.id}`} challenge={checkpoint} />}
    <footer className="jy-method"><div><p className="ob-kicker">A record of practice</p><p>Markers describe practice answers and room activities saved in this browser. Opening a page adds no marker. A correct answer is evidence about that question, not mastery or agreement with the book.</p>{(!durable || !notebookDurable) && <p className="jy-storage" role="status">Browser storage is unavailable for some activity. Export your learning record and notes to keep a copy; this tab’s activity may not survive a reload.</p>}</div><div><a href={journeyHref('#/progress',journey.id,stop.id)}>Inspect or export your learning record →</a><a href="#/notebook">Keep a private question in your notes →</a><a href="#/research">Explore beyond these selected trails →</a><p>Curated paths through this edition. They are not an exhaustive course or a research consensus.</p></div></footer>
  </div>;
}

function TrailMap({ stops, evidence, selected, onSelect }: { stops: JourneyStop[]; evidence: StopEvidence[]; selected: number; onSelect: (index: number) => void }) {
  return <div className="jy-route" role="group" aria-label="Five-stop learning trail. Choose any question.">
    <span className="jy-route-cursor" aria-hidden="true" style={{'--selected-stop': selected} as CSSProperties}/>
    {stops.map((stop,index)=><button key={stop.id} className={`jy-stop ${selected===index?'is-selected':''} ${evidence[index].status}`} aria-pressed={selected===index} aria-label={`Stop ${index+1}: ${stop.title}. ${evidence[index].label}.`} onClick={()=>onSelect(index)}><span className="jy-stop-symbol"><span className="jy-stop-number" aria-hidden="true">{String(index+1).padStart(2,'0')}</span><StopGlyph stop={stop}/><span className="jy-stop-record" aria-hidden="true">{evidence[index].status==='answered'?'✓':evidence[index].status==='unrecorded'?'':'◌'}</span></span><strong>{stop.title}</strong></button>)}
  </div>;
}

function StopGlyph({stop}:{stop:JourneyStop}) {
  return <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
    {stop.id==='wish'?<><path d="M24 39V21M24 28C10 29 9 17 9 17s13-2 15 11ZM24 23C23 9 37 8 37 8s2 13-13 15Z"/><path d="M11 40h26"/></>:stop.kind==='mechanism'?<><path d="M7 10 23 23M7 38l16-13M28 24h13"/><circle cx="25" cy="24" r="7"/><circle cx="6" cy="9" r="3"/><circle cx="6" cy="39" r="3"/><circle cx="42" cy="24" r="3"/>{stop.id==='training'&&<path d="m23 23 2 3 3-5"/>}</>:stop.kind==='study'?<><path d="M8 8h25v30H8zM14 15h13M14 21h8M14 27h9"/><circle cx="31" cy="30" r="9"/><path d="m37 37 6 6"/></>:stop.kind==='argument'?<><path d="M6 9h28v20H20l-8 7v-7H6zM20 35h11l7 6v-6h5V18h-5"/><path d="M14 17h12M14 22h8"/></>:<><path d="m24 5 16 9v19l-16 10L8 33V14zM8 14l16 10 16-10M24 24v19"/><circle cx="24" cy="24" r="4"/></>}
  </svg>;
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
