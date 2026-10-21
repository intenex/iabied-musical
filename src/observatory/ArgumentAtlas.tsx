import { useEffect, useRef, useState } from 'react';
import { ARGUMENT_CLAIMS, OBJECTIONS } from './content.ts';
import { setClaimPosition, useDurableNotebook, useNotebook, type Position } from './notebook-store.ts';
import './atlas.css';
import { SourcePeek } from './SourcePeek.tsx';

type Claim = (typeof ARGUMENT_CLAIMS)[number];
type Objection = (typeof OBJECTIONS)[number];
type Judgment = Position;
type Judgments = Record<string, Judgment>;

const judgmentLabels: Record<Judgment, string> = {
  unexamined: 'Not examined', persuasive: 'Persuasive to me', unconvinced: 'I’m unconvinced', uncertain: 'Still uncertain',
};
const kindLabels: Record<string, string> = {
  'book-argument': 'The book’s argument',
  'contested-inference': 'Contested inference',
  'illustrative-analogy': 'Illustrative analogy',
  'observed-finding': 'Observed finding',
};
const claimById = new Map(ARGUMENT_CLAIMS.map((claim) => [claim.id, claim]));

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

function ArgumentDiagram({ selected, judgments, onSelect }: {
  selected: string; judgments: Judgments; onSelect: (id: string) => void;
}) {
  const cols = 3;
  const rowHeight = 174;
  const rows = Math.ceil(ARGUMENT_CLAIMS.length / cols);
  const position = (i: number) => ({ x: ((i % cols) + 0.5) * 1000 / cols, y: Math.floor(i / cols) * rowHeight + 74 });
  return (
    <div className="ob-atlas-diagram">
      <svg className="ob-atlas-threads" viewBox={`0 0 1000 ${rows * rowHeight}`} preserveAspectRatio="none" aria-hidden="true">
        {ARGUMENT_CLAIMS.flatMap((claim, i) => claim.dependsOn.map((dependency) => {
          const fromIndex = ARGUMENT_CLAIMS.findIndex((c) => c.id === dependency);
          if (fromIndex < 0) return null;
          const from = position(fromIndex);
          const to = position(i);
          const active = claim.id === selected || dependency === selected;
          return <path key={`${dependency}-${claim.id}`} className={active ? 'is-active' : ''}
            d={`M ${from.x} ${from.y} C ${from.x} ${from.y + 95}, ${to.x} ${to.y - 95}, ${to.x} ${to.y}`} />;
        }))}
      </svg>
      <ol className="ob-atlas-nodes" aria-label="Claims in the book’s argument; select one to inspect its dependencies">
        {ARGUMENT_CLAIMS.map((claim, i) => {
          const judgment = judgments[claim.id] ?? 'unexamined';
          return <li key={claim.id}>
            <button className={`ob-atlas-node${selected === claim.id ? ' is-selected' : ''} ob-atlas-${judgment}`}
              onClick={() => onSelect(claim.id)} aria-pressed={selected === claim.id} aria-controls="ob-atlas-selected-claim"
              aria-label={`${i + 1}. ${claim.title}. ${kindLabels[claim.kind] ?? claim.kind}. Your view: ${judgmentLabels[judgment]}`}>
              <span className="ob-atlas-node-top"><span className="ob-atlas-number">{String(i + 1).padStart(2, '0')}</span><span className="ob-atlas-dot" aria-hidden="true" /></span>
              <strong>{claim.title}</strong>
              <span className="ob-atlas-node-kind">{kindLabels[claim.kind] ?? claim.kind}</span>
              <span className="ob-atlas-node-base">{claim.dependsOn.length ? `← draws on ${claim.dependsOn.length} ${claim.dependsOn.length === 1 ? 'claim' : 'claims'}` : 'Starting premise'}</span>
            </button>
          </li>;
        })}
      </ol>
    </div>
  );
}

