import { ArgumentLinkQuestion } from './ArgumentLinkQuestion.tsx';
import { ARGUMENT_LINK_BRIDGES } from './argument-link-bridges.ts';
import { ArgumentOpening } from './ArgumentOpening.tsx';
import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { DemoSkeleton } from './DemoSkeleton.tsx';
import { ARGUMENT_CLAIMS, OBJECTIONS } from './content.ts';
import { setClaimPosition, useDurableNotebook, useNotebook, type Position } from './notebook-store.ts';
import './atlas.css';
import { SourcePeek } from './SourcePeek.tsx';
import { hasObjectionScene } from './objection-scene-ids.ts';
import { DoubtNavigator } from './DoubtNavigator.tsx';
import './argument-inspector.css';
import { INFERENCE_INCIDENT, type IncidentInferenceContext } from './incident-inference-model.ts';
import type { ArgumentConnectionContext } from './argument-model.ts';
import { ARGUMENT, ARGUMENT_DOUBT, CLAIM_SONG, guideHref } from './copy/backstage.ts';
import { DOUBTS, songById } from '../content/catalog.ts';

/** the song that answers an objection's everyday twin on The Argument (the catalog's doubts) */
function twinSong(objectionId: string): string | undefined {
  const doubt = DOUBTS.find(d => d.id === ARGUMENT_DOUBT[objectionId]);
  return doubt?.answers[0] ? songById(doubt.answers[0])?.title : undefined;
}

/** One quiet line under the heading: the canonical version of this lives on the musical's The Argument. */
function ArgumentPointer({ line }: { line: string }) {
  return <p className="bs-argument-pointer">{line} <a href={ARGUMENT.href}>{ARGUMENT.page}</a>.</p>;
}

const ShutdownIncentiveLab = lazy(() => import('./ShutdownIncentiveLab.tsx').then(m => ({ default: m.ShutdownIncentiveLab })));
// The parts below the first screen, or behind a fold, load when they're shown.
const InferenceBridge = lazy(() => import('./InferenceBridge.tsx').then(m => ({ default: m.InferenceBridge })));
const ArgumentInstrument = lazy(() => import('./ArgumentInstrument.tsx').then(m => ({ default: m.ArgumentInstrument })));
const ReasoningWorkbench = lazy(() => import('./ReasoningWorkbench.tsx').then(m => ({ default: m.ReasoningWorkbench })));
const ObjectionScene = lazy(() => import('./ObjectionScenes.tsx').then(m => ({ default: m.ObjectionScene })));
const DoubtStarter = lazy(() => import('./DoubtStarter.tsx').then(m => ({ default: m.DoubtStarter })));
const LayeredControlExample = lazy(() => import('./LayeredControlExample.tsx').then(m => ({ default: m.LayeredControlExample })));
const ResearchBridge = lazy(() => import('./ResearchBridge.tsx').then(m => ({ default: m.ResearchBridge })));
const Later = ({ children }: { children: ReactNode }) => <Suspense fallback={<DemoSkeleton small />}>{children}</Suspense>;

type Claim = (typeof ARGUMENT_CLAIMS)[number];
type Objection = (typeof OBJECTIONS)[number];
type Judgment = Position;
type Judgments = Record<string, Judgment>;

const judgmentLabels: Record<Judgment, string> = {
  unexamined: 'Not examined', persuasive: 'Persuasive to me', unconvinced: 'I’m unconvinced', uncertain: 'Still uncertain',
};
const kindLabels: Record<string, string> = {
  'book-argument': 'The book’s argument',
  'contested-inference': 'A disputed conclusion',
  'illustrative-analogy': 'A comparison that illustrates the idea',
  'observed-finding': 'A result observed in a study',
};
const claimById = new Map(ARGUMENT_CLAIMS.map((claim) => [claim.id, claim]));

