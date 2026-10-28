import { useEffect, useId, useRef, useState } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { argumentConnections, questionArgumentConnection, traceClaims, type ArgumentConnectionContext } from './argument-model.ts';
import { ARGUMENT_LINK_BRIDGES } from './argument-link-bridges.ts';
import './argument-instrument.css';

const positions: Record<string, [number, number, string, string]> = {
  'beyond-human': [90, 110, 'Beyond human', 'capability'],
  opacity: [90, 355, 'Opaque', 'internals'],
  feedback: [265, 85, 'Research', 'feedback'],
  agency: [265, 245, 'Goal-directed', 'behavior'],
  generalization: [420, 395, 'A different', 'learned rule'],
  values: [590, 395, 'Understanding', '≠ wanting'],
  resources: [760, 395, 'Useful', 'resources'],
  power: [420, 190, 'Consequential', 'access'],
  'testing-gap': [590, 190, 'Tests &', 'irreversibility'],
  research: [760, 80, 'A sufficient', 'safety case?'],
  race: [760, 235, 'Competitive', 'pressure'],
  policy: [930, 175, 'Coordinated', 'restraint'],
  conclusion: [930, 395, 'The disputed', 'conclusion'],
};
const symbols = ['M-12 8 0-13 12 8M-8 2H8', 'M-12 0a12 12 0 1 1 12 12m-5-5 5 5 5-5', 'M-12-10h24v20h-24zm4 4 16 12m0-12L-8 6', 'M-14 0h28M0-14v28m-8-8 8 8 8-8', 'M-14 10 0-10 14 10M0-10v25', 'M-13-7H13M-13 7H13M8-14-8 14', 'M-12-8h24v20h-24zm0 6h24m-12-12v26', 'M-11-12v24h22v-24zm5 12h18m-5-5 5 5-5 5', 'M-12-12h24v24h-24m6-7 4 4 9-13', 'M-12 10 0-13 12 10ZM-6 10v5M6 10v5', 'M-14-8h28M-14 8h28M-5-14l8 6-8 6m10 4-8 6 8 6', 'M-13 5 0-12 13 5M-13 5l13 10L13 5M0-12v27', 'M-10-9q10-10 20 0t-10 12v4M0 14v1'];

