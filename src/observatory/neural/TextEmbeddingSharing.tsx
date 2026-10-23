import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {TEXT_LEARNING_RATE, TEXT_VOCAB, type TextModel} from './text-loop-model.ts';
import {EMBEDDING_EDIT_MAX_RATE, EMBEDDING_SHARING_EXAMPLES, embeddingSharingPreview, type SharingProbeKind} from './text-embedding-sharing-model.ts';
import './text-embedding-sharing.css';

const word = (id: number) => id === 0 ? 'start' : id === 1 ? 'end' : TEXT_VOCAB[id];
const number = (value: number, digits = 3) => (Math.abs(value) < .5 * 10 ** -digits ? 0 : value).toFixed(digits).replace('-', '−');
const signed = (value: number, digits = 3) => `${value >= 0 ? '+' : ''}${number(value, digits)}`;
const percent = (value: number) => `${number(value * 100, 2)}%`;
const pointChange = (value: number) => {
  if (value === 0) return '0 points';
  const magnitude = Math.abs(value * 100);
  return `${value > 0 ? '+' : '−'}${magnitude < .005 ? magnitude.toPrecision(3) : magnitude.toFixed(2)} points`;
};
const probeNames: Record<SharingProbeKind, string> = {source: 'The teaching example', 'same-position': 'Same word, same slot', 'other-position': 'Same word, other slot', control: 'No edited word · control'};
const stages = ['Read the target', 'Edit one row', 'Reuse its numbers', 'Read predictions'] as const;