function ClaimInspector({ claim, judgment, onJudge, onSelect, onNavigate }: {
  claim: Claim; judgment: Judgment; onJudge: (judgment: Judgment) => void;
  onSelect: (id: string) => void; onNavigate: (section: string, id?: string) => void;
}) {
  const objections = OBJECTIONS.filter((objection) => objection.claimIds.includes(claim.id));
  const durable = useDurableNotebook();
  return <article className="ob-atlas-inspector ob-panel" aria-labelledby="ob-atlas-claim-title">
    <div className="ob-atlas-inspector-heading">
      <span className="ob-kicker">Under examination</span>
      <span className={`ob-tag ob-atlas-kind-${claim.kind}`}>{kindLabels[claim.kind] ?? claim.kind}</span>
    </div>
    <h2 id="ob-atlas-claim-title">{claim.title}</h2>
    <p className="ob-atlas-claim-text">{claim.claim || claim.summary}</p>
    <div className="ob-atlas-chain">
      <h3>What this rests on</h3>
      {claim.dependsOn.length ? <div className="ob-atlas-dependencies">
        {claim.dependsOn.map((dependency) => <button className="ob-atlas-dependency" key={dependency} onClick={() => onSelect(dependency)}>
          <span aria-hidden="true">↖</span> {claimById.get(dependency)?.title ?? dependency}
        </button>)}
      </div> : <p>This is a starting premise in this map. Its support still needs examination.</p>}
      {claim.premises.length > 0 && <ul>{claim.premises.map((premise) => <li key={premise}>{premise}</li>)}</ul>}
      <p className="ob-atlas-caveat">A thread means the authors draw on another claim. It does not mean the conclusion follows inevitably, or that these are all its assumptions.</p>
    </div>
    <div className="ob-atlas-challenge"><span className="ob-kicker">Press here</span><h3>{claim.challenge}</h3><p>{claim.uncertainty}</p></div>
    <details className="ob-atlas-change"><summary>What evidence would change this?</summary><p>{claim.evidenceWouldChange}</p></details>
    <SourceNotes item={claim} />
    <SourcePeek claimIds={[claim.id]} title="Research behind this premise" compact />
    <fieldset className="ob-atlas-judgment">
      <legend>Your view, for now</legend>
      <div>{(Object.keys(judgmentLabels) as Judgment[]).map((value) => <button key={value} type="button" aria-pressed={value === judgment}
        className={`ob-atlas-judgment-button${judgment === value ? ' is-selected' : ''}`} onClick={() => onJudge(value)}>{judgmentLabels[value]}</button>)}</div>
      <p role="status">{durable ? 'Saved in your notebook on this device.' : 'Kept for this visit; browser storage is unavailable.'} No score. You can change your mind.</p>
    </fieldset>
    {objections.length > 0 && <div className="ob-atlas-next"><span className="ob-kicker">A serious challenge</span>
      <button className="ob-atlas-text-button" onClick={() => onNavigate('objections', objections[0].id)}>{objections[0].title}<span aria-hidden="true"> ↗</span></button>
    </div>}
    <div className="ob-atlas-dialogue"><button className="ob-button" onClick={() => onNavigate('guide', claim.id)}>Talk through this premise <span aria-hidden="true">↗</span></button></div>
  </article>;
}

function HingeFinder({ onSelect, judgments }: { onSelect: (id: string) => void; judgments: Judgments }) {
  const [open, setOpen] = useState(false);
  const disputed = ARGUMENT_CLAIMS.filter((claim) => judgments[claim.id] === 'unconvinced');
  return <div className="ob-atlas-hinges ob-panel">
    <div><span className="ob-kicker">Find your hinge</span><h2>Where does the argument lose you?</h2><p>A conclusion can feel overwhelming. Find the smaller claim you would need to examine first.</p></div>
    <button className="ob-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="ob-atlas-hinge-options">{open ? 'Close the questions' : 'Follow a question'} <span aria-hidden="true">{open ? '−' : '+'}</span></button>
    {open && <div className="ob-atlas-hinge-options" id="ob-atlas-hinge-options">
      {ARGUMENT_CLAIMS.map((claim) => <button key={claim.id} className="ob-atlas-hinge-option" onClick={() => onSelect(claim.id)}><span aria-hidden="true">↗</span>{claim.challenge || claim.title}</button>)}
    </div>}
    {disputed.length > 0 && <div className="ob-atlas-your-hinges"><span className="ob-kicker">Your unresolved links</span>{disputed.map((claim) => <button className="ob-atlas-dependency" key={claim.id} onClick={() => onSelect(claim.id)}>{claim.title}<span aria-hidden="true"> ↗</span></button>)}</div>}
  </div>;
}

