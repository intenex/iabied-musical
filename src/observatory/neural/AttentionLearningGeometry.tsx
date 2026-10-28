import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { ATTENTION_COLORS, ATTENTION_LEARNING_RATE, ATTENTION_TRAINING_EXAMPLES, MAX_ATTENTION_UPDATES, learnedAttentionForward, type LearnedAttentionModel, type RetrievalExample } from './learned-attention-model.ts';
import { attentionKeyProjection, attentionLearningExtent, type AttentionLearningBatch, type AttentionLearningFrame } from './attention-learning-geometry-model.ts';
import './attention-learning-geometry.css';

const colors = ['#eda18e', '#b5c8eb', '#c2bdb0', '#e3bf75'];
const number = (value: number, places = 3) => value.toFixed(places).replace('-', '−');
const vector = (values: number[]) => `[${values.map(value => number(value)).join(', ')}]`;
const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
const millisecondsPerFrame = 220;

/** A replay of recorded model states. Playback cannot train or mutate the live model. */
export function AttentionLearningGeometry({ batch, current, updates, scene, showingInitial, onUpdate }: {
  batch?: AttentionLearningBatch; current: LearnedAttentionModel; updates: number; scene: RetrievalExample; showingInitial: boolean; onUpdate: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const drawings = useRef<HTMLDivElement>(null);
  const uid = useId();
  const [selected, setSelected] = useState(() => scene.tokens.findIndex(token => token.key === scene.query));
  const [index, setIndex] = useState(batch ? batch.frames.length - 1 : 0);
  const [playing, setPlaying] = useState(false);
  const [drawingVisible, setDrawingVisible] = useState(false);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const frames = batch?.frames ?? [{ update: updates, model: current }];
  const frame = frames[Math.min(index, frames.length - 1)];
  const first = frames[0];
  const extent = attentionLearningExtent(frames, scene.query, scene.tokens.map(token => token.key));
  const before = learnedAttentionForward(first.model, scene), after = learnedAttentionForward(frame.model, scene);
  const key = scene.tokens[selected].key, color = colors[key], name = ATTENTION_COLORS[key];
  const from = attentionKeyProjection(before.query, before.keys[selected]), to = attentionKeyProjection(after.query, after.keys[selected]);
  const isLatest = frame.update === updates;

  useEffect(() => { setPlaying(false); setIndex(batch ? batch.frames.length - 1 : 0); }, [batch, current, scene]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      setIndex(previous => Math.min(previous + 1, frames.length - 1));
      if (index >= frames.length - 2) setPlaying(false);
    }, millisecondsPerFrame);
    return () => window.clearTimeout(timer);
  }, [playing, index, frames.length]);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const pause = () => setPlaying(false);
    const sync = () => { setReduced(preference.matches); if (preference.matches) pause(); };
    const hidden = () => { if (document.hidden) pause(); };
    const details = root.current?.closest('details');
    const closed = () => { if (!details?.open) pause(); };
    const observer = new IntersectionObserver(([entry]) => { setDrawingVisible(entry.isIntersecting); if (!entry.isIntersecting) pause(); });
    if (drawings.current) observer.observe(drawings.current);
    details?.addEventListener('toggle', closed);
    document.addEventListener('visibilitychange', hidden);
    preference.addEventListener('change', sync);
    return () => { observer.disconnect(); details?.removeEventListener('toggle', closed); document.removeEventListener('visibilitychange', hidden); preference.removeEventListener('change', sync); };
  }, []);
  function choose(next: number) { setPlaying(false); setIndex(next); }

  return <section ref={root} className="alg-lab" aria-labelledby={`${uid}-title`} style={{ '--alg-color': color } as CSSProperties} data-recorded-from={batch?.from ?? updates} data-recorded-to={batch?.to ?? updates} data-frame-update={frame.update} data-playing={playing} data-drawing-visible={drawingVisible} data-reduced={reduced}>
    <div className="alg-heading"><span>WHAT LEARNING MOVED</span><h4 id={`${uid}-title`}>The route starts with learned arrows.</h4><p>Training moves the question and key arrows. Watch one recorded batch, then inspect a different source. Asking and inspecting keep the learned numbers fixed.</p></div>
    <fieldset className="alg-sources"><legend>Inspect a key <span>· question stays {ATTENTION_COLORS[scene.query]}</span></legend><div>{scene.tokens.map((token, slot) => <button key={token.key} aria-pressed={selected === slot} onClick={() => { setPlaying(false); setSelected(slot); }} style={{ '--alg-source': colors[token.key] } as CSSProperties}>{ATTENTION_COLORS[token.key]}{token.key === scene.query && <small>requested</small>}</button>)}</div></fieldset>
    <div className="alg-record-label"><strong>{batch ? `Recorded updates ${batch.from} → ${batch.to}` : 'No training update yet'}</strong><span>{showingInitial ? 'The main scene above shows initial weights.' : `Live model above: update ${updates}.`}</span></div>
    <div ref={drawings} className={`alg-plots ${batch ? '' : 'alg-single'}`}>
      {batch && <Geometry frame={first} query={before.query} keyVector={before.keys[selected]} projection={from.point} extent={extent} color={color} name={name} label="Batch start" uid={`${uid}-start`} />}
      <Geometry frame={frame} query={after.query} keyVector={after.keys[selected]} projection={to.point} extent={extent} color={color} name={name} label={batch ? 'Recorded frame' : 'Initial weights'} uid={`${uid}-frame`} />
    </div>
    <div className="alg-legend"><span><i className="alg-query"/>question</span><span><i/>selected key</span><span>◇ key’s projection onto question</span></div>
    <p className="alg-scale">Equal x/y scale ±{number(extent, 1)} across this entire recording. The dotted line meets the question’s line at a right angle.</p>
    {batch && <div className="alg-playback">
      <label htmlFor={`${uid}-frame-input`}>Recorded update <output>{frame.update} / {batch.to}</output></label>
      <input id={`${uid}-frame-input`} aria-label="Recorded attention update" aria-valuetext={`Update ${frame.update}, recording from ${batch.from} to ${batch.to}`} type="range" min="0" max={frames.length - 1} step="1" value={Math.min(index, frames.length - 1)} onChange={event => choose(Number(event.target.value))}/>
      <div>{!reduced ? <button aria-pressed={playing} disabled={!drawingVisible} onClick={() => { if (playing) setPlaying(false); else if (drawingVisible && !document.hidden && root.current?.closest('details')?.open) { if (index === frames.length - 1) setIndex(0); setPlaying(true); } }}>{playing ? 'Pause recording' : 'Replay recorded updates'}</button> : <span>Reduced motion · use the slider or steps</span>}<button onClick={() => choose(index >= frames.length - 1 ? 0 : index + 1)}>{index >= frames.length - 1 ? 'Back to batch start' : 'Next recorded update'}</button></div>
      <p role="status">{playing ? 'Replaying saved weights. No training is running.' : isLatest ? `Showing the live model’s latest weights, update ${frame.update}.` : `Showing historical weights from update ${frame.update}; the live model stays at ${updates}.`}</p>
    </div>}
    <div className="alg-readout" aria-label={`${name} route before and at the selected recorded update`}>
      <div className="alg-readout-head"><span>{name} route</span><span>{batch ? `start · ${first.update}` : 'initial'}</span><span>{batch ? `frame · ${frame.update}` : 'now'}</span></div>
      <div><span>Question length</span><output>{number(Math.hypot(...before.query))}</output><output>{number(Math.hypot(...after.query))}</output></div>
      <div><span>Key along question <small>signed projection length</small></span><output>{number(from.length)}</output><output>{number(to.length)}</output></div>
      <div className="alg-score"><span>Score <small>length × projection / √2</small></span><output data-start-score={before.scores[selected]}>{number(before.scores[selected])}</output><output data-frame-score={after.scores[selected]}>{number(after.scores[selected])}</output></div>
      <div className="alg-share"><span>Attention share <small>softmax of all 3 scores</small></span><output data-start-share={before.weights[selected]}>{percent(before.weights[selected])}</output><output data-frame-share={after.weights[selected]}>{percent(after.weights[selected])}</output></div>
    </div>
    <p className="alg-observation">{batch ? `${name === ATTENTION_COLORS[scene.query] ? 'This key matches the question.' : 'This key is a competing source.'} From the batch start to this frame, its score changed by ${number(after.scores[selected] - before.scores[selected], 4)} and its share by ${number((after.weights[selected] - before.weights[selected]) * 100, 3)} percentage points. A share depends on all three scores, not this arrow alone.` : `Take a real update to record how the arrows change. The current question is only a probe: the update learns from all ${ATTENTION_TRAINING_EXAMPLES.length} training examples.`}</p>
    <button className="alg-real-update" disabled={updates >= MAX_ATTENTION_UPDATES} onClick={() => { setPlaying(false); onUpdate(); }}>Take one real training update <span aria-hidden="true">↗</span></button>
    <p className="alg-record-note">A new training action replaces this recording. Reset clears it. Playback and its slider use actual saved weights; no in-between weights are invented. Routes here are clean, with no route blocked.</p>
    <details className="alg-exact"><summary>Inspect the arrows and the update rule</summary><div><p>Question {vector(before.query)} → {vector(after.query)}<br/>{name} key {vector(before.keys[selected])} → {vector(after.keys[selected])}</p><p>One update: parameter ← parameter − {ATTENTION_LEARNING_RATE} × gradient. The gradient averages only training examples. This recording contains {frames.length - 1} actual updates; the slider selects complete updates.</p><p>For this frame: {number(Math.hypot(...after.query), 6)} × ({number(to.length, 6)}) / √2 = {number(after.scores[selected], 6)}. Rounded display; full precision calculates the routes.</p><p>Direction and length both matter. The projection shows the part of the key along the question. Coordinate axes are a shared numerical basis; neither axis means a human concept.</p></div></details>
  </section>;
}

