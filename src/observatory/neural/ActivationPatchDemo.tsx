import { useId, useState, type CSSProperties } from 'react';
import { patchLogitContributions, patchTextActivations, type ActivationPatchMode } from './activation-patch-model.ts';
import { TEXT_VOCAB, textArgmax, textEncode, type TextContext, type TextModel } from './text-loop-model.ts';
import './activation-patch.css';

const CONTEXTS = ['blue bird', 'red key', 'red bird', 'blue key', 'the blue', 'the red', 'bird visits', 'key opens', 'the bird', 'the key'];
const ALL = Array.from({ length: 8 }, (_, j) => j);
const signed = (value: number, places = 3) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(places)}`;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const word = (id: number) => id === 1 ? 'end' : TEXT_VOCAB[id];
const contextIds = (context: string) => textEncode(context) as TextContext;

/** Pure local intervention on the caller's current trained weights. Browsing records no progress. */
export function ActivationPatchDemo({ model, updates }: { model: TextModel; updates: number }) {
  const uid = useId().replace(/:/g, '');
  const [donor, setDonor] = useState('blue bird'), [recipient, setRecipient] = useState('red key');
  const [units, setUnits] = useState<number[]>([]), [strength, setStrength] = useState(1), [mode, setMode] = useState<ActivationPatchMode>('replace');
  const [candidateChoice, setCandidateChoice] = useState('donor'), [prediction, setPrediction] = useState('');
  const patch = patchTextActivations(model, contextIds(donor), contextIds(recipient), units, strength, mode);
  const donorBest = textArgmax(patch.donor.probabilities), recipientBest = textArgmax(patch.recipient.probabilities), patchedBest = textArgmax(patch.intervened.probabilities);
  const candidate = candidateChoice === 'donor' ? donorBest : Number(candidateChoice);
  const contributions = patchLogitContributions(model, patch.delta, candidate);
  const deltaProbability = patch.intervened.probabilities[candidate] - patch.recipient.probabilities[candidate];
  const changed = patch.delta.some(value => value !== 0);
  const fullCopy = mode === 'replace' && units.length === 8 && strength === 1;
  const distanceChange = patch.afterDistance - patch.beforeDistance;
  const direction = !changed || Math.abs(distanceChange) < 1e-12 ? 'unchanged' : distanceChange < 0 ? 'closer' : 'farther';
  const ranked = TEXT_VOCAB.map((_, id) => id).slice(1).sort((a, b) => patch.intervened.probabilities[b] - patch.intervened.probabilities[a]);

  function reset() { setDonor('blue bird'); setRecipient('red key'); setUnits([]); setStrength(1); setMode('replace'); setCandidateChoice('donor'); setPrediction(''); }
  function toggle(j: number) { setUnits(previous => previous.includes(j) ? previous.filter(value => value !== j) : [...previous, j]); }

  return <section className="ap-demo" aria-labelledby={`${uid}-title`}>
    <header className="ap-header"><div><p className="ap-eyebrow">03 · Intervene inside the trained model</p><h3 id={`${uid}-title`}>Borrow a hidden state.<br /><em>Change the next word.</em></h3></div><span className="ap-weight-seal"><i aria-hidden="true" /> Same weights<br /><strong>{updates} training updates</strong></span></header>
    <p className="ap-intro">An <strong>activation</strong> is a number produced during one run. Run two contexts through your model, copy some of the eight hidden numbers, then finish the recipient’s calculation. The words stay in place; the output can change.</p>
    <div className="ap-contexts">
      <label className="ap-donor" htmlFor={`${uid}-donor`}><span><b>A</b> Donor <small>supplies the numbers</small></span><select id={`${uid}-donor`} value={donor} onChange={event => setDonor(event.target.value)}>{CONTEXTS.map(value => <option key={value}>{value}</option>)}</select><span className="ap-context-prediction">Next: <strong>{word(donorBest)}</strong> {percent(patch.donor.probabilities[donorBest])}</span></label>
      <div className="ap-context-link" aria-hidden="true">↘<span>hidden state</span>↙</div>
      <label className="ap-recipient" htmlFor={`${uid}-recipient`}><span><b>B</b> Recipient <small>receives your edit</small></span><select id={`${uid}-recipient`} value={recipient} onChange={event => setRecipient(event.target.value)}>{CONTEXTS.map(value => <option key={value}>{value}</option>)}</select><span className="ap-context-prediction">Next: <strong>{word(recipientBest)}</strong> {percent(patch.recipient.probabilities[recipientBest])}</span></label>
    </div>

    <div className="ap-workbench">
      <div className="ap-circuit">
        <div className="ap-circuit-heading"><div><span className="ap-eyebrow">Choose the coordinates to edit</span><h4>Eight hidden activations</h4></div><span>{units.length} / 8 selected</span></div>
        <p className="ap-circuit-hint">Tap a row to {mode === 'replace' ? 'copy from A into B' : 'erase toward zero'}. All eight feed the output.</p>
        <div className="ap-hidden-grid" role="group" aria-label="Select activations to intervene on">
          <div className="ap-hidden-labels" aria-hidden="true"><span>Unit</span><span>A · donor</span><span>B · original</span><span>B · edited</span></div>
          <svg className="ap-wires" viewBox="0 0 400 480" preserveAspectRatio="none" aria-hidden="true"><path d="M15 5H200M200 5V18M385 25V450H200V475" className="ap-wire-bus" />{ALL.map(j => <path key={j} className={units.includes(j) ? 'ap-wire-selected' : ''} d={`M15 ${53 + j * 53}H65M335 ${53 + j * 53}H385`} />)}<path d="M194 468L200 475L206 468" className="ap-wire-arrow" /></svg>
          <div className="ap-hidden-rows">{ALL.map(j => <button type="button" key={j} aria-pressed={units.includes(j)} className={units.includes(j) ? 'ap-unit ap-selected' : 'ap-unit'} onClick={() => toggle(j)} aria-label={`${units.includes(j) ? 'Remove' : 'Select'} hidden unit h${j + 1}; donor ${signed(patch.donor.hidden[j])}, original ${signed(patch.recipient.hidden[j])}, edited ${signed(patch.intervened.hidden[j])}`}><span className="ap-unit-name">h{j + 1}<i aria-hidden="true">{units.includes(j) ? '✓' : '+'}</i></span><ActivationValue value={patch.donor.hidden[j]} variant="donor" /><ActivationValue value={patch.recipient.hidden[j]} variant="recipient" /><ActivationValue value={patch.intervened.hidden[j]} variant={units.includes(j) ? 'edited' : 'recipient'} /></button>)}</div>
        </div>
        <div className="ap-readout-node"><span className="ap-node-port" aria-hidden="true" /><span>Edited B’s next token</span><div className="ap-circuit-result"><strong>{word(patchedBest)}</strong><output>{percent(patch.intervened.probabilities[patchedBest])}</output></div><span>“{word(candidate)}”: {percent(patch.intervened.probabilities[candidate])} · {signed(deltaProbability * 100, 1)} pp</span><span className="ap-readout-math">Same output weights · Σ weights × activations + bias<br />→ softmax → 12 next-token probabilities</span></div>
        <p className="ap-sign-key"><span><i /> positive</span><span><i /> negative</span>Numbers and bars share the fixed −1 to +1 range. Labels identify coordinates, not meanings.</p>
      </div>

      <div className="ap-operator">
        <div className="ap-controls">
          <div className="ap-control-title"><span className="ap-eyebrow">Your intervention</span><button className="ap-reset" onClick={reset}>Reset ↺</button></div>
          <div className="ap-mode" role="group" aria-label="Intervention method"><button aria-pressed={mode === 'replace'} onClick={() => setMode('replace')}>Copy donor values</button><button aria-pressed={mode === 'erase'} onClick={() => setMode('erase')}>Erase to zero</button></div>
          <label className="ap-strength" htmlFor={`${uid}-strength`}><span>Intervention strength <output>{Math.round(strength * 100)}%</output></span><input id={`${uid}-strength`} type="range" min="0" max="1" step="0.05" value={strength} onChange={event => setStrength(Number(event.target.value))} /><span><small>0 · original B</small><small>1 · {mode === 'replace' ? 'donor A' : 'zero'}</small></span></label>
          <div className="ap-selection-actions"><button onClick={() => setUnits([...ALL])}>{mode === 'replace' ? 'Copy all 8' : 'Erase all 8'} <span aria-hidden="true">↗</span></button><button onClick={() => setUnits([])} disabled={!units.length}>Clear selection</button></div>
          <details className="ap-prediction"><summary>Make a prediction first · optional</summary><p>For your next edit, will B’s full output distribution move closer to A’s?</p><div role="group" aria-label="Your prediction before the next edit">{['closer', 'farther', 'unchanged'].map(value => <button key={value} aria-pressed={prediction === value} onClick={() => setPrediction(value)}>{value}</button>)}</div><p>Your note: {prediction || 'choose a direction before changing the patch'}. No score or progress is recorded.</p></details>
        </div>

        <div className="ap-outcome" aria-live="polite" aria-atomic="true">
          <span className="ap-eyebrow">Recipient after your intervention</span><div className="ap-next-word"><span>“{recipient}” →</span><strong>{word(patchedBest)}</strong><output>{percent(patch.intervened.probabilities[patchedBest])}</output></div>
          <p className="ap-result-state">{!changed ? 'Original recipient. No activation changed.' : fullCopy ? 'All eight copied. The complete donor output is reproduced.' : `${units.length} selected · ${Math.round(strength * 100)}% ${mode === 'replace' ? 'copy' : 'erasure'}. The output distribution moved ${direction === 'unchanged' ? 'neither closer nor farther' : direction} to the donor.`}</p>
        </div>
        <div className="ap-candidate-comparison">
          <label htmlFor={`${uid}-candidate`}>Follow one possible next token<select id={`${uid}-candidate`} value={candidateChoice} onChange={event => setCandidateChoice(event.target.value)}><option value="donor">{word(donorBest)} · donor’s top token</option>{TEXT_VOCAB.map((_, id) => id > 0 && <option key={id} value={id}>{word(id)}</option>)}</select></label>
          <div className="ap-probability-bars" aria-label={`Probability of ${word(candidate)} before and after intervention`}>{[{label:'B · original', value:patch.recipient.probabilities[candidate], kind:'recipient'}, {label:'B · edited', value:patch.intervened.probabilities[candidate], kind:'edited'}, {label:'A · donor', value:patch.donor.probabilities[candidate], kind:'donor'}].map(item => <div key={item.kind} className={`ap-probability ${item.kind}`}><span>{item.label}</span><div aria-hidden="true"><i style={{width:`${item.value * 100}%`}} /></div><output>{percent(item.value)}</output></div>)}</div>
          <p className="ap-probability-change"><strong>{signed(deltaProbability * 100, 1)} pp</strong> change for “{word(candidate)}”<small>Percentage points; not a measure of understanding.</small></p>
        </div>
      </div>
    </div>

    <p className="ap-readiness">{updates === 0 ? 'This snapshot has random initial weights. Train the model above, then capture its weights again to explore a learned context contrast.' : `Using your captured model from update ${updates}. Changing an activation does not train it.`} Every comparison here uses this same snapshot.</p>
    <details className="ap-depth"><summary>Open the exact calculation <span>Contributions, distance and every output +</span></summary><div className="ap-depth-content"><h4>What changed in the score for “{word(candidate)}”?</h4><p>For a selected coordinate j, edited h[j] = (1 − strength) × original h[j] + strength × {mode === 'replace' ? 'donor h[j]' : '0'}. Other coordinates stay at their recipient values. These are activations after tanh, before the output weights.</p><div className="ap-formula">Δ logit[{word(candidate)}] = Σ U[{candidate}, j] × Δh[j]<br />= {signed(contributions.total, 6)}<br />Original {signed(patch.recipient.logits[candidate], 6)} → edited {signed(patch.intervened.logits[candidate], 6)}</div><p>The output bias is {signed(model.outputBias[candidate], 6)} in both runs. An activation’s effect depends on its downstream weight. The probability also depends on every competing token’s score.</p><div className="ap-table-wrap"><table><caption>Eight contributions to this score change · rounded display</caption><thead><tr><th>Unit</th><th>Δ activation</th><th>Output weight</th><th>Product</th></tr></thead><tbody>{ALL.map(j => <tr key={j}><th scope="row">h{j + 1}</th><td>{signed(patch.delta[j], 4)}</td><td>{signed(model.output[candidate][j], 4)}</td><td>{signed(contributions.products[j], 4)}</td></tr>)}</tbody></table></div><h4>How close is the whole output to the donor?</h4><p>Total variation distance = ½ Σ |p[token] − donor p[token]|, summed over all outputs. Zero means identical distributions; one is the largest possible difference. This is a comparison of these two runs, not an explanation score.</p><div className="ap-distance"><span>Original B → A <strong>{patch.beforeDistance.toFixed(6)}</strong></span><span>Edited B → A <strong>{patch.afterDistance.toFixed(6)}</strong></span></div><p>Copying all eight at full strength must reproduce A: in this architecture the output receives only these eight numbers and the same weights. A partial copy can move either way. Erasing all eight leaves the output biases.</p><div className="ap-table-wrap"><table><caption>All twelve next-token probabilities · sorted by edited B</caption><thead><tr><th>Token</th><th>B · original</th><th>B · edited</th><th>A · donor</th></tr></thead><tbody>{ranked.map(id => <tr key={id}><th scope="row">{word(id)}</th><td>{percent(patch.recipient.probabilities[id])}</td><td>{percent(patch.intervened.probabilities[id])}</td><td>{percent(patch.donor.probabilities[id])}</td></tr>)}</tbody></table></div><p>The context-only start ID is excluded from the twelve outputs. All probabilities are recalculated locally from unchanged weights; displays round values.</p></div></details>
    <details className="ap-depth ap-sources"><summary>What does a successful patch establish? <span>Scope, cautions and primary research +</span></summary><div className="ap-depth-content"><p>Here, an intervention demonstrates the causal effect of specified hidden coordinates on specified outputs in this tiny trained model. A neuron is not thereby a “bird neuron.” A recovered output does not uniquely identify a concept, a necessary mechanism, or a complete explanation. Mixed states may be unlike the states encountered during training.</p><p>Compare several donors and recipients, erase as well as copy, and inspect the actual score changes. This model has one hidden layer and a two-token window; it does not reproduce transformer-scale causal tracing or establish generalization beyond these contexts.</p><a href="https://rome.baulab.info/" target="_blank" rel="noreferrer">Meng et al. (2022) · Causal tracing and factual associations ↗</a><p>The authors run a model repeatedly, corrupt inputs, then restore hidden states to investigate which states affect a factual prediction. Their separate weight-editing method is not implemented here.</p><a href="https://arxiv.org/abs/2309.16042" target="_blank" rel="noreferrer">Zhang &amp; Nanda (2024) · Activation-patching metrics and methods ↗</a><p>Changing evaluation metrics and corruption methods can change localization results. Our displayed probability and full-distribution distance answer different questions; neither is a universal test of explanation quality.</p><a href="#/learn/dictionary">Continue to learned features · why one coordinate need not equal one concept →</a><a href="#/learn/interventions">Compare the assigned circuit and its patching debate →</a></div></details>
    <p className="ap-local-note">Local math · reversible edits · no weight updates, network calls or progress records</p>
  </section>;
}

function ActivationValue({value, variant}: {value:number; variant:string}) {
  return <span className={`ap-activation ${variant}`} style={{'--ap-value-size':`${Math.abs(value) * 50}%`, '--ap-value-start':`${value < 0 ? 50 - Math.abs(value) * 50 : 50}%`, '--ap-value-color': value < 0 ? '#c5adee' : '#9de5d4'} as CSSProperties}><i aria-hidden="true" /><output>{signed(value)}</output></span>;
}
