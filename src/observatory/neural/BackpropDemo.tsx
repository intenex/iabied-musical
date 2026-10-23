import { useId, useState, type KeyboardEvent } from 'react';
import { BP_EXAMPLE, BP_PARAMETERS, backpropLossSlice, backpropTrace, backpropUpdate, finiteDifference, gradientFactors, initialBackpropNetwork, parameterValue, type BackpropParameter, type BackpropTrace } from './backprop-model.ts';
import type { Network } from './model.ts';
import { BackpropForwardFocus, BackpropTraceFocus } from './BackpropFocus.tsx';
import { BackpropNudgeFocus } from './BackpropNudgeFocus.tsx';
import './backprop.css';

const fixed = (value: number, places = 3) => (Math.abs(value) < .5 * 10 ** -places ? 0 : value).toFixed(places);
const signed = (value: number, places = 4) => `${value > 0 ? '+' : ''}${fixed(value, places)}`;
const START = initialBackpropNetwork();
const BEFORE = backpropTrace(START);
type Direction = 'decrease' | 'increase' | 'neither';

function ComputationGraph({ network, trace, parameter, phase, after, onChoose }: { network: Network; trace: BackpropTrace; parameter: BackpropParameter; phase: number; after: boolean; onChoose: (parameter: BackpropParameter) => void }) {
  const uid = useId().replace(/:/g, '');
  const descriptor = BP_PARAMETERS.find(item => item.id === parameter)!;
  const hidden = 'hidden' in descriptor ? descriptor.hidden : -1;
  const backwards = !after && phase > 0;
  const weighted = descriptor.kind === 'weight' || descriptor.kind === 'bias';
  const edges = [
    { id: 'w11', path: 'M60 71V155', x: 43, y: 115, value: network.w[0][0] },
    { id: 'w12', path: 'M224 65C198 113 108 117 75 158', x: 124, y: 143, value: network.w[0][1] },
    { id: 'w21', path: 'M76 65C102 110 192 117 225 158', x: 174, y: 94, value: network.w[1][0] },
    { id: 'w22', path: 'M240 71V155', x: 257, y: 115, value: network.w[1][1] },
    { id: 'v1', path: 'M66 294C76 321 112 335 136 357', x: 63, y: 329, value: network.v[0] },
    { id: 'v2', path: 'M234 294C224 321 188 335 164 357', x: 237, y: 329, value: network.v[1] },
  ];
  const activeEdge = (id: string) => id === parameter || (weighted && id === `v${hidden + 1}`);
  const label = `Two input values ${BP_EXAMPLE.x.join(' and ')} feed two weighted sums and tanh bends. Hidden values ${trace.h.map(value => fixed(value)).join(' and ')} feed an output sum ${fixed(trace.logit)} and sigmoid bend, giving ${fixed(trace.p)}. Target ${BP_EXAMPLE.target}; half squared error ${fixed(trace.loss, 4)}.${backwards ? ` Amber arrows trace loss backward toward ${descriptor.name}. Its loss gradient before the update is ${signed(BEFORE.gradients[parameter])}.` : ''}`;
  const chooseKeys = (event: KeyboardEvent<SVGGElement>, value: BackpropParameter) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onChoose(value); } };
  return <svg className="bp-graph" viewBox="0 0 300 568" role="group" aria-label={label}>
    <defs>
      <marker id={`${uid}-forward`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10Z" fill="#6b9297" /></marker>
      <marker id={`${uid}-back`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10Z" fill="#e3b56c" /></marker>
      <pattern id={`${uid}-dots`} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="#9fb9b5" opacity=".15" /></pattern>
    </defs>
    <rect width="300" height="568" fill={`url(#${uid}-dots)`} />
    {edges.map(edge => <path key={edge.id} d={edge.path} className={activeEdge(edge.id) ? 'bp-edge bp-edge-selected' : 'bp-edge'} strokeWidth={1 + Math.min(3, Math.abs(edge.value))} markerEnd={`url(#${uid}-forward)`} />)}
    {[60, 240].map(x => <path key={x} className="bp-edge" d={`M${x} 204V241`} markerEnd={`url(#${uid}-forward)`} />)}
    <path className="bp-edge" d="M150 399V427M150 482V509M216 376H189M245 531H206" markerEnd={`url(#${uid}-forward)`} />
    {backwards && <path className="bp-back-edge" d="M142 509V484" markerEnd={`url(#${uid}-back)`} />}
    {backwards && phase >= 2 && <>
      <path className="bp-back-edge" d="M142 427V401" markerEnd={`url(#${uid}-back)`} />
      {weighted && hidden === 0 && <path className="bp-back-edge" d="M127 359C104 340 70 324 59 297" markerEnd={`url(#${uid}-back)`} />}
      {weighted && hidden === 1 && <path className="bp-back-edge" d="M173 359C196 340 230 324 241 297" markerEnd={`url(#${uid}-back)`} />}
    </>}
    {backwards && phase >= 3 && weighted && <>
      <path className="bp-back-edge" d={`M${hidden === 0 ? 52 : 248} 241V207`} markerEnd={`url(#${uid}-back)`} />
      {descriptor.kind === 'weight' && <path className="bp-back-edge bp-terminal-edge" data-terminal={parameter} d={parameter === 'w11' ? 'M52 154Q52 142 43 132' : parameter === 'w22' ? 'M248 154Q248 142 257 132' : parameter === 'w12' ? 'M94 172Q111 172 124 160' : 'M218 154Q203 126 174 111'} markerEnd={`url(#${uid}-back)`} />}
      {descriptor.kind === 'bias' && <path className="bp-back-edge bp-terminal-edge" data-terminal={parameter} d={hidden === 0 ? 'M88 198Q105 211 91 218' : 'M212 198Q195 211 209 218'} markerEnd={`url(#${uid}-back)`} />}
    </>}
    {backwards && phase >= 3 && descriptor.kind === 'output' && <path className="bp-back-edge bp-terminal-edge" data-terminal={parameter} d={hidden === 0 ? 'M127 359C112 347 103 339 94 329' : 'M173 359C188 347 197 339 206 329'} markerEnd={`url(#${uid}-back)`} />}
    {backwards && phase >= 3 && parameter === 'c' && <path className="bp-back-edge bp-terminal-edge" data-terminal="c" d="M190 383H212" markerEnd={`url(#${uid}-back)`} />}
    {edges.map(edge => <g key={`${edge.id}-label`} className={edge.id === parameter ? 'bp-weight-tag bp-graph-control is-selected' : 'bp-weight-tag bp-graph-control'} role="button" tabIndex={0} aria-pressed={edge.id === parameter} aria-label={`Follow ${BP_PARAMETERS.find(item => item.id === edge.id)?.name}: ${BP_PARAMETERS.find(item => item.id === edge.id)?.route}`} onClick={() => onChoose(edge.id as BackpropParameter)} onKeyDown={event => chooseKeys(event, edge.id as BackpropParameter)}><rect className="bp-hit-target" x={edge.x - 29} y={edge.y - 22} width="58" height="44" /><rect x={edge.x - 29} y={edge.y - 12} width="58" height="26" rx="4" /><text x={edge.x} y={edge.y + 5} textAnchor="middle">{BP_PARAMETERS.find(item => item.id === edge.id)?.name} {fixed(edge.value, 1)}</text>{backwards && phase >= 3 && edge.id === parameter && <text className="bp-parameter-gradient" x={edge.x} y={edge.y + 29} textAnchor="middle">{signed(BEFORE.gradients[parameter])}</text>}</g>)}
    {[60, 240].map((x, j) => <g key={j} className="bp-input-node"><circle cx={x} cy="44" r="27" /><text className="bp-node-title" x={x} y="35" textAnchor="middle">INPUT {j + 1}</text><text className="bp-node-value" x={x} y="54" textAnchor="middle">{fixed(BP_EXAMPLE.x[j], 1)}</text></g>)}
    {[60, 240].map((x, j) => <g key={j} className={`bp-sum-node bp-graph-control${parameter === `b${j + 1}` ? ' is-selected' : ''}`} role="button" tabIndex={0} aria-pressed={parameter === `b${j + 1}`} aria-label={`Follow b${j + 1}: hidden ${j + 1} bias`} onClick={() => onChoose(`b${j + 1}` as BackpropParameter)} onKeyDown={event => chooseKeys(event, `b${j + 1}` as BackpropParameter)}><rect x={x - 33} y="155" width="66" height="49" rx="5" /><text className="bp-node-title" x={x} y="171" textAnchor="middle">SUM z{j + 1}</text><text className="bp-node-value" x={x} y="191" textAnchor="middle">{fixed(trace.z[j])}</text><text className="bp-bias" x={x} y="218" textAnchor="middle">b{j + 1} {signed(network.b[j], 1)}</text>{backwards && phase >= 3 && parameter === `b${j + 1}` && <text className="bp-parameter-gradient" x={x} y="234" textAnchor="middle">{signed(BEFORE.gradients[parameter])}</text>}</g>)}
    {[60, 240].map((x, j) => <g key={j} className={`bp-hidden-node${hidden === j ? ' is-route' : ''}`}><circle cx={x} cy="269" r="28" /><text className="bp-node-title" x={x} y="260" textAnchor="middle">tanh → h{j + 1}</text><text className="bp-node-value" x={x} y="281" textAnchor="middle">{fixed(trace.h[j])}</text></g>)}
    <g className="bp-sum-node"><rect x="112" y="355" width="76" height="44" rx="5" /><text className="bp-node-title" x="150" y="371" textAnchor="middle">SUM s</text><text className="bp-node-value" x="150" y="390" textAnchor="middle">{fixed(trace.logit)}</text></g>
    <g className={`bp-weight-tag bp-graph-control${parameter === 'c' ? ' is-selected' : ''}`} role="button" tabIndex={0} aria-pressed={parameter === 'c'} aria-label="Follow c: output bias" onClick={() => onChoose('c')} onKeyDown={event => chooseKeys(event, 'c')}><rect className="bp-hit-target" x="215" y="354" width="71" height="44" /><rect x="215" y="363" width="71" height="26" rx="4" /><text x="250" y="381" textAnchor="middle">c {signed(network.c, 1)}</text>{backwards && phase >= 3 && parameter === 'c' && <text className="bp-parameter-gradient" x="250" y="410" textAnchor="middle">{signed(BEFORE.gradients.c)}</text>}</g>
    <g className="bp-output-node"><circle cx="150" cy="455" r="28" /><text className="bp-node-title" x="150" y="446" textAnchor="middle">sigmoid → p</text><text className="bp-node-value" x="150" y="467" textAnchor="middle">{fixed(trace.p)}</text></g>
    <g className="bp-loss-node"><rect x="94" y="509" width="112" height="47" rx="5" /><text className="bp-node-title" x="150" y="525" textAnchor="middle">LOSS ½(p − t)²</text><text className="bp-node-value" x="150" y="546" textAnchor="middle">{fixed(trace.loss, 4)}</text></g>
    <text className="bp-target-label" x="249" y="516" textAnchor="middle">TARGET</text><text className="bp-target-value" x="255" y="537" textAnchor="middle">0.50</text>
    {backwards && <text className="bp-gradient-label" x="75" y="498" textAnchor="middle">{signed(BEFORE.error)}</text>}
    {backwards && phase >= 2 && <text className="bp-gradient-label" x="74" y="419" textAnchor="middle">{signed(BEFORE.dScore)}</text>}
    {backwards && phase >= 2 && weighted && <text className="bp-gradient-label" x="150" y="312" textAnchor="middle">∂L/∂h{hidden + 1} {signed(BEFORE.dHidden[hidden])}</text>}
    {backwards && phase >= 3 && descriptor.kind === 'output' && <text className="bp-gradient-label bp-local-factor" x="150" y="312" textAnchor="middle">× h{hidden + 1} = {fixed(BEFORE.h[hidden], 4)}</text>}
    {backwards && phase >= 3 && parameter === 'c' && <text className="bp-gradient-label bp-local-factor" x="202" y="354" textAnchor="middle">× 1</text>}
    {backwards && phase >= 3 && descriptor.kind === 'bias' && <text className="bp-gradient-label bp-local-factor" x="150" y="218" textAnchor="middle">× 1</text>}
    {backwards && phase >= 3 && descriptor.kind === 'weight' && <>
      <text className="bp-gradient-label" x="150" y="234" textAnchor="middle">∂L/∂z{hidden + 1} {signed(BEFORE.dSum[hidden])}</text>
      <g className="bp-input-factor"><rect x="103" y="18" width="94" height="49" rx="4" /><text className="bp-gradient-label bp-local-factor" x="150" y="36" textAnchor="middle">× INPUT {descriptor.input + 1}</text><text className="bp-gradient-label" x="150" y="56" textAnchor="middle">{fixed(BP_EXAMPLE.x[descriptor.input], 4)}</text></g>
    </>}
  </svg>;
}

function LossCurve({ parameter, rate, applied }: { parameter: BackpropParameter; rate: number; applied: boolean }) {
  const uid = useId().replace(/:/g, '');
  const slice = backpropLossSlice(START, parameter, rate);
  const trace = backpropTrace(backpropUpdate(START, parameter, rate));
  const maxLoss = Math.max(.015, ...slice.points.map(point => point.loss)) * 1.15;
  const x = (value: number) => 65 + (value - slice.min) / (slice.max - slice.min) * 265;
  const y = (loss: number) => 157 - loss / maxLoss * 125;
  const path = slice.points.map((point, i) => `${i ? 'L' : 'M'}${fixed(x(point.value), 2)} ${fixed(y(point.loss), 2)}`).join(' ');
  const slope = BEFORE.gradients[parameter];
  const tangent = (value: number) => BEFORE.loss + slope * (value - slice.before);
  const name = BP_PARAMETERS.find(item => item.id === parameter)!.name;
  return <figure className="bp-loss-curve"><figcaption><strong>The actual loss landscape</strong><span>Change {name} only · all other numbers stay fixed</span></figcaption>
    <svg viewBox="0 0 350 226" role="img" aria-label={`Loss as ${name} varies from ${fixed(slice.min)} to ${fixed(slice.max)}. Current loss ${fixed(BEFORE.loss, 5)}. ${applied ? 'After' : 'Proposed'} loss ${fixed(trace.loss, 5)} at ${name} ${fixed(slice.after)}. The dashed line is only a local tangent.`}>
      <defs><clipPath id={`${uid}-plot`}><rect x="64" y="20" width="267" height="138" /></clipPath></defs>
      {[0, .5, 1].map(t => <g key={t}><line className="bp-grid-line" x1="65" x2="330" y1={y(maxLoss * t)} y2={y(maxLoss * t)} /><text className="bp-chart-label" x="56" y={y(maxLoss * t) + 5} textAnchor="end">{fixed(maxLoss * t, 2)}</text></g>)}
      <text className="bp-chart-label" x="65" y="16">LOSS ↓</text>
      <g clipPath={`url(#${uid}-plot)`}><path className="bp-tangent" d={`M${x(slice.min)} ${y(tangent(slice.min))}L${x(slice.max)} ${y(tangent(slice.max))}`} /><path className="bp-curve-path" d={path} /><circle className="bp-before-dot" cx={x(slice.before)} cy={y(BEFORE.loss)} r="5" /><circle className="bp-after-dot" cx={x(slice.after)} cy={y(trace.loss)} r="5" /></g>
      <line className="bp-update-line" x1={x(slice.before)} y1="166" x2={x(slice.after)} y2="166" /><path className="bp-update-arrow" d={`M${x(slice.after) + (slice.after <= slice.before ? 4 : -4)} 163L${x(slice.after)} 166L${x(slice.after) + (slice.after <= slice.before ? 4 : -4)} 169`} />
      <text className="bp-chart-label" x="65" y="190">{fixed(slice.min, 2)}</text><text className="bp-chart-label" x="197" y="190" textAnchor="middle">{fixed((slice.min + slice.max) / 2, 2)}</text><text className="bp-chart-label" x="330" y="190" textAnchor="end">{fixed(slice.max, 2)}</text><text className="bp-chart-label" x="197" y="222" textAnchor="middle">{name} VALUE →</text>
    </svg>
    <div className="bp-curve-legend"><span><i />Before</span><span><i />{applied ? 'After' : 'Proposed'}</span><span><i />Local slope</span></div>
  </figure>;
}

export function BackpropDemo() {
  const id = useId();
  const [parameter, setParameter] = useState<BackpropParameter>('w11');
  const [phase, setPhase] = useState(0);
  const [prediction, setPrediction] = useState<Direction | ''>('');
  const [rate, setRate] = useState(16);
  const [applied, setApplied] = useState(false);
  const [showAfter, setShowAfter] = useState(false);
  const selected = BP_PARAMETERS.find(item => item.id === parameter)!;
  const proposed = backpropUpdate(START, parameter, rate);
  const after = backpropTrace(proposed);
  const gradient = BEFORE.gradients[parameter];
  const direction: Direction = gradient > 0 ? 'decrease' : gradient < 0 ? 'increase' : 'neither';
  const finite = finiteDifference(START, parameter);
  const beforeValue = parameterValue(START, parameter), afterValue = parameterValue(proposed, parameter);
  const factors = gradientFactors(START, parameter);
  const changed = applied && showAfter;
  const titles = ['First, make an answer.', 'Start where the error is measured.', 'Pass the effect through the output.', `Reach ${selected.name}. Predict its next move.`, 'Take one measured step.'];

  function replay(reset = false) {
    setPhase(0); setPrediction(''); setApplied(false); setShowAfter(false);
    if (reset) { setParameter('w11'); setRate(16); }
  }
  function chooseParameter(value: BackpropParameter) { setParameter(value); setPhase(0); setPrediction(''); setApplied(false); setShowAfter(false); }

  return <section className="bp-demo" aria-labelledby={`${id}-title`} data-phase={phase} data-applied={applied}>
    <header className="bp-heading"><p className="bp-eyebrow">Open the learning mechanism · one example, one adjustable number</p><h3 id={`${id}-title`}>An error has a route.<br /><em>Follow it backward.</em></h3><p>Make this machine’s output match <strong>0.50</strong>. Follow the error back to one adjustable number, predict which way it should move, then try exactly one update.</p><p className="bp-scope">A real local calculation: two inputs, two hidden bends, nine adjustable numbers. The output is a signal between 0 and 1.</p></header>
    <div className="bp-readout" aria-label="Worked example results"><div><span>Target signal</span><strong>0.500</strong></div><div><span>{changed ? 'After update' : 'Before update'} · output</span><output data-testid="backprop-output">{fixed(changed ? after.p : BEFORE.p)}</output></div><div><span>Loss · smaller is closer</span><output data-testid="backprop-loss">{fixed(changed ? after.loss : BEFORE.loss, 4)}</output></div></div>
    <div className="bp-machine">
      <div className="bp-workbench">
        <div className="bp-experiment-head"><label className="bp-parameter-label" htmlFor={`${id}-parameter`}>Follow an adjustable number<select id={`${id}-parameter`} value={parameter} onChange={event => chooseParameter(event.target.value as BackpropParameter)}>{BP_PARAMETERS.map(item => <option key={item.id} value={item.id}>{item.name} · {item.route}</option>)}</select></label>
          <div className="bp-selected"><div><span>{applied ? 'Starting → updated value' : 'Starting value · other eight settings fixed'}</span><strong>{selected.name} = {fixed(beforeValue)}{applied && <span className="bp-value-arrow">→ {fixed(afterValue)}</span>}</strong></div></div></div>
        <div className="bp-stage" aria-live="polite"><div className="bp-stage-count" aria-label={`Step ${Math.min(phase + 1, 4)} of 4`}>{String(Math.min(phase + 1, 4)).padStart(2, '0')}<span>/ 04</span></div><div><h4>{titles[phase]}</h4><p>{phase === 0 ? 'Forward values make an answer. Backward slopes tell us how a tiny change would affect the loss. Trace first; change a number afterward.' : phase === 1 ? `The output is ${fixed(BEFORE.p)}, below the target. Raising it a tiny amount lowers the loss: the first backward value is ${signed(BEFORE.error)}.` : phase === 2 ? `The sigmoid bend turns a change in the output sum into a smaller change in the output. Multiply by its local slope, ${fixed(BEFORE.outputSlope, 4)}.` : phase === 3 ? `A positive sign means a tiny increase raises loss; a negative sign means it lowers loss. Which way should ${selected.name} move?` : applied ? 'One adjustable number has changed. Compare its connected forward values before and after.' : 'The slope gives a direction for a tiny move. Choose a step size, then inspect where it actually lands.'}</p></div></div>
        {phase < 4 && <div className="bp-control-field">
          <BackpropTraceFocus parameter={parameter} phase={phase} />
          <div className="bp-action-field">
            {phase < 3 && <div className="bp-next-action"><p className="bp-action-prompt">{['An answer is not an instruction for learning. Follow how its error travels.', 'One local effect at a time. What happens on the other side of the bend?', `Now carry this slope back along the branch to ${selected.name}.`][phase]}</p><button className="bp-primary" onClick={() => setPhase(value => value + 1)}>{['Follow the error backward', 'Pass through the output bend', `Reach ${selected.name}`][phase]} <span aria-hidden="true">→</span></button><p>Tracing changes no settings. Amber numbers are loss slopes, not forward values.</p></div>}
            {phase === 3 && <><div className="bp-gradient-result"><span>Loss slope at {selected.name}</span><output data-testid="backprop-gradient">{signed(gradient)}</output><small>Loss change per tiny increase in this number.</small></div><form className="bp-prediction" onSubmit={event => { event.preventDefault(); setPhase(4); }}><fieldset><legend>To lower the loss with a tiny move…</legend>{(['decrease', 'increase', 'neither'] as const).map(choice => <label key={choice} className={prediction === choice ? 'is-selected' : ''}><input type="radio" name={`${id}-direction`} checked={prediction === choice} onChange={() => setPrediction(choice)} /><span>{choice === 'decrease' ? `Decrease ${selected.name}` : choice === 'increase' ? `Increase ${selected.name}` : 'Leave it where it is'}</span></label>)}</fieldset><button className="bp-primary" disabled={!prediction}>Check my direction <span aria-hidden="true">→</span></button></form></>}
          </div>
        </div>}
        {phase === 3 && <BackpropNudgeFocus key={parameter} parameter={parameter} />}
        {phase >= 4 && <>
          <p className="bp-direction-feedback" role="status"><strong>{prediction === direction ? 'Your direction holds.' : 'Follow the sign.'}</strong> {direction === 'decrease' ? `Decrease ${selected.name}: its positive slope means a small increase raises loss.` : `Increase ${selected.name}: its negative slope means a small increase lowers loss.`} <span>Loss slope <output data-testid="backprop-gradient">{signed(gradient)}</output></span></p>
          <div className="bp-step-control"><label htmlFor={`${id}-rate`}>Step size <output>{rate}</output></label><input id={`${id}-rate`} type="range" min="0" max="128" step="1" value={rate} disabled={applied} onChange={event => setRate(Number(event.target.value))} aria-valuetext={`${rate}; proposed ${selected.name} ${fixed(afterValue)}; loss ${fixed(after.loss, 4)}`} /><div className="bp-step-presets" role="group" aria-label="Step size presets">{[{ rate: 0, text: 'Zero · 0' }, { rate: 4, text: 'Small · 4' }, { rate: 16, text: '16' }, { rate: 128, text: 'Large · 128' }].map(item => <button key={item.rate} disabled={applied} aria-pressed={rate === item.rate} onClick={() => setRate(item.rate)}>{item.text}</button>)}</div></div>
          <div className="bp-update-field">
            <div className="bp-update-explanation">
              <p className="bp-update-equation">New number = old number − step × loss slope<br />{fixed(beforeValue)} − {rate} × ({signed(gradient)})<br /><strong>{selected.name} → {fixed(afterValue)}</strong></p>
              <div className={`bp-outcome${after.loss > BEFORE.loss + 1e-10 ? ' is-worse' : ''}`} aria-live="polite"><span>{applied ? 'Measured after one update' : 'Preview · recomputed at the proposed value'}</span><strong>Loss {fixed(BEFORE.loss, 4)} → {fixed(after.loss, 4)}</strong><p>{rate === 0 ? 'A zero step changes nothing.' : after.loss > BEFORE.loss + 1e-10 ? 'This step makes the loss worse. The local slope was correct; the step traveled too far for that local advice.' : `The output moves from ${fixed(BEFORE.p)} to ${fixed(after.p)}. This step ${after.loss < BEFORE.loss - 1e-10 ? 'reduces' : 'leaves almost unchanged'} the error on this one example.`}</p></div>
            </div>
            <BackpropForwardFocus parameter={parameter} network={applied && !showAfter ? START : proposed} state={applied ? showAfter ? 'After' : 'Before' : 'Proposed'} />
            <div className="bp-apply-field">
              <button className="bp-primary" disabled={applied} onClick={() => { setApplied(true); setShowAfter(true); }}>{applied ? 'One update applied' : `Apply one update to ${selected.name}`} <span aria-hidden="true">{applied ? '✓' : '↗'}</span></button>
              {applied && <div className="bp-compare" role="group" aria-label="Compare computation graph"><button aria-pressed={!showAfter} onClick={() => setShowAfter(false)}>Before update</button><button aria-pressed={showAfter} onClick={() => setShowAfter(true)}>After update</button></div>}
            </div>
          </div>
          <details className="bp-landscape"><summary>Why can a large step go wrong? Inspect the loss landscape <span aria-hidden="true">+</span></summary><LossCurve parameter={parameter} rate={rate} applied={applied} /><p>The dashed line is the slope near the starting value. The curve reruns the whole network; far from the start, the slope can change.</p></details>
        </>}
        {phase >= 2 && <details className="bp-chain"><summary>See every multiplication on this branch <span aria-hidden="true">+</span></summary><p className="bp-eyebrow">Multiply the local effects · chain rule</p><div className="bp-factors">{factors.map((factor, index) => <div key={factor.name} className={phase < 3 && index > 1 ? 'is-dim' : ''}><span>{factor.name}</span><strong>{fixed(factor.value, 4)}</strong>{index > 0 && <i aria-hidden="true">×</i>}</div>)}</div><p>Multiply the full-precision factors; displayed values are rounded. For a bias, the last local factor is 1.</p></details>}
      </div>
    </div>
    <details className="bp-full-model"><summary>Inspect the full model · all nine adjustable numbers <span aria-hidden="true">+</span></summary><div className="bp-circuit-panel"><div className="bp-diagram-caption"><span>{changed ? 'After update · forward values' : 'Before update · computation graph'}</span><small>SUM adds weighted inputs + bias</small></div>
      <ComputationGraph network={changed ? proposed : START} trace={changed ? after : BEFORE} parameter={parameter} phase={phase} after={changed} onChoose={chooseParameter} />
      <div className="bp-diagram-legend"><span><i />Values forward</span><span><i />Loss slopes backward</span></div><p className="bp-graph-note">The working view above follows one connected branch of this full model. Amber slopes show how loss changes per tiny increase. Select any weight or bias label to follow it.</p>
    </div></details>
    <div className="bp-reset-row"><button onClick={() => replay()}>Replay this number <span aria-hidden="true">↺</span></button><button onClick={() => replay(true)}>Reset experiment</button><span>Your prediction stays in this panel.</span></div>
    <details className="bp-depth"><summary>Open the exact derivatives and numerical check <span aria-hidden="true">+</span></summary><div>
      <h4>The objective in this panel</h4><p>We fit a real-valued target t = 0.50 with half squared error, L = ½(p − t)². The sigmoid output p is a bounded signal, with no claim that it is a calibrated probability. The classifier above uses a different objective: binary cross-entropy.</p>
      <p className="bp-formula">zⱼ = wⱼ₁x₁ + wⱼ₂x₂ + bⱼ<br />hⱼ = tanh(zⱼ)<br />s = v₁h₁ + v₂h₂ + c<br />p = sigmoid(s)<br />L = ½(p − t)²</p>
      <h4>Check {selected.name} without the chain rule</h4><p>Hold the other eight numbers fixed. Run the entire network twice, at {selected.name} − 0.001 and {selected.name} + 0.001. The slope between those nearby loss values is a finite-difference estimate.</p><div className="bp-finite-check"><div><span>Loss at −0.001</span><strong>{fixed(finite.lower, 7)}</strong></div><div><span>Loss at +0.001</span><strong>{fixed(finite.upper, 7)}</strong></div><div><span>Numerical slope</span><strong data-testid="backprop-finite">{signed(finite.slope, 7)}</strong></div><div><span>Chain-rule slope</span><strong>{signed(gradient, 7)}</strong></div></div><p className="bp-formula">[L(θ + ε) − L(θ − ε)] / (2ε)</p>
      <h4>All nine gradients, before the update</h4><p>Backpropagation reuses intermediate derivatives. This panel changes one coordinate to make its consequence visible; ordinary gradient descent can update all parameters together. If a value feeds several later calculations, its backward contributions are added.</p><div className="bp-table-wrap"><table><caption>Initial parameters and exact analytic loss gradients</caption><thead><tr><th scope="col">Number</th><th scope="col">Value</th><th scope="col">Loss slope</th></tr></thead><tbody>{BP_PARAMETERS.map(item => <tr key={item.id} className={item.id === parameter ? 'is-selected' : ''}><th scope="row">{item.name}</th><td>{fixed(parameterValue(START, item.id), 4)}</td><td>{signed(BEFORE.gradients[item.id], 6)}</td></tr>)}</tbody></table></div>
      <p>The dashed tangent describes the loss only near the starting value. The teal curve recomputes the complete nonlinear network at 161 values; the proposed endpoint is calculated separately at its exact value. A gradient is local advice, so a large step need not reduce loss. A better fit to this one example also says nothing about unseen examples.</p>
      <div className="bp-sources"><a href="https://www.deeplearningbook.org/contents/mlp.html" target="_blank" rel="noreferrer">Deep Learning · Chapter 6, §6.5 ↗</a><span>Chain rule, computation graphs, and backward accumulation.</span><a href="https://playground.tensorflow.org/" target="_blank" rel="noreferrer">TensorFlow Playground ↗</a><span>Design reference for connected networks with inspectable numerical behavior.</span><a href="https://distill.pub/2018/building-blocks/" target="_blank" rel="noreferrer">Distill · Building Blocks of Interpretability ↗</a><span>Design reference for linked views of internal values and their effects. This worked network does not reproduce that paper’s experiments.</span></div>
    </div></details>
  </section>;
}