function ObjectionCard({ objection, expanded, onToggle, onNavigate }: {
  objection: Objection; expanded: boolean; onToggle: () => void; onNavigate: (section: string, id?: string) => void;
}) {
  return <article id={`ob-objection-${objection.id}`} className={`ob-objection-card ob-panel${expanded ? ' is-expanded' : ''}`}>
    <h2><button className="ob-objection-toggle" onClick={onToggle} aria-expanded={expanded} aria-controls={`ob-objection-body-${objection.id}`}>
      <span><span className="ob-kicker">{objection.category}</span><span className="ob-objection-title">{objection.title}</span></span><span className="ob-objection-toggle-icon" aria-hidden="true">{expanded ? '−' : '+'}</span>
    </button></h2>
    {!expanded && <p className="ob-objection-preview">{objection.steelman}</p>}
    {expanded && <div className="ob-objection-body" id={`ob-objection-body-${objection.id}`}>
      <div className="ob-objection-case"><span className="ob-kicker">The strongest skeptical case</span><p>{objection.steelman}</p></div>
      <div className="ob-objection-response"><span className="ob-kicker">The book’s answer</span><p>{objection.reply}</p></div>
      <div className="ob-objection-unresolved"><span className="ob-kicker">What remains unresolved</span><p>{objection.uncertainty}</p></div>
      <div className="ob-objection-change"><span className="ob-kicker">What could change the picture</span><p>{objection.evidenceWouldChange}</p></div>
      <SourceNotes item={objection} />
      <SourcePeek claimIds={objection.claimIds} title="Investigate the research" compact />
      {objection.claimIds.length > 0 && <div className="ob-atlas-dependencies"><span className="ob-kicker">Examine the relevant claims</span>{objection.claimIds.map((id) => <button className="ob-atlas-dependency" key={id} onClick={() => onNavigate('map', id)}>{claimById.get(id)?.title ?? id}<span aria-hidden="true"> ↗</span></button>)}</div>}
      {objection.claimIds[0] && <div className="ob-atlas-dialogue"><button className="ob-button" onClick={() => onNavigate('guide', objection.claimIds[0])}>Explore this disagreement with the guide <span aria-hidden="true">↗</span></button></div>}
    </div>}
  </article>;
}

const categories = ['all', 'capability', 'alignment', 'control', 'governance'] as const;

