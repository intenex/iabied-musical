import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import {creditOf} from './research/credits.ts';
import { RESEARCH_CATEGORIES, type ResearchStudy } from './research/index.ts';
import type { Claim } from './content.ts';
import {
  RESEARCH_CONNECTION_GRAPH as graph, claimsForStudy, connectionPage, filterConnectionStudies,
  relatedStudies, studiesForClaim, type ConnectionFocus, type ResearchConnection,
} from './research-connections-model.ts';
import { ResearchBridge } from './ResearchBridge.tsx';
import { bridgeSummary, getResearchBridge, researchBridgeId } from './research-bridge-content.ts';
import { evidenceLabel } from './research-labels.ts';
import './research-connections.css';

const depthNames = { 'full-paper': 'Full paper', 'paper-sections': 'Selected paper sections', abstract: 'Abstract only', 'official-summary': 'Official research summary', 'primary-report': 'Primary incident / security report' };
const colorFor = (study: ResearchStudy) => RESEARCH_CATEGORIES.find(category => category.id === study.category)?.color ?? '#b7c9ea';

/** A visit-only bookmark for following an atlas thread into its research dossier. */
export type ResearchConnectionsVisit = {
  category: string; query: string; focus: ConnectionFocus; leftPage: number; rightPage: number;
  selectedBridge: ResearchConnection | null; bridgeTriggerLabel?: string;
  traceChoice?: string; traceLens?: 'finding' | 'inference';
  chooserOpen?: boolean;
  returnLink: { href: string; area: 'focus' | 'bridge' | 'choice' | 'trace' };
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
  const chooserRef = useRef<HTMLDetailsElement>(null);
  const [chooserOpen, setChooserOpen] = useState(visit?.chooserOpen ?? false);
  const id = useId();
  const mapRef = useRef<HTMLDivElement>(null);
  const [traceChoice, setTraceChoice] = useState(visit?.traceChoice ?? '');
  const [traceLens, setTraceLens] = useState<'finding' | 'inference'>(visit?.traceLens ?? 'finding');
  const traceRef = useRef<HTMLDivElement>(null);
  const [traceInView, setTraceInView] = useState(false);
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
  const traceOptions: { focus: ConnectionFocus; label: string }[] = selectedStudy
    ? [...(left.items as Claim[]).map(claim => ({ focus: { kind: 'claim' as const, id: claim.id }, label: claim.title })),
      ...rightStudies.map(study => ({ focus: { kind: 'study' as const, id: study.id }, label: study.shortTitle }))]
    : [...leftStudies, ...rightStudies].map(study => ({ focus: { kind: 'study' as const, id: study.id }, label: study.shortTitle }));
  const focusKey = (item: ConnectionFocus) => `${item.kind}:${item.id}`;
  const traceOption = traceOptions.find(item => focusKey(item.focus) === traceChoice) ?? traceOptions[0];
  const traceKey = traceOption ? focusKey(traceOption.focus) : '';
  const traceEdge = traceOption ? connectionTo(traceOption.focus) : undefined;
  const traceBridge = traceEdge ? getResearchBridge(traceEdge) : null;
  const traceStudy = selectedStudy ?? graph.studies.find(study => study.id === traceOption?.focus.id);
  const traceDestination = traceBridge?.endpoints.find(endpoint => endpoint.id !== traceStudy?.id);
  function trace(next: string) { if (next !== traceKey) { setTraceChoice(next); setTraceLens('finding'); } }
  function chooseTraceLens(next: 'finding' | 'inference') {
    setTraceLens(next);
    requestAnimationFrame(() => {
      const controls = traceRef.current?.querySelector<HTMLElement>('.rc-trace-lenses');
      const hinge = traceRef.current?.querySelector<HTMLElement>('.rc-inference-gap');
      if (!controls || !hinge) return;
      const top = controls.getBoundingClientRect().top, bottom = hinge.getBoundingClientRect().bottom;
      // Keep the action and its changed hinge together even when a long chain needs scrolling.
      if (top < 12 || bottom > innerHeight - 12) controls.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setTraceInView(entry.isIntersecting));
    if (traceRef.current) observer.observe(traceRef.current);
    return () => observer.disconnect();
  }, [traceKey, focus.id]);


  useEffect(() => {
    if (!visit) return;
    const frame = requestAnimationFrame(() => {
      bridgeTrigger.current = [...roomRef.current?.querySelectorAll<HTMLButtonElement>('.rc-explain-edge') ?? []]
        .find(button => button.getAttribute('aria-label') === visit.bridgeTriggerLabel) ?? null;
      const area = roomRef.current?.querySelector(visit.returnLink.area === 'bridge' ? '.rc-bridge-panel' : visit.returnLink.area === 'choice' ? '.rc-study-choice' : visit.returnLink.area === 'trace' ? '.rc-trace' : '.rc-focus');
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
    setFocus(next); setLeftPage(0); setRightPage(0); setSelectedBridge(null); setTraceChoice(''); setTraceLens('finding');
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
    setCategory(nextCategory); setQuery(nextQuery); setLeftPage(0); setRightPage(0); setSelectedBridge(null); setTraceChoice(''); setTraceLens('finding');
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
    return { explain: (trigger: HTMLButtonElement) => explain(next, trigger), connectionLabel: edge ? bridgeSummary(edge) : undefined, traced: focusKey(next) === traceKey, onTrace: () => trace(focusKey(next)) };
  }
  function focusChooser() {
    requestAnimationFrame(() => {
      const summary = chooserRef.current?.querySelector('summary');
      summary?.focus({ preventScroll: true });
      summary?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }
  function clearFilters() { changeFilters('all', ''); focusChooser(); }
  function reset() { setCategory('all'); setQuery(''); inspect({ kind: 'claim', id: 'generalization' }); focusChooser(); }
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
    onStudyVisit?.({ category, query, focus, leftPage, rightPage, selectedBridge, traceChoice: traceKey, traceLens, chooserOpen: chooserRef.current?.open, bridgeTriggerLabel: bridgeTriggerLabel.current,
      returnLink: { href, area: link.closest('.rc-bridge-panel') ? 'bridge' : link.closest('.rc-study-choice') ? 'choice' : link.closest('.rc-trace') ? 'trace' : 'focus' } });
  }}>
    <header className="rc-header">
      <div><p className="ob-kicker">Research / Connections atlas</p><h1 id={`${id}-title`}>Follow one connection.</h1><p>Start with a finding. See the connection, then check its limits.</p></div>
      <div className="rc-edition"><strong>{graph.studies.length} studies · {graph.claims.length} premises</strong><a href="#/research" className="ob-text-link" onClick={onBrowseCollection}>Browse all studies →</a></div>
    </header>

    <details ref={chooserRef} className="rc-chooser" open={chooserOpen} onToggle={event => setChooserOpen(event.currentTarget.open)}>
      <summary><span>Choose a different question or study</span><small>Current: {visible ? selectedStudy?.shortTitle ?? selectedClaim?.title : 'No matching thread'} · {field?.label ?? 'All fields'}{query ? ` · Search: “${query}”` : ''}</small></summary>
      <div className="rc-chooser-content">
    <div className="rc-field-heading"><span className="ob-kicker">Choose a field</span><button onClick={() => changeFilters('all', '')} aria-pressed={category === 'all' && !query}>All {graph.studies.length} studies <span aria-hidden="true">↗</span></button></div>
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

    <div className="rc-explore-heading"><p className="ob-kicker">Find a thread</p><p>Start with a premise or a study.</p></div>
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
    <div className="rc-count" role="status"><span>{filtered.length} of {graph.studies.length} studies · {availableClaims.length} connected premises</span></div>
      </div>
    </details>
    {(category !== 'all' || query) && <div className="rc-active-filters"><p role="status">{filtered.length} matching studies · {field?.label ?? 'All fields'}{query ? ` · “${query}”` : ''}</p><button onClick={clearFilters}>Clear filters ↺</button></div>}

    {!visible ? <div className="rc-empty"><span aria-hidden="true">◎</span><h2>No connections in this view.</h2><p>{filtered.length ? 'This premise has no linked studies in the current field. Choose another study or reset the atlas.' : 'Try a broader search or another field to find a study.'}</p><button className="ob-button" onClick={reset}>Reset atlas</button></div>
      : <div className="rc-atlas" data-focus-kind={selectedStudy ? 'study' : 'claim'} onKeyDown={arrowNavigation}>
        <div className="rc-map-top"><span className="ob-kicker">Follow the connections</span><span>{selectedStudy ? `${claimsForStudy(graph, selectedStudy.id).length} premises · ${allRelated.length} related studies` : `${claimStudies.length} studies inform this premise`}</span></div>
        <div className="rc-map-grid" ref={mapRef} data-trace-key={traceKey}>
          <ConnectionLines mapRef={mapRef} traceKey={traceKey} layoutKey={`${focus.kind}:${focus.id}:${left.page}:${right.page}:${category}:${query}`} study={!!selectedStudy} />
          <div className="rc-lane rc-lane-left"><p className="rc-lane-label">{selectedStudy ? 'Informs these premises' : 'Studies that inform this premise'}</p><div className="rc-node-stack">{selectedStudy ? (left.items as Claim[]).map(claim => <ClaimNode key={claim.id} claim={claim} inspect={inspect} {...explanationProps({ kind: 'claim', id: claim.id })} />)
            : leftStudies.map(study => <StudyNode key={study.id} study={study} inspect={inspect} relation="Informs this premise" {...explanationProps({ kind: 'study', id: study.id })} />)}</div>
            {selectedStudy && <Pager current={left.page} pages={left.pages} total={left.total} label="premises" onChange={page => { setLeftPage(page); setSelectedBridge(null); }} />}
          </div>
          <div className={`rc-focus ${selectedStudy ? 'rc-focus-study' : 'rc-focus-claim'}`} style={{ '--rc-color': selectedStudy ? colorFor(selectedStudy) : '#e3b56c' } as CSSProperties}>
            {traceBridge && traceStudy && traceDestination ? <div ref={traceRef} className="rc-trace" data-in-view={traceInView} data-trace-lens={traceLens} data-trace-source={traceStudy.id} data-trace-destination={traceDestination.id}>
              <label><span>Follow one connection</span><select value={traceKey} onChange={event => trace(event.target.value)}>{traceOptions.map(option => <option key={focusKey(option.focus)} value={focusKey(option.focus)}>{option.label}</option>)}</select></label>
              <div className="rc-trace-flow"><EvidenceTraceTrack traceRef={traceRef} lens={traceLens} traceId={traceBridge.id} inView={traceInView}/>
              <div className="rc-trace-source"><p className="rc-focus-type">Source · {evidenceLabel(traceStudy)} · {traceStudy.year}</p>{selectedStudy ? <h2 ref={titleRef} tabIndex={-1}>{traceStudy.shortTitle}</h2> : <h3>{traceStudy.shortTitle}</h3>}</div>
              <p className="rc-report-route">The source reports this finding ↓</p>
              <div className="rc-finding-node"><span>Finding in this setting</span><p className="rc-focus-summary">{traceStudy.takeaway}</p></div>
              <div className="rc-trace-lenses" role="group" aria-label="Distinguish the finding from the extra assumption"><button aria-pressed={traceLens === 'finding'} onClick={() => chooseTraceLens('finding')}>Read the connection</button><button aria-pressed={traceLens === 'inference'} onClick={() => chooseTraceLens('inference')}>Check the extra step</button></div>
              <div className="rc-inference-gap" data-open-gap={traceLens === 'inference'}><div><span>{traceLens === 'finding' ? 'Why read these together? · Editorial interpretation' : 'What this connection does not establish'}</span>{traceLens === 'inference' && <strong className="rc-hinge-name">{traceBridge.relation}</strong>}<p role="status" aria-live="polite" aria-atomic="true">{traceLens === 'finding' ? traceBridge.connection : traceBridge.inference}</p></div></div>
              <div className="rc-trace-destination"><p className="rc-focus-type">{traceDestination.kind === 'claim' ? 'Question in the book’s argument' : 'A separate research question'}</p>{!selectedStudy ? <h2 ref={titleRef} tabIndex={-1}>{traceDestination.label}</h2> : <h3>{traceDestination.label}</h3>}</div>
              </div><div className="rc-trace-actions"><a href={traceStudy.source.url} target="_blank" rel="noreferrer">Original source ↗</a><a href={`#/research/${traceStudy.id}`}>{selectedStudy ? 'Open the full study ↗' : 'Full study →'}</a><button onClick={event => {
                const trigger = [...roomRef.current?.querySelectorAll<HTMLDivElement>('.rc-node-with-bridge') ?? []].find(node => node.getAttribute('data-connection-key') === traceKey)?.querySelector<HTMLButtonElement>('.rc-explain-edge');
                explain(traceOption!.focus, trigger ?? event.currentTarget);
              }}>Why read them together? →</button></div>
              {!selectedStudy && <a className="ob-text-link" href={`#/map/${selectedClaim!.id}`}>Inspect the whole premise ↗</a>}
            </div> : <><p className="rc-focus-type">{selectedStudy ? `${selectedStudy.year} · ${evidenceLabel(selectedStudy)}` : 'A question in the book’s argument'}</p><h2 ref={titleRef} tabIndex={-1}>{selectedStudy?.shortTitle ?? selectedClaim?.title}</h2><p className="rc-focus-summary">{selectedStudy?.takeaway ?? selectedClaim?.summary}</p><a className="ob-text-link" href={selectedStudy ? `#/research/${selectedStudy.id}` : `#/map/${selectedClaim!.id}`}>{selectedStudy ? 'Open the full study' : 'Inspect the whole premise'} ↗</a></>}
          </div>
          <div className="rc-lane rc-lane-right"><p className="rc-lane-label">{selectedStudy ? 'Related reading' : 'More studies on this premise'}</p><div className="rc-node-stack">{rightStudies.map(study => <StudyNode key={study.id} study={study} inspect={inspect} relation={selectedStudy ? 'Editorial reading link' : 'Informs this premise'} {...explanationProps({ kind: 'study', id: study.id })} />)}</div>
            {selectedStudy && !shownRelated.length && <p className="rc-lane-empty">{allRelated.length ? `${allRelated.length} related studies are outside these filters.` : 'No related-reading links are authored for this study.'}</p>}
            {selectedStudy && allRelated.length > shownRelated.length && <button className="rc-show-hidden" onClick={() => changeFilters('all', '')}>Show all {allRelated.length} related studies →</button>}
            {selectedStudy && <Pager current={right.page} pages={right.pages} total={right.total} label="related studies" onChange={page => { setRightPage(page); setSelectedBridge(null); }} />}
          </div>
          {!selectedStudy && <div className="rc-claim-pager"><Pager current={left.page} pages={left.pages} total={left.total} label="studies on this premise" onChange={page => { setLeftPage(page); setSelectedBridge(null); }} /></div>}
          <div className="rc-detail" aria-label={selectedStudy ? 'Selected study details' : 'Selected premise details'}>
            {selectedStudy ? <><div><p className="ob-kicker">What was actually done?</p><h3>The method</h3><p>{selectedStudy.method}</p></div><div className="rc-boundary"><p className="ob-kicker">Keep this boundary in view</p><h3>Where the result stops</h3><p>{selectedStudy.limitation}</p></div><div className="rc-sources"><a href={selectedStudy.source.url} target="_blank" rel="noreferrer" className="ob-button">Read the original source ↗</a><span>{depthNames[selectedStudy.readingDepth]} · checked {selectedStudy.reviewedOn}</span><details><summary>Finding, source &amp; further reading</summary><p>{selectedStudy.finding}</p><p className="rc-source-title">{selectedStudy.title}<br />{creditOf(selectedStudy)}</p><a href={selectedStudy.source.url} target="_blank" rel="noreferrer">{selectedStudy.source.label} ↗</a>{selectedStudy.additionalSources?.map(source => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a>)}</details></div></>
              : <details className="rc-premise-depth"><summary>Premise uncertainty &amp; how these links were chosen</summary><p>{selectedClaim?.uncertainty}</p><p>Each line is an authored reading connection. A source can inform the question without establishing the book’s conclusion.</p></details>}
          </div>
        </div>
        {selectedBridge && <div ref={bridgeRef} className="rc-bridge-panel" tabIndex={-1} aria-label="Explanation of the selected connection"><button className="rc-bridge-return" onClick={closeBridge}>↑ Back to this connection</button><ResearchBridge key={researchBridgeId(selectedBridge)} connection={selectedBridge} onInspect={next => inspect(next, true)} /></div>}
        <div className="rc-map-key"><span><i className="rc-key-premise" /> Relevance to a premise</span><span><i className="rc-key-reading" /> Editorial related reading</span><p>Lines show authored connections. Position, distance, and line weight carry no measurement.</p></div>
        <p className="rc-keyboard">Keyboard: Tab to a card, arrow keys move between cards, Enter opens its connections.</p>
      </div>}
    <footer className="rc-footer"><p>A selected library, not a literature review. A connection does not mean citation, agreement, causality, or risk magnitude.</p><a className="ob-text-link" href="#/sources">Sources &amp; editorial method →</a></footer>
  </section>;
}

type ExplainProps = { explain: (trigger: HTMLButtonElement) => void; connectionLabel?: string; traced: boolean; onTrace: () => void };
function StudyNode({ study, inspect, relation, explain, connectionLabel, traced, onTrace }: { study: ResearchStudy; inspect: (focus: ConnectionFocus, move: boolean) => void; relation: string } & ExplainProps) {
  return <div className="rc-node-with-bridge" data-connection-key={`study:${study.id}`} data-traced={traced} onFocusCapture={onTrace}><button className="rc-node rc-node-study" data-rc-node data-study-id={study.id} style={{ '--rc-color': colorFor(study) } as CSSProperties}
    aria-label={`Inspect study: ${study.shortTitle}`} onClick={() => inspect({ kind: 'study', id: study.id }, true)}>
    <span className="rc-node-meta">{study.year} · {study.evidence}<span aria-hidden="true">↗</span></span><strong>{study.shortTitle}</strong><span className="rc-node-relation">{connectionLabel ?? relation}</span>
  </button><button className="rc-explain-edge" aria-label={`Why this connection to ${study.shortTitle}?`} onClick={event => explain(event.currentTarget)}>Why this connection? <span aria-hidden="true">⇌</span></button></div>;
}
function ClaimNode({ claim, inspect, explain, connectionLabel, traced, onTrace }: { claim: Claim; inspect: (focus: ConnectionFocus, move: boolean) => void } & ExplainProps) {
  return <div className="rc-node-with-bridge" data-connection-key={`claim:${claim.id}`} data-traced={traced} onFocusCapture={onTrace}><button className="rc-node rc-node-claim" data-rc-node data-claim-id={claim.id} aria-label={`Explore premise: ${claim.title}`} onClick={() => inspect({ kind: 'claim', id: claim.id }, true)}>
    <span className="rc-node-meta">Argument premise<span aria-hidden="true">↗</span></span><strong>{claim.title}</strong><span className="rc-node-relation">{connectionLabel ?? 'This study informs the question'}</span>
  </button><button className="rc-explain-edge" aria-label={`Why this connection to ${claim.title}?`} onClick={event => explain(event.currentTarget)}>Why this connection? <span aria-hidden="true">⇌</span></button></div>;
}
function Pager({ current, pages, total, label, onChange }: { current: number; pages: number; total: number; label: string; onChange: (value: number) => void }) {
  if (pages <= 1) return null;
  return <div className="rc-pager" aria-label={`Browse ${label}`}><button aria-label={`Previous ${label}`} disabled={current === 0} onClick={() => onChange(current - 1)}>←</button><span>{current + 1} / {pages}<small>{total} {label}</small></span><button aria-label={`Next ${label}`} disabled={current === pages - 1} onClick={() => onChange(current + 1)}>→</button></div>;
}
/** A report path ends at the actual finding; the editorial association has no causal arrow. */
function EvidenceTraceTrack({ traceRef, lens, traceId, inView }: { traceRef: { current: HTMLDivElement | null }; lens: 'finding' | 'inference'; traceId: string; inView: boolean }) {
  const [geometry, setGeometry] = useState({ width: 1, height: 1, report: '', editorial: '', remainder: '', trace: '', hingeY: 0 });
  useEffect(() => {
    const flow = traceRef.current?.querySelector<HTMLElement>('.rc-trace-flow');
    if (!flow) return;
    function measure() {
      const area = flow!.getBoundingClientRect();
      const source = flow!.querySelector('.rc-trace-source h2,.rc-trace-source h3')?.getBoundingClientRect();
      const finding = flow!.querySelector('.rc-finding-node')?.getBoundingClientRect();
      const hinge = flow!.querySelector('.rc-inference-gap')?.getBoundingClientRect();
      const destination = flow!.querySelector('.rc-trace-destination h2,.rc-trace-destination h3')?.getBoundingClientRect();
      if (!source || !finding || !hinge || !destination) return;
      const sy = source.top + source.height / 2 - area.top, fy = finding.top + finding.height / 2 - area.top;
      const base = finding.bottom - area.top, hy = hinge.top + 14 - area.top, qy = destination.top + destination.height / 2 - area.top;
      const report = `M26 ${sy}H8V${fy}H26`;
      const editorial = `M26 ${base}H8V${lens === 'inference' ? hy : qy}${lens === 'inference' ? '' : 'H26'}`;
      setGeometry({ width: area.width, height: area.height, report, editorial, hingeY: hy,
        remainder: `M8 ${hinge.bottom-area.top}V${qy}H26`,
        trace: lens === 'inference' ? `${report}V${base}H8V${hy}` : report });
    }
    measure(); const observer = new ResizeObserver(measure); observer.observe(flow);
    for (const item of flow.querySelectorAll('.rc-trace-source,.rc-finding-node,.rc-inference-gap,.rc-trace-destination')) observer.observe(item);
    return () => observer.disconnect();
  }, [traceRef, lens, traceId]);
  return <svg className="rc-evidence-track" viewBox={`0 0 ${geometry.width} ${geometry.height}`} preserveAspectRatio="none" aria-hidden="true" data-relationship-state={lens} data-in-view={inView}>
    <path className="rc-documented-track" d={geometry.report}/>
    <path className="rc-editorial-track" d={geometry.editorial}/>
    {lens === 'inference' && <><path className="rc-editorial-remainder" d={geometry.remainder}/><path className="rc-hinge-stop" d={`M0 ${geometry.hingeY}H20`}/></>}
    <path key={`${traceId}:${lens}`} className="rc-documented-draw" d={geometry.report} pathLength="1"/>
    {lens === 'inference' && <path key={`${traceId}:hinge`} className="rc-editorial-draw" d={geometry.editorial} pathLength="1"/>}
    {geometry.trace && <circle key={`${traceId}:${lens}:trace`} className="rc-chain-trace" r="4" style={{ offsetPath: `path('${geometry.trace}')`, '--rc-trace-duration': lens === 'inference' ? '1s' : '.65s' } as CSSProperties}/>}
  </svg>;
}
/** Lines meet rendered entities, including the phone's vertical reading layout. Geometry has no evidential meaning. */
function ConnectionLines({ mapRef, traceKey, layoutKey, study }: { mapRef: { current: HTMLDivElement | null }; traceKey: string; layoutKey: string; study: boolean }) {
  const [lines, setLines] = useState<{ key: string; path: string; reading: boolean; x: number; y: number }[]>([]);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [inView, setInView] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    function measure() {
      const area = map!.getBoundingClientRect(), center = map!.querySelector('.rc-focus h2')?.getBoundingClientRect();
      if (!center) return;
      const phone = matchMedia('(max-width:760px)').matches;
      setSize({ width: area.width, height: area.height });
      setLines([...map!.querySelectorAll<HTMLElement>('[data-connection-key]')].map(node => {
        const box = node.querySelector('.rc-node')!.getBoundingClientRect();
        const right = !!node.closest('.rc-lane-right');
        const x = phone ? box.left - area.left : (right ? box.left : box.right) - area.left;
        const y = box.top + box.height / 2 - area.top;
        const fromX = phone ? 8 : (right ? center.right : center.left) - area.left;
        const fromY = center.top + center.height / 2 - area.top;
        return { key: node.dataset.connectionKey!, reading: study && right, x, y,
          path: phone ? `M${center.left-area.left} ${fromY}H${fromX}V${y-10}Q${fromX} ${y} ${fromX+10} ${y}H${x}`
            : `M${fromX} ${fromY}C${(fromX+x)/2} ${fromY} ${(fromX+x)/2} ${y} ${x} ${y}` };
      }));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(map); for (const node of map.querySelectorAll('.rc-node,.rc-focus h2')) observer.observe(node);
    return () => observer.disconnect();
  }, [mapRef, layoutKey, traceKey]);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    if (svgRef.current) observer.observe(svgRef.current);
    return () => observer.disconnect();
  }, []);
  return <svg ref={svgRef} className="rc-lines" viewBox={`0 0 ${size.width} ${size.height}`} preserveAspectRatio="none" aria-hidden="true" data-in-view={inView}>
    {lines.map(line => <g key={line.key} data-line-key={line.key} data-active={line.key === traceKey}><path className={line.reading ? 'rc-line-reading' : 'rc-line-premise'} d={line.path}/>{line.key === traceKey && <><path key={`${traceKey}:${layoutKey}`} className="rc-line-trace" d={line.path} pathLength="1"/><circle cx={line.x} cy={line.y} r="3" className="rc-line-end"/></>}</g>)}
  </svg>;
}
