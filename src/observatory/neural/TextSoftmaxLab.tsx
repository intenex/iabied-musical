import { useId, useRef, useState, type CSSProperties } from 'react';
import { TEXT_END, TEXT_VOCAB, type TextContext } from './text-loop-model.ts';
import { SOFTMAX_MAX_BOOST, softmaxDeltaLabel, softmaxScoreExperiment } from './text-softmax-model.ts';
import { useRepresentationTrace } from './useRepresentationTrace.ts';
import './text-softmax.css';

const COLORS = ['#b0a0d0', '#a9cbd9', '#edb396', '#8ed8cb', '#e3bf75', '#c4b1ef', '#eda18e', '#8bb9e5', '#c4d99b', '#de9fca', '#b8b0a0', '#96c2b2'];
const word = (token: number) => token === 0 ? 'start' : token === TEXT_END ? 'end' : TEXT_VOCAB[token];
const number = (value: number) => Math.abs(value) < .0005 && value !== 0 ? value.toExponential(2) : value.toFixed(3).replace('-', '−');
const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
const precisePercent = (value: number) => `${value > 0 && value * 100 < .001 ? (value * 100).toExponential(5) : (value * 100).toPrecision(8)}%`;
type Snapshot = { logits: number[]; context: TextContext; updates: number; selected: number };

/** This disclosure captures the actual output scores when opened. */
export function TextSoftmaxLab({ logits, context, updates, selected, onOpen }: { logits: number[]; context: TextContext; updates: number; selected: number; onOpen: () => void }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  return <details className="tl-details tsm-disclosure" onToggle={event => {
    if (event.target !== event.currentTarget) return;
    if (event.currentTarget.open) { onOpen(); setSnapshot({ logits: [...logits], context: [...context], updates, selected }); }
    else setSnapshot(null);
  }}>
    <summary>Why do the other chances shrink? <span>Raise one score · share one total +</span></summary>
    {snapshot && <ScoreExperiment snapshot={snapshot} />}
  </details>;
}

