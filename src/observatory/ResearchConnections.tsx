import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { RESEARCH_CATEGORIES, type ResearchStudy } from './research/index.ts';
import type { Claim } from './content.ts';
import {
  RESEARCH_CONNECTION_GRAPH as graph, claimsForStudy, connectionPage, filterConnectionStudies,
  relatedStudies, studiesForClaim, type ConnectionFocus, type ResearchConnection,
} from './research-connections-model.ts';
import { ResearchBridge } from './ResearchBridge.tsx';
import { bridgeSummary, researchBridgeId } from './research-bridge-content.ts';
import './research-connections.css';

const depthNames = { 'full-paper': 'Full paper', 'paper-sections': 'Selected paper sections', abstract: 'Abstract only', 'official-summary': 'Official research summary', 'primary-report': 'Primary incident / security report' };
const signalNames = { concern: 'Failure mode', progress: 'Progress', mixed: 'Mixed finding', framework: 'Framework' };
const colorFor = (study: ResearchStudy) => RESEARCH_CATEGORIES.find(category => category.id === study.category)?.color ?? '#94d8c7';

/** A visit-only bookmark for following an atlas thread into its research dossier. */
export type ResearchConnectionsVisit = {
  category: string; query: string; focus: ConnectionFocus; leftPage: number; rightPage: number;
  selectedBridge: ResearchConnection | null; bridgeTriggerLabel?: string;
  returnLink: { href: string; area: 'focus' | 'bridge' | 'choice' };
};