/** A partial gradient experiment on a fixed copy. No writes reach the source model or training history. */
export function TextEmbeddingSharing({model, updates, onCapture}: {model: TextModel; updates: number; onCapture: () => void}) {
  const id = useId().replace(/:/g, ''), root = useRef<HTMLElement>(null), visual = useRef<HTMLDivElement>(null);
  const [exampleIndex, setExampleIndex] = useState(0), [slot, setSlot] = useState<0 | 1>(1);
  const [rate, setRate] = useState(TEXT_LEARNING_RATE), [stage, setStage] = useState(0), [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const example = EMBEDDING_SHARING_EXAMPLES[exampleIndex], token = example.context[slot];
  const result = useMemo(() => embeddingSharingPreview(model, example, token, rate), [model, example, token, rate]);
  const extent = Math.max(.5, ...result.before.map(Math.abs), ...result.after.map(Math.abs)) * 1.22;
  const px = (value: number) => 130 + value / extent * 90, py = (value: number) => 112 - value / extent * 90;
  const edited = stage >= 1, reused = stage >= 2, completed = stage === 3;
  const description = [
    `The corpus supplies “${word(example.target)}” after “${example.context.map(word).join(' ')}”. Its loss gives a direction for both coordinates of “${word(token)}”.`,
    `Subtract step size × gradient from this one row. Only two numbers change; every other embedding and all hidden and output weights stay fixed.`,
    `Every highlighted “${word(token)}” looks up the same edited row. A different slot has different hidden weights, so its effect can differ.`,
    'Run each context again with the complete edited row. The requested correction can help one context and hurt another. The no-word control uses exactly the same numbers as before.',
  ][stage];

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {setReduced(preference.matches); if (preference.matches) setPlaying(false);};
    const hidden = () => {if (document.hidden) setPlaying(false);};
    const observer = new IntersectionObserver(([entry]) => {if (!entry.isIntersecting) setPlaying(false);}, {threshold: .05});
    if (visual.current) observer.observe(visual.current);
    const fold = root.current?.closest('details');
    const closed = () => {if (fold && !fold.open) setPlaying(false);};
    preference.addEventListener('change', sync); document.addEventListener('visibilitychange', hidden); fold?.addEventListener('toggle', closed);
    return () => {observer.disconnect(); preference.removeEventListener('change', sync); document.removeEventListener('visibilitychange', hidden); fold?.removeEventListener('toggle', closed);};
  }, []);
  useEffect(() => {
    if (!playing || reduced) return;
    const timer = window.setTimeout(() => {if (stage < 3) setStage(stage + 1); else setPlaying(false);}, 2100);
    return () => window.clearTimeout(timer);
  }, [playing, reduced, stage]);
  function changeExample(value: number) {setPlaying(false); setExampleIndex(value); setSlot(1); setStage(0);}
  function jump(value: number) {setPlaying(false); setStage(value);}

  return <section className="tes-bench" ref={root} aria-labelledby={`${id}-title`} data-stage={stage} data-playing={playing} data-updates={updates} data-token={token} data-rate={result.rate} data-row-before={JSON.stringify(result.before)} data-row-after={JSON.stringify(result.after)} data-probes={JSON.stringify(result.probes)}>
    <header><p className="tes-kicker">TRY THE SHARED LOOKUP · A FIXED COPY FROM UPDATE {updates}</p><h4 id={`${id}-title`}>One word. One row.<br/><em>More than one prediction.</em></h4><p>A word reuses its two numbers wherever it appears. Correct one example by changing that row. What else moves?</p></header>
    <div className="tes-setup"><label htmlFor={`${id}-example`}>Teach this continuation<select id={`${id}-example`} value={exampleIndex} onChange={event => changeExample(Number(event.target.value))}>{EMBEDDING_SHARING_EXAMPLES.map((item, index) => <option key={index} value={index}>{item.context.map(word).join(' ')} → {word(item.target)}</option>)}</select></label><div className="tes-row-choice"><span>Change only this word’s row</span><div role="group" aria-label="Choose the embedding row to edit">{example.context.map((value, index) => <button key={index} aria-pressed={slot === index} onClick={() => {setSlot(index as 0 | 1); jump(0);}}>{word(value)}<small>slot {index + 1}</small></button>)}</div></div></div>
    <div className="tes-visual-trace" ref={visual}><div className="tes-transport"><div role="group" aria-label="Shared embedding trace controls"><button disabled={reduced} onClick={() => {if (playing) setPlaying(false); else {if (stage === 3) setStage(0); setPlaying(true);}}}>{playing ? 'Pause trace' : 'Play trace'}</button><button disabled={stage === 0} onClick={() => jump(stage - 1)}>Back</button><button onClick={() => jump(stage === 3 ? 0 : stage + 1)}>{stage === 3 ? 'Replay' : 'Next step'}</button><button onClick={() => jump(3)}>Compare now</button></div><span>{reduced ? 'Reduced motion · use Next step' : 'Four stages · one complete row edit'}</span></div>
    <ol className="tes-stages" aria-label="Trace progress">{stages.map((label, index) => <li key={label} data-active={stage === index} data-done={stage > index}><button aria-current={stage === index ? 'step' : undefined} onClick={() => jump(index)}><b>0{index + 1}</b><span>{label}</span></button></li>)}</ol>
    <p className="tes-description" aria-live={playing ? 'off' : 'polite'}><strong>{stages[stage]}.</strong> {description}</p>
    <div className="tes-circuit" data-reused={reused} data-edited={edited}>
      <div className="tes-row-map"><div className="tes-map-title"><span>Embedding row {token}</span><b>{word(token)}</b></div><svg viewBox="0 0 260 216" role="img" aria-label={`Two coordinates for ${word(token)}. Before [${result.before.map(value => number(value, 5)).join(', ')}]. Proposed endpoint [${result.after.map(value => number(value, 5)).join(', ')}]. Equal numerical scale on both axes; neither coordinate has an assigned meaning.`}>
        <defs><marker id={`${id}-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L8 4L0 8Z" fill="#f0c780"/></marker></defs>
        <path d="M40 22H220V202H40ZM40 112H220M130 22V202" className="tes-axes"/>
        <text x="31" y="202" textAnchor="end">−</text><text x="31" y="27" textAnchor="end">+</text><text x="40" y="214">−{number(extent, 1)}</text><text x="220" y="214" textAnchor="end">+{number(extent, 1)}</text><text x="130" y="13" textAnchor="middle">coordinate 2 ↑</text><text x="130" y="214" textAnchor="middle">coordinate 1 →</text>
        <path d={`M130 112L${px(result.before[0])} ${py(result.before[1])}`} className="tes-before-ray"/>
        <g className="tes-edit-endpoint" data-visible={edited}><path d={`M${px(result.before[0])} ${py(result.before[1])}L${px(result.after[0])} ${py(result.after[1])}`} markerEnd={`url(#${id}-arrow)`} className="tes-edit-arrow"/><circle cx={px(result.after[0])} cy={py(result.after[1])} r="6" className="tes-after-dot"/></g>
        <circle cx={px(result.before[0])} cy={py(result.before[1])} r="6" className="tes-before-dot"/>
      </svg><div className="tes-coordinate-pair"><span>○ Before <b>{result.before.map(value => number(value)).join(' · ')}</b></span><span data-visible={edited}>● After row edit <b>{result.after.map(value => number(value)).join(' · ')}</b></span></div><div className="tes-axis-key"><span>Horizontal: coordinate 1</span><span>Vertical: coordinate 2</span><span>Both axes: −{number(extent, 1)} to +{number(extent, 1)}</span></div><small>Both axes share one scale, which refits when the edit size changes. The arrow connects completed before and after calculations.</small></div>
      <div className="tes-reuse"><div className="tes-reuse-heading"><span>One row, reused at lookup</span><small>{completed ? 'Edited model predictions' : 'Before the row edit'}</small></div>{result.probes.map(probe => <div className="tes-probe" key={probe.kind} data-kind={probe.kind} data-linked={reused && probe.kind !== 'control'} data-completed={completed} data-delta={completed ? probe.delta : 0}><div className="tes-probe-label"><small>{probeNames[probe.kind]}</small><span>{probe.context.map((value, index) => <b key={index} data-edited={value === token && reused}>{word(value)}</b>)}<i aria-hidden="true">→</i><strong>{word(probe.target)}</strong></span></div><div className="tes-probe-reading"><span className="tes-before-probability">{percent(probe.before[probe.target])}</span><i aria-hidden="true">→</i><output>{percent((completed ? probe.after : probe.before)[probe.target])}</output><span className="tes-delta">{completed ? probe.kind === 'control' ? probe.unchanged ? 'exactly unchanged' : 'changed' : pointChange(probe.delta) : 'awaiting comparison'}</span></div><div className="tes-probability-bar" aria-hidden="true"><i style={{width: `${(completed ? probe.after : probe.before)[probe.target] * 100}%`}}/><b style={{left: `${probe.before[probe.target] * 100}%`}}/></div></div>)}</div>
    </div>
    </div>
    <p className="tes-rounding-note">Probabilities are rounded to two decimal places. Changes are in percentage points; small nonzero changes keep extra digits.</p>
    {!result.probes.some(probe => probe.kind === 'same-position') && <p className="tes-missing-case">The corpus has no second context using “{word(token)}” in slot {slot + 1}. The other-slot comparison still uses a real observed context.</p>}
    <div className="tes-edit-control"><label htmlFor={`${id}-rate`}>Size of this row edit <output>{number(rate, 2)}</output></label><input id={`${id}-rate`} aria-label="Embedding row edit step size" type="range" min="0" max={EMBEDDING_EDIT_MAX_RATE} step="0.13" value={rate} onChange={event => {setPlaying(false); setRate(Number(event.target.value)); setStage(3);}}/><div><span>0 · unchanged</span><span>{number(EMBEDDING_EDIT_MAX_RATE, 2)} · larger edit</span></div><p>This example’s loss: <b>{number(result.beforeLoss, 4)} → {completed ? number(result.afterLoss, 4) : 'compare to reveal'}</b>. {completed ? rate === 0 ? 'A zero step changes no number.' : result.afterLoss < result.beforeLoss ? 'This edit lowers its error. Check the other contexts too.' : result.afterLoss > result.beforeLoss ? 'This finite edit raises its error. A local gradient does not guarantee a large step will help.' : 'The loss is unchanged at full precision.' : 'No source weights have changed.'}</p></div>
    {completed && <p className="tes-verdict" role="status">{result.probes[0].delta > 1e-5 && result.probes.some(probe => probe.kind !== 'source' && probe.kind !== 'control' && probe.delta < -1e-5) ? 'The teaching target gains at another continuation’s expense here. Sharing parameters couples predictions; a correction can have side effects.' : 'Sharing a row can move several predictions. Their directions and sizes depend on the other token, its slot, and these learned weights.'} The no-word control’s entire distribution is bit-for-bit unchanged.</p>}
    <details className="tes-exact"><summary>Why does the error reach this row? · derivatives and limits</summary><div><p>For this one real training target, cross-entropy gives dL/dscore = p − one-hot(target). That error passes through the output weights, the tanh slopes and the position-specific hidden weights. Each occurrence adds its two derivatives to the same embedding row.</p><div className="tes-derivative-grid">{[0, 1].map(position => <div key={position}><span>Slot {position + 1} · {word(example.context[position])}</span><code>[{result.positionGradients[position].map(value => signed(value, 5)).join(', ')}]</code><small>{example.context[position] === token ? `adds to “${word(token)}” row` : 'belongs to a different row; frozen here'}</small></div>)}</div><p className="tes-equation">Selected row gradient = [{result.gradient.map(value => signed(value, 5)).join(', ')}]<br/>After = before − {number(rate, 2)} × gradient</p><p>Normal training above changes all parameters using the mean of all 84 training targets. This controlled experiment changes only two coordinates using one target, on a fixed copy from update {updates}. It does not apply a normal training update, add an example, change the generation snapshot, or evaluate general language ability. Large edits can be worse; tiny gradients can produce little visible movement.</p><p>Each row tracks one next token actually observed after that context, not the full distribution. Over all twelve candidates, probability mass moved is {result.probes.map(probe => `${probe.context.map(word).join(' ')}: ${pointChange(probe.movement).replace(/^\+/, '')}`).join('; ')}. This is half the sum of absolute probability changes, not an accuracy score. All computations use full precision.</p><p>These are learned numerical coordinates, not definitions or semantic axes. The architecture is the same two-token feedforward toy described below.</p></div></details>
    <footer><span>Fixed copy · source update {updates} · closing and reopening captures a fresh copy</span><button onClick={onCapture}>Capture current source weights ↻</button></footer>
  </section>;
}