function ScoreExperiment({ snapshot }: { snapshot: Snapshot }) {
  const id = useId();
  const [selected, setSelected] = useState(snapshot.selected), [boost, setBoost] = useState(0);
  const scene = useRef<HTMLDivElement>(null);
  const trace = useRepresentationTrace(scene, 1);
  const experiment = softmaxScoreExperiment(snapshot.logits, selected, boost);
  const row = experiment.rows.find(item => item.token === selected)!;
  const other = [...experiment.rows].filter(item => item.token !== selected).sort((a, b) => b.beforeProbability - a.beforeProbability)[0];
  const totalChange = experiment.afterTotal - experiment.beforeTotal;
  const smallChange = boost > 0 && Math.max(...experiment.rows.map(item => Math.abs(item.afterProbability - item.beforeProbability))) < .001;
  const phase = Math.min(2, Math.floor(trace.progress * 3));
  const stageText = [
    `Change only “${word(selected)}” from score ${number(row.beforeScore)} to ${number(row.afterScore)}. Every other score stays fixed.`,
    `Its positive weight ${number(row.afterWeight)} joins the unchanged weights. Their shared total is ${number(experiment.afterTotal)}.`,
    `Divide every weight by that same total. “${word(other.token)}” keeps weight ${number(other.afterWeight)}, but its chance ${boost === 0 ? 'stays the same' : 'falls'}.`,
  ][phase];
  function change(action: () => void) { trace.finish(); action(); }
  const color = (token: number) => COLORS[token - 1];
  function ribbon(condition: 'before' | 'after', probability: boolean) {
    const total = condition === 'before' ? experiment.beforeTotal : experiment.afterTotal;
    return <div className="tsm-ribbon-row">
      <div className="tsm-ribbon-label"><strong>{condition === 'before' ? 'Original' : 'Your edit'}</strong><output>{probability ? '100%' : `total ≈ ${number(total)}`}</output></div>
      <div className="tsm-ribbon-track" aria-hidden="true"><div className="tsm-ribbon" style={{ width: `${probability ? 100 : total / experiment.weightAxisMax * 100}%` }}>
        {experiment.rows.map(item => <i key={item.token} data-selected={item.token === selected} data-other={item.token === other.token} style={{ width: `${(condition === 'before' ? item.beforeProbability : item.afterProbability) * 100}%`, background: color(item.token) }} />)}
      </div></div>
    </div>;
  }
  return <section className="tsm-lab" aria-labelledby={`${id}-heading`} data-selected={selected} data-boost={boost} data-reference={experiment.reference} data-before-total={experiment.beforeTotal} data-after-total={experiment.afterTotal} data-axis-max={experiment.weightAxisMax} data-playing={trace.playing} data-progress={trace.progress}>
    <header><p className="tsm-eyebrow">OPEN THE LAST STEP · SOFTMAX</p><h4 id={`${id}-heading`}>One score rises.<br />Every chance is recalculated.</h4><p>A score is a number, not a percentage. Turn the scores into positive weights, then share one whole between them.</p><p className="tsm-snapshot">Frozen after {snapshot.updates} updates · input “{snapshot.context.map(word).join(' ')}”. Reopen to capture the current model.</p></header>
    <div className="tsm-controls"><label htmlFor={`${id}-token`}>Raise one token’s score<select id={`${id}-token`} value={selected} onChange={event => change(() => setSelected(Number(event.target.value)))}>{experiment.rows.map(item => <option key={item.token} value={item.token}>{word(item.token)}</option>)}</select></label><label htmlFor={`${id}-boost`}><span>Score boost <output>+{boost.toFixed(2)}</output></span><input id={`${id}-boost`} aria-label="Score boost" aria-valuetext={`Plus ${boost.toFixed(2)} to ${word(selected)}; its chance is ${precisePercent(row.afterProbability)}`} type="range" min="0" max={SOFTMAX_MAX_BOOST} step=".05" value={boost} onChange={event => change(() => setBoost(Number(event.target.value)))} /></label><div className="tsm-presets"><button aria-pressed={boost === 1} onClick={() => change(() => setBoost(1))}>Try +1</button><button aria-pressed={boost === 0} onClick={() => change(() => setBoost(0))}>Restore score</button></div></div>
    <p className="tsm-score-receipt">“{word(selected)}” raw score <output>{number(row.beforeScore)} <span aria-hidden="true">→</span> {number(row.afterScore)}</output><small>All other raw scores stay fixed.</small></p>
    <div className="tsm-geometry" data-phase={phase} style={{ '--tsm-selected': color(selected), '--tsm-other': color(other.token) } as CSSProperties}>
      <div className="tsm-visual-scene" ref={scene}>
      <div className="tsm-transport"><button onClick={trace.playing ? trace.pause : trace.progress < 1 ? trace.resume : trace.replay}>{trace.playing ? 'Pause division' : trace.progress < 1 ? 'Continue division' : trace.reduced ? 'Show full division' : 'Trace the division'}</button><button onClick={trace.next}>Step division</button><span>{phase + 1} / 3</span></div>
      <p className="tsm-stage" aria-live={trace.playing ? 'off' : 'polite'}>{stageText}</p>
      <div className="tsm-token-key"><span><i style={{ background: color(selected) }} />“{word(selected)}” · edited token</span><span><i style={{ background: color(other.token) }} />“{word(other.token)}” · score fixed</span><span>10 other candidates</span></div>
      <div className="tsm-weight-view"><h5><b>1</b> Positive weights <small>Same fixed scale</small></h5>{ribbon('before', false)}{ribbon('after', false)}<div className="tsm-weight-axis" aria-hidden="true"><span>0</span><span>{number(experiment.weightAxisMax)}</span></div></div>
      <div className="tsm-divider"><span aria-hidden="true">↓</span><p>Divide <strong>every weight</strong> by the shared total <output>≈ {number(experiment.afterTotal)}</output><small>Total change <output>{softmaxDeltaLabel(totalChange)}</output></small></p><span aria-hidden="true">↓</span>{trace.playing && !trace.reduced && phase === 1 && <i className="tsm-flow-dot" style={{ top: `${18 + (trace.progress * 3 % 1) * 54}%` }} aria-hidden="true" />}</div>
      <div className="tsm-share-view"><h5><b>2</b> Chances <small>Each ribbon = 100%</small></h5>{ribbon('before', true)}{ribbon('after', true)}</div>
      </div>
      <div className="tsm-comparison" role="group" aria-label="One edited token and one unchanged comparison">
        {[row, other].map(item => <div key={item.token} data-edited={item.token === selected} style={{ '--tsm-token': color(item.token) } as CSSProperties}>
          <strong>“{word(item.token)}” <small>{item.token === selected ? 'the score you edit' : 'unchanged score & weight'}</small></strong>
          <span>Raw score <output>{number(item.beforeScore)} → {number(item.afterScore)}</output></span>
          <span>Weight <output>{number(item.beforeWeight)} → {number(item.afterWeight)}</output></span>
          <span>Chance · rounded <output>{percent(item.beforeProbability)} → {percent(item.afterProbability)}</output></span>
          <small className="tsm-chance-change">Chance change <output>{softmaxDeltaLabel((item.afterProbability - item.beforeProbability) * 100)} percentage points</output></small>
        </div>)}
      </div>
    </div>
    <p className="tsm-verdict" role="status">{boost === 0 ? 'No edit: both ribbons and all 12 chances match. Try +1.' : smallChange ? `The other 11 scores have not moved. The total increases by ${softmaxDeltaLabel(totalChange)}, reducing their chances. This change can be too small to see on the fixed-scale ribbons; read the signed chance changes above.` : `The other 11 scores have not moved. Their chances shrink because the shared total increases by ${softmaxDeltaLabel(totalChange)}.`}</p>
    <p className="tsm-boundary">A hypothetical change to one captured output score. It changes no learned weights, training, or generated sentence. Replay follows the calculation; all displayed numbers are the final calculation.</p>
    <details className="tsm-math"><summary>See the exponential rule, all 12 scores &amp; source</summary><p>The positive weight is exp(score − reference), where exp means e raised to that power. A +1 boost multiplies that token’s weight by e ≈ 2.718; its probability grows less because the total also grows.</p><p>Reference = original largest score = <b>{number(experiment.reference)}</b>. It stays fixed across both conditions and every boost. Subtracting the same reference from every score leaves the probabilities unchanged. The displayed weights share a fixed scale across every token choice.</p><p className="tsm-formula">weightᵢ = exp(scoreᵢ − reference)<br />chanceᵢ = weightᵢ / Σ all 12 weights<br />“{word(selected)}”: {number(row.afterWeight)} / {number(experiment.afterTotal)} ≈ {precisePercent(row.afterProbability)}</p><p>Every unchanged token’s probability is multiplied by original total / edited total = <b>≈ {experiment.otherProbabilityFactor.toPrecision(10)}</b>, a change of <b>{softmaxDeltaLabel(experiment.otherProbabilityFactor - 1)}</b> from 1. Their ratios to each other stay the same. The start marker is input padding and is excluded from all 12 output candidates.</p><div className="tsm-table-wrap"><table><caption>All candidates · values are rounded; the calculation uses full precision</caption><thead><tr><th scope="col">Token</th><th scope="col">Raw score<br />original → edit</th><th scope="col">Chance<br />original → edit</th></tr></thead><tbody>{experiment.rows.map(item => <tr key={item.token} data-edited={item.token === selected}><th scope="row">{word(item.token)}</th><td>{number(item.beforeScore)}<br />→ {number(item.afterScore)}</td><td>{precisePercent(item.beforeProbability)}<br />→ {precisePercent(item.afterProbability)}</td></tr>)}</tbody></table></div><a href="https://www.jmlr.org/papers/volume3/bengio03a/bengio03a.pdf#page=6" target="_blank" rel="noopener noreferrer">Bengio et al. (2003) · p. 1142, softmax output ↗</a><p>The primary paper defines next-word probability as an exponential score divided by the sum across words. This small local model supplies the actual original scores; the one-score intervention is our teaching experiment. Next-token probability does not measure truth.</p></details>
  </section>;
}