export function ArgumentInstrument({ selected, onSelect, onInspect, onInspectConnection, connectionContext, onConnectionChange }: { selected: string; onSelect: (id: string) => void; onInspect: () => void; onInspectConnection?: (from: string, to: string, questioned: boolean) => void; connectionContext?: ArgumentConnectionContext | null; onConnectionChange?: (context: ArgumentConnectionContext | null) => void }) {
  const [direction, setDirection] = useState<'support' | 'consequences'>('support');
  const [withheld, setWithheld] = useState<string | null>(null);
  const [depth, setDepth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [connectionKey, setConnectionKey] = useState('');
  const [connectionQuestioned, setConnectionQuestioned] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [traceVisible, setTraceVisible] = useState(false);
  const instrument = useRef<HTMLElement>(null);
  const instrumentInView = useRef(false);
  const viewport = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, '');
  const trace = traceClaims(selected, direction);
  const maxDepth = Math.max(...trace.values());
  const affected = withheld ? traceClaims(withheld, 'consequences') : new Map<string, number>();
  const active = ARGUMENT_CLAIMS.find(c => c.id === selected)!;
  const connections = argumentConnections(selected, direction);
  const connection = connections.find(link => link.key === connectionKey) ?? connections[0];
  const bridge = connection && ARGUMENT_LINK_BRIDGES[connection.key];
  const from = ARGUMENT_CLAIMS.find(claim => claim.id === connection?.from);
  const to = ARGUMENT_CLAIMS.find(claim => claim.id === connection?.to);
  const reopened = connectionQuestioned && connection ? questionArgumentConnection(connection.from, connection.to) : null;
  const laterClaims = reopened ? ARGUMENT_CLAIMS.filter(claim => reopened.claims.has(claim.id) && claim.id !== connection?.to) : [];
  const otherSupports = to ? ARGUMENT_CLAIMS.filter(claim => to.dependsOn.includes(claim.id) && claim.id !== from?.id) : [];
  const withheldClaim = ARGUMENT_CLAIMS.find(claim => claim.id === withheld);
  const neighbours = direction === 'support' ? active.dependsOn : ARGUMENT_CLAIMS.filter(claim => claim.dependsOn.includes(selected)).map(claim => claim.id);
  function centerSelected() {
    const container = viewport.current, node = container?.querySelector('.ai-node.is-selected');
    if (!container || !node) return;
    const box = node.getBoundingClientRect(), frame = container.getBoundingClientRect();
    container.scrollTo({ left: container.scrollLeft + box.left - frame.left + box.width / 2 - container.clientWidth / 2, behavior: 'instant' });
  }
  function chooseNeighbour(claimId: string) {
    onSelect(claimId);
    requestAnimationFrame(() => {
      const node = viewport.current?.querySelector<SVGElement>('.ai-node.is-selected');
      node?.focus({ preventScroll: true });
      node?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    });
  }
  function changeDirection(next: typeof direction) {
    setDirection(next);
    const first = argumentConnections(selected, next)[0];
    onConnectionChange?.(first ? { from: first.from, to: first.to, intervention: 'ordinary' } : null);
  }
  useEffect(() => {
    centerSelected();
    const observer = new ResizeObserver(centerSelected);
    if (viewport.current) observer.observe(viewport.current);
    return () => observer.disconnect();
  }, [selected]);
  useEffect(() => { setDepth(0); setPlaying(false); setConnectionKey(''); setConnectionQuestioned(false); }, [selected, direction]);
  useEffect(() => {
    if (!connectionContext) { setConnectionQuestioned(false); return; }
    if (![connectionContext.from, connectionContext.to].includes(selected)) return;
    if (!argumentConnections(connectionContext.to, 'support').some(link => link.from === connectionContext.from)) return;
    setDirection(connectionContext.to === selected ? 'support' : 'consequences');
    setConnectionKey(`${connectionContext.from}:${connectionContext.to}`);
    setConnectionQuestioned(connectionContext.intervention === 'connection-questioned');
    setWithheld(connectionContext.intervention === 'premise-aside' ? connectionContext.from : null);
    setPlaying(false);
  }, [connectionContext, selected, direction]);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const preference = () => { setReducedMotion(media.matches); if (media.matches) setPlaying(false); };
    const visibility = () => { setTraceVisible(instrumentInView.current && !document.hidden); if (document.hidden) setPlaying(false); };
    const observer = new IntersectionObserver(entries => { const shown = entries.some(entry => entry.isIntersecting); instrumentInView.current = shown; setTraceVisible(shown && !document.hidden); if (!shown) setPlaying(false); }, { threshold: 0 });
    preference();
    if (instrument.current) observer.observe(instrument.current);
    media.addEventListener('change', preference);
    document.addEventListener('visibilitychange', visibility);
    return () => { observer.disconnect(); media.removeEventListener('change', preference); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  useEffect(() => {
    if (!playing || !traceVisible || reducedMotion || document.hidden) return;
    if (depth >= maxDepth) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setDepth(depth + 1), 850);
    return () => clearTimeout(timer);
  }, [playing, depth, maxDepth, traceVisible, reducedMotion]);
  return <section className="ai-instrument" aria-labelledby="ai-title" ref={instrument}>
    <div className="ai-top"><div><p className="ob-kicker">A working model of the argument</p><h2 id="ai-title">Follow the thread.<br/><em>Then loosen a knot.</em></h2></div><p>Choose a claim. Keep a premise and question one connection, or withhold the premise itself.</p></div>
    <div className="ai-toolbar"><label>Inspect a premise<select aria-label="Select an argument premise" value={selected} onChange={e => onSelect(e.target.value)}>{ARGUMENT_CLAIMS.map((c, i) => <option value={c.id} key={c.id}>{String(i + 1).padStart(2, '0')} · {c.title}</option>)}</select></label><div className="ai-lenses" role="group" aria-label="Trace direction"><button aria-pressed={direction === 'support'} onClick={() => changeDirection('support')}>What supports it?</button><button aria-pressed={direction === 'consequences'} onClick={() => changeDirection('consequences')}>What draws on it?</button></div></div>
    <div className="ai-read-claim"><span>{active.summary}</span><button type="button" onClick={onInspect}>Examine this claim <span aria-hidden="true">↓</span></button></div>
    <p className="ai-pan-hint">The selected premise stays in view. Pan sideways to explore more. <button onClick={centerSelected}>Center selected premise ↔</button></p>
    <div className="ai-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable argument constellation">
      <svg className="ai-map" viewBox="0 0 1020 495" aria-label="The argument’s thirteen connected premises" role="group">
        <defs><pattern id={`${id}-grid`} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#405455" opacity=".5"/></pattern><radialGradient id={`${id}-glow`}><stop stopColor="#b8cef6" stopOpacity=".14"/><stop offset="1" stopColor="#b8cef6" stopOpacity="0"/></radialGradient><marker id={`${id}-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="m0 0 8 4-8 4" fill="#aab9d5"/></marker></defs>
        <rect width="1020" height="495" fill={`url(#${id}-grid)`}/><ellipse cx="520" cy="260" rx="480" ry="250" fill={`url(#${id}-glow)`}/>
        <g className="ai-map-zones"><text x="30" y="28">STARTING POINTS</text><text x="330" y="28">CONDITIONAL LINKS</text><text x="810" y="28">FURTHER CLAIMS</text><path d="M180 40v425M840 40v425"/></g>
        {ARGUMENT_CLAIMS.flatMap(c => c.dependsOn.map(parent => {
          const [x, y] = positions[parent], [tx, ty] = positions[c.id];
          const lit = trace.has(parent) && trace.has(c.id) && trace.get(parent)! <= depth && trace.get(c.id)! <= depth;
          const broken = affected.has(parent);
          const key = `${parent}:${c.id}`;
          const chosen = key === connection?.key;
          const downstream = Boolean(reopened?.laterConnections.has(key));
          return <g key={key}><path className={`ai-thread${lit ? ' is-lit' : ''}${broken ? ' is-questioned' : ''}${chosen ? ' is-chosen-link' : ''}${chosen && connectionQuestioned ? ' is-open-question' : ''}${downstream ? ' is-reopened-route' : ''}`} markerEnd={`url(#${id}-arrow)`} d={`M${x + 29} ${y} C${x + 95} ${y},${tx - 75} ${ty},${tx - 31} ${ty}`}/>{chosen && <g className={`ai-arrow-question${connectionQuestioned ? ' is-questioned' : ''}`} transform={`translate(${(x + 29 + 3 * (x + 95) + 3 * (tx - 75) + tx - 31) / 8} ${(y + ty) / 2})`} aria-hidden="true"><circle r="11"/><text y="4">?</text></g>}</g>;
        }))}
        {ARGUMENT_CLAIMS.map((c, i) => {
          const [x, y, line1, line2] = positions[c.id];
          const lit = trace.has(c.id) && trace.get(c.id)! <= depth;
          const questioned = affected.has(c.id);
          const laterQuestion = Boolean(reopened?.claims.has(c.id));
          return <g key={c.id} transform={`translate(${x} ${y})`} className={`ai-node${c.id === selected ? ' is-selected' : ''}${lit ? ' is-lit' : ''}${questioned ? ' is-questioned' : ''}${c.id === from?.id ? ' is-link-start' : ''}${c.id === to?.id ? ' is-link-end' : ''}${laterQuestion ? ' is-reopened' : ''}`} role="button" tabIndex={0} aria-label={`${i + 1}. ${c.title}${questioned ? '. Needs reassessment with the withheld premise' : ''}${laterQuestion ? '. A reopened question on the later route' : ''}`} aria-pressed={c.id === selected} onClick={() => onSelect(c.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(c.id); } }}>
            <circle r="36" className="ai-halo"/><circle r="28" className="ai-core"/><path d={symbols[i]} className="ai-symbol"/><text className="ai-node-number" x="-33" y="-34">{String(i + 1).padStart(2, '0')}</text>
            {withheld === c.id && <path className="ai-cut" d="m-22-22 44 44m0-44-44 44"/>}
            <text y="48" className="ai-node-label"><tspan x="0">{line1}</tspan><tspan x="0" dy="16">{line2}</tspan></text>
          </g>;
        })}
      </svg>
    </div>
    {connection && bridge && from && to && <section className="ai-connection-lens" aria-labelledby={`${id}-connection-title`} data-questioned={connectionQuestioned}>
      <div className="ai-connection-heading"><div><span className="ob-kicker">One arrow, one open question</span><h3 id={`${id}-connection-title`}>Does this step follow?</h3></div><label htmlFor={`${id}-connection`}>Choose a connection<select id={`${id}-connection`} value={connection.key} onChange={event => { const next = connections.find(link => link.key === event.target.value)!; setConnectionKey(next.key); setConnectionQuestioned(false); setWithheld(null); setPlaying(false); onConnectionChange?.({from:next.from,to:next.to,intervention:'ordinary'}); }}>{connections.map(link => <option key={link.key} value={link.key}>{ARGUMENT_CLAIMS.find(claim => claim.id === link.from)?.title} → {ARGUMENT_CLAIMS.find(claim => claim.id === link.to)?.title}</option>)}</select></label></div>
      <div className="ai-connection-span">
        <div className="ai-connection-from"><span>{connectionQuestioned ? 'Kept for this test' : withheld === from.id ? 'Withheld in the whole-premise test' : 'Starting premise'}</span><h4>{from.title}</h4></div>
        <div className="ai-connection-gap"><span aria-hidden="true">··· ? →</span><p>{connectionQuestioned ? bridge.question : bridge.needs}</p><small>{connectionQuestioned ? 'A possibility to investigate, not a finding.' : 'This condition still needs evidence and reasoning.'}</small></div>
        <div className="ai-connection-to"><span>{connectionQuestioned ? 'A reopened question' : 'Later claim'}</span><h4>{to.title}</h4></div>
      </div>
      <div className="ai-connection-action"><button type="button" className="ob-button" aria-pressed={connectionQuestioned} aria-controls={`${id}-connection-result`} onClick={() => { setConnectionQuestioned(!connectionQuestioned); setWithheld(null); setPlaying(false); onConnectionChange?.({from:from.id,to:to.id,intervention:connectionQuestioned?'ordinary':'connection-questioned'}); }}>{connectionQuestioned ? 'Restore this connection ↶' : withheld ? 'Restore premise; question this link ?' : 'Keep premise, question this link ?'}</button><p>Temporarily question the arrow. This does not record your view.</p></div>
      <div className="ai-connection-result" id={`${id}-connection-result`} role="status" aria-live="polite" aria-atomic="true">{connectionQuestioned ? <><strong>{from.title}</strong> stays in place for this test. The arrow to <strong>{to.title}</strong> is questioned.{laterClaims.length > 0 ? <> Its later route also reopens <strong>{laterClaims[0].title}</strong>{laterClaims.length > 1 ? ` and ${laterClaims.length - 1} further ${laterClaims.length === 2 ? 'claim' : 'claims'}` : ''}.</> : <> No later claim is connected after it in this map.</>} These claims need reassessment; this does not make them false.</> : withheldClaim ? <>The whole-premise test still withholds <strong>{withheldClaim.title}</strong>. Testing this single arrow restores that premise first.</> : <>The bright arrow connects <strong>{from.title}</strong> to <strong>{to.title}</strong>. Try questioning this step while keeping its starting premise.</>}</div>
      <details className="ai-connection-context"><summary>Follow the later questions &amp; other support</summary>{connectionQuestioned && laterClaims.length > 0 && <div><p>Later claims reached by this route:</p><ul>{laterClaims.map(claim => <li key={claim.id}>{claim.title}</li>)}</ul></div>}<p>{otherSupports.length ? 'Other support still connected to this later claim:' : 'No other support is connected to this later claim in this map. Other arguments may exist.'}</p>{otherSupports.length > 0 && <ul>{otherSupports.map(claim => <li key={claim.id}>{claim.title}</li>)}</ul>}<p>These links may overlap. They are not independent proofs. The map follows this companion’s editorial account of the book; it calculates neither truth nor probability.</p><button type="button" onClick={() => onInspectConnection ? onInspectConnection(from.id, to.id, connectionQuestioned) : onInspect()}>{withheld ? 'Restore premise & inspect this exact connection ↗' : 'Inspect this exact connection and its sources ↗'}</button></details>
    </section>}
    <div className="ai-nearby"><span>{direction === 'support' ? 'Direct supporting premises' : 'Claims that directly draw on this'}</span>{neighbours.length ? <div>{neighbours.map(claimId => <button key={claimId} onClick={() => chooseNeighbour(claimId)}>{ARGUMENT_CLAIMS.find(claim => claim.id === claimId)?.title}<span aria-hidden="true">→</span></button>)}</div> : <p>{direction === 'support' ? 'A starting premise in this map; its support still needs examination.' : 'No further claim draws directly on this in the authored map.'}</p>}</div>
    <div className="ai-playbar"><div><button className="ob-button" disabled={!maxDepth} onClick={() => { if (reducedMotion) { setDepth(depth >= maxDepth ? 0 : maxDepth); setPlaying(false); return; } if (depth >= maxDepth) setDepth(0); setPlaying(!playing); }}>{reducedMotion ? depth >= maxDepth ? 'Hide traced links' : 'Reveal all links' : playing ? 'Pause trace' : depth >= maxDepth ? 'Replay trace' : 'Trace the links'} <span aria-hidden="true">{playing ? 'Ⅱ' : '▷'}</span></button><button className="ai-step" disabled={depth >= maxDepth} onClick={() => { setPlaying(false); setDepth(d => Math.min(maxDepth, d + 1)); }}>One link further →</button></div><span role="status">{depth} / {maxDepth} {maxDepth === 1 ? 'layer' : 'layers'} revealed</span></div>
    <div className="ai-hinge"><div><span className="ob-kicker">A different test · withhold a whole premise</span><h3>{withheldClaim?.title ?? active.title}</h3><p>{withheldClaim ? <><strong>{withheldClaim.title}</strong> is withheld.{affected.size > 1 ? <> Its later route includes <strong>{ARGUMENT_CLAIMS.find(claim => claim.id !== withheld && affected.has(claim.id))?.title}</strong>{affected.size > 2 ? ` and ${affected.size - 2} further ${affected.size === 3 ? 'claim' : 'claims'}` : ''}.</> : ' No later claim is connected after it in this map.'} Dashed paths need reassessment. This does not make the claims false; they may have other support.</> : 'Temporarily set this premise aside. Unlike questioning one arrow, this reopens all of its outgoing routes in the map.'}</p></div><button className={`ob-button${withheld ? '' : ' ai-withhold'}`} onClick={() => { setWithheld(withheld ? null : selected); setConnectionQuestioned(false); setPlaying(false); onConnectionChange?.(null); }}>{withheld ? `Restore ${withheldClaim?.title} ↶` : 'Withhold this premise ✂'}</button></div>
    <div className="ai-legend"><span><i/> Draws on another claim</span><span><i className="is-lit"/> Traced / selected connection</span><span><i className="is-questioned"/> Questioned arrow / withheld route</span><span><i className="is-reopened"/> Later questions reopened</span><span>Editorial dependencies, not a proof or risk score.</span></div>
  </section>;
}
