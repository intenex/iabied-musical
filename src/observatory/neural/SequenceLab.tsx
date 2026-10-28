import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createSequenceModel, createSequenceTraining, SEQUENCE_CONFIG, SEQUENCE_DATA, SEQUENCE_LIMITS, SEQUENCE_SYMBOLS, sequenceExample, sequenceForward, sequenceMetrics, sequenceRouteWrite, sequenceSplit, trainSequenceChunk, type SequenceMetrics, type SequenceRoute, type SequenceTrace } from './sequence-model';
import './sequence-lab.css';
import {SequencePositionProbe} from './SequencePositionProbe.tsx';
import {SequenceComputationStory} from './SequenceComputationStory.tsx';
import {SequencePathProbe} from './SequencePathProbe.tsx';

const COLORS = ['#e9ba81', '#c6d2e8', '#c0bcb3', '#bbc9e2', '#e8aaa8', '#d2dca1'];
const percent = (value: number) => `${(100 * value).toFixed(1)}%`;
const symbol = (id: number) => SEQUENCE_SYMBOLS[id];
const cssToken = (id: number) => ({ '--sq-token': COLORS[id] }) as CSSProperties;
type Measures = { step: number; train: SequenceMetrics; heldout: SequenceMetrics; gap: SequenceMetrics };
type Intervention = 'clean' | 'erase' | 'block' | 'write';
function measure(model: ReturnType<typeof createSequenceModel>, step: number): Measures { return { step, train: sequenceMetrics(model, SEQUENCE_DATA.train), heldout: sequenceMetrics(model, SEQUENCE_DATA.heldout), gap: sequenceMetrics(model, SEQUENCE_DATA.gap) }; }

function SymbolMark({ id, className = '' }: { id: number; className?: string }) {
  return <svg viewBox="0 0 40 40" className={`sq-symbol ${className}`} aria-hidden="true" style={cssToken(id)}>
    {id === 0 ? <><circle cx="20" cy="20" r="13"/><circle cx="20" cy="20" r="4"/></> : id === 1 ? <><path d="M20 5 36 33H4Z"/><path d="M20 16v11"/></> : id === 2 ? <><rect x="7" y="7" width="26" height="26"/><path d="m13 27 14-14"/></> : id === 3 ? <><path d="m20 3 17 17-17 17L3 20Z"/><path d="M12 20h16"/></> : id === 4 ? <><path d="m20 4 4.7 10.4L36 16l-8.1 8 1.9 11-9.8-5.3-9.8 5.3 1.9-11L4 16l11.3-1.6Z"/></> : <><path d="m12 5 16 0 9 15-9 15H12L3 20Z"/><path d="M14 20h12m-6-6v12"/></>}
  </svg>;
}
function ProbabilityBars({ trace, target }: { trace: SequenceTrace; target: number }) {
  return <div className="sq-probabilities" aria-label="Actual next-symbol probabilities">
    {trace.final.map((value, id) => <div key={id} className={`${trace.prediction === id ? 'is-predicted' : ''} ${target === id ? 'is-answer' : ''}`} style={cssToken(id)}>
      <div className="sq-bar-track"><i style={{ height: `${value * 100}%` }}/></div>
      <div className="sq-bar-label"><SymbolMark id={id}/><b>{symbol(id)}</b></div><output>{percent(value)}</output><small>{target === id ? 'rule answer' : '\u00a0'}</small>
    </div>)}
  </div>;
}
/** All lines are actual learned causal-softmax coefficients; nothing is animated.
 * At layer 2 only the final destination is drawn, because only it feeds this readout. */