export function ArgumentAtlas({ mode, initialId, onNavigate }: {
  mode: 'map' | 'objections'; initialId?: string;
  onNavigate: (section: string, id?: string) => void; onComplete?: (id: string) => void;
}) {
  const [selected, setSelected] = useState(() => claimById.has(initialId ?? '') ? initialId! : ARGUMENT_CLAIMS[0]?.id ?? '');
  const [expanded, setExpanded] = useState<string | null>(initialId ?? null);
  const judgments = useNotebook().positions;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof categories)[number]>('all');
  const inspector = useRef<HTMLDivElement>(null);
  const selectedClaim = claimById.get(selected) ?? ARGUMENT_CLAIMS[0];
  useEffect(() => {
    if (!initialId) return;
    if (mode === 'map' && claimById.has(initialId)) setSelected(initialId);
    if (mode === 'objections' && OBJECTIONS.some((objection) => objection.id === initialId)) {
      setExpanded(initialId);
      setCategory('all');
      setQuery('');
      const frame = requestAnimationFrame(() => document.getElementById(`ob-objection-${initialId}`)?.scrollIntoView({ block: 'start' }));
      return () => cancelAnimationFrame(frame);
    }
  }, [initialId, mode]);
  const chooseClaim = (id: string) => {
    setSelected(id);
    if (window.matchMedia('(max-width: 1000px)').matches) inspector.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  };
  const judge = (value: Judgment) => {
    setClaimPosition(selected, value);
  };
  const normalizedQuery = query.trim().toLowerCase();
  const filteredObjections = OBJECTIONS.filter((objection) =>
    (category === 'all' || objection.category === category) &&
    (!normalizedQuery || `${objection.title} ${objection.steelman} ${objection.reply} ${objection.uncertainty}`.toLowerCase().includes(normalizedQuery)));

  if (mode === 'objections') return <div className="ob-objection-page">
    <header className="ob-atlas-page-heading"><span className="ob-kicker">The other side of the table</span><h1>Make the strongest<br /><em>case against it.</em></h1><p>These are live disagreements, not obstacles to clear. Read the skeptical case first. Then decide whether the reply answers it.</p></header>
    <div className="ob-objection-tools ob-panel">
      <label className="ob-objection-search"><span className="ob-kicker">Find a question</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try “unplug”, “evidence”, or “treaty”" /></label>
      <div className="ob-objection-filters" aria-label="Filter objections by subject">{categories.map((value) => <button key={value} aria-pressed={category === value} onClick={() => setCategory(value)} className={category === value ? 'is-selected' : ''}>{value === 'all' ? 'All questions' : value}</button>)}</div>
    </div>
    <p className="ob-objection-count" role="status">{filteredObjections.length} {filteredObjections.length === 1 ? 'question' : 'questions'} to examine</p>
    {filteredObjections.length ? <div className="ob-objection-list">{filteredObjections.map((objection) => <ObjectionCard key={objection.id} objection={objection} expanded={expanded === objection.id} onToggle={() => { setExpanded(expanded === objection.id ? null : objection.id); }} onNavigate={onNavigate} />)}</div> : <div className="ob-objection-empty ob-panel"><h2>No questions match yet.</h2><p>Try a broader phrase or clear the subject filter.</p><button className="ob-button" onClick={() => { setQuery(''); setCategory('all'); }}>Show every question</button></div>}
    <div className="ob-atlas-closing"><span className="ob-kicker">Keep the question open</span><p>You don’t owe this experience a particular conclusion.</p><button className="ob-button" onClick={() => onNavigate('map')}>Inspect the whole argument <span aria-hidden="true">↗</span></button></div>
  </div>;

  return <div className="ob-atlas-page">
    <header className="ob-atlas-page-heading"><span className="ob-kicker">An argument you can take apart</span><h1>Find the hinge.<br /><em>Pull on it.</em></h1><p>The conclusion rests on smaller claims. Examine one, follow what it depends on, and leave the links you doubt unresolved.</p></header>
    <div className="ob-atlas-reading-key"><span><i className="ob-atlas-legend-thread" aria-hidden="true" /> A line means “draws on”</span><span><i className="ob-atlas-legend-dot" aria-hidden="true" /> Your view stays yours</span><span>No probabilities are being calculated</span></div>
    <div className="ob-atlas-workspace"><section className="ob-atlas-chart" aria-label="The argument map"><ArgumentDiagram selected={selected} judgments={judgments} onSelect={chooseClaim} /><p className="ob-atlas-chart-note">This is an editorial map of the book’s reasoning, not a proof. Select any claim to see its assumptions and a serious challenge.</p></section>
      <div ref={inspector} id="ob-atlas-selected-claim" className="ob-atlas-inspector-anchor"><span className="ob-atlas-sr-status" role="status">Examining: {selectedClaim?.title}</span>{selectedClaim && <ClaimInspector claim={selectedClaim} judgment={judgments[selectedClaim.id] ?? 'unexamined'} onJudge={judge} onSelect={chooseClaim} onNavigate={onNavigate} />}</div>
    </div>
    <HingeFinder onSelect={(id) => { setSelected(id); inspector.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); }} judgments={judgments} />
    <div className="ob-atlas-closing"><span className="ob-kicker">Doubt is a way in</span><p>A good objection deserves more than a reassuring answer.</p><button className="ob-button" onClick={() => onNavigate('objections')}>Read the strongest objections <span aria-hidden="true">↗</span></button></div>
  </div>;
}
