import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ATTENTION_COLORS, ATTENTION_SHAPES, ATTENTION_TRAINING_EXAMPLES, MAX_ATTENTION_UPDATES, type LearnedAttentionModel } from './learned-attention-model.ts';
import { attentionBatchUpdate, attentionExampleUpdate, attentionParameterValue, INITIAL_ATTENTION_PARAMETER, type AttentionParameter } from './attention-update-model.ts';
import type { AttentionLearningBatch } from './attention-learning-geometry-model.ts';
import './attention-update.css';

const colors = ['#eda18e', '#b5c8eb', '#c2bdb0', '#e3bf75'];
const stages = ['Mistake', 'Scores', 'Shared number', 'Real update'];
const number = (value: number, places = 4) => (value !== 0 && Math.abs(value) < 10 ** -places ? value.toExponential(2) : value.toFixed(places)).replaceAll('-', '−');
const signed = (value: number, places = 4) => `${value > 0 ? '+' : ''}${number(value, places)}`;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const parameterName = (parameter: AttentionParameter) => `${ATTENTION_COLORS[parameter.color]} ${parameter.matrix === 'query' ? 'question' : 'key'} · number ${parameter.coordinate + 1}`;

function UpdateShape({ value }: { value: number }) {
  return <svg className="aus-shape" viewBox="0 0 40 40" aria-hidden="true">{value === 0 ? <circle cx="20" cy="20" r="13"/> : value === 1 ? <path d="M20 5L36 33H4Z"/> : <rect x="7" y="7" width="26" height="26" rx="2"/>}</svg>;
}

function SlopeBar({ value, scale }: { value: number; scale: number }) {
  return <span className="aus-slope-track" aria-hidden="true"><i className={value < 0 ? 'aus-negative' : 'aus-positive'} style={{ left: `${50 + Math.min(0, value) / scale * 48}%`, width: `${Math.abs(value) / scale * 48}%` }} /><b /></span>;
}

/** A finite, manual explanation of the real trainer. Inspecting cards and
 * derivatives is pure; only the parent's explicit update action can train. */