function RouteLoom({ trace, route, mode, onSelect }: { trace: SequenceTrace; route: SequenceRoute; mode: Intervention; onSelect: (route: SequenceRoute) => void }) {
  const patternId = useId();
  const n = trace.tokens.length, x = (row: number) => 44 + row * 94, ys = [18, 100, 184];
  return <div className="sq-loom">
    <svg viewBox="0 0 464 216" role="img" aria-label="Two actual learned attention passes. Wider brighter lines have larger attention weights; the second pass shows the final query only.">
      <defs><pattern id={patternId} width="23.5" height="20.5" patternUnits="userSpaceOnUse"><path d="M23.5 0H0V20.5" fill="none" stroke="#414c5f" strokeWidth=".4"/></pattern></defs>
      <rect width="464" height="204" fill={`url(#${patternId})`} opacity=".42"/>
      {[0, 1].flatMap(layer => Array.from({ length: n }, (_, row) => row).filter(row => layer === 0 || row === n - 1).flatMap(row => Array.from({ length: row + 1 }, (_, source) => {
        const a = trace.blocks[layer].attention[row * n + source], selected = route.layer === layer && route.row === row && route.source === source, erased = (selected && (mode === 'erase' || mode === 'block')) || (mode === 'write' && route.layer === layer && route.row === row);
        return <path key={`${layer}-${row}-${source}`} d={`M${x(source)} ${ys[layer] + 7} C${x(source)} ${ys[layer] + 40},${x(row)} ${ys[layer + 1] - 40},${x(row)} ${ys[layer + 1] - 7}`} fill="none" stroke={selected ? '#f2d5a8' : COLORS[trace.tokens[source]]} opacity={erased ? .3 : .08 + a * .78} strokeWidth={selected ? 2 + 7 * a : .6 + 6 * a} strokeDasharray={erased ? '4 4' : undefined}/>;
      }))) }
      {[0, 1, 2].flatMap(layer => Array.from({ length: n }, (_, row) => <g key={`${layer}-${row}`} opacity={layer === 2 && row !== n - 1 ? .27 : 1}>
        <circle cx={x(row)} cy={ys[layer]} r={layer === 2 && row === n - 1 ? 10 : 7} fill="#121720" stroke={COLORS[trace.tokens[row]]} strokeWidth="1.5"/>
        {layer > 0 && <path d={`M${x(row) - 3} ${ys[layer]}h6m-3-3v6`} stroke={COLORS[trace.tokens[row]]} strokeWidth="1"/>}
      </g>))}
      <text x="9" y="62">01</text><text x="9" y="146">02</text>
      <text x={x(n - 1)} y="212" textAnchor="middle">readout ↓</text>
    </svg>
    <p className="sq-loom-legend">Wider/brighter = more attention. + adds a write.<br/>Pass 1: all rows. Pass 2: final query only.</p>
    {mode !== 'clean' && <p className="sq-loom-removal">{mode === 'write' ? 'Dashed: this destination’s whole attention write is removed.' : mode === 'erase' ? 'Dashed: selected weighted summand removed; coefficients retained.' : 'Dashed: selected score blocked; other coefficients renormalized.'}</p>}
    <div className="sq-route-readout"><span>Pass 2 · query reads these rows</span><div>{trace.tokens.map((id, source) => {
      const a = trace.blocks[1].attention[(n - 1) * n + source];
      return <button key={source} style={cssToken(id)} aria-label={`Inspect pass 2, query row ${n}, source row ${source + 1}, ${percent(a)} attention`} aria-pressed={route.layer === 1 && route.row === n - 1 && route.source === source} onClick={() => onSelect({ layer: 1, row: n - 1, source })}><span>r{source + 1} · {symbol(id)}</span><b>{percent(a)}</b></button>;
    })}</div></div>
  </div>;
}
function VectorRibbon({ label, values }: { label: string; values: ArrayLike<number> }) {
  const numbers = Array.from(values), max = Math.max(.000001, ...numbers.map(Math.abs));
  return <div className="sq-vector"><span>{label}<small>Own scale: max |coordinate| = {max.toFixed(3)} · blue + / amber −</small></span><div aria-hidden="true">{numbers.map((value, i) => <i key={i} style={{ '--sq-strength': Math.abs(value) / max, '--sq-sign': value < 0 ? '#ffb35c' : '#8fb0ff' } as CSSProperties}><b style={{ height: `${Math.abs(value) / max * 85}%` }}/></i>)}</div><code>{numbers.map(value => value.toFixed(3)).join(' · ')}</code></div>;
}

