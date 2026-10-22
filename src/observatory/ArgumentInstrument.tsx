import { useEffect, useId, useRef, useState } from 'react';
import { ARGUMENT_CLAIMS } from './content.ts';
import { traceClaims } from './argument-model.ts';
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

export function ArgumentInstrument({ selected, onSelect, onInspect }: { selected: string; onSelect: (id: string) => void; onInspect: () => void }) {
  const [direction, setDirection] = useState<'support' | 'consequences'>('support');
  const [withheld, setWithheld] = useState<string | null>(null);
  const [depth, setDepth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, '');
  const trace = traceClaims(selected, direction);
  const maxDepth = Math.max(...trace.values());
  const affected = withheld ? traceClaims(withheld, 'consequences') : new Map<string, number>();
  const active = ARGUMENT_CLAIMS.find(c => c.id === selected)!;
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
  useEffect(() => {
    centerSelected();
    const observer = new ResizeObserver(centerSelected);
    if (viewport.current) observer.observe(viewport.current);
    return () => observer.disconnect();
  }, [selected]);
  useEffect(() => { setDepth(0); setPlaying(false); }, [selected, direction]);
  useEffect(() => {
    if (!playing) return;
    if (depth >= maxDepth) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setDepth(depth + 1), 850);
    return () => clearTimeout(timer);
  }, [playing, depth, maxDepth]);
  return <section className="ai-instrument" aria-labelledby="ai-title">
    <div className="ai-top"><div><p className="ob-kicker">A working model of the argument</p><h2 id="ai-title">Follow the thread.<br/><em>Then loosen a knot.</em></h2></div><p>Choose a claim. Trace its support, or ask what would need rethinking if you withheld it.</p></div>
    <div className="ai-toolbar"><label>Inspect a premise<select aria-label="Select an argument premise" value={selected} onChange={e => onSelect(e.target.value)}>{ARGUMENT_CLAIMS.map((c, i) => <option value={c.id} key={c.id}>{String(i + 1).padStart(2, '0')} · {c.title}</option>)}</select></label><div className="ai-lenses" role="group" aria-label="Trace direction"><button aria-pressed={direction === 'support'} onClick={() => setDirection('support')}>What supports it?</button><button aria-pressed={direction === 'consequences'} onClick={() => setDirection('consequences')}>What draws on it?</button></div></div>
    <div className="ai-read-claim"><span>{active.summary}</span><button type="button" onClick={onInspect}>Examine this claim <span aria-hidden="true">↓</span></button></div>
    <p className="ai-pan-hint">The selected premise stays in view. Pan sideways to explore more. <button onClick={centerSelected}>Center selected premise ↔</button></p>
    <div className="ai-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable argument constellation">
      <svg className="ai-map" viewBox="0 0 1020 495" aria-label="The argument’s thirteen connected premises" role="group">
        <defs><pattern id={`${id}-grid`} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#405455" opacity=".5"/></pattern><radialGradient id={`${id}-glow`}><stop stopColor="#8be0ce" stopOpacity=".14"/><stop offset="1" stopColor="#8be0ce" stopOpacity="0"/></radialGradient><marker id={`${id}-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="m0 0 8 4-8 4" fill="#8bc6bd"/></marker></defs>
        <rect width="1020" height="495" fill={`url(#${id}-grid)`}/><ellipse cx="520" cy="260" rx="480" ry="250" fill={`url(#${id}-glow)`}/>
        <g className="ai-map-zones"><text x="30" y="28">STARTING POINTS</text><text x="330" y="28">CONDITIONAL LINKS</text><text x="810" y="28">FURTHER CLAIMS</text><path d="M180 40v425M840 40v425"/></g>
        {ARGUMENT_CLAIMS.flatMap(c => c.dependsOn.map(parent => {
          const [x, y] = positions[parent], [tx, ty] = positions[c.id];
          const lit = trace.has(parent) && trace.has(c.id) && trace.get(parent)! <= depth && trace.get(c.id)! <= depth;
          const broken = affected.has(parent);
          return <path key={`${parent}-${c.id}`} className={`ai-thread${lit ? ' is-lit' : ''}${broken ? ' is-questioned' : ''}`} markerEnd={`url(#${id}-arrow)`} d={`M${x + 29} ${y} C${x + 95} ${y},${tx - 75} ${ty},${tx - 31} ${ty}`}/>;
        }))}
        {ARGUMENT_CLAIMS.map((c, i) => {
          const [x, y, line1, line2] = positions[c.id];
          const lit = trace.has(c.id) && trace.get(c.id)! <= depth;
          const questioned = affected.has(c.id);
          return <g key={c.id} transform={`translate(${x} ${y})`} className={`ai-node${c.id === selected ? ' is-selected' : ''}${lit ? ' is-lit' : ''}${questioned ? ' is-questioned' : ''}`} role="button" tabIndex={0} aria-label={`${i + 1}. ${c.title}${questioned ? '. Needs reassessment with the withheld premise' : ''}`} aria-pressed={c.id === selected} onClick={() => onSelect(c.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(c.id); } }}>
            <circle r="36" className="ai-halo"/><circle r="28" className="ai-core"/><path d={symbols[i]} className="ai-symbol"/><text className="ai-node-number" x="-33" y="-34">{String(i + 1).padStart(2, '0')}</text>
            {withheld === c.id && <path className="ai-cut" d="m-22-22 44 44m0-44-44 44"/>}
            <text y="48" className="ai-node-label"><tspan x="0">{line1}</tspan><tspan x="0" dy="16">{line2}</tspan></text>
          </g>;
        })}
      </svg>
    </div>
    <div className="ai-nearby"><span>{direction === 'support' ? 'Direct supporting premises' : 'Claims that directly draw on this'}</span>{neighbours.length ? <div>{neighbours.map(claimId => <button key={claimId} onClick={() => chooseNeighbour(claimId)}>{ARGUMENT_CLAIMS.find(claim => claim.id === claimId)?.title}<span aria-hidden="true">→</span></button>)}</div> : <p>{direction === 'support' ? 'A starting premise in this map; its support still needs examination.' : 'No further claim draws directly on this in the authored map.'}</p>}</div>
    <div className="ai-playbar"><div><button className="ob-button" disabled={!maxDepth} onClick={() => { if (depth >= maxDepth) setDepth(0); setPlaying(!playing); }}>{playing ? 'Pause trace' : depth >= maxDepth ? 'Replay trace' : 'Trace the links'} <span aria-hidden="true">{playing ? 'Ⅱ' : '▷'}</span></button><button className="ai-step" disabled={depth >= maxDepth} onClick={() => { setPlaying(false); setDepth(d => Math.min(maxDepth, d + 1)); }}>One link further →</button></div><span role="status">{depth} / {maxDepth} {maxDepth === 1 ? 'layer' : 'layers'} revealed</span></div>
    <div className="ai-hinge"><div><span className="ob-kicker">The premise in your hand</span><h3>{active.title}</h3><p>{withheld ? <><strong>{ARGUMENT_CLAIMS.find(c => c.id === withheld)?.title}</strong> is withheld. The {affected.size - 1} later {affected.size === 2 ? 'claim' : 'claims'} on dashed paths need reassessment. This does not make them false; they may have other support.</> : 'Temporarily set this premise aside. The dashed paths will show where the authors’ stated reasoning needs another look.'}</p></div><button className={`ob-button${withheld ? '' : ' ai-withhold'}`} onClick={() => { setWithheld(withheld ? null : selected); setPlaying(false); }}>{withheld ? 'Restore the premise ↶' : 'Withhold this premise ✂'}</button></div>
    <div className="ai-legend"><span><i/> Draws on another claim</span><span><i className="is-lit"/> Traced connection</span><span><i className="is-questioned"/> Needs reassessment</span><span>Editorial dependencies, not a proof or risk score.</span></div>
  </section>;
}
