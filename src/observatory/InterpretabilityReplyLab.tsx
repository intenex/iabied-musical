import {useEffect, useId, useRef, useState} from 'react';
import {REPLY_CRITIQUE, REPLY_DEFINITION, REPLY_SOURCE, REPLY_WEIGHTS, replyNumber as n, replyToy, replyTrace, type ReplyConvention} from './interpretability-reply-model.ts';
import './interpretability-reply.css';

type Toy = ReturnType<typeof replyToy>;
const PRESETS = [{base: 1, donor: 5, label: 'Paper: 1 → 5'}, {base: 5, donor: 1, label: 'Reverse'}, {base: 3, donor: 3, label: 'Same input'}];
const TRACE_DURATION = 5600;

export function InterpretabilityReplyLab() {
 const uid = `ir-${useId().replace(/[^\w-]/g, '')}`;
 const [base, setBase] = useState(1), [donor, setDonor] = useState(5);
 const [convention, setConvention] = useState<ReplyConvention>('published');
 const [view, setView] = useState<'compare' | 'split'>('compare');
 const [playing, setPlaying] = useState(false), [progress, setProgress] = useState(1);
 const [reduced, setReduced] = useState(true), [onScreen, setOnScreen] = useState(false), [hidden, setHidden] = useState(false);
 const instrument = useRef<HTMLDivElement>(null), progressRef = useRef(1);
 const toy = replyToy(base, donor, convention), trace = replyTrace(progress);
 const normalized = convention === 'normalized', equal = base === donor;
 const currentLeg = trace.complete ? -1 : trace.leg;
 const traceText = trace.complete ? 'Complete calculation shown. Trace it, or use Next step.' : [
  `Read the donor difference: H3 reads ${n(toy.full.amount)}; row-only reads ${n(toy.row.amount)}.`,
  `H1 is ${n(base)} in both patches. Its weight is 0, so its contribution is 0.`,
  `H2: full patch contributes 0; row-only gives ${n(toy.row.hidden[1])} × 2 = ${n(toy.row.contributions[1])}.`,
  `H3: full patch gives ${n(toy.full.hidden[2])} × 1; row-only gives ${n(toy.row.hidden[2])} × 1.`,
  `Add each column: full patch ${n(toy.full.output)}; row-only ${n(toy.row.output)}. Gap ${n(toy.gap)}.`,
 ][trace.leg];

 function update(action: () => void) {
  setPlaying(false); progressRef.current = 1; setProgress(1); action();
 }
 function nextStep() {
  setPlaying(false);
  const next = progressRef.current >= 1 ? 0 : Math.min(1, (Math.floor(progressRef.current * 5) + 1) / 5);
  progressRef.current = next; setProgress(next);
 }
 function toggleTrace() {
  if (playing) { setPlaying(false); return; }
  if (reduced) { nextStep(); return; }
  if (progressRef.current >= 1) { progressRef.current = 0; setProgress(0); }
  setPlaying(true);
 }

 useEffect(() => {
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const sync = () => { setReduced(media.matches); setHidden(document.hidden); };
  sync(); media.addEventListener('change', sync); document.addEventListener('visibilitychange', sync);
  const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), {threshold: .08});
  if (instrument.current) observer.observe(instrument.current);
  return () => { observer.disconnect(); media.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync); };
 }, []);
 useEffect(() => { if (reduced || !onScreen || hidden) setPlaying(false); }, [reduced, onScreen, hidden]);
 useEffect(() => {
  if (!playing || reduced || !onScreen || hidden) return;
  let frame = 0;
  const start = performance.now(), from = progressRef.current;
  function advance(now: number) {
   const next = Math.min(1, from + (now - start) / TRACE_DURATION);
   progressRef.current = next; setProgress(next);
   if (next < 1) frame = requestAnimationFrame(advance); else setPlaying(false);
  }
  frame = requestAnimationFrame(advance);
  return () => cancelAnimationFrame(frame);
 }, [playing, reduced, onScreen, hidden]);

 return <section className="ir-lab" aria-labelledby={`${uid}-title`}>
  <header className="ir-header">
   <p className="ir-eyebrow">A reply to “interpretability illusions”</p>
   <h2 id={`${uid}-title`}>Can a useful explanation<br/><em>fail the test?</em></h2>
   <p>This tiny network copies its input through H3. Wu and colleagues ask what happens when a proposed diagnostic tests that very route.</p>
  </header>
  <p className="ir-boundary">Exact published toy · local arithmetic · no language model</p>
  <div className="ir-instrument" ref={instrument} data-convention={convention} data-playing={playing} data-trace-leg={currentLeg}>
   <div className="ir-inputs">
    <label htmlFor={`${uid}-base`}>Base input <output htmlFor={`${uid}-base`}>{base}</output><input id={`${uid}-base`} type="range" min="-4" max="6" step="1" value={base} onChange={event => update(() => setBase(Number(event.target.value)))}/></label>
    <label htmlFor={`${uid}-donor`}>Donor input <output htmlFor={`${uid}-donor`}>{donor}</output><input id={`${uid}-donor`} type="range" min="-4" max="6" step="1" value={donor} onChange={event => update(() => setDonor(Number(event.target.value)))}/></label>
   </div>
   <ReplyNetwork toy={toy} uid={uid} leg={currentLeg} fraction={trace.fraction} reduced={reduced}/>
   <div className="ir-gap" role="status" aria-live="polite" aria-atomic="true"><span>Output gap <b>{n(toy.gap)}</b></span><span>{equal ? 'No difference to borrow' : normalized ? 'Both match the donor' : 'Row-only retains 20% of the change'}</span></div>
   <div className="ir-transport"><button type="button" aria-pressed={playing} onClick={toggleTrace}>{reduced ? 'Step through arithmetic' : playing ? 'Pause trace' : progress < 1 ? 'Resume trace' : 'Trace the arithmetic'}<span aria-hidden="true">{playing ? 'Ⅱ' : '→'}</span></button>{!reduced && <button type="button" onClick={nextStep}>Next step</button>}</div>
   <div className="ir-trace-progress" aria-hidden="true"><span style={{width: `${progress * 100}%`}}/></div>
   <p className="ir-trace-caption" role="status" aria-live="polite" aria-atomic="true">{traceText}</p>
   <label className="ir-normalize" htmlFor={`${uid}-normalize`}><input id={`${uid}-normalize`} type="checkbox" checked={normalized} onChange={event => update(() => setConvention(event.target.checked ? 'normalized' : 'published'))}/><span>Normalize the row component <small>{normalized ? 'Unit length · gap disappears in this toy' : 'Off: the reply’s published component size'}</small></span></label>
   <div className="ir-presets" role="group" aria-label="Input examples">{PRESETS.map(preset => <button type="button" key={preset.label} aria-pressed={base === preset.base && donor === preset.donor} onClick={() => update(() => { setBase(preset.base); setDonor(preset.donor); })}>{preset.label}</button>)}</div>
   <p className="ir-how">A patch borrows part of the donor run’s internal values. <strong>H3</strong> is the ordinary route; <strong>row-only</strong> uses its component aligned with the output weights.</p>
   <div className="ir-views" role="group" aria-label="Choose an explanation view">
    <button type="button" aria-pressed={view === 'compare'} onClick={() => update(() => setView('compare'))}><span>01</span> Follow the values</button>
    <button type="button" aria-pressed={view === 'split'} onClick={() => update(() => setView('split'))}><span>02</span> See the split</button>
   </div>
   {view === 'compare' ? <div className="ir-values"><p className="ir-network-explanation">Each internal value passes through its × weight gate. The labeled contributions then collect at the output. <strong>H1 is blocked by ×0; H3 alone carries the ordinary answer.</strong></p>
    <p className="ir-trace-note">{reduced ? 'Reduced motion: each press highlights one calculation.' : 'Numeric pulses carry the actual value to a weight gate, then its contribution to the output. The trace ends; displayed results stay fixed.'}</p>
    <details className="ir-exact"><summary>Inspect the exact arithmetic</summary><div>
    <p className="ir-table-intro">Before patching, the base has internal values <b>({n(base)}, 0, {n(base)})</b>. Each cell below reads <strong>value × weight = contribution</strong>.</p>
    <table className="ir-value-table">
     <caption className="ir-sr-only">Patched hidden values and their signed contributions to the output</caption>
     <thead><tr><th scope="col">Unit</th><th scope="col">Patch H3</th><th scope="col">Row-only</th></tr></thead>
     <tbody>{REPLY_WEIGHTS.map((weight, i) => <tr key={i} data-active={currentLeg === i + 1}>
      <th scope="row">H{i + 1}<small>{i === 0 ? 'ignored' : i === 1 ? 'starts at 0' : 'usual route'}</small></th>
      {[toy.full, toy.row].map((patch, column) => <td key={column}><span className="ir-multiply"><b>{n(patch.hidden[i])}</b> × {weight}</span><strong>= {n(patch.contributions[i])}</strong>{currentLeg === i + 1 && !reduced && <span aria-hidden="true" className="ir-arithmetic-track"><i style={{left: `${trace.fraction * 90}%`}}/></span>}</td>)}
     </tr>)}</tbody>
     <tfoot><tr data-active={currentLeg === 4}><th scope="row">Add</th><td>{n(toy.full.contributions[1])} + {n(toy.full.contributions[2])}<strong>= {n(toy.full.output)}</strong></td><td>{n(toy.row.contributions[1])} + {n(toy.row.contributions[2])}<strong>= {n(toy.row.output)}</strong></td></tr></tfoot>
    </table>
    <div className="ir-read-difference" data-active={currentLeg === 0}><span>Donor difference read by each patch</span><b>H3: {n(toy.full.amount)}</b><b>Row: {n(toy.row.amount)}</b></div>
    </div></details>
   </div> : <ReplySplit toy={toy} uid={uid}/>}
  </div>
  <p className="ir-takeaway"><strong>{equal ? 'Same inputs, no diagnostic signal.' : normalized ? 'The convention changes the result.' : 'A gap can appear for the ordinary H3 route.'}</strong> {equal ? 'Both runs have the same internal values. Choose different inputs to compare the interventions.' : normalized ? 'The unit-length row patch now matches the donor output, though its internal values still differ from the H3 patch.' : 'This is the reply’s challenge to the diagnostic: the gap alone does not establish that this familiar route is misleading.'}</p>
  <p className="ir-scope">One methodological example. It neither settles the debate nor establishes faithful explanations in real language models.</p>
  <details className="ir-math"><summary>Check the equations and the normalization caveat</summary><div>
   <p>The network has h(x) = (x, 0, x) and output weights W = (0, 2, 1), so its ordinary output is x. For a base x and donor d, let Δ = d − x = <b>{n(toy.delta)}</b>.</p>
   <p className="ir-formula">h′ = h + ((h(d) − h(x)) · q)q</p>
   <p>For the full H3 patch, q = (0, 0, 1). It reads Δ and changes H3 by Δ, giving output d. Projecting q onto the line spanned by W gives r = (0, 0.4, 0.2); the remainder is n = (0, −0.4, 0.8).</p>
   <p><strong>The reply’s published-size control:</strong> use r unchanged in the update. It reads 0.2Δ and writes with output strength r · W = 1. The output is x + 0.2Δ = <b>{n(toy.publishedRow.output)}</b>; the full-minus-row gap is 0.8Δ = <b>{n(toy.crossEffect)}</b>. This follows §3.2, equations 13–15.</p>
   <p><strong>The unit-length control:</strong> use r / ‖r‖, where ‖r‖² = 0.2. This scales the update by 1 / 0.2, yielding x + Δ = <b>{n(toy.unitRow.output)}</b>. The output gap is zero in this toy. The checkbox computes this separate convention; it does not alter the network.</p>
   <p>The non-unit control reproduces the reply’s numerical example. Equation 1’s usual projection interpretation assumes unit directions. The reply’s normalization footnote should therefore not be used to infer a larger output gap in this scalar example.</p>
   <p className="ir-attribution">Adapted from Wu et al. (2024), §§2–3, responding to Makelov, Lange and Nanda (2023). The sliders, trace and unit-length comparison are local explanatory additions.</p>
   <a href={REPLY_SOURCE} target="_blank" rel="noreferrer">Reply §3.2 · published counterexample ↗</a>
   <a href={REPLY_DEFINITION} target="_blank" rel="noreferrer">Reply §2 · intervention and diagnostic ↗</a>
   <a href={REPLY_CRITIQUE} target="_blank" rel="noreferrer">Original critique §3.4 · proposed diagnostic ↗</a>
  </div></details>
 </section>;
}