function Geometry({ frame, query, keyVector, projection, extent, color, name, label, uid }: { frame: AttentionLearningFrame; query: number[]; keyVector: number[]; projection: number[]; extent: number; color: string; name: string; label: string; uid: string }) {
  const point = (v: number[]) => [150 + v[0] / extent * 118, 145 - v[1] / extent * 118];
  const q = point(query), key = point(keyVector), foot = point(projection);
  const qLength = Math.hypot(...query);
  const line = qLength ? [query.map(v => v / qLength * extent), query.map(v => -v / qLength * extent)].map(point) : undefined;
  return <figure><figcaption><span>{label}</span><strong>update {frame.update}</strong></figcaption><svg viewBox="0 0 300 285" role="img" aria-label={`${label}, actual update ${frame.update}. Question ${vector(query)}, ${name} key ${vector(keyVector)}. Key projection ${vector(projection)}. Both coordinate axes range from minus ${extent} to plus ${extent}.`} data-geometry-update={frame.update} data-query={JSON.stringify(query)} data-key={JSON.stringify(keyVector)} data-projection={JSON.stringify(projection)} data-extent={extent}>
    <defs><marker id={`${uid}-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L8 4L0 8Z" fill="context-stroke"/></marker><clipPath id={`${uid}-clip`}><rect x="24" y="20" width="252" height="250"/></clipPath></defs>
    <path className="alg-axis" d="M24 145H276M150 20V270" stroke="#4a5468"/><text x="161" y="180">0</text><text x="272" y="180" textAnchor="end">x</text><text x="161" y="44">y</text>
    <g clipPath={`url(#${uid}-clip)`}>{line && <path className="alg-query-direction" d={`M${line[0].join(' ')}L${line[1].join(' ')}`} stroke="#f1eee0" strokeOpacity=".22"/>}<path className="alg-projection-guide" d={`M${key.join(' ')}L${foot.join(' ')}`} stroke={color} strokeWidth="1.5" strokeDasharray="3 4"/><path className="alg-projection-length" d={`M150 145L${foot.join(' ')}`} stroke={color} strokeWidth="7" strokeOpacity=".32"/><path className="alg-key-vector" d={`M150 145L${key.join(' ')}`} stroke={color} strokeWidth="2.7" markerEnd={`url(#${uid}-arrow)`}/><path className="alg-query-vector" d={`M150 145L${q.join(' ')}`} stroke="#f1eee0" strokeWidth="2" strokeDasharray="5 4" markerEnd={`url(#${uid}-arrow)`}/><path className="alg-projection-dot" d={`M${foot[0]} ${foot[1] - 4}l4 4-4 4-4-4Z`} fill={color} stroke="#11161f" strokeWidth="1"/><circle className="alg-query-tip" cx={q[0]} cy={q[1]} r="5" fill="#11161f" stroke="#f1eee0" strokeWidth="2"/><circle className="alg-key-tip" cx={key[0]} cy={key[1]} r="3" fill={color}/></g>
  </svg></figure>;
}