export function ResearchConnections({ initialStudyId, initialClaimId, onBrowseCollection, visit, onStudyVisit }: {
  initialStudyId?: string; initialClaimId?: string; onBrowseCollection?: () => void;
  visit?: ResearchConnectionsVisit; onStudyVisit?: (visit: ResearchConnectionsVisit) => void;
}) {
  const [category, setCategory] = useState(visit?.category ?? 'all');
  const [query, setQuery] = useState(visit?.query ?? '');
  const [focus, setFocus] = useState<ConnectionFocus>(() => visit?.focus ?? (initialStudyId && graph.studies.some(study => study.id === initialStudyId)
    ? { kind: 'study', id: initialStudyId }
    : { kind: 'claim', id: graph.claims.some(claim => claim.id === initialClaimId) ? initialClaimId! : 'generalization' }));
  const [leftPage, setLeftPage] = useState(visit?.leftPage ?? 0), [rightPage, setRightPage] = useState(visit?.rightPage ?? 0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [selectedBridge, setSelectedBridge] = useState<ResearchConnection | null>(visit?.selectedBridge ?? null);
  const roomRef = useRef<HTMLElement>(null);
  const bridgeRef = useRef<HTMLDivElement>(null);
  const bridgeTrigger = useRef<HTMLButtonElement | null>(null);
  const bridgeTriggerLabel = useRef(visit?.bridgeTriggerLabel);
  const studyChoiceRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const filtered = filterConnectionStudies(graph, category, query);
  const selectedStudy = focus.kind === 'study' ? filtered.find(study => study.id === focus.id) : undefined;
  const selectedClaim = focus.kind === 'claim' ? graph.claims.find(claim => claim.id === focus.id) : undefined;
  const availableClaims = graph.claims.filter(claim => studiesForClaim(graph, claim.id, filtered).length > 0);
  const claimStudies = selectedClaim ? studiesForClaim(graph, selectedClaim.id, filtered) : [];
  const visible = selectedStudy || (selectedClaim && claimStudies.length > 0);
  const allRelated = selectedStudy ? relatedStudies(graph, selectedStudy.id) : [];
  const shownRelated = selectedStudy ? relatedStudies(graph, selectedStudy.id, filtered) : [];
  const left = selectedStudy ? connectionPage(claimsForStudy(graph, selectedStudy.id), leftPage)
    : connectionPage(claimStudies, leftPage, 4);
  const right = connectionPage(shownRelated, rightPage);
  const leftStudies = !selectedStudy ? (left.items as ResearchStudy[]).slice(0, 2) : [];
  const rightStudies = selectedStudy ? right.items : (left.items as ResearchStudy[]).slice(2);
  const field = RESEARCH_CATEGORIES.find(item => item.id === category);

  useEffect(() => {
    if (!visit) return;
    const frame = requestAnimationFrame(() => {
      bridgeTrigger.current = [...roomRef.current?.querySelectorAll<HTMLButtonElement>('.rc-explain-edge') ?? []]
        .find(button => button.getAttribute('aria-label') === visit.bridgeTriggerLabel) ?? null;
      const area = roomRef.current?.querySelector(visit.returnLink.area === 'bridge' ? '.rc-bridge-panel' : visit.returnLink.area === 'choice' ? '.rc-study-choice' : '.rc-focus');
      const link = [...area?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? []].find(item => item.getAttribute('href') === visit.returnLink.href);
      const target = link ?? titleRef.current;
      for (let parent = target?.parentElement; parent && parent !== roomRef.current; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
      }
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
    // Restore once, on the specific return from a dossier; normal choices keep native focus.
  }, []);

  function inspect(next: ConnectionFocus, moveFocus = false) {
    setFocus(next); setLeftPage(0); setRightPage(0); setSelectedBridge(null);
    if (moveFocus) requestAnimationFrame(() => titleRef.current?.focus());
  }
  function chooseStudy(studyId: string) {
    inspect({ kind: 'study', id: studyId });
    requestAnimationFrame(() => {
      const group = studyChoiceRef.current, rect = group?.getBoundingClientRect();
      // The native selector keeps focus. Reveal only an obscured inline consequence.
      if (rect && (rect.top < 8 || rect.bottom > innerHeight - 8)) group?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }
  function changeFilters(nextCategory: string, nextQuery: string) {
    setCategory(nextCategory); setQuery(nextQuery); setLeftPage(0); setRightPage(0); setSelectedBridge(null);
    const nextStudies = filterConnectionStudies(graph, nextCategory, nextQuery);
    if (focus.kind === 'study' && !nextStudies.some(study => study.id === focus.id)) {
      if (nextStudies[0]) setFocus({ kind: 'study', id: nextStudies[0].id });
    } else if (focus.kind === 'claim' && studiesForClaim(graph, focus.id, nextStudies).length === 0 && nextStudies[0]) {
      setFocus({ kind: 'study', id: nextStudies[0].id });
    }
  }
  function connectionTo(next: ConnectionFocus) {
    return graph.connections.find(edge => edge.kind === 'premise-relevance'
      ? [focus, next].some(item => item.kind === 'study' && item.id === edge.studyId) && [focus, next].some(item => item.kind === 'claim' && item.id === edge.claimId)
      : focus.kind === 'study' && next.kind === 'study' && focus.id !== next.id && edge.studyIds.includes(focus.id) && edge.studyIds.includes(next.id));
  }
  function explain(next: ConnectionFocus, trigger: HTMLButtonElement) {
    const edge = connectionTo(next);
    if (!edge) return;
    bridgeTrigger.current = trigger; bridgeTriggerLabel.current = trigger.getAttribute('aria-label') ?? undefined; setSelectedBridge(edge);
    requestAnimationFrame(() => { bridgeRef.current?.focus({ preventScroll: true }); bridgeRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); });
  }
  function closeBridge() {
    setSelectedBridge(null);
    requestAnimationFrame(() => {
      const target = bridgeTrigger.current?.isConnected ? bridgeTrigger.current
        : [...roomRef.current?.querySelectorAll<HTMLButtonElement>('.rc-explain-edge') ?? []]
          .find(button => button.getAttribute('aria-label') === bridgeTriggerLabel.current) ?? titleRef.current;
      target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  }
  function explanationProps(next: ConnectionFocus) {
    const edge = connectionTo(next);
    return { explain: (trigger: HTMLButtonElement) => explain(next, trigger), connectionLabel: edge ? bridgeSummary(edge) : undefined };
  }
  function reset() { setCategory('all'); setQuery(''); inspect({ kind: 'claim', id: 'generalization' }); }
  function followThread() {
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function arrowNavigation(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const nodes = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-rc-node]'));
    const position = nodes.indexOf(event.target as HTMLButtonElement);
    if (position < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? nodes.length - 1
      : (position + (['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1) + nodes.length) % nodes.length;
    nodes[next]?.focus();
  }

  return <section ref={roomRef} className="rc-room" id="research-connections" aria-labelledby={`${id}-title`} onClickCapture={event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#/research/"]') : null;
    const href = link?.getAttribute('href');
    if (!link || !href || !graph.studies.some(study => href === `#/research/${study.id}`)) return;
    onStudyVisit?.({ category, query, focus, leftPage, rightPage, selectedBridge, bridgeTriggerLabel: bridgeTriggerLabel.current,
      returnLink: { href, area: link.closest('.rc-bridge-panel') ? 'bridge' : link.closest('.rc-study-choice') ? 'choice' : 'focus' } });
  }}>
    <header className="rc-header">
      <div><p className="ob-kicker">The Evidence Observatory / Connections atlas</p><h1 id={`${id}-title`}>Follow a result.<br /><em>Find the question.</em></h1><p>How does one finding connect to the next? Choose a field, open a question, and follow the evidence.</p></div>
      <div className="rc-edition"><span className="rc-edition-mark" aria-hidden="true">✳</span><strong>{graph.studies.length} studies. {graph.claims.length} premises.<br />One connection at a time.</strong><a href="#/research" className="ob-text-link" onClick={onBrowseCollection}>Browse all studies →</a></div>
    </header>

    <div className="rc-field-heading"><span className="ob-kicker">01 / Choose a field</span><button onClick={() => changeFilters('all', '')} aria-pressed={category === 'all' && !query}>All {graph.studies.length} studies <span aria-hidden="true">↗</span></button></div>
    <div className="rc-phone-field">
      <label><span>Choose a research field</span><select value={category} onChange={event => changeFilters(event.target.value, query)}>
        <option value="all">All research fields</option>{RESEARCH_CATEGORIES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <div className="rc-field-result" role="status" aria-live="polite" aria-atomic="true">
        <p className="ob-kicker">{field?.question ?? 'What question would you like to follow?'}</p>
        {visible ? <><strong>{selectedStudy?.shortTitle ?? selectedClaim?.title}</strong><p>{selectedStudy?.takeaway ?? selectedClaim?.summary}</p><span>{filtered.length} studies in this field{query ? ' and search' : ''} · current thread</span></>
          : <><strong>No thread matches these choices.</strong><p>Try another field or clear the search below.</p></>}
      </div>
      {visible && <button className="ob-text-link rc-follow-thread" onClick={followThread}>Follow this thread <span aria-hidden="true">↓</span></button>}
    </div>
    <div className="rc-fields" role="group" aria-label="Atlas research fields">{RESEARCH_CATEGORIES.map((field, index) => <button key={field.id}
      className="rc-field" aria-pressed={category === field.id} onClick={() => changeFilters(category === field.id ? 'all' : field.id, query)}
      style={{ '--rc-color': field.color } as CSSProperties}>
      <span className="rc-field-meta"><span>0{index + 1}</span><span>{graph.studies.filter(study => study.category === field.id).length} studies</span></span>
      <strong>{field.label}</strong><span className="rc-field-question">{field.question}</span><span className="rc-field-line" aria-hidden="true">{graph.studies.filter(study => study.category === field.id).map(study => <i key={study.id} />)}</span>
    </button>)}</div>

    <div className="rc-explore-heading"><p className="ob-kicker">02 / Find a thread</p><p>Start with a premise or a study. Every card opens a new neighborhood.</p></div>
    <div className="rc-controls">
      <label><span>Search the atlas</span><input type="search" value={query} onChange={event => changeFilters(category, event.target.value)} placeholder="Try deception, shutdown, debate…" /></label>
      <label><span>Explore a premise</span><select value={selectedClaim && availableClaims.some(claim => claim.id === selectedClaim.id) ? selectedClaim.id : ''}
        onChange={event => event.target.value && inspect({ kind: 'claim', id: event.target.value })}>
        <option value="">Choose a question ({availableClaims.length})</option>{availableClaims.map(claim => <option key={claim.id} value={claim.id}>{claim.title} ({studiesForClaim(graph, claim.id, filtered).length})</option>)}
      </select></label>
      <div ref={studyChoiceRef} className="rc-study-choice"><label><span>Inspect a study</span><select value={selectedStudy?.id ?? ''} onChange={event => event.target.value && chooseStudy(event.target.value)}>
        <option value="">Choose a study ({filtered.length})</option>{filtered.map(study => <option key={study.id} value={study.id}>{study.shortTitle}</option>)}
      </select></label>{selectedStudy && <div className="rc-study-result"><div role="status" aria-live="polite" aria-atomic="true"><strong>{selectedStudy.shortTitle}</strong><p>{selectedStudy.takeaway}</p></div><a className="ob-text-link" href={`#/research/${selectedStudy.id}`}>Read this study <span aria-hidden="true">↗</span></a></div>}</div>
    </div>
    <div className="rc-count" role="status"><span>{filtered.length} of {graph.studies.length} studies · {availableClaims.length} connected premises</span>{(category !== 'all' || query) && <button onClick={reset}>Reset atlas ↺</button>}</div>

    {!visible ? <div className="rc-empty"><span aria-hidden="true">◎</span><h2>No connections in this view.</h2><p>{filtered.length ? 'This premise has no linked studies in the current field. Choose another study or reset the atlas.' : 'Try a broader search or another field to find a study.'}</p><button className="ob-button" onClick={reset}>Reset atlas</button></div>
      : <div className="rc-atlas" data-focus-kind={selectedStudy ? 'study' : 'claim'} onKeyDown={arrowNavigation}>
        <div className="rc-map-top"><span className="ob-kicker">03 / Follow the connections</span><span>{selectedStudy ? `${claimsForStudy(graph, selectedStudy.id).length} premises · ${allRelated.length} related studies` : `${claimStudies.length} studies inform this premise`}</span></div>
        <div className="rc-map-grid">
          <ConnectionLines leftCount={selectedStudy ? left.items.length : leftStudies.length} rightCount={rightStudies.length} study={!!selectedStudy} />
          <div className="rc-lane rc-lane-left"><p className="rc-lane-label">{selectedStudy ? 'Informs these premises' : 'Studies that inform this premise'}</p><div className="rc-node-stack">{selectedStudy ? (left.items as Claim[]).map(claim => <ClaimNode key={claim.id} claim={claim} inspect={inspect} {...explanationProps({ kind: 'claim', id: claim.id })} />)
            : leftStudies.map(study => <StudyNode key={study.id} study={study} inspect={inspect} relation="Informs this premise" {...explanationProps({ kind: 'study', id: study.id })} />)}</div>
            {selectedStudy && <Pager current={left.page} pages={left.pages} total={left.total} label="premises" onChange={page => { setLeftPage(page); setSelectedBridge(null); }} />}
          </div>
          <div className={`rc-focus ${selectedStudy ? 'rc-focus-study' : 'rc-focus-claim'}`} style={{ '--rc-color': selectedStudy ? colorFor(selectedStudy) : '#e3b56c' } as CSSProperties}>
            <div className="rc-focus-orbit" aria-hidden="true"><span>{selectedStudy ? 'RESULT' : 'PREMISE'}</span><i /><i /><i /></div>
            <p className="rc-focus-type">{selectedStudy ? `${selectedStudy.year} · ${selectedStudy.evidence} · ${signalNames[selectedStudy.signal]}` : 'A question in the book’s argument'}</p>
            <h2 ref={titleRef} tabIndex={-1}>{selectedStudy?.shortTitle ?? selectedClaim?.title}</h2>
            <p className="rc-focus-summary">{selectedStudy?.takeaway ?? selectedClaim?.summary}</p>
            <a className="ob-text-link" href={selectedStudy ? `#/research/${selectedStudy.id}` : `#/map/${selectedClaim!.id}`}>{selectedStudy ? 'Open the full study' : 'Inspect the whole premise'} ↗</a>
          </div>
          <div className="rc-lane rc-lane-right"><p className="rc-lane-label">{selectedStudy ? 'Related reading' : 'More studies on this premise'}</p><div className="rc-node-stack">{rightStudies.map(study => <StudyNode key={study.id} study={study} inspect={inspect} relation={selectedStudy ? 'Editorial reading link' : 'Informs this premise'} {...explanationProps({ kind: 'study', id: study.id })} />)}</div>
            {selectedStudy && !shownRelated.length && <p className="rc-lane-empty">{allRelated.length ? `${allRelated.length} related studies are outside these filters.` : 'No related-reading links are authored for this study.'}</p>}
            {selectedStudy && allRelated.length > shownRelated.length && <button className="rc-show-hidden" onClick={() => changeFilters('all', '')}>Show all {allRelated.length} related studies →</button>}
            {selectedStudy && <Pager current={right.page} pages={right.pages} total={right.total} label="related studies" onChange={page => { setRightPage(page); setSelectedBridge(null); }} />}
          </div>
          {!selectedStudy && <div className="rc-claim-pager"><Pager current={left.page} pages={left.pages} total={left.total} label="studies on this premise" onChange={page => { setLeftPage(page); setSelectedBridge(null); }} /></div>}
          <div className="rc-detail" aria-label={selectedStudy ? 'Selected study details' : 'Selected premise details'}>
            {selectedStudy ? <><div><p className="ob-kicker">What was actually done?</p><h3>The method</h3><p>{selectedStudy.method}</p></div><div className="rc-boundary"><p className="ob-kicker">Keep this boundary in view</p><h3>Where the result stops</h3><p>{selectedStudy.limitation}</p></div><div className="rc-sources"><a href={selectedStudy.source.url} target="_blank" rel="noreferrer" className="ob-button">Read the original source ↗</a><span>{depthNames[selectedStudy.readingDepth]} · checked {selectedStudy.reviewedOn}</span><details><summary>Finding, source &amp; further reading</summary><p>{selectedStudy.finding}</p><p className="rc-source-title">{selectedStudy.title}<br />{selectedStudy.authors}</p><a href={selectedStudy.source.url} target="_blank" rel="noreferrer">{selectedStudy.source.label} ↗</a>{selectedStudy.additionalSources?.map(source => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a>)}</details></div></>
              : <><div><p className="ob-kicker">What this connection means</p><h3>Relevant to the question</h3><p>Each line marks a study this companion links to the premise. The result can inform the question without establishing the book’s conclusion.</p></div><div className="rc-boundary"><p className="ob-kicker">What remains open</p><h3>Keep the uncertainty</h3><p>{selectedClaim?.uncertainty}</p></div></>}
          </div>
        </div>
        {selectedBridge && <div ref={bridgeRef} className="rc-bridge-panel" tabIndex={-1} aria-label="Explanation of the selected connection"><button className="rc-bridge-return" onClick={closeBridge}>↑ Back to this connection</button><ResearchBridge key={researchBridgeId(selectedBridge)} connection={selectedBridge} onInspect={next => inspect(next, true)} /></div>}
        <div className="rc-map-key"><span><i className="rc-key-premise" /> Relevance to a premise</span><span><i className="rc-key-reading" /> Editorial related reading</span><p>Lines show authored connections. Position, distance, and line weight carry no measurement.</p></div>
        <p className="rc-keyboard">Keyboard: Tab to a card, arrow keys move between cards, Enter opens its connections.</p>
      </div>}
    <footer className="rc-footer"><p>A selected library, not a literature review. A connection does not mean citation, agreement, causality, or risk magnitude.</p><a className="ob-text-link" href="#/sources">Sources &amp; editorial method →</a></footer>
  </section>;
}

type ExplainProps = { explain: (trigger: HTMLButtonElement) => void; connectionLabel?: string };
function StudyNode({ study, inspect, relation, explain, connectionLabel }: { study: ResearchStudy; inspect: (focus: ConnectionFocus, move: boolean) => void; relation: string } & ExplainProps) {
  return <div className="rc-node-with-bridge"><button className="rc-node rc-node-study" data-rc-node data-study-id={study.id} style={{ '--rc-color': colorFor(study) } as CSSProperties}
    aria-label={`Inspect study: ${study.shortTitle}`} onClick={() => inspect({ kind: 'study', id: study.id }, true)}>
    <span className="rc-node-meta">{study.year} · {study.evidence}<span aria-hidden="true">↗</span></span><strong>{study.shortTitle}</strong><span className="rc-node-relation">{connectionLabel ?? relation}</span>
  </button><button className="rc-explain-edge" aria-label={`Why this connection to ${study.shortTitle}?`} onClick={event => explain(event.currentTarget)}>Why this connection? <span aria-hidden="true">⇌</span></button></div>;
}
function ClaimNode({ claim, inspect, explain, connectionLabel }: { claim: Claim; inspect: (focus: ConnectionFocus, move: boolean) => void } & ExplainProps) {
  return <div className="rc-node-with-bridge"><button className="rc-node rc-node-claim" data-rc-node data-claim-id={claim.id} aria-label={`Explore premise: ${claim.title}`} onClick={() => inspect({ kind: 'claim', id: claim.id }, true)}>
    <span className="rc-node-meta">Argument premise<span aria-hidden="true">↗</span></span><strong>{claim.title}</strong><span className="rc-node-relation">{connectionLabel ?? 'This study informs the question'}</span>
  </button><button className="rc-explain-edge" aria-label={`Why this connection to ${claim.title}?`} onClick={event => explain(event.currentTarget)}>Why this connection? <span aria-hidden="true">⇌</span></button></div>;
}
function Pager({ current, pages, total, label, onChange }: { current: number; pages: number; total: number; label: string; onChange: (value: number) => void }) {
  if (pages <= 1) return null;
  return <div className="rc-pager" aria-label={`Browse ${label}`}><button aria-label={`Previous ${label}`} disabled={current === 0} onClick={() => onChange(current - 1)}>←</button><span>{current + 1} / {pages}<small>{total} {label}</small></span><button aria-label={`Next ${label}`} disabled={current === pages - 1} onClick={() => onChange(current + 1)}>→</button></div>;
}
function ConnectionLines({ leftCount, rightCount, study }: { leftCount: number; rightCount: number; study: boolean }) {
  const positions = (count: number) => Array.from({ length: count }, (_, index) => 52 + (index + .5) * (320 / Math.max(1, count)));
  return <svg className="rc-lines" viewBox="0 0 1000 430" preserveAspectRatio="none" aria-hidden="true">
    {positions(leftCount).map((y, index) => <path key={`l${index}`} className="rc-line-premise" d={`M 290 ${y} C 320 ${y}, 325 206, 340 206`} />)}
    {positions(rightCount).map((y, index) => <path key={`r${index}`} className={study ? 'rc-line-reading' : 'rc-line-premise'} d={`M 660 206 C 675 206, 680 ${y}, 710 ${y}`} />)}
  </svg>;
}