function ReplyNetwork({toy, uid, leg, fraction, reduced}: {toy: Toy; uid: string; leg: number; fraction: number; reduced: boolean}) {
 const xs = [28, 85, 142];
 return <figure className="ir-net-figure"><svg className="ir-network" viewBox="0 0 360 268" role="img" aria-labelledby={`${uid}-network-title ${uid}-network-description`}>
  <title id={`${uid}-network-title`}>Two patches in the same copy network: outputs {n(toy.full.output)} and {n(toy.row.output)}</title>
  <desc id={`${uid}-network-description`}>Each network has three hidden values H1, H2 and H3 followed by output weights zero, two and one. H1 contributes zero. The full H3 patch has values {toy.full.hidden.map(n).join(', ')} and contributions {toy.full.contributions.map(n).join(', ')}. The row-only patch has values {toy.row.hidden.map(n).join(', ')} and contributions {toy.row.contributions.map(n).join(', ')}. {toy.convention === 'published' ? 'The row component keeps its published length.' : 'The row component is normalized to unit length.'} Numeric pulses follow each actual branch through its weight gate to the output; H1 stops at the zero gate.</desc>
  <defs>{['full', 'row'].map(name => <marker key={name} id={`${uid}-net-${name}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" className={`ir-${name}-fill`}/></marker>)}</defs>
  <path d="M180 27V257" className="ir-net-divider"/>
  {[toy.full, toy.row].map((patch, column) => <g key={column} transform={`translate(${column * 180} 0)`} className={`ir-net-lane ${column ? 'ir-net-row' : 'ir-net-full'}`}>
   <text x="85" y="18" textAnchor="middle" className="ir-net-heading">{column ? 'Row-only patch' : 'Patch H3'}</text>
   {xs.map((x, i) => {
    const active = leg === i + 1;
    // The pulse carries a hidden value into the gate, then its weighted contribution.
    // H1's pulse stops at ×0; it never suggests that disconnected activity reaches the output.
    const beforeGate = fraction <= .35, t = Math.max(0, (fraction - .35) / .65);
    const pulse = beforeGate ? {x, y: 88 + 26 * fraction / .35} : i === 0 ? {x, y: 114} : i === 1 ? {x, y: 126 + 64 * t} : {x: (1 - t) ** 2 * 142 + 2 * (1 - t) * t * 142 + t * t * 103, y: (1 - t) ** 2 * 126 + 2 * (1 - t) * t * 180 + t * t * 200};
    return <g key={i} className="ir-net-branch" data-active={active} data-zero={patch.contributions[i] === 0}>
     <path className="ir-net-wire" d={i === 0 ? 'M28 88V148Q28 180 67 200' : i === 1 ? 'M85 88V190' : 'M142 88V126Q142 180 103 200'} strokeDasharray={patch.contributions[i] === 0 ? '3 4' : undefined} markerEnd={i === 0 ? undefined : `url(#${uid}-net-${column ? 'row' : 'full'})`}/>
     <text x={x} y="42" textAnchor="middle" className="ir-net-unit-name">H{i + 1}</text>
     <rect x={x - 22} y="51" width="44" height="36" rx="18" className="ir-net-unit"/><text x={x} y="75" textAnchor="middle" className="ir-net-hidden" style={{fontSize: n(patch.hidden[i]).length > 4 ? 14 : undefined}}>{n(patch.hidden[i])}</text>
     <rect x={x - 17} y="103" width="34" height="23" rx="3" className="ir-net-gate"/><text x={x} y="120" textAnchor="middle" className="ir-net-weight">×{REPLY_WEIGHTS[i]}</text>
     {i === 0 && <path d="m20 129 16 8m0-8-16 8" className="ir-net-stop"/>}
     {(!active || reduced) && <g><rect x={x - 23} y="144" width="46" height="20" rx="2" className="ir-net-number-ground"/><text x={x} y="159" textAnchor="middle" className="ir-net-contribution">{n(patch.contributions[i])}</text></g>}
     {active && !reduced && <g className="ir-net-pulse" aria-hidden="true" transform={`translate(${pulse.x} ${pulse.y})`}><rect x={-Math.max(38, n(beforeGate ? patch.hidden[i] : patch.contributions[i]).length * 9 + 6) / 2} y="-10" width={Math.max(38, n(beforeGate ? patch.hidden[i] : patch.contributions[i]).length * 9 + 6)} height="20" rx="5"/><text x="0" y="5" textAnchor="middle">{n(beforeGate ? patch.hidden[i] : patch.contributions[i])}</text></g>}
    </g>;
   })}
   <circle cx="85" cy="215" r="24" className="ir-net-output" data-active={leg === 4}/><text x="85" y="222" textAnchor="middle" className="ir-net-answer">{n(patch.output)}</text>
   <text x="85" y="253" textAnchor="middle" className="ir-net-output-label">Output</text>
  </g>)}
 </svg><figcaption>Internal values → × weights → contributions → output</figcaption></figure>;
}