function ClaimLink({ claim, onSelect, connectionContext, onConnectionChange }: { claim: Claim; onSelect: (id: string) => void; connectionContext?: ArgumentConnectionContext | null; onConnectionChange?: (context: ArgumentConnectionContext | null) => void }) {
  const [direction, setDirection] = useState<'support' | 'consequences'>(claim.dependsOn.length ? 'support' : 'consequences');
  const [linkId, setLinkId] = useState('');
  const [intervention, setIntervention] = useState<'ordinary' | 'premise-aside' | 'connection-questioned'>('ordinary');
  const aside = intervention === 'premise-aside';
  const questioned = intervention === 'connection-questioned';
  const experimentRef = useRef<HTMLDivElement>(null);
  const selectId = useId();
  const links = direction === 'support'
    ? claim.dependsOn.map(id => claimById.get(id)!).filter(Boolean)
    : ARGUMENT_CLAIMS.filter(item => item.dependsOn.includes(claim.id));
  const linked = links.find(item => item.id === linkId) ?? links[0];
  const from = direction === 'support' ? linked : claim;
  const to = direction === 'support' ? claim : linked;
  const canQuestion = Boolean(from && to && ARGUMENT_LINK_BRIDGES[`${from.id}:${to.id}`]);
  useEffect(() => {
    if (!connectionContext) { setIntervention('ordinary'); return; }
    const {from: source, to: target, intervention: next} = connectionContext;
    if (!claimById.get(target)?.dependsOn.includes(source)) return;
    if (claim.id === target) { setDirection('support'); setLinkId(source); setIntervention(next); }
    else if (claim.id === source) { setDirection('consequences'); setLinkId(target); setIntervention(next); }
  }, [connectionContext, claim.id]);
  const changeDirection = (next: typeof direction) => {
    setDirection(next); setLinkId(''); setIntervention('ordinary');
    const first = next === 'support' ? claim.dependsOn[0] : ARGUMENT_CLAIMS.find(item => item.dependsOn.includes(claim.id))?.id;
    onConnectionChange?.(first ? {from:next === 'support' ? first : claim.id,to:next === 'support' ? claim.id : first,intervention:'ordinary'} : null);
  };
  function tryIntervention(next: Exclude<typeof intervention, 'ordinary'>) {
    const updated = intervention === next ? 'ordinary' : next;
    setIntervention(updated);
    if (from && to) onConnectionChange?.({from:from.id,to:to.id,intervention:updated});
    requestAnimationFrame(() => experimentRef.current?.scrollIntoView({block:'start',behavior:'instant'}));
  }
  return <section className="ac-link" aria-label="Examine one reasoning link" data-direction={direction} data-aside={aside} data-intervention={intervention}>
    <div className="ac-link-head"><span className="ob-kicker">One reasoning link at a time</span><div className="ac-direction" role="group" aria-label="Which side of the claim to examine">
      <button type="button" aria-pressed={direction === 'support'} onClick={() => changeDirection('support')}>What supports it?</button>
      <button type="button" aria-pressed={direction === 'consequences'} onClick={() => changeDirection('consequences')}>What uses it?</button>
    </div></div>
    {linked ? <>
      <div className="ac-picker"><label htmlFor={selectId}>{direction === 'support' ? 'Choose a supporting claim' : 'Choose a claim that uses it'}<span>{links.length} {links.length === 1 ? 'connection' : 'connections'} in this map</span></label>
        <select id={selectId} value={linked.id} onChange={event => { const next=event.target.value; setLinkId(next); setIntervention('ordinary'); onConnectionChange?.({from:direction==='support'?next:claim.id,to:direction==='support'?claim.id:next,intervention:'ordinary'}); }}>{links.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
      </div>
      <div className="ac-experiment" ref={experimentRef}>
        <div className="ac-experiment-actions" role="group" aria-label="Choose one thought experiment" aria-describedby={`${selectId}-experiment-note`}>
          <button type="button" aria-pressed={aside} aria-controls={`${selectId}-flow`} onClick={() => tryIntervention('premise-aside')}>{aside ? 'Restore this support' : 'Set this support aside'}<span aria-hidden="true">{aside ? '↶' : '−'}</span></button>
          {canQuestion && <button type="button" aria-pressed={questioned} aria-controls={`${selectId}-flow`} onClick={() => tryIntervention('connection-questioned')}>{questioned ? 'End the link experiment' : 'Keep the claim, question the link'}<span aria-hidden="true">{questioned ? '↶' : '?'}</span></button>}
        </div>
        <p id={`${selectId}-experiment-note`}>{aside ? 'This support is set aside. The question and the later claim remain open.' : questioned ? 'The starting claim stays in place for this test. Question only the step to the later claim.' : 'Choose one thought experiment. Neither choice records a judgment.'}</p>
      </div>
      <div id={`${selectId}-flow`}><ArgumentLinkQuestion key={`${from!.id}-${to!.id}`} from={from!} to={to!} aside={aside} questioned={questioned} onSelect={onSelect}/></div>
      <div className="ac-link-foot"><p>The arrow shows a dependency in the book’s reasoning, not proof that the later claim is true.</p><button type="button" onClick={() => onSelect(linked.id)}>Examine claim {String(ARGUMENT_CLAIMS.indexOf(linked) + 1).padStart(2, '0')} <span aria-hidden="true">↗</span></button></div>
    </> : <div className="ac-end"><p className="ac-end-claim">{claim.summary}</p><span className="ob-kicker">{direction === 'support' ? 'A starting point in this map' : 'The end of this map'}</span><p>{direction === 'support' ? 'No earlier claim is connected here. This starting claim still needs evidence; the map does not establish it.' : 'No later claim is connected here. Try “What supports it?” to examine the reasoning behind this claim.'}</p></div>}
  </section>;
}

function SourceNotes({ item }: { item: Claim | Objection }) {
  return (
    <details className="ob-atlas-evidence">
      <summary>Inspect the sources <span aria-hidden="true">↗</span></summary>
      <div className="ob-atlas-evidence-body">
        <p className="ob-muted">Chapter references locate the authors’ reasoning. They do not independently establish every claim.</p>
        {item.locators.length > 0 && <ul className="ob-atlas-locators">
          {item.locators.map((locator, i) => <li key={i}>{locator.chapter}{locator.section ? ` · ${locator.section}` : ''}</li>)}
        </ul>}
        {item.sources.length > 0 ? <ul className="ob-atlas-source-links">
          {item.sources.map((source) => <li key={`${source.url}-${source.label}`}><a href={source.url} target="_blank" rel="noreferrer">{source.label}<span aria-hidden="true"> ↗</span></a></li>)}
        </ul> : <p className="ob-muted">No independent primary source is linked for this entry. Treat it as an argument to examine.</p>}
      </div>
    </details>
  );
}

function ClaimInspector({ claim, judgment, onJudge, onSelect, onNavigate, incidentContext, connectionContext, onConnectionChange }: {
  claim: Claim; judgment: Judgment; onJudge: (judgment: Judgment) => void;
  onSelect: (id: string) => void; onNavigate: (section: string, id?: string) => void; incidentContext?: IncidentInferenceContext;
  connectionContext?: ArgumentConnectionContext | null; onConnectionChange?: (context: ArgumentConnectionContext | null) => void;
}) {
  const objections = OBJECTIONS.filter((objection) => objection.claimIds.includes(claim.id));
  const durable = useDurableNotebook();
  return <article className="ob-atlas-inspector ob-panel ac-inspector" aria-labelledby="ob-atlas-claim-title">
    <div className="ob-atlas-inspector-heading">
      <span className="ob-kicker">Under examination</span>
      <span className={`ob-tag ob-atlas-kind-${claim.kind}`}>{kindLabels[claim.kind] ?? claim.kind}</span>
    </div>
    <h2 id="ob-atlas-claim-title">{claim.title}</h2>
    {claim.id==='agency'&&incidentContext&&<div className="ii-context-bridge"><p className="ii-context-label">Carried from the Hugging Face incident · keep the evidence and its limits beside the premise.</p><Later><ResearchBridge key={`${incidentContext.inference}:${incidentContext.evidence}`} connection={{kind:'premise-relevance',studyId:INFERENCE_INCIDENT,claimId:'agency'}} incidentContext={incidentContext}/></Later></div>}
    <ClaimLink key={claim.id} claim={claim} onSelect={onSelect} connectionContext={connectionContext} onConnectionChange={onConnectionChange}/>
    <div className="ac-question"><span className="ob-kicker">The open question</span><h3>{claim.challenge}</h3></div>
    <div className="ac-depth">
      <details className="ac-formulation"><summary>Read the full claim &amp; its assumptions</summary><div>
        <p className="ob-atlas-claim-text">{claim.claim || claim.summary}</p>
        <h3>What the authors need to be true</h3>
        {claim.premises.length > 0 && <ul>{claim.premises.map(premise => <li key={premise}>{premise}</li>)}</ul>}
        <p className="ob-atlas-caveat">These are stated assumptions to examine, not established facts or an exhaustive list.</p>
      </div></details>
      <details className="ac-evidence"><summary>Inspect evidence, sources &amp; uncertainty</summary><div>
        <h3>What remains uncertain</h3><p>{claim.uncertainty}</p>
        <h3>What evidence would change this?</h3><p>{claim.evidenceWouldChange}</p>
        <SourceNotes item={claim} />
        <SourcePeek claimIds={[claim.id]} title="Research behind this claim" compact />
      </div></details>
    </div>
    <fieldset className="ob-atlas-judgment">
      <legend>Your view, for now</legend>
      <div>{(Object.keys(judgmentLabels) as Judgment[]).map((value) => <button key={value} type="button" aria-pressed={value === judgment}
        className={`ob-atlas-judgment-button${judgment === value ? ' is-selected' : ''}`} onClick={() => onJudge(value)}>{judgmentLabels[value]}</button>)}</div>
      <p role="status">{durable ? 'Saved in your notebook on this device.' : 'Kept for this visit; browser storage is unavailable.'} No score. You can change your mind.</p>
    </fieldset>
    {objections.length > 0 && <div className="ob-atlas-next"><span className="ob-kicker">A serious challenge</span>
      <button className="ob-atlas-text-button" onClick={() => onNavigate('objections', objections[0].id)}>{objections[0].title}<span aria-hidden="true"> ↗</span></button>
    </div>}
    <div className="ob-atlas-dialogue"><button className="ob-button" onClick={() => onNavigate('guide', claim.id)}>Talk through this claim <span aria-hidden="true">↗</span></button></div>
  </article>;
}

function HingeFinder({ onSelect, judgments }: { onSelect: (id: string) => void; judgments: Judgments }) {
  const [open, setOpen] = useState(false);
  const disputed = ARGUMENT_CLAIMS.filter((claim) => judgments[claim.id] === 'unconvinced');
  return <div className="ob-atlas-hinges ob-panel">
    <div><span className="ob-kicker">Find the claim you doubt</span><h2>Where does the argument lose you?</h2><p>A conclusion can feel overwhelming. Find the smaller claim you would need to examine first.</p></div>
    <button className="ob-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="ob-atlas-hinge-options">{open ? 'Close the questions' : 'Follow a question'} <span aria-hidden="true">{open ? '−' : '+'}</span></button>
    {open && <div className="ob-atlas-hinge-options" id="ob-atlas-hinge-options">
      {ARGUMENT_CLAIMS.map((claim) => <button key={claim.id} className="ob-atlas-hinge-option" onClick={() => onSelect(claim.id)}><span aria-hidden="true">↗</span>{claim.challenge || claim.title}</button>)}
    </div>}
    {disputed.length > 0 && <div className="ob-atlas-your-hinges"><span className="ob-kicker">Claims you’re unconvinced by</span>{disputed.map((claim) => <button className="ob-atlas-dependency" key={claim.id} onClick={() => onSelect(claim.id)}>{claim.title}<span aria-hidden="true"> ↗</span></button>)}</div>}
  </div>;
}

function ObjectionCard({ objection, expanded, onToggle, onNavigate, direct = false }: {
  objection: Objection; expanded: boolean; direct?: boolean; onToggle: () => void; onNavigate: (section: string, id?: string) => void;
}) {
  const [experimentOpen, setExperimentOpen] = useState(false);
  const discussion = <>
      <div className="ob-objection-case"><span className="ob-kicker">The strongest skeptical case</span><p>{objection.steelman}</p></div>
      {direct && objection.id === 'layered-control' && <Later><LayeredControlExample/></Later>}
      {!direct && objection.id === 'layered-control' && <p className="ob-objection-experiment"><button className="ob-text-link" type="button" onClick={() => onNavigate('objections', 'layered-control')}>Open this question &amp; its parcel example →</button></p>}
      {objection.id === 'shutdown' && <div className="ob-objection-experiment"><button className="ob-button" aria-expanded={experimentOpen} aria-controls="ob-shutdown-experiment" onClick={() => setExperimentOpen(open => !open)}>{experimentOpen ? 'Close the experiment' : 'Try a small shutdown experiment'} <span aria-hidden="true">{experimentOpen ? '−' : '↗'}</span></button>{experimentOpen && <div id="ob-shutdown-experiment"><Suspense fallback={<p role="status">Opening the experiment…</p>}><ShutdownIncentiveLab onNavigate={onNavigate}/></Suspense></div>}</div>}
      {objection.id === 'benefits' && <p className="ob-objection-experiment"><a className="ob-text-link" href="#/court/benefits">Try a real scientific benefit: choose the next experiment →</a></p>}
      {objection.id === 'iteration' && <p className="ob-objection-experiment"><a className="ob-text-link" href="#/learn/audit">Try it: can choosing the best test score fool you? →</a></p>}
      <div className="ob-objection-response"><span className="ob-kicker">The book’s answer</span><p>{objection.reply}</p></div>
      <div className="ob-objection-unresolved"><span className="ob-kicker">What remains unresolved</span><p>{objection.uncertainty}</p></div>
      <div className="ob-objection-change"><span className="ob-kicker">What could change the picture</span><p>{objection.evidenceWouldChange}</p></div>
      <SourceNotes item={objection} />
      <SourcePeek ids={objection.id === 'layered-control' ? ['ai-control'] : undefined} claimIds={objection.claimIds} title="Investigate the research" compact />
      {objection.claimIds.length > 0 && <div className="ob-atlas-dependencies"><span className="ob-kicker">Examine the relevant claims</span>{objection.claimIds.map((id) => <button className="ob-atlas-dependency" key={id} onClick={() => onNavigate('map', id)}>{claimById.get(id)?.title ?? id}<span aria-hidden="true"> ↗</span></button>)}</div>}
      {ARGUMENT_DOUBT[objection.id] && <p className="bs-argument-twin"><a href={`${ARGUMENT.href}/${ARGUMENT_DOUBT[objection.id]}`}>{twinSong(objection.id) ? ARGUMENT.cardSong(twinSong(objection.id)!) : ARGUMENT.card}</a></p>}
      <div className="ob-atlas-dialogue"><a className="ob-button" href={guideHref(`${objection.title} ${objection.steelman}`.slice(0, 300), objection.claimIds[0] ? CLAIM_SONG[objection.claimIds[0]] : undefined)}>Talk this doubt through with the guide</a></div>
  </>;
  return <article id={`ob-objection-${objection.id}`} tabIndex={-1} className={`ob-objection-card ob-panel${expanded ? ' is-expanded' : ''}`}>
    <h2><button className="ob-objection-toggle" onClick={onToggle} aria-expanded={expanded} aria-controls={`ob-objection-body-${objection.id}`}>
      <span><span className="ob-kicker">{objection.category}</span><span className="ob-objection-title">{objection.title}</span></span><span className="ob-objection-toggle-icon" aria-hidden="true">{expanded ? '−' : '+'}</span>
    </button></h2>
    {!expanded && <p className="ob-objection-preview">{objection.steelman}</p>}
    {expanded && <div className="ob-objection-body" id={`ob-objection-body-${objection.id}`}>
      {hasObjectionScene(objection.id) ? <><Later><ObjectionScene id={objection.id}/></Later><details className="os-discussion"><summary>Read the case, the book’s reply and sources</summary>{discussion}</details></> : discussion}
    </div>}
  </article>;
}

const categories = ['all', 'capability', 'alignment', 'control', 'governance'] as const;

export function ArgumentAtlas({ mode, initialId, onNavigate, incidentContext, questionId }: {
  mode: 'map' | 'objections'; initialId?: string;
  incidentContext?: IncidentInferenceContext; questionId?: string;
  onNavigate: (section: string, id?: string) => void; onComplete?: (id: string) => void;
}) {
  const [selected, setSelected] = useState(() => claimById.has(initialId ?? '') ? initialId! : 'conclusion');
  const [expanded, setExpanded] = useState<string | null>(initialId ?? null);
  const judgments = useNotebook().positions;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof categories)[number]>('all');
  const [mapOpen, setMapOpen] = useState(Boolean(initialId));
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [connectionContext, setConnectionContext] = useState<ArgumentConnectionContext | null>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const selectedClaim = claimById.get(selected) ?? ARGUMENT_CLAIMS[0];
  useEffect(() => {
    if (!initialId) return;
    if (mode === 'map' && claimById.has(initialId)) {
      setMapOpen(true);
      setSelected(initialId);
      // Receipt reopening has its own exact-question focus in App. Do not let
      // the ordinary premise landing race that focus after the lazy room mounts.
      if (questionId?.startsWith('reasoning-') || incidentContext) return;
      const frame = requestAnimationFrame(() => {
        inspector.current?.focus({preventScroll:true});
        inspector.current?.scrollIntoView({block:'start',behavior:'instant'});
      });
      return () => cancelAnimationFrame(frame);
    }
    if (mode === 'objections' && OBJECTIONS.some((objection) => objection.id === initialId)) {
      setExpanded(initialId);
      setCategory('all');
      setQuery('');
      const frame = requestAnimationFrame(() => {
        const target=document.getElementById(`ob-objection-${initialId}`);
        target?.focus({preventScroll:true});
        target?.scrollIntoView({block:'start',behavior:'instant'});
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [initialId, mode, questionId, incidentContext?.incident, incidentContext?.inference, incidentContext?.evidence]);
  const chooseClaim = (id: string) => {
    setConnectionContext(null);
    setMapOpen(true);
    setSelected(id);
    onNavigate('map', id);
    requestAnimationFrame(() => {
      inspector.current?.focus({ preventScroll: true });
      inspector.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    });
  };
  function inspectConnection(from: string, to: string, questioned: boolean) {
    if (!claimById.get(to)?.dependsOn.includes(from)) return;
    // This is an in-room handoff. Route navigation remounts the room boundary,
    // which would discard the transient arrow and its thought experiment.
    setMapOpen(true);
    setSelected(to);
    setConnectionContext({from,to,intervention:questioned?'connection-questioned':'ordinary'});
    requestAnimationFrame(() => {
      inspector.current?.focus({preventScroll:true});
      inspector.current?.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  const judge = (value: Judgment) => {
    setClaimPosition(selected, value);
  };
  const normalizedQuery = query.trim().toLowerCase();
  const directObjection = mode === 'objections' ? OBJECTIONS.find(item => item.id === initialId) : undefined;
  const filteredObjections = OBJECTIONS.filter((objection) =>
    objection.id !== directObjection?.id &&
    (category === 'all' || objection.category === category) &&
    (!normalizedQuery || `${objection.title} ${objection.steelman} ${objection.reply} ${objection.uncertainty}`.toLowerCase().includes(normalizedQuery)));

  function browseDoubts() {
    setDirectoryOpen(true);
    requestAnimationFrame(() => {
      const search = document.querySelector<HTMLInputElement>('#ob-doubt-search input');
      search?.focus({preventScroll:true});search?.scrollIntoView({block:'center',behavior:'instant'});
    });
  }

  if (mode === 'objections') return <div className="ob-objection-page">
    <header className="ob-atlas-page-heading ob-doubt-opening"><h1>Where could the book’s<br /><em>argument be wrong?</em></h1><p>The book warns that AI smarter than us could slip out of human control. Pick a question to see the strongest case against the book, the book’s reply, and what nobody knows yet.</p><ArgumentPointer line={ARGUMENT.doubtsLine} />{!directObjection && <a className="ds-skip" href="#ob-doubt-search" onClick={event => {event.preventDefault();browseDoubts();}}>Go straight to all {OBJECTIONS.length} questions ↓</a>}</header>
    {!directObjection ? <DoubtNavigator onSelect={id=>onNavigate('objections',id)} onBrowse={browseDoubts}/> : <><button className="dn-back" type="button" onClick={()=>onNavigate('objections')}>← Choose a different doubt</button><div className="dn-selected"><ObjectionCard key={directObjection.id} direct objection={directObjection} expanded={expanded===directObjection.id} onToggle={()=>setExpanded(expanded===directObjection.id?null:directObjection.id)} onNavigate={onNavigate}/></div></>}
    <details className="dn-directory" open={directoryOpen} onToggle={event=>setDirectoryOpen(event.currentTarget.open)}><summary>{directObjection?`Explore the other ${OBJECTIONS.length-1} questions`:`Browse all ${OBJECTIONS.length} questions`}<span>Search by topic, or find a different starting point.</span></summary><div className="dn-directory-body">
    <div className="ob-objection-tools ob-panel" id="ob-doubt-search">
      <label className="ob-objection-search"><span className="ob-kicker">Find a question</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try “shutdown” or “evidence”" /></label>
      <div className="ob-objection-filters" aria-label="Filter objections by subject">{categories.map((value) => <button key={value} aria-pressed={category === value} onClick={() => setCategory(value)} className={category === value ? 'is-selected' : ''}>{value === 'all' ? 'All questions' : value}</button>)}</div>
    </div>
    <p className="ob-objection-count" role="status">{filteredObjections.length} {filteredObjections.length === 1 ? 'question' : 'questions'} to examine</p>
    {filteredObjections.length ? <div className="ob-objection-list">{filteredObjections.map((objection) => <ObjectionCard key={objection.id} direct={initialId === objection.id} objection={objection} expanded={expanded === objection.id} onToggle={() => { setExpanded(expanded === objection.id ? null : objection.id); }} onNavigate={onNavigate} />)}</div> : <div className="ob-objection-empty ob-panel"><h2>No questions match yet.</h2><p>Try a broader phrase or clear the subject filter.</p><button className="ob-button" onClick={() => { setQuery(''); setCategory('all'); }}>Show every question</button></div>}
    </div></details>
    {!directObjection && <details className="dn-example"><summary>Try one small example: can two checks share a blind spot?<span>Send a parcel, then change what its checkers can see.</span></summary><Later><DoubtStarter/></Later></details>}
    <details className="ob-objection-practice" open={questionId?.startsWith('reasoning-')||undefined}><summary>Optional practice: tell a study result from a comparison or conclusion</summary><Later><ReasoningWorkbench questionId={questionId} /></Later></details>
    <div className="ob-atlas-closing"><span className="ob-kicker">Keep the question open</span><p>You don’t owe this experience a particular conclusion.</p><button className="ob-button" onClick={() => onNavigate('map')}>Inspect the whole argument <span aria-hidden="true">↗</span></button></div>
  </div>;

  return <div className="ob-atlas-page">
    {initialId?<header className="ob-atlas-page-heading"><h1>Which claim<br /><em>do you doubt?</em></h1><p>The book’s conclusion rests on smaller claims. Pick one to see its evidence, what it assumes, and the strongest challenge to it.</p><ArgumentPointer line={ARGUMENT.mapLine} /></header>:<ArgumentOpening onInspect={chooseClaim} onAll={()=>{setMapOpen(true);requestAnimationFrame(()=>{const target=document.getElementById('ob-whole-argument');target?.focus({preventScroll:true});target?.scrollIntoView({block:'start',behavior:'instant'});});}}/>}
    <details className="ao-full-map" open={mapOpen} onToggle={event=>setMapOpen(event.currentTarget.open)}><summary>All 13 claims · evidence, assumptions and objections</summary>
    <div id="ob-whole-argument" tabIndex={-1}>
    <div className="ob-atlas-reading-key"><span><i className="ob-atlas-legend-thread" aria-hidden="true" /> A line means “draws on”</span><span><i className="ob-atlas-legend-dot" aria-hidden="true" /> Your view stays yours</span><span>No probabilities are being calculated</span></div>
    <Later><ArgumentInstrument selected={selected} onSelect={id=>{setConnectionContext(null);setSelected(id);}} onInspect={() => chooseClaim(selected)} onInspectConnection={inspectConnection} connectionContext={connectionContext} onConnectionChange={setConnectionContext}/></Later>
    </div>
    <div ref={inspector} id="ob-atlas-selected-claim" tabIndex={-1} aria-labelledby="ob-atlas-claim-title" className="ob-atlas-inspector-anchor"><span className="ob-atlas-sr-status" role="status">Examining: {selectedClaim?.title}</span>{selectedClaim && <ClaimInspector key={selectedClaim.id} incidentContext={incidentContext} claim={selectedClaim} judgment={judgments[selectedClaim.id] ?? 'unexamined'} onJudge={judge} onSelect={chooseClaim} onNavigate={onNavigate} connectionContext={connectionContext} onConnectionChange={setConnectionContext}/>}</div>
    <HingeFinder onSelect={(id) => { chooseClaim(id); inspector.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); }} judgments={judgments} />
    </details>
    <details className="ob-inference-optional"><summary>Optional: test whether the evidence supports a claim</summary><Later><InferenceBridge onInspect={onNavigate}/></Later></details>
    <details className="ob-inference-optional" open={questionId?.startsWith('reasoning-')||undefined}><summary>Optional practice: tell an observation from a conclusion</summary><Later><ReasoningWorkbench questionId={questionId} /></Later></details>
    <div className="ob-atlas-closing"><span className="ob-kicker">Doubt is a way in</span><p>A good objection deserves more than a reassuring answer.</p><button className="ob-button" onClick={() => onNavigate('objections')}>Read the strongest objections <span aria-hidden="true">↗</span></button></div>
  </div>;
}
