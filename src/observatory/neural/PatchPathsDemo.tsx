import { useId, useRef, useState, type CSSProperties } from 'react';
import { PATCH_OUTPUT_WEIGHTS, runPatchPath, type PatchState } from './patch-path-model.ts';
import {PatchDirectionGeometry} from './PatchDirectionGeometry.tsx';
import './patch-paths.css';

const number = (value: number) => (Math.abs(value) < .0005 ? 0 : value).toFixed(3).replace(/\.?0+$/, '');
const predictions = [
  { id: 'a', text: 'Only patch A can bring back 1.' },
  { id: 'both', text: 'Both patches can bring back 1.' },
  { id: 'neither', text: 'Neither patch can bring back 1.' },
] as const;
const notes = ['Normally copies the input; adds nothing to the answer.', 'Normally zero, but its outgoing weight is 2.', 'Normally copies the input; its outgoing weight is 1.'];

function PatchCircuit({ state }: { state: PatchState }) {
  const uid = useId().replace(/:/g, '');
  const nodeX = [50, 150, 250];
  const ordinary = ['M40 61Q40 92 50 112', 'M48 60Q105 65 144 112', 'M58 50Q197 59 244 112'];
  const injection = ['M193 41Q88 57 55 112', 'M214 41Q176 69 153 112', 'M235 41Q260 72 252 112'];
  const outgoing = ['M50 168C50 214 93 236 121 249', 'M150 168V223', 'M250 168C250 214 207 236 179 249'];
  return <svg className="pp-circuit" viewBox="0 0 300 310" role="img" aria-label={`The changed input is 0. The reference edit sets the internal values to ${state.hidden.map(number).join(', ')}. Their outgoing weights are 0, 2 and 1. Contributions ${state.contributions.map(number).join(', ')} sum to ${number(state.output)}.`}>
    <defs><marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="context-stroke"/></marker><pattern id={`${uid}-grid`} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="#91b4b0" opacity=".2"/></pattern></defs>
    <rect width="300" height="310" fill={`url(#${uid}-grid)`}/>
    {ordinary.map((path, index) => <path key={`ordinary-${index}`} d={path} fill="none" stroke="#63878b" strokeWidth="1.4" strokeDasharray="3 4" markerEnd={`url(#${uid}-arrow)`} opacity=".55"/>)}
    {injection.map((path, index) => <path className="pp-injection-edge" key={`patch-${index}`} d={path} fill="none" stroke="#c6b1ef" strokeWidth={1.2 + Math.min(3, Math.abs(state.hidden[index]) * 2)} strokeDasharray="5 3" opacity={Math.abs(state.hidden[index]) > 1e-9 ? .95 : .13} markerEnd={`url(#${uid}-arrow)`}/>)}
    <circle cx="40" cy="35" r="25" fill="#11242d" stroke="#789da0"/><text className="pp-circuit-label" x="40" y="31" textAnchor="middle">INPUT</text><text className="pp-circuit-number" x="40" y="49" textAnchor="middle">0</text>
    <rect x="165" y="5" width="126" height="36" rx="5" fill="#241f36" stroke="#9c87c6"/><text className="pp-circuit-source" x="228" y="20" textAnchor="middle">REFERENCE 1</text><text className="pp-circuit-label" x="228" y="34" textAnchor="middle">internal edit ↓</text>
    {outgoing.map((path, index) => <path className="pp-output-edge" key={index} d={path} fill="none" stroke={index === 1 ? '#e3b56c' : index === 2 ? '#8ed8cb' : '#71878d'} strokeWidth={1.5 + Math.min(6, Math.abs(state.contributions[index]) * 4)} strokeDasharray={index === 0 ? '2 4' : undefined} opacity={Math.abs(state.contributions[index]) > 1e-9 ? 1 : .3} markerEnd={`url(#${uid}-arrow)`}/>)}
    {nodeX.map((x, index) => <g key={index}><circle cx={x} cy="140" r="31" fill={Math.abs(state.contributions[index]) > 1e-9 ? index === 1 ? '#3a3120' : '#1b3b38' : '#14232b'} stroke={index === 1 ? '#e3b56c' : index === 2 ? '#8ed8cb' : '#8799a8'} strokeWidth={Math.abs(state.hidden[index]) > 1e-9 ? 2 : 1}/><text className="pp-circuit-node" x={x} y="101" textAnchor="middle">h{index + 1}</text><text className="pp-circuit-number" x={x} y="146" textAnchor="middle">{number(state.hidden[index])}</text><text className="pp-circuit-weight" x={x + (index === 1 ? 24 : index === 0 ? -8 : 8)} y="194" textAnchor="middle">×{PATCH_OUTPUT_WEIGHTS[index]}</text></g>)}
    {state.contributions.map((value, index) => <g key={index}><rect x={[59, 158, 241][index] - 31} y="204" width="62" height="22" rx="3" fill="#101e25"/><text className="pp-circuit-contribution" x={[59, 158, 241][index]} y="220" textAnchor="middle" fill={index === 1 ? '#e3b56c' : '#8ed8cb'}>+{number(value)}</text></g>)}
    <circle cx="150" cy="253" r="30" fill="#18332f" stroke="#8ed8cb" strokeWidth="1.8"/><text className="pp-circuit-label" x="150" y="245" textAnchor="middle">SUM</text><text className="pp-circuit-output" x="150" y="264" textAnchor="middle">{number(state.output)}</text><text className="pp-circuit-node" x="150" y="304" textAnchor="middle">OUTPUT</text>
  </svg>;
}