function ReplySplit({toy, uid}: {toy: Toy; uid: string}) {
 // This view always decomposes the ORIGINAL H3 vector. Unit normalization is a separate comparison.
 const origin = {x: 155, y: 190}, scale = 135;
 const point = (h2: number, h3: number) => ({x: origin.x + h2 * scale, y: origin.y - h3 * scale});
 const r = point(toy.rowComponent[1], toy.rowComponent[2]), nullPart = point(toy.nullComponent[1], toy.nullComponent[2]), full = point(0, 1);
 return <div className="ir-split">
  <p className="ir-split-intro"><strong>Split a direction, not a neuron.</strong> The H3 direction is the sum of two tilted components. Their H2 changes cancel.</p>
  <figure className="ir-geometry"><svg viewBox="0 0 310 236" role="img" aria-labelledby={`${uid}-split-title ${uid}-split-desc`}>
   <title id={`${uid}-split-title`}>H3 decomposes into an output-aligned row component and an output-silent null component</title>
   <desc id={`${uid}-split-desc`}>Horizontal axis H2, vertical axis H3. The row component is (0.4, 0.2). The null component is (−0.4, 0.8). They sum to (0, 1), the H3 direction. The null component gives output 2 times −0.4 plus 0.8, which cancels to zero. These are directions, not patched activations.</desc>
   <defs>{['full', 'row', 'null'].map(name => <marker key={name} id={`${uid}-${name}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" className={`ir-${name}-fill`}/></marker>)}</defs>
   <g className="ir-grid">{[-.8, -.4, .4, .8].map(value => <path key={value} d={`M${point(value, 0).x} 32V207`}/>)}{[.2, .6, 1].map(value => <path key={value} d={`M35 ${point(0, value).y}H275`}/>)}</g>
   <path className="ir-axis" d="M35 190H275M155 207V27"/><text x="278" y="208" className="ir-axis-name">H2</text><text x="163" y="25" className="ir-axis-name">H3</text>
   <text x="145" y="207" className="ir-tick">0</text><text x={r.x} y="208" textAnchor="middle" className="ir-tick">0.4</text><text x={nullPart.x} y="208" textAnchor="middle" className="ir-tick">−0.4</text>
   <path className="ir-sum-guide" d={`M${r.x} ${r.y}L${full.x} ${full.y}L${nullPart.x} ${nullPart.y}`}/>
   <path className="ir-full-stroke" d={`M155 190L${full.x} ${full.y}`} markerEnd={`url(#${uid}-full-arrow)`}/>
   <path className="ir-row-stroke" d={`M155 190L${r.x} ${r.y}`} markerEnd={`url(#${uid}-row-arrow)`}/>
   <path className="ir-null-stroke" d={`M155 190L${nullPart.x} ${nullPart.y}`} markerEnd={`url(#${uid}-null-arrow)`}/>
   <text x="165" y="51" className="ir-full-label">H3 direction</text><text x="165" y="68" className="ir-vector-label">(0, 1)</text>
   <text x="30" y="65" className="ir-null-label">Null part</text><text x="30" y="82" className="ir-vector-label">(−0.4, 0.8)</text>
   <text x="217" y="143" className="ir-row-label">Row part</text><text x="217" y="160" className="ir-vector-label">(0.4, 0.2)</text>
   <text x="155" y="230" textAnchor="middle" className="ir-diagram-note">Original directions · H1 is zero throughout</text>
  </svg><figcaption>The dashed sides complete the vector sum. The diagram uses H2 and H3 coordinates; it is not a plot of the patched network’s values.</figcaption></figure>
  <div className="ir-cancellation"><span>Null part’s output effect</span><b>2 × (−0.4) + 1 × 0.8 = 0</b><p>“Null” means its direct output contributions cancel. It can still distinguish the two runs.</p></div>
  <div className="ir-reading"><h3>Silent when written.<br/>Useful when reading.</h3><p>For these inputs, the row part reads <b>{n(toy.rowRead)}</b> of the donor difference. The null part reads <b>{n(toy.nullRead)}</b>. Together they read <b>{n(toy.full.amount)}</b>, which the full H3 patch uses.</p><p>{toy.delta === 0 ? 'Identical inputs leave no difference for either component to read. Removing the null part changes neither output.' : <>Removing the null part also removes that share of the reading. With the published-size row component, the output change shrinks from <b>{n(toy.delta)}</b> to <b>{n(toy.publishedRow.output - toy.base)}</b>.</>}</p>{toy.convention === 'normalized' && <p className="ir-convention-note">Your unit-length control rescales the remaining row component. Its output change returns to {n(toy.row.output - toy.base)}. The decomposition above still shows the original H3 direction.</p>}</div>
 </div>;
}
