import { Fragment, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { patchLogitContributions, patchTextActivations, type ActivationPatchMode } from './activation-patch-model.ts';
import { TEXT_VOCAB, textArgmax, textEncode, type TextContext, type TextModel } from './text-loop-model.ts';
import './activation-patch.css';

const CONTEXTS = ['blue bird', 'red key', 'red bird', 'blue key', 'the blue', 'the red', 'bird visits', 'key opens', 'the bird', 'the key'];
const ALL = Array.from({ length: 8 }, (_, j) => j);
const signed = (value: number, places = 3) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(places)}`;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const word = (id: number) => id === 1 ? 'end' : TEXT_VOCAB[id];
const contextIds = (context: string) => textEncode(context) as TextContext;
type LensPlace = 'donor' | 'recipient' | 'reset' | 'method' | 'strength' | 'selection' | number;

/** Pure local intervention on the caller's current trained weights. Browsing records no progress. */
export function ActivationPatchDemo({ model, updates }: { model: TextModel; updates: number }) {
  const uid = useId().replace(/:/g, '');
  const [donor, setDonor] = useState('blue bird'), [recipient, setRecipient] = useState('red key');
  const [units, setUnits] = useState<number[]>([]), [strength, setStrength] = useState(1), [mode, setMode] = useState<ActivationPatchMode>('replace');
  const [candidateChoice, setCandidateChoice] = useState('donor'), [prediction, setPrediction] = useState('');
  const [lensPlace, setLensPlace] = useState<LensPlace>('selection');
  const [lensRevision, setLensRevision] = useState(0);
  const lens = useRef<HTMLDivElement>(null), control = useRef<HTMLElement | null>(null);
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

  // Frame the control with the live arithmetic, without moving keyboard focus.
  // Subsequent range ticks keep the same frame instead of repeatedly scrolling.
  useLayoutEffect(() => {
    const a = control.current?.getBoundingClientRect(), b = lens.current?.getBoundingClientRect();
    if (!a || !b) return;
    const top = Math.min(a.top, b.top), bottom = Math.max(a.bottom, b.bottom);
    const padding = Math.max(0,Math.min(16,(innerHeight-(bottom-top))/2));
    if (top < padding || bottom > innerHeight - padding) window.scrollBy({ top: top - padding, behavior: 'instant' });
  }, [lensPlace, lensRevision]);
  function follow(place: LensPlace, element: HTMLElement) { control.current = element; setLensPlace(place); setLensRevision(value => value + 1); }
  function reset() { setDonor('blue bird'); setRecipient('red key'); setUnits([]); setStrength(1); setMode('replace'); setCandidateChoice('donor'); setPrediction(''); }
  function toggle(j: number, element: HTMLElement) { follow(j, element); setUnits(previous => previous.includes(j) ? previous.filter(value => value !== j) : [...previous, j]); }
  const causalLens = <div ref={lens} className="ap-lens-anchor"><PatchCausalLens model={model} patch={patch} candidate={candidate} candidateChoice={candidateChoice} onCandidate={setCandidateChoice} unit={typeof lensPlace === 'number' ? lensPlace : units.length === 1 ? units[0] : null} /></div>;

  return <section className="ap-demo" aria-labelledby={`${uid}-title`}>
    <header className="ap-header"><div><p className="ap-eyebrow">03 · Intervene inside the trained model</p><h3 id={`${uid}-title`}>Borrow a hidden state.<br /><em>Change the next word.</em></h3></div><span className="ap-weight-seal"><i aria-hidden="true" /> Same weights<br /><strong>{updates} training updates</strong></span></header>
    <p className="ap-intro">An <strong>activation</strong> is a number produced during one run. Run two contexts through your model, copy some of the eight hidden numbers, then finish the recipient’s calculation. The words stay in place; the output can change.</p>
    <div className="ap-contexts">
      <div className="ap-context-card ap-donor"><label htmlFor={`${uid}-donor`}><b>A</b> Donor <small>supplies the numbers</small></label><select id={`${uid}-donor`} value={donor} onChange={event => { follow('donor', event.currentTarget); setDonor(event.target.value); }}>{CONTEXTS.map(value => <option key={value}>{value}</option>)}</select><span className="ap-context-prediction">Next: <strong>{word(donorBest)}</strong> {percent(patch.donor.probabilities[donorBest])}</span>{lensPlace === 'donor' && causalLens}</div>
      <div className="ap-context-link" aria-hidden="true">↘<span>hidden state</span>↙</div>
      <div className="ap-context-card ap-recipient"><label htmlFor={`${uid}-recipient`}><b>B</b> Recipient <small>receives your edit</small></label><select id={`${uid}-recipient`} value={recipient} onChange={event => { follow('recipient', event.currentTarget); setRecipient(event.target.value); }}>{CONTEXTS.map(value => <option key={value}>{value}</option>)}</select><span className="ap-context-prediction">Next: <strong>{word(recipientBest)}</strong> {percent(patch.recipient.probabilities[recipientBest])}</span>{lensPlace === 'recipient' && causalLens}</div>
    </div>

    <div className="ap-workbench">
      <div className="ap-circuit">
        <div className="ap-circuit-heading"><div><span className="ap-eyebrow">Choose the coordinates to edit</span><h4>Eight hidden activations</h4></div><span>{units.length} / 8 selected</span></div>
        <p className="ap-circuit-hint">Tap a row to {mode === 'replace' ? 'copy from A into B' : 'erase toward zero'}. All eight feed the output.</p>
        <div className="ap-hidden-grid" role="group" aria-label="Select activations to intervene on">
          <div className="ap-hidden-labels" aria-hidden="true"><span>Unit</span><span>A · donor</span><span>B · original</span><span>B · edited</span></div>
          <div className="ap-hidden-rows">{ALL.map(j => <Fragment key={j}><button type="button" aria-pressed={units.includes(j)} data-followed={lensPlace === j} className={units.includes(j) ? 'ap-unit ap-selected' : 'ap-unit'} onClick={event => toggle(j, event.currentTarget)} aria-label={`${units.includes(j) ? 'Remove' : 'Select'} hidden unit h${j + 1}; donor ${signed(patch.donor.hidden[j])}, original ${signed(patch.recipient.hidden[j])}, edited ${signed(patch.intervened.hidden[j])}`}><span className="ap-unit-name">h{j + 1}<i aria-hidden="true">{units.includes(j) ? '✓' : '+'}</i></span><ActivationValue value={patch.donor.hidden[j]} variant="donor" /><ActivationValue value={patch.recipient.hidden[j]} variant="recipient" /><ActivationValue value={patch.intervened.hidden[j]} variant={units.includes(j) ? 'edited' : 'recipient'} /></button>{lensPlace === j && causalLens}</Fragment>)}</div>
        </div>
        <div className="ap-readout-node"><span className="ap-node-port" aria-hidden="true" /><span>Edited B’s next token</span><div className="ap-circuit-result"><strong>{word(patchedBest)}</strong><output>{percent(patch.intervened.probabilities[patchedBest])}</output></div><span>“{word(candidate)}”: {percent(patch.intervened.probabilities[candidate])} · {signed(deltaProbability * 100, 1)} pp</span><span className="ap-readout-math">Same output weights · Σ weights × activations + bias<br />→ softmax → 12 next-token probabilities</span></div>
        <p className="ap-sign-key"><span><i /> positive</span><span><i /> negative</span>Numbers and bars share the fixed −1 to +1 range. Labels identify coordinates, not meanings.</p>
      </div>

      <div className="ap-operator">
        <div className="ap-controls">
          <div className="ap-control-title"><span className="ap-eyebrow">Your intervention</span><button className="ap-reset" onClick={event => { follow('reset', event.currentTarget); reset(); }}>Reset ↺</button></div>
          {lensPlace === 'reset' && causalLens}
          <div className="ap-mode" role="group" aria-label="Intervention method"><button aria-pressed={mode === 'replace'} onClick={event => { follow('method', event.currentTarget); setMode('replace'); }}>Copy donor values</button><button aria-pressed={mode === 'erase'} onClick={event => { follow('method', event.currentTarget); setMode('erase'); }}>Erase to zero</button></div>
          {lensPlace === 'method' && causalLens}
          <label className="ap-strength" htmlFor={`${uid}-strength`}><span>Intervention strength <output>{Math.round(strength * 100)}%</output></span><input id={`${uid}-strength`} type="range" min="0" max="1" step="0.05" value={strength} onChange={event => { follow('strength', event.currentTarget); setStrength(Number(event.target.value)); }} /><span><small>0 · original B</small><small>1 · {mode === 'replace' ? 'donor A' : 'zero'}</small></span></label>
          {lensPlace === 'strength' && causalLens}
          <div className="ap-selection-actions"><button onClick={event => { follow('selection', event.currentTarget); setUnits([...ALL]); }}>{mode === 'replace' ? 'Copy all 8' : 'Erase all 8'} <span aria-hidden="true">↗</span></button><button onClick={event => { follow('selection', event.currentTarget); setUnits([]); }} disabled={!units.length}>Clear selection</button></div>
          {lensPlace === 'selection' && causalLens}
          <details className="ap-prediction"><summary>Make a prediction first · optional</summary><p>For your next edit, will B’s full output distribution move closer to A’s?</p><div role="group" aria-label="Your prediction before the next edit">{['closer', 'farther', 'unchanged'].map(value => <button key={value} aria-pressed={prediction === value} onClick={() => setPrediction(value)}>{value}</button>)}</div><p>Your note: {prediction || 'choose a direction before changing the patch'}. No score or progress is recorded.</p></details>
        </div>

        <div className="ap-outcome" aria-live="polite" aria-atomic="true">
          <span className="ap-eyebrow">Recipient after your intervention</span><div className="ap-next-word"><span>“{recipient}” →</span><strong>{word(patchedBest)}</strong><output>{percent(patch.intervened.probabilities[patchedBest])}</output></div>
          <p className="ap-result-state">{!changed ? 'Original recipient. No activation changed.' : fullCopy ? 'All eight copied. The complete donor output is reproduced.' : `${units.length} selected · ${Math.round(strength * 100)}% ${mode === 'replace' ? 'copy' : 'erasure'}. The output distribution moved ${direction === 'unchanged' ? 'neither closer nor farther' : direction} to the donor.`}</p>
        </div>
      </div>
    </div>

    <p className="ap-readiness">{updates === 0 ? 'This snapshot has random initial weights. Train the model above, then capture its weights again to explore a learned context contrast.' : `Using your captured model from update ${updates}. Changing an activation does not train it.`} Every comparison here uses this same snapshot.</p>
    <details className="ap-depth"><summary>Open the exact calculation <span>Contributions, distance and every output +</span></summary><div className="ap-depth-content"><h4>What changed in the score for “{word(candidate)}”?</h4><p>For a selected coordinate j, edited h[j] = (1 − strength) × original h[j] + strength × {mode === 'replace' ? 'donor h[j]' : '0'}. Other coordinates stay at their recipient values. These are activations after tanh, before the output weights.</p><div className="ap-formula">Δ logit[{word(candidate)}] = Σ U[{candidate}, j] × Δh[j]<br />= {signed(contributions.total, 6)}<br />Original {signed(patch.recipient.logits[candidate], 6)} → edited {signed(patch.intervened.logits[candidate], 6)}</div><p>The output bias is {signed(model.outputBias[candidate], 6)} in both runs. An activation’s effect depends on its downstream weight. The probability also depends on every competing token’s score.</p><div className="ap-table-wrap"><table><caption>Eight contributions to this score change · rounded display</caption><thead><tr><th>Unit</th><th>Δ activation</th><th>Output weight</th><th>Product</th></tr></thead><tbody>{ALL.map(j => <tr key={j}><th scope="row">h{j + 1}</th><td>{signed(patch.delta[j], 4)}</td><td>{signed(model.output[candidate][j], 4)}</td><td>{signed(contributions.products[j], 4)}</td></tr>)}</tbody></table></div><h4>How close is the whole output to the donor?</h4><p>Total variation distance = ½ Σ |p[token] − donor p[token]|, summed over all outputs. Zero means identical distributions; one is the largest possible difference. This is a comparison of these two runs, not an explanation score.</p><div className="ap-distance"><span>Original B → A <strong>{patch.beforeDistance.toFixed(6)}</strong></span><span>Edited B → A <strong>{patch.afterDistance.toFixed(6)}</strong></span></div><p>Copying all eight at full strength must reproduce A: in this architecture the output receives only these eight numbers and the same weights. A partial copy can move either way. Erasing all eight leaves the output biases.</p><div className="ap-table-wrap"><table><caption>All twelve next-token probabilities · sorted by edited B</caption><thead><tr><th>Token</th><th>B · original</th><th>B · edited</th><th>A · donor</th></tr></thead><tbody>{ranked.map(id => <tr key={id}><th scope="row">{word(id)}</th><td>{percent(patch.recipient.probabilities[id])}</td><td>{percent(patch.intervened.probabilities[id])}</td><td>{percent(patch.donor.probabilities[id])}</td></tr>)}</tbody></table></div><p>The context-only start ID is excluded from the twelve outputs. All probabilities are recalculated locally from unchanged weights; displays round values.</p></div></details>
    <details className="ap-depth ap-sources"><summary>What does a successful patch establish? <span>Scope, cautions and primary research +</span></summary><div className="ap-depth-content"><p>Here, an intervention demonstrates the causal effect of specified hidden coordinates on specified outputs in this tiny trained model. A neuron is not thereby a “bird neuron.” A recovered output does not uniquely identify a concept, a necessary mechanism, or a complete explanation. Mixed states may be unlike the states encountered during training.</p><p>Compare several donors and recipients, erase as well as copy, and inspect the actual score changes. This model has one hidden layer and a two-token window; it does not reproduce transformer-scale causal tracing or establish generalization beyond these contexts.</p><a href="https://rome.baulab.info/" target="_blank" rel="noreferrer">Meng et al. (2022) · Causal tracing and factual associations ↗</a><p>The authors run a model repeatedly, corrupt inputs, then restore hidden states to investigate which states affect a factual prediction. Their separate weight-editing method is not implemented here.</p><a href="https://arxiv.org/abs/2309.16042" target="_blank" rel="noreferrer">Zhang &amp; Nanda (2024) · Activation-patching metrics and methods ↗</a><p>Changing evaluation metrics and corruption methods can change localization results. Our displayed probability and full-distribution distance answer different questions; neither is a universal test of explanation quality.</p><a href="#/learn/dictionary">Continue to learned features · why one coordinate need not equal one concept →</a><a href="#/learn/interventions">Compare the assigned circuit and its patching debate →</a></div></details>
    <p className="ap-local-note">Local math · reversible edits · no weight updates, network calls or progress records</p>
  </section>;
}

/** The same readout, exposed beside whichever intervention is being operated. */
function PatchCausalLens({model,patch,candidate,candidateChoice,onCandidate,unit}: {
  model: TextModel; patch: ReturnType<typeof patchTextActivations>; candidate: number;
  candidateChoice: string; onCandidate: (choice: string) => void; unit: number | null;
}) {
  const id = useId();
  const contributions = patchLogitContributions(model, patch.delta, candidate);
  const competitor = TEXT_VOCAB.map((_, i) => i).slice(1).filter(i => i !== candidate).sort((a,b) => patch.recipient.probabilities[b] - patch.recipient.probabilities[a])[0];
  const donorBest = textArgmax(patch.donor.probabilities), editedBest = textArgmax(patch.intervened.probabilities);
  // One common numerical offset makes the positive amounts comparable across runs.
  // It cancels in both ratios, and does not alter either softmax distribution.
  const offset = Math.max(...patch.recipient.logits, ...patch.intervened.logits);
  const amounts = [patch.recipient,patch.intervened].map(run => {
    const values = run.logits.map(logit => Math.exp(logit - offset));
    return {candidate:values[candidate],total:values.reduce((sum,value) => sum + value,0)};
  });
  const scoreChange = patch.intervened.logits[candidate] - patch.recipient.logits[candidate];
  const probabilityChange = patch.intervened.probabilities[candidate] - patch.recipient.probabilities[candidate];
  const poolScale = Math.max(...amounts.map(values => values.total));
  // Every possible post-tanh state in this lesson fits this fixed score scale.
  const scoreBound = Math.max(.001,Math.abs(model.outputBias[candidate])+model.output[candidate].reduce((sum,value)=>sum+Math.abs(value),0));
  const scoreX = (score: number) => 20 + (score + scoreBound) / (scoreBound * 2) * 280;
  const originalScore = patch.recipient.logits[candidate], editedScore = patch.intervened.logits[candidate];
  const selectedContribution = unit === null ? contributions.total : contributions.products[unit];
  const intermediateScore = originalScore + selectedContribution;
  const amount = (value: number) => value > 0 && value < .001 ? value.toExponential(2) : value.toFixed(4);
  const explanation = scoreChange < -1e-10 && probabilityChange > 1e-10
    ? `Its score fell, but the alternatives shrank more as a group. “${word(candidate)}” therefore gets a larger share.`
    : scoreChange > 1e-10 && probabilityChange < -1e-10
      ? `Its score rose, but the alternatives grew more as a group. “${word(candidate)}” therefore gets a smaller share.`
      : Math.abs(probabilityChange) < 1e-12
        ? `No change in this token’s share. A raw score becomes a probability only after competing with all twelve scores.`
        : `“${word(candidate)}” gets a ${probabilityChange > 0 ? 'larger' : 'smaller'} share. All eleven alternatives compete with it for the same 100%.`;
  return <section className="ap-causal-lens" aria-label="Follow this activation edit into the next-token calculation"
    data-unit={unit === null ? 'all' : unit} data-candidate={candidate} data-competitor={competitor}
    data-score-change={contributions.total} data-probability-change={probabilityChange}
    data-normalization={JSON.stringify({offset,amounts})}>
    <header><label htmlFor={`${id}-candidate`}>Follow a next token<select id={`${id}-candidate`} value={candidateChoice} onChange={event => onCandidate(event.target.value)}><option value="donor">{word(donorBest)} · donor’s top token</option>{TEXT_VOCAB.map((_, i) => i > 0 && <option key={i} value={i}>{word(i)}</option>)}</select></label><div className="ap-lens-answer"><span>Edited B predicts</span><strong>{word(editedBest)}</strong><output>{percent(patch.intervened.probabilities[editedBest])}</output></div></header>
    <div className="ap-lens-route">
      {unit !== null ? <><span><small>h{unit+1} change</small><output data-route-delta={patch.delta[unit]}>{signed(patch.delta[unit])}</output></span><i aria-hidden="true">×</i><span><small>weight to {word(candidate)}</small><output data-route-weight={model.output[candidate][unit]}>{signed(model.output[candidate][unit])}</output></span><i aria-hidden="true">=</i><span><small>adds to raw score</small><output data-route-product={contributions.products[unit]}>{signed(contributions.products[unit])}</output></span></>
        : <><span><small>{patch.selected.length} coordinates edited</small><b>Add each change × its output weight</b></span><i aria-hidden="true">=</i><span><small>total raw score change</small><output>{signed(contributions.total)}</output></span></>}
    </div>
    <figure className="ap-score-flow"><figcaption><span>{patch.selected.length > 1 ? `All ${patch.selected.length} edits` : `${word(candidate)} · raw score`}</span><output>{signed(originalScore)} <i>→</i> {signed(editedScore)}</output></figcaption><svg viewBox="0 0 320 50" role="img" aria-label={`Original score ${signed(originalScore)}. ${unit === null ? 'The total edit' : `Unit h${unit+1}`} contributes ${signed(selectedContribution)}. All edits together give ${signed(editedScore)}. The axis remains fixed from ${signed(-scoreBound)} to ${signed(scoreBound)} for this token.`} data-score-bound={scoreBound} data-score-original-x={scoreX(originalScore)} data-score-edited-x={scoreX(editedScore)}>
      <line x1="20" y1="20" x2="300" y2="20" className="ap-score-axis"/><line x1="160" y1="10" x2="160" y2="28" className="ap-score-zero"/>
      <line x1={scoreX(originalScore)} y1="20" x2={scoreX(intermediateScore)} y2="20" className={`ap-score-contribution ${selectedContribution < 0 ? 'is-negative' : ''}`}/>
      {Math.abs(intermediateScore-editedScore)>1e-10&&<line x1={scoreX(intermediateScore)} y1="20" x2={scoreX(editedScore)} y2="20" className="ap-score-other-edits"/>}
      <circle cx={scoreX(originalScore)} cy="20" r="4" className="ap-score-original"/><path d={`M${scoreX(editedScore)-4} 16l8 8m0-8l-8 8`} className="ap-score-edited"/>
      <text x="20" y="45">{signed(-scoreBound,1)}</text><text x="160" y="45" textAnchor="middle">0</text><text x="300" y="45" textAnchor="end">{signed(scoreBound,1)}</text>
    </svg><div className="ap-score-flow-key"><span>○ original</span><span>× edited</span><span>{unit === null ? 'All edits' : `h${unit+1}`} <i className={selectedContribution < 0 ? 'is-negative' : ''}/>{unit !== null && patch.selected.length > 1 && ' · dashed = other edits'}</span></div></figure>
    <p className="ap-lens-explanation">{explanation}</p>
    <figure className="ap-lens-competition" aria-label={`Compare ${word(candidate)} with all eleven alternatives on a common scale`}><figcaption><span><i/>{word(candidate)}</span><span><i/>all 11 alternatives</span></figcaption>{amounts.map((values,i) => <div className="ap-pool-run" key={i} data-pool-run={i}><span>{i ? 'Edited' : 'Original'}</span><div className="ap-pool-track"><div className="ap-pool-total" style={{width:`${values.total/poolScale*100}%`}} data-amount={values.total} data-scale={poolScale}><i className="ap-pool-candidate" style={{width:`${values.candidate/values.total*100}%`}} data-amount={values.candidate}/><i className="ap-pool-alternatives" style={{width:`${(values.total-values.candidate)/values.total*100}%`}} data-amount={values.total-values.candidate}/></div></div><output>{percent((i ? patch.intervened : patch.recipient).probabilities[candidate])}</output></div>)}<p>The bars share one scale.<br/>Probability = teal ÷ the whole colored bar.</p></figure>
    <details className="ap-lens-math"><summary>Open raw scores &amp; exact normalization</summary><div className="ap-lens-scores"><div><span>Raw scores compete</span><span>Original → edited</span><span>Probability</span></div>{[candidate,competitor].map(token => <div key={token} data-score-token={token}><strong>{word(token)}{token === competitor && <small>leading original competitor</small>}</strong><output data-original-score={patch.recipient.logits[token]} data-edited-score={patch.intervened.logits[token]}>{signed(patch.recipient.logits[token])}<i> → </i>{signed(patch.intervened.logits[token])}</output><output>{percent(patch.recipient.probabilities[token])}<i> → </i>{percent(patch.intervened.probabilities[token])}</output></div>)}</div><div className="ap-lens-normalize"><span>Share = its positive amount ÷ total for all 12</span>{amounts.map((values,i) => <div key={i}><span>{i ? 'Edited' : 'Original'}</span><output>{amount(values.candidate)} <i>÷</i> {amount(values.total)} <i>≈</i> <strong>{percent((i ? patch.intervened : patch.recipient).probabilities[candidate])}</strong></output></div>)}</div><p>Each amount is exp(raw score − {offset.toFixed(6)}). The same offset is used in both runs to keep the numbers small; it cancels in each ratio. Softmax divides each amount by their sum. The visible numbers are rounded; the calculation uses full precision. The score axis covers every possible hidden state in this lesson: ±(|output bias| + sum of |output weights|).</p></details>
  </section>;
}

function ActivationValue({value, variant}: {value:number; variant:string}) {
  return <span className={`ap-activation ${variant}`} style={{'--ap-value-size':`${Math.abs(value) * 50}%`, '--ap-value-start':`${value < 0 ? 50 - Math.abs(value) * 50 : 50}%`, '--ap-value-color': value < 0 ? '#c5adee' : '#9de5d4'} as CSSProperties}><i aria-hidden="true" /><output>{signed(value)}</output></span>;
}