export function AttentionUpdateStory({ batch, current, updates, showingInitial, onUpdate }: {
  batch?: AttentionLearningBatch; current: LearnedAttentionModel; updates: number; showingInitial: boolean; onUpdate: () => void;
}) {
  const uid = useId(), root = useRef<HTMLElement>(null), [stage, setStage] = useState(0), [arrived, setArrived] = useState(4), [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches), [exampleIndex, setExampleIndex] = useState(0), [parameter, setParameter] = useState<AttentionParameter>(INITIAL_ATTENTION_PARAMETER);
  const recorded = !!batch && batch.frames.length > 1;
  const beforeFrame = recorded ? batch.frames[batch.frames.length - 2] : { update: updates, model: current };
  const from = beforeFrame.update, beforeModel = beforeFrame.model;
  const calculation = useMemo(() => attentionBatchUpdate(beforeModel), [beforeModel]);
  const card = useMemo(() => attentionExampleUpdate(beforeModel, exampleIndex, parameter), [beforeModel, exampleIndex, parameter]);
  const gradient = attentionParameterValue(calculation.gradient, parameter);
  const oldValue = attentionParameterValue(beforeModel, parameter), nextValue = attentionParameterValue(calculation.next, parameter);
  const groupValues = calculation.groups.map(group => attentionParameterValue(group.contribution, parameter));
  const slopeScale = Math.max(.01, ...card.routes.map(route => Math.abs(route.scoreSlope)));
  const contributionScale = Math.max(.001, ...card.routes.map(route => Math.abs(route.contribution)));
  const groupScale = Math.max(.001, ...groupValues.map(Math.abs));
  const capped = updates >= MAX_ATTENTION_UPDATES;
  const arrivingCount = stage === 2 ? 3 : stage === 3 ? 4 : 0;
  const visibleExampleGradient = card.routes.slice(0, arrived).reduce((sum, route) => sum + route.contribution, 0);
  const visibleBatchGradient = groupValues.slice(0, arrived).reduce((sum, value) => sum + value, 0);
  const selectStage = (next: number) => setStage(next);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(preference.matches);
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (!arrivingCount || reduced) { setArrived(arrivingCount); return; }
    setArrived(0);
    const timers = Array.from({ length: arrivingCount }, (_, index) => window.setTimeout(() => setArrived(index + 1), 300 + index * 300));
    const finish = () => { timers.forEach(window.clearTimeout); setArrived(arrivingCount); };
    const hidden = () => { if (document.hidden) finish(); };
    const details = root.current?.closest('details');
    const closed = () => { if (!details?.open) finish(); };
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) finish(); });
    const chamber = root.current?.querySelector('.aus-chamber');
    if (chamber) observer.observe(chamber);
    if (document.hidden || !details?.open) finish();
    document.addEventListener('visibilitychange', hidden);
    details?.addEventListener('toggle', closed);
    return () => { timers.forEach(window.clearTimeout); observer.disconnect(); document.removeEventListener('visibilitychange', hidden); details?.removeEventListener('toggle', closed); };
  }, [arrivingCount, reduced, beforeModel, exampleIndex, parameter]);
  useEffect(() => {
    if (updates === 0 && !batch) { setStage(0); setExampleIndex(0); setParameter(INITIAL_ATTENTION_PARAMETER); }
  }, [updates, batch]);

  return <section ref={root} className="aus-story" aria-labelledby={`${uid}-title`} data-stage={stage} data-card={exampleIndex} data-from={from} data-recorded={recorded} data-live-update={updates} data-arrived={arrived} data-reduced={reduced} data-parameter={`${parameter.matrix}:${parameter.color}:${parameter.coordinate}`}>
    <header className="aus-heading"><span>FOLLOW THE ERROR BACKWARD</span><h4 id={`${uid}-title`}>How does a mistake move the arrows?</h4><p>One card sends an error backward. The whole training set decides the update.</p></header>
    <div className="aus-checkpoint"><strong>{recorded ? `Last real update · ${from} → ${from + 1}` : capped ? `Final weights · update ${updates}` : `Preview · update ${from} → ${from + 1} has not been taken`}</strong><span>{showingInitial && updates > 0 ? `The main scene shows the initial seed; this walkthrough uses the last training update. Live model: ${updates}.` : `Live model: update ${updates}. Inspecting here keeps its weights fixed.`}</span></div>
    <nav className="aus-rail" aria-label="Attention learning stages">{stages.map((name, index) => <button key={name} aria-current={stage === index ? 'step' : undefined} aria-controls={`${uid}-chamber`} onClick={() => selectStage(index)}><b>{index + 1}</b><span>{name}</span>{index < 3 && <i aria-hidden="true">→</i>}</button>)}</nav>
    <div className="aus-card-heading"><div><span>Training card {exampleIndex + 1} / {calculation.count}</span><strong>Ask {ATTENTION_COLORS[card.example.query]} <i aria-hidden="true">→</i> want {ATTENTION_SHAPES[card.trace.target]}</strong></div><button onClick={() => setExampleIndex(index => (index + 37) % ATTENTION_TRAINING_EXAMPLES.length)}>Another training card <span aria-hidden="true">↻</span></button></div>
    {stage >= 2 && <fieldset className="aus-parameter"><legend>Follow one shared number</legend><label>Arrow<select aria-label="Learned arrow type" value={parameter.matrix} onChange={event => setParameter(previous => ({ ...previous, matrix: event.target.value as AttentionParameter['matrix'] }))}><option value="query">Question</option><option value="key">Key</option></select></label><label>Color<select aria-label="Learned arrow color" value={parameter.color} onChange={event => setParameter(previous => ({ ...previous, color: Number(event.target.value) }))}>{ATTENTION_COLORS.map((color, index) => <option key={color} value={index}>{color}</option>)}</select></label><label>Coordinate<select aria-label="Learned arrow coordinate" value={parameter.coordinate} onChange={event => setParameter(previous => ({ ...previous, coordinate: Number(event.target.value) }))}><option value="0">Number 1</option><option value="1">Number 2</option></select></label></fieldset>}
    <div id={`${uid}-chamber`} className="aus-chamber" aria-live="polite" aria-atomic="true">
      <div className="aus-stage-heading"><span>{stage + 1} / 4</span><h5>{['First, measure this card’s mistake.', 'Which scores would a tiny move favor?', 'The score errors meet a shared number.', 'Average the cards. Then change the weights.'][stage]}</h5></div>
      {stage === 0 ? <>
        <p>The shape tagged {ATTENTION_COLORS[card.example.query]} is the target. More probability on that shape means less loss on this card.</p>
        <div className="aus-shapes">{card.example.tokens.map((token, slot) => <div key={token.key} className={slot === card.trace.targetSlot ? 'is-requested' : ''} style={{ '--aus-color': colors[token.key] } as CSSProperties} data-source={slot} data-share={card.trace.weights[slot]}><span>{ATTENTION_COLORS[token.key]}</span><UpdateShape value={token.value}/><strong>{ATTENTION_SHAPES[token.value]}</strong><span className="aus-probability"><i style={{ width: percent(card.trace.weights[slot]) }} /></span><output>{percent(card.trace.weights[slot])}</output><small>{slot === card.trace.targetSlot ? 'requested shape' : 'competing shape'}</small></div>)}</div>
        <div className="aus-loss"><span>Probability of the requested shape<strong>{percent(card.trace.probabilities[card.trace.target])}</strong></span><b aria-hidden="true">→</b><span>This card’s loss<strong data-example-loss={card.loss}>{number(card.loss)}</strong></span></div><p className="aus-equation">Loss ≈ −log({number(card.trace.probabilities[card.trace.target])})</p>
      </> : stage === 1 ? <>
        <p>Subtract 1 from the requested route’s share; subtract 0 from the others. This gives each score’s <b>loss slope</b>: how a tiny increase in that score changes the loss.</p>
        <div className="aus-score-rows">{card.routes.map(route => <div key={route.slot} style={{ '--aus-color': colors[route.key] } as CSSProperties} data-score-slope={route.scoreSlope}><span>{ATTENTION_COLORS[route.key]}<small>{route.desired ? 'requested' : 'competing'}</small></span><span className="aus-score-equation">{number(route.share)} − {route.desired}<b>≈ {signed(route.scoreSlope)}</b></span><SlopeBar value={route.scoreSlope} scale={slopeScale}/><span className="aus-direction">{route.scoreSlope < 0 ? '↑ Favor a higher score' : route.scoreSlope > 0 ? '↓ Favor a lower score' : 'No local push'}</span></div>)}</div><p className="aus-scale">Slope bars share ±{number(slopeScale, 3)}. An update subtracts the slope. Actual scores depend on shared question and key numbers.</p>
      </> : stage === 2 ? <>
        <p><b>{parameterName(parameter)}</b> can affect several scores. Multiply each score’s error by how strongly this number changes that score, then add the effects.</p>
        <div className="aus-contribution-rows">{card.routes.map(route => <div key={route.slot} data-route-contribution={route.contribution} data-arrived={arrived > route.slot}><span style={{ color: colors[route.key] }}>{ATTENTION_COLORS[route.key]} score</span><span>{signed(route.scoreSlope)} × {signed(route.localFactor)}<strong>{arrived > route.slot ? `≈ ${signed(route.contribution)}` : 'waiting'}</strong></span><SlopeBar value={arrived > route.slot ? route.contribution : 0} scale={contributionScale}/></div>)}</div>
        <div className="aus-gradient-sum"><span>{arrived >= 3 ? 'All three effects added' : `Adding ${arrived} / 3 effects`}</span><output data-example-gradient={card.gradient} data-visible-gradient={visibleExampleGradient}>{signed(visibleExampleGradient, 6)}</output></div><p>{card.routes.every(route => route.localFactor === 0) ? 'This card does not use the selected question row or key. Its contribution is exactly zero; other cards can still change this number.' : `A ${parameter.matrix === 'query' ? 'question number affects every score for that question' : 'key number affects its source’s score when that color is present'}. ${parameter.matrix === 'query' ? 'The three effects can reinforce or cancel each other.' : 'Other scores do not use this key number.'}`}</p><p className="aus-scale">Contribution bars share ±{number(contributionScale, 4)}. This is one card’s derivative, before the batch average.</p>
      </> : <>
        <p>The same <b>{parameterName(parameter)}</b> is reused across cards. All {calculation.count} cards contribute; the card you inspect does not choose the update.</p>
        <div className="aus-groups">{calculation.groups.map((group, index) => <div key={group.query} data-group-gradient={groupValues[index]} data-arrived={arrived > index}><span>Ask {ATTENTION_COLORS[group.query]}<small>{group.count} cards · already divided by {calculation.count}</small></span><SlopeBar value={arrived > index ? groupValues[index] : 0} scale={groupScale}/><output>{arrived > index ? signed(groupValues[index], 6) : 'waiting'}</output></div>)}</div>
        <div className="aus-gradient-sum"><span>{arrived >= 4 ? 'All four groups added' : `Adding ${arrived} / 4 groups`}<br/><small>{arrived >= 4 ? 'Full training-set average' : 'Partial sum · not an update'}</small></span><output data-batch-gradient={gradient} data-visible-gradient={visibleBatchGradient}>{signed(visibleBatchGradient, 6)}</output></div>
        <div className="aus-update-equation" data-ready={arrived >= 4} data-old-value={oldValue} data-next-value={nextValue}><span>Old number</span><span>Subtract rate × average slope</span><span>{recorded ? 'Recorded new number' : 'Proposed new number'}</span><b>{number(oldValue, 6)}</b><b>− {calculation.rate} × ({signed(gradient, 6)})</b><strong>≈ {number(nextValue, 6)}</strong></div>
        <div className="aus-mean-loss"><span>Mean training loss<strong>{number(calculation.beforeLoss, 6)} <i aria-hidden="true">→</i> {number(calculation.afterLoss, 6)}</strong></span><small>{recorded ? `Measured at actual updates ${from} and ${from + 1}.` : 'A preview through the same update rule; the live model has not changed.'} All 16 question/key numbers change together.</small></div>
        <p className="aus-scale">Group bars share ±{number(groupScale, 4)}. Their sum is the average derivative, not the average of the four displayed rounded numbers.</p>
      </>}
    </div>
    <div className="aus-transport"><button aria-disabled={stage === 0} onClick={() => { if (stage > 0) selectStage(stage - 1); }} aria-label="Previous attention learning stage">←</button><span>Inspecting never trains.</span>{stage < 3 ? <button className="aus-next" onClick={() => selectStage(stage + 1)}>Next: {stages[stage + 1].toLowerCase()} <i aria-hidden="true">→</i></button> : <button className="aus-commit" disabled={capped || arrived < 4} onClick={onUpdate}>{capped ? '400-update limit reached' : `Take real update ${updates} → ${updates + 1}`} <i aria-hidden="true">↗</i></button>}</div>
    <p className="aus-boundary">{recorded ? `This walkthrough explains the last single update, ${from} → ${from + 1}; the geometry above can replay the wider recorded batch.` : 'The first real update replaces this preview with its recorded before and after weights.'} The shape scene above is a measured-only probe. It supplies no gradient. Changing a training card or a shared number here only inspects the calculation.</p>
    <details className="aus-exact"><summary>Open the exact derivative</summary><div><p>For this task, each shape has one source, so its output probability equals that source’s attention share. L = −log(a[requested]). With sᵢ = q·kᵢ / √2, the score derivative is ∂L/∂sᵢ = aᵢ − 1[i = requested].</p><p>For question coordinate qⱼ: ∂L/∂qⱼ = Σᵢ (∂L/∂sᵢ) kᵢⱼ / √2. Only the row for this card’s question is used. For key coordinate kᵢⱼ: ∂L/∂kᵢⱼ = (∂L/∂sᵢ) qⱼ / √2. An absent key contributes zero.</p><p>For {parameterName(parameter)}, this card’s factors are {card.routes.map(route => `(${signed(route.scoreSlope, 6)} × ${signed(route.localFactor, 6)})`).join(' + ')} ≈ {signed(card.gradient, 6)}. Average that derivative over all 288 cards. Grouping by question preserves the same average; no held-out example is included.</p><p>The trainer subtracts {calculation.rate} × the full-batch gradient from every parameter. Displayed equations are approximate: values are rounded and tiny nonzero values use scientific notation. The model uses full precision. The arriving bars add complete calculated terms; they do not interpolate learned weights. The step is finite, while a derivative is local advice. This fixed task does not establish that every gradient step in every model lowers loss.</p><a href="https://arxiv.org/html/1706.03762v7#S3.SS2" target="_blank" rel="noreferrer">Vaswani et al. · scaled dot-product attention, §3.2 ↗</a><a href="https://www.cs.toronto.edu/~hinton/absps/naturebp.pdf" target="_blank" rel="noreferrer">Rumelhart, Hinton &amp; Williams · backward error propagation (1986) ↗</a><p>The derivative follows this disclosed retrieval model. The fixed values and 288-card task are teaching choices, not the cited papers’ experiments.</p></div></details>
  </section>;
}