export function SequenceLab({ active = true }: { active?: boolean }) {
  const [state] = useState(() => createSequenceTraining());
  const [initialWeights] = useState(() => createSequenceModel());
  const stateRef = useRef(state), initialRef = useRef(initialWeights), frame = useRef<number | null>(null), generation = useRef(0), mounted = useRef(true), activeRef = useRef(active), toolbar = useRef<HTMLDivElement>(null);
  activeRef.current = active;
  const [version, setVersion] = useState(0), [running, setRunning] = useState(false), [payload, setPayload] = useState(() => SEQUENCE_DATA.heldout[0].tokens.slice(0, 4)), [queryPair, setQueryPair] = useState<0 | 1>(0);
  const [route, setRoute] = useState<SequenceRoute>({ layer: 1, row: 4, source: 1 }), [mode, setMode] = useState<Intervention>('clean'), [patch, setPatch] = useState<'changed' | 'matching' | 'control'>('changed'), [message, setMessage] = useState('Fresh random weights. Teach it before expecting a reliable answer.'), [measures, setMeasures] = useState(() => measure(state.model, 0));
  const model = stateRef.current.model, example = useMemo(() => sequenceExample(payload, queryPair), [payload, queryPair]);
  const clean = useMemo(() => sequenceForward(model, example.tokens), [model, example, version]);
  const trace = useMemo(() => sequenceForward(model, example.tokens, mode === 'erase' ? { eraseRoute: route } : mode === 'block' ? { blockRoute: route } : mode === 'write' ? { eraseWrite: route } : {}), [model, example, version, mode, route]);
  const initial = useMemo(() => sequenceForward(initialRef.current, example.tokens), [example]);
  const b = clean.blocks[route.layer], d = SEQUENCE_CONFIG.dim, n = example.tokens.length, coefficient = b.attention[route.row * n + route.source], write = sequenceRouteWrite(model, clean, route);
  const patchProbe = useMemo(() => {
    const originalExample = sequenceExample(payload, 0), original = sequenceForward(model, originalExample.tokens), changedTokens = [...originalExample.tokens], spare = [0, 1, 2, 3, 4, 5].find(token => !payload.includes(token))!; changedTokens[1] = spare;
    const changed = sequenceForward(model, changedTokens), row = patch === 'matching' ? 1 : 3;
    const patched = patch === 'changed' ? changed : sequenceForward(model, changedTokens, { patchResidual: { layer: 0, row, vector: original.blocks[0].y.slice(row * d, (row + 1) * d) } });
    return { originalExample, original, changed, patched, spare, changedTokens };
  }, [model, payload, version, patch, d]);
  const cancel = () => { generation.current++; stateRef.current.frozen = true; if (frame.current !== null) cancelAnimationFrame(frame.current); frame.current = null; };
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; cancel(); }; }, []);
  useLayoutEffect(() => { if (!active) { cancel(); setRunning(false); setMessage(`Frozen at ${stateRef.current.steps} real updates while the lab is closed. Reopening preserves its weights.`); } }, [active]);
  const refresh = () => { if (mounted.current) { setVersion(value => value + 1); setMeasures(measure(stateRef.current.model, stateRef.current.steps)); } };
  const freeze = () => { cancel(); setRunning(false); refresh(); setMessage(`Frozen at ${stateRef.current.steps} real updates. Inputs and interventions still run with these weights.`); };
  const teach = () => {
    if (!activeRef.current || running || stateRef.current.steps >= SEQUENCE_LIMITS.steps) return;
    cancel(); const ticket = generation.current; stateRef.current.frozen = false; setRunning(true); setMode('clean'); setPatch('changed'); setMessage('Learning from 24 sampled training strings per update. The test strings supply no gradients.');
    const end = Math.min(SEQUENCE_LIMITS.steps, stateRef.current.steps + 200);
    const chunk = () => {
      if (!mounted.current || !activeRef.current || generation.current !== ticket) return;
      try {
        trainSequenceChunk(stateRef.current, Math.min(20, end - stateRef.current.steps), () => generation.current !== ticket);
        setVersion(value => value + 1);
        if (stateRef.current.steps % 100 === 0 || stateRef.current.steps === end) setMeasures(measure(stateRef.current.model, stateRef.current.steps));
        if (stateRef.current.steps < end && generation.current === ticket) frame.current = requestAnimationFrame(chunk);
        else { frame.current = null; stateRef.current.frozen = true; setRunning(false); setMessage(`${stateRef.current.steps} real updates. Try the other query or change a symbol: the output is recomputed, not scripted.`); }
      } catch (error) { cancel(); setRunning(false); setMessage(error instanceof Error ? error.message : 'Training stopped. Reset to start again.'); }
    };
    frame.current = requestAnimationFrame(chunk);
    toolbar.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  const reset = () => { cancel(); stateRef.current = createSequenceTraining(); initialRef.current = createSequenceModel(); setRunning(false); setMode('clean'); setPatch('changed'); refresh(); setMessage('Reset to the same seeded random initialization. All learned weights and optimizer history were discarded.'); };
  const freezeForProbe = () => { if (running) { cancel(); setRunning(false); refresh(); } };
  const changeToken = (row: number, token: number) => { freezeForProbe(); const next = [...payload], duplicate = next.indexOf(token); if (duplicate !== -1) next[duplicate] = next[row]; next[row] = token; setPayload(next); setMode('clean'); setPatch('changed'); setMessage('Weights frozen. Symbol changed. If it was already in this strip, its two positions were swapped to keep four distinct symbols. No training update.'); };
  const chooseQuery = (pair: 0 | 1) => { freezeForProbe(); setQueryPair(pair); setMode('clean'); setMessage('Weights frozen. Query changed. Both passes and all six probabilities were recomputed with the same weights.'); };
  const chooseRoute = (selected: SequenceRoute) => { freezeForProbe(); setRoute(selected); setMode('clean'); setMessage('Weights frozen. Inspecting a clean route; no training update.'); };
  const intervene = (selected: Intervention) => { freezeForProbe(); setMode(selected); setMessage(selected === 'clean' ? 'Clean computation restored. The trained weights never changed.' : `${selected === 'erase' ? 'The selected weighted value summand is erased; the other attention coefficients stay fixed.' : selected === 'block' ? 'The selected score is blocked; the surviving attention coefficients renormalize.' : 'This row’s whole attention write is removed; its incoming residual survives.'} Later computation is rerun with frozen weights.`); };
  const choosePatch = (selected: typeof patch) => { freezeForProbe(); setPatch(selected); setMessage('Weights frozen. The original, changed and patched runs all use this same checkpoint.'); };
  const resultLabel = mode === 'clean' ? stateRef.current.steps ? 'Current learned prediction' : 'Before any training' : 'Intervened prediction';
  return <section className="sq-lab" aria-label="Optional local sequence laboratory">
    <header className="sq-intro"><span className="sq-eyebrow">The pair loom · optional experiment</span><h3>Can it learn to look back?</h3><p>See a key and its next symbol. Repeat the key; predict its partner. These two attention passes start with random weights.</p><div className="sq-local">Local · 1,380 trainable parameters · no text corpus</div></header>
    <div className="sq-toolbar" ref={toolbar}>
      <button className="sq-teach" onClick={teach} disabled={!active || running || stateRef.current.steps >= SEQUENCE_LIMITS.steps}><strong>{stateRef.current.steps >= SEQUENCE_LIMITS.steps ? 'Training limit reached' : 'Teach the pattern'}</strong><span>200 real updates</span></button>
      <button onClick={freeze} disabled={!running}>Freeze</button><button onClick={reset}>Reset</button>
      <span className="sq-update-count" aria-live="off" data-updates={stateRef.current.steps}>{stateRef.current.steps} / 1,600 updates</span>
    </div>
    <div className="sq-instrument">
      <div className="sq-task-caption"><strong>{symbol(example.tokens[0])} → {symbol(example.tokens[1])}<i/> {symbol(example.tokens[2])} → {symbol(example.tokens[3])}<i/> {symbol(example.tokens[4])} → ?</strong><span>Rule answer: <b>{symbol(example.target)}</b> · {sequenceSplit(example)} permutation</span></div>
      <div className="sq-input-strip">{example.tokens.map((id, row) => <label key={row} className={row === 4 ? 'is-query' : ''} style={cssToken(id)}><small>{row === 4 ? 'query' : row % 2 === 0 ? `key ${row / 2 + 1}` : 'partner'}</small><SymbolMark id={id}/><select aria-label={row === 4 ? 'Repeated query key' : `Row ${row + 1} symbol`} value={row === 4 ? queryPair : id} onChange={event => row === 4 ? chooseQuery(Number(event.target.value) as 0 | 1) : changeToken(row, Number(event.target.value))}>{row === 4 ? [0, 1].map(pair => <option key={pair} value={pair}>{symbol(payload[pair * 2])}</option>) : SEQUENCE_SYMBOLS.map((name, token) => <option key={name} value={token}>{name}</option>)}</select><span>r{row + 1}</span></label>)}</div>
      <RouteLoom trace={trace} route={route} mode={mode} onSelect={chooseRoute}/>
      <div className="sq-readout"><div><span>{resultLabel}</span><strong><SymbolMark id={trace.prediction}/>{symbol(trace.prediction)}<small>{percent(trace.final[trace.prediction])}</small></strong></div><p>{trace.prediction === example.target ? <>Matches this rule answer.</> : <>The rule wants <b>{symbol(example.target)}</b>. {stateRef.current.steps === 0 ? 'Random weights have not learned the task.' : mode === 'clean' ? 'This is a measured miss.' : 'The intervention changed the computation.'}</>}<small>Probability of {symbol(example.target)}: {percent(initial.final[example.target])} at initialization → {percent(trace.final[example.target])} now.</small></p></div>
      <ProbabilityBars trace={trace} target={example.target}/>
    </div>
    <SequenceComputationStory model={model} clean={clean} trace={trace} steps={stateRef.current.steps} running={running} active={active} route={route} mode={mode} target={example.target} onFreeze={freezeForProbe} onSelect={chooseRoute} onIntervene={intervene}/>
    <SequencePositionProbe model={model} tokens={example.tokens} steps={stateRef.current.steps} running={running} active={active} onFreeze={freezeForProbe}/>
    <SequencePathProbe model={model} tokens={example.tokens} target={example.target} steps={stateRef.current.steps} running={running} active={active} onFreeze={freezeForProbe}/>
    <p className="sq-status" role="status">{message}</p>
    <div className="sq-score-strip" aria-label={`Clean model evaluation at update ${measures.step}`}>
      <div><span>Training · 596 strings</span><strong>{percent(measures.train.accuracy)}</strong><small>final-query accuracy</small></div><div><span>Held-out · 124 strings</span><strong>{percent(measures.heldout.accuracy)}</strong><small>measured; never trained on</small></div><p>Clean model at update {measures.step}. All six symbols are familiar; the test withholds exact pair permutations. Reversed pair associations can appear in training.</p>
    </div>
    <details className="sq-depth"><summary>Open the mechanism<span>Inspect a real route. Remove it. See what the prediction loses.</span></summary><div>
      <div className="sq-section-heading"><h4>Choose a route through a pass</h4><p>Rows can read themselves and earlier rows. Future rows are masked. Attention is a mixing weight, not proof of importance.</p></div>
      <div className="sq-route-controls"><label>Pass<select aria-label="Inspected pass" value={route.layer} onChange={event => chooseRoute({ ...route, layer: Number(event.target.value) })}><option value={0}>1 · changes context</option><option value={1}>2 · reaches readout</option></select></label><label>Destination row<select aria-label="Inspected destination row" value={route.row} onChange={event => chooseRoute({ ...route, row: Number(event.target.value), source: Math.min(route.source, Number(event.target.value)) })}>{example.tokens.map((id, row) => <option value={row} key={row}>{row + 1} · {symbol(id)}{row === 4 ? ' (query)' : ''}</option>)}</select></label></div>
      <div className="sq-attention-grid" aria-label={`Pass ${route.layer + 1} causal attention matrix`}>{example.tokens.map((id, row) => example.tokens.map((sourceId, source) => source > row ? <div key={`${row}-${source}`} className="sq-masked" aria-label={`Row ${row + 1} cannot read future row ${source + 1}`}>—</div> : <button key={`${row}-${source}`} className={row === route.row && source === route.source ? 'is-selected' : ''} onClick={() => chooseRoute({ layer: route.layer, row, source })} aria-pressed={row === route.row && source === route.source} aria-label={`Pass ${route.layer + 1}, row ${row + 1} from row ${source + 1}, ${percent(trace.blocks[route.layer].attention[row * n + source])}`} style={{ '--sq-attention': trace.blocks[route.layer].attention[row * n + source] } as CSSProperties}><span>r{row + 1} ← {source + 1}</span><b>{percent(trace.blocks[route.layer].attention[row * n + source])}</b></button>))}</div>
      <p className="sq-selection">Pass {route.layer + 1} · destination r{route.row + 1} ({symbol(example.tokens[route.row])}) ← source r{route.source + 1} ({symbol(example.tokens[route.source])}). Clean score <b>{b.scores[route.row * n + route.source].toFixed(3)}</b>; clean attention <b>{percent(coefficient)}</b>.</p>
      <div className="sq-interventions"><button aria-pressed={mode === 'erase'} onClick={() => intervene('erase')}>Erase route</button><button aria-pressed={mode === 'block'} onClick={() => intervene('block')} disabled={route.row === 0}>Block route</button><button aria-pressed={mode === 'write'} onClick={() => intervene('write')}>Erase row write</button><button aria-pressed={mode === 'clean'} onClick={() => intervene('clean')}>Restore clean</button></div>
      <div className="sq-effect" aria-live="polite"><span>Probability of rule answer {symbol(example.target)}</span><strong>{percent(clean.final[example.target])}<i>→</i>{percent(trace.final[example.target])}</strong><p>{mode === 'clean' ? 'Choose a removal above. It changes inference only.' : route.layer === 1 && route.row !== 4 ? 'This is an earlier row in the last pass. No later pass carries its write to the final query, so this readout cannot change.' : mode === 'block' ? 'Blocking changes every surviving coefficient in this destination row.' : mode === 'erase' ? 'Erasing keeps the attention coefficients but removes one weighted value summand.' : 'The incoming residual survives; this destination’s entire attention write is removed.'}</p></div>
      <details className="sq-math"><summary>The twelve-number computation<span>Q, K, V, output projection and the residual write</span></summary><div><VectorRibbon label={`Q · destination r${route.row + 1}`} values={b.q.slice(route.row * d, (route.row + 1) * d)}/><VectorRibbon label={`K · source r${route.source + 1}`} values={b.k.slice(route.source * d, (route.source + 1) * d)}/><VectorRibbon label={`V · source r${route.source + 1}`} values={b.value.slice(route.source * d, (route.source + 1) * d)}/><VectorRibbon label="Selected weighted write · a × V × O" values={write}/><p>Q = xWQ, K = xWK, V = xWV. Score = Q·K / √12. Causal softmax gives a. Every shown coordinate is from the clean run; bar scale is local to each vector.</p><p>Each pass adds Σ(a × V) × O to its incoming residual. A pass-2 route has an exact additive effect on the destination’s <b>logits</b>. Pass 1 can change pass 2’s queries, keys and softmaxes. Neither write is an additive probability contribution.</p><p>All token, position, Q/K/V/O and readout matrices are trainable. There is no MLP, normalization, bias or fixed answer vector. Only the final query receives loss; earlier-row readouts are not trained predictions.</p></div></details>
      <div className="sq-patch"><span className="sq-eyebrow">A stronger probe · frozen weights</span><h4>Change the earlier partner. Then transplant its old context.</h4><p>This probe asks the <b>first key</b>, {symbol(payload[0])}. Only r2 changes, from {symbol(payload[1])} to {symbol(patchProbe.spare)}. The final two symbols stay the same. These changed strings may occur in training; this is a causal probe, not another held-out score.</p><div className="sq-patch-strip" aria-label="Original and changed probe strings"><div><span>Original</span><code>{patchProbe.originalExample.tokens.map(symbol).join(' ')}</code><strong>→ {symbol(patchProbe.original.prediction)}</strong></div><div><span>Changed</span><code>{patchProbe.changedTokens.map((id, row) => <b key={row} className={row === 1 ? 'is-changed' : ''}>{symbol(id)} </b>)}</code><strong>→ {symbol(patchProbe.changed.prediction)}</strong></div></div><div className="sq-patch-buttons"><button onClick={() => choosePatch('changed')} aria-pressed={patch === 'changed'}>Changed run</button><button onClick={() => choosePatch('matching')} aria-pressed={patch === 'matching'}>Patch old r2</button><button onClick={() => choosePatch('control')} aria-pressed={patch === 'control'}>Patch other r4</button></div><div className="sq-patch-result" aria-live="polite"><span>{patch === 'changed' ? 'Changed run, without a patch' : `Changed run + original pass-1 row ${patch === 'matching' ? '2' : '4'}`}</span><strong>Predicts {symbol(patchProbe.patched.prediction)}<small>Old partner {symbol(payload[1])}: {percent(patchProbe.patched.final[payload[1]])} · new partner {symbol(patchProbe.spare)}: {percent(patchProbe.patched.final[patchProbe.spare])}</small></strong></div><p>The patch replaces all 12 numbers in one original post-pass-1 residual row, then reruns pass 2 and readout. It transports symbol and context together; it does not isolate a single feature. The other row is a control.</p></div>
    </div></details>
    <details className="sq-boundary"><summary>Where the trick breaks<span>Fixed places are easier than general sequence lookup.</span></summary><div><div className="sq-gap-result"><span>Insert a spare symbol between the pairs</span><code>A B <b>•</b> C D A → B</code><strong>{percent(measures.gap.accuracy)}<small>124 untrained gap strings · update {measures.step}</small></strong></div><p>The fixed layout can reach perfect held-out accuracy while this shifted layout still fails. Training never includes a gap. It also never updates the absolute-position row used by the sixth symbol. Layout change and a never-trained position both affect this challenge.</p><p>This is a small, fixed-layout two-pair task, not an arbitrary-distance lookup model or a language model. Success here does not establish a general “induction head.”</p><p>596 training strings and 124 exact held-out permutations; both query variants stay in the same split. Some reversed pair associations cross splits. Cross entropy is computed only at the final query. Adam uses 24 sampled training examples per update, rate .01, global gradient clipping at 1. Maximum 20 updates per chunk, 1,600 per reset. Nothing is saved or sent.</p><p>Research inspiration: <a href="https://arxiv.org/abs/2209.11895" target="_blank" rel="noreferrer">In-context Learning and Induction Heads (2022)</a>. This original toy and its split do not reproduce the paper’s experiments.</p></div></details>
  </section>;
}
export default SequenceLab;