function ChannelFlow({ state, changed }: { state: PatchState; changed: boolean }) {
  return <figure className="pp-flow">
    <figcaption><span>{changed ? 'After your internal edit' : 'Changed input · no patch yet'}</span><strong>Follow each contribution.</strong></figcaption>
    <PatchCircuit state={state}/>
    <div className="pp-circuit-legend"><span><i/>Reference edit</span><span><i/>Ordinary input</span><span>Thicker outgoing edge = larger contribution</span></div>
    <details className="pp-numbers"><summary>Inspect exact channel values</summary><div className="pp-flow-labels" aria-hidden="true"><span>Internal value</span><span>× weight</span><span>Adds to output</span></div><ol className="pp-channels" aria-label="Three hidden channels and their output contributions">
      {state.hidden.map((value, index) => <li key={index} className={`pp-channel pp-channel-${index + 1}${Math.abs(state.contributions[index]) > 1e-9 ? ' is-contributing' : ''}`} style={{ '--pp-signal': `${Math.min(100, Math.abs(state.contributions[index]) / 2.2 * 100)}%` } as CSSProperties}>
        <div className="pp-channel-value"><span>h{index + 1}</span><strong>{number(value)}</strong></div>
        <span className="pp-weight"><span aria-hidden="true">→ × </span><span className="pp-sr">multiplied by </span>{PATCH_OUTPUT_WEIGHTS[index]}<span aria-hidden="true"> →</span></span>
        <div className="pp-contribution"><span className="pp-sr">contributes </span><output>{number(state.contributions[index])}</output><i aria-hidden="true" /></div>
        <p>{notes[index]}</p>
      </li>)}
    </ol></details>
    <div className="pp-output"><div><span>Output · sum of the contributions</span><small>{state.contributions.map(number).join(' + ')} =</small></div><output data-testid="patch-path-output">{number(state.output)}</output></div>
  </figure>;
}

export function PatchPathsDemo() {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [prediction, setPrediction] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [mathOpen, setMathOpen] = useState(false);
  const [degrees, setDegrees] = useState(0);
  const [amount, setAmount] = useState(1);
  const run = runPatchPath(degrees, amount);
  const a = runPatchPath(0), b = runPatchPath(90);
  const current = revealed ? run.patched : run.altered;
  const mode = degrees === 0 ? 'Patch A' : degrees === 90 ? 'Patch B' : 'Between A and B';
  const explanation = amount === 0 ? 'Nothing was copied. The altered run still outputs 0.'
    : degrees === 0 ? `Only h3 changes. It adds ${number(current.contributions[2])} to the output; h2 stays at zero.`
    : degrees === 90 ? `The edit sets h1 and h2 to ${number(current.hidden[1])}. h1 adds nothing; h2 adds 2 × ${number(current.hidden[1])} = ${number(current.contributions[1])}. h3 stays at zero.`
    : `This direction changes all three internal values. h2 contributes ${number(current.contributions[1])} and h3 contributes ${number(current.contributions[2])}. Their sum is ${number(current.output)}.`;

  function reset() {
    setRevealed(false); setMathOpen(false); setPrediction(''); setDegrees(0); setAmount(1);
    requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); });
  }

  return <section className="pp-demo" aria-labelledby={`${id}-title`}>
    <header className="pp-heading"><p className="pp-eyebrow">A further experiment · Look inside a successful patch</p><h3 id={`${id}-title`} ref={heading} tabIndex={-1}>Same answer.<br /><em>Which route?</em></h3><p>This tiny machine copies a number. Change its input from 1 to 0. Can two different edits inside the machine bring the answer 1 back?</p><span className="pp-toy">An authored three-neuron network. Every value below is calculated here.</span></header>
    <div className="pp-reference" aria-label="Ordinary reference and altered runs">
      <div><span>Reference run · input 1</span><strong>h = [1, 0, 1]</strong><small>0 × 1 + 2 × 0 + 1 × 1 = <b>1</b></small></div>
      <span className="pp-reference-arrow" aria-hidden="true">→</span>
      <div><span>Altered run · input 0</span><strong>h = [0, 0, 0]</strong><small>0 × 0 + 2 × 0 + 1 × 0 = <b>0</b></small></div>
    </div>
    {!revealed && <div className="pp-prediction">
      <div className="pp-patch-intro"><div><span>A</span><p><strong>Use the h3 direction.</strong>Copy the reference run’s value along the third channel.</p></div><div><span>B</span><p><strong>Use a mixed direction.</strong>Copy along an equal mixture of h1 and h2. Leave h3 alone.</p></div></div>
      <fieldset><legend>Predict before looking inside.</legend>{predictions.map(choice => <label key={choice.id} className={prediction === choice.id ? 'is-selected' : ''}><input type="radio" name={`${id}-prediction`} checked={prediction === choice.id} onChange={() => setPrediction(choice.id)} /><span>{choice.text}</span></label>)}</fieldset>
      <button className="pp-reveal" disabled={!prediction} onClick={() => setRevealed(true)}>Try both patches <span aria-hidden="true">↗</span></button><p className="pp-private">This prediction stays in this panel. It adds no score or learning-log entry.</p>
    </div>}
    {revealed && <div className="pp-revealed">
      <div className="pp-answer" role="status"><p>{!prediction ? 'The worked comparison.' : prediction === 'both' ? 'Your prediction holds.' : 'A useful surprise.'} <strong>At full strength, both patches restore the output to 1.</strong></p><div><span>A <b>{number(a.patched.output)}</b></span><i aria-hidden="true">=</i><span>B <b>{number(b.patched.output)}</b></span><small>Full-strength presets · the same output can have different channel contributions.</small></div></div>
      <PatchDirectionGeometry degrees={degrees} amount={amount} onDirection={setDegrees}/>
      <div className="pp-lab">
        <div className="pp-controls"><div className="pp-control-top"><p className="pp-eyebrow">Your intervention</p><div><span>Live output</span><output aria-label="Current patch output">{number(current.output)}</output></div></div><div className="pp-presets" role="group" aria-label="Choose a patch direction"><button aria-pressed={degrees === 0} onClick={() => setDegrees(0)}><span>A</span>The h3 direction</button><button aria-pressed={degrees === 90} onClick={() => setDegrees(90)}><span>B</span>Mix h1 and h2</button></div>
          <label className="pp-range"><span>Rotate the patch direction <output>{degrees}°</output></span><input type="range" min="0" max="90" step="1" value={degrees} aria-label="Patch direction angle" aria-valuetext={`${degrees} degrees; ${mode}`} onChange={event => setDegrees(Number(event.target.value))} /><small>0° is A. 90° is B. Try halfway.</small></label>
          <label className="pp-range"><span>Amount copied <output>{Math.round(amount * 100)}%</output></span><input type="range" min="0" max="1" step="0.05" value={amount} aria-label="Patch amount" aria-valuetext={`${Math.round(amount * 100)} percent`} onChange={event => setAmount(Number(event.target.value))} /><small>At 0%, the altered run is untouched.</small></label>
          <p className="pp-direction">{mode} · unit direction<br /><strong>[{run.direction.map(number).join(', ')}]</strong></p>
        </div>
        <ChannelFlow state={current} changed />
      </div>
      <div className="pp-feedback" aria-live="polite" aria-atomic="true"><p>{explanation}</p><p>{current.outsideOrdinary ? <><strong>Outside the ordinary internal states.</strong> For any ordinary input, h2 is zero and h1 equals h3. This edited state breaks that pattern.</> : 'This state is an ordinary state: all three internal values remain zero.'}</p></div>
      <p className="pp-takeaway">At full strength, A restores the answer through h3. B activates h2, which is zero on every ordinary run in these coordinates. Both edited states differ from every ordinary run. Inspecting the output alone hides that difference.</p>
      <button className="pp-reset" onClick={reset}>Predict again <span aria-hidden="true">↺</span></button>
    </div>}
    <details className="pp-depth" open={mathOpen} onToggle={event => { const open = event.currentTarget.open; setMathOpen(open); if (open) setRevealed(true); }}><summary>{revealed ? 'Open the mathematics and the disagreement' : 'Skip prediction: reveal the worked answer and research'} <span aria-hidden="true">+</span></summary>{revealed && <div>
      <h4>The entire machine</h4><p>For any input x, the internal state is h = (x, 0, x). The output is y = 0h1 + 2h2 + h3 = x. These are fixed linear rules, without a training phase.</p>
      <h4>What “copy along a direction” means</h4><p>Let hr be the reference state and hc the altered state. Normalize a nonzero direction v to length 1. The patch replaces its projection; the perpendicular part stays as it was.</p>
      <p className="pp-equation">h′ = hc + αv[vᵀ(hr − hc)]</p><p>α is the amount copied, from 0 to 1. At full strength, A uses v = (0, 0, 1), producing (0, 0, 1). B uses v = (1, 1, 0)/√2, producing (½, ½, 0). Both give y = 1.</p>
      <p className="pp-equation">v(θ) = (sin θ/√2, sin θ/√2, cos θ)</p><p>The angle slider rotates between those unit directions. At 45° and full strength, y ≈ 2.061: equal answers at the endpoints do not make the directions interchangeable.</p>
      <h4>Why the interpretation is disputed</h4><p>Makelov and colleagues use this construction to show how a patch can recover an answer by activating a channel that ordinary runs leave unused. Their paper also notes that rotating the coordinate system changes this description. <a href="https://arxiv.org/html/2311.17030v2#S3.SS3" target="_blank" rel="noreferrer">Read §3.3 and its basis caveat ↗</a></p><p>Wu and colleagues dispute the “illusion” criterion. They argue that multiple causal abstractions can be valid, and that a representation need not be orthogonal to the downstream nullspace. <a href="https://arxiv.org/html/2401.12631v1#S3" target="_blank" rel="noreferrer">Read the reply’s §3 ↗</a></p><p className="pp-limit">The arithmetic is fixed; what makes a causal explanation faithful depends on the claim, coordinates and interventions being evaluated. This toy does not show that patching generally fails or estimate how often this occurs in a language model.</p>
    </div>}</details>
  </section>;
}
