import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { ATTENTION_COLORS, ATTENTION_HELD_OUT_EXAMPLES, ATTENTION_LEARNING_RATE, ATTENTION_SHAPES, ATTENTION_TRAINING_EXAMPLES, createAttentionTraining, createLearnedAttentionModel, learnedAttentionForward, learnedAttentionMetrics, MAX_ATTENTION_UPDATES, trainAttentionUpdates, type AttentionTraining, type RetrievalExample } from './learned-attention-model.ts';
import { AttentionRouteWalkthrough } from './AttentionRouteWalkthrough.tsx';
import './learned-attention.css';

const colors = ['#eda18e', '#8ed8cb', '#c4b1ef', '#e3bf75'];
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const fixed = (value: number) => value.toFixed(3);
const copy = (example: RetrievalExample): RetrievalExample => ({ ...example, tokens: example.tokens.map(token => ({ ...token })) as RetrievalExample['tokens'] });
const testScenes = [1, 25, 61, 100].map(index => ATTENTION_HELD_OUT_EXAMPLES[index]);
type Trace = ReturnType<typeof learnedAttentionForward>;

/** One trained retrieval head. All state is mounted-session memory; no provider, jobs or store. */
export function LearnedAttentionDemo() {
  const uid = useId().replace(/:/g, '');
  const toolbar = useRef<HTMLDivElement>(null);
  const revealFrame = useRef<number | undefined>(undefined);
  const [training, setTraining] = useState(createAttentionTraining);
  const [playing, setPlaying] = useState(false);
  const [scene, setScene] = useState(() => copy(testScenes[0]));
  const [sceneIndex, setSceneIndex] = useState(0);
  const [view, setView] = useState<'current' | 'before'>('current');
  const [blocked, setBlocked] = useState<number>();
  const [message, setMessage] = useState('The untrained head spreads its attention. Train it, then change the question.');
  const initial = createLearnedAttentionModel();
  const model = view === 'before' ? initial : training.model;
  const clean = learnedAttentionForward(model, scene);
  const trace = learnedAttentionForward(model, scene, { blockedSlot: blocked });
  const before = learnedAttentionForward(initial, scene);
  const current = learnedAttentionForward(training.model, scene);
  const metrics = learnedAttentionMetrics(training.model, ATTENTION_HELD_OUT_EXAMPLES);
  const latest = training.history.at(-1)!;
  const targetName = ATTENTION_SHAPES[trace.target];
  const competitor = (trace.targetSlot + 1) % 3;
  const stopped = training.updates >= MAX_ATTENTION_UPDATES;

  useEffect(() => {
    if (!playing || stopped) return;
    const timer = window.setInterval(() => setTraining(state => trainAttentionUpdates(state, 4)), 90);
    return () => window.clearInterval(timer);
  }, [playing, stopped]);
  useEffect(() => {
    const pause = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, []);
  useEffect(() => () => { if (revealFrame.current !== undefined) window.cancelAnimationFrame(revealFrame.current); }, []);
  const revealResult = () => {
    if (revealFrame.current !== undefined) window.cancelAnimationFrame(revealFrame.current);
    revealFrame.current = window.requestAnimationFrame(() => {
      revealFrame.current = undefined;
      toolbar.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  };
  const train = () => {
    setPlaying(false); setView('current'); setBlocked(undefined);
    setTraining(state => trainAttentionUpdates(state, 40));
    setMessage('Only training examples changed the query and key vectors. Try asking for another color.');
    revealResult();
  };
  const toggleTraining = () => {
    setView('current'); setBlocked(undefined); setPlaying(!playing);
    setMessage(playing ? 'Training paused. Query and key vectors stay fixed until you train again.' : 'Each update uses only training examples to adjust query and key vectors.');
    if (!playing) revealResult();
  };
  const selectView = (next: 'current' | 'before') => {
    setPlaying(false); setView(next); setBlocked(undefined);
    setMessage(next === 'before' ? 'Showing the initial seeded weights with clean routes. No update was taken.' : `Showing weights from update ${training.updates} with clean routes. No update was taken.`);
  };
  const ask = (query: number) => {
    setPlaying(false); setBlocked(undefined); setScene({ ...scene, query });
    setMessage(`New question: copy the shape tagged ${ATTENTION_COLORS[query]}. The learned weights did not change.`);
  };
  const swap = () => {
    setPlaying(false); setBlocked(undefined);
    const next = copy(scene), a = trace.targetSlot, b = competitor;
    [next.tokens[a].value, next.tokens[b].value] = [next.tokens[b].value, next.tokens[a].value];
    const nextTrace = learnedAttentionForward(model, next);
    setScene(next);
    setMessage(blocked === undefined
      ? `After swapping values: predicts ${ATTENTION_SHAPES[nextTrace.prediction]} (previously ${ATTENTION_SHAPES[trace.prediction]}). The route weights stayed exactly the same.`
      : `Clean routes restored and values swapped. Predicts ${ATTENTION_SHAPES[nextTrace.prediction]} (previously visible: ${ATTENTION_SHAPES[trace.prediction]}). The learned query/key vectors did not change.`);
  };
  const intervene = (slot?: number) => {
    setPlaying(false); setBlocked(slot);
    setMessage(slot === undefined ? 'Clean routes restored. No learned weights changed.' : `Removed the ${ATTENTION_COLORS[scene.tokens[slot].key]} route before normalization. The surviving routes now sum to one.`);
  };

  return <section className="la-demo" aria-label="Learned attention retrieval lab">
    <div className="la-intro"><h3>Ask for a color. Copy its shape.</h3><p>Train, then change the question.</p></div>
    <div className="la-toolbar" ref={toolbar}><button className="la-primary" onClick={train} disabled={stopped}>Train 40 updates <span aria-hidden="true">↗</span></button><button onClick={toggleTraining} disabled={stopped}>{stopped ? 'Training complete' : playing ? 'Pause training' : 'Keep training'}</button><button onClick={() => { setPlaying(false); setTraining(createAttentionTraining()); setView('current'); setBlocked(undefined); setScene(copy(testScenes[0])); setSceneIndex(0); setMessage('Reset to the same untrained seed and first question.'); }}>Reset</button><output className="la-update-count" aria-label="Training updates">{training.updates} / {MAX_ATTENTION_UPDATES} updates</output></div>
    <div className="la-scene">
      <div className="la-question"><span>Question</span><strong>Which shape is tagged <b style={{ color: colors[scene.query] }}>{ATTENTION_COLORS[scene.query]}</b>?</strong><p>Choose a source below to ask for its color.</p></div>
      <div className="la-source-row" role="group" aria-label="Change the query color">{scene.tokens.map((token, slot) => <button key={token.key} className={`${scene.query === token.key ? 'is-asked' : ''} ${blocked === slot ? 'is-blocked' : ''}`} style={{ '--la-color': colors[token.key] } as CSSProperties} aria-pressed={scene.query === token.key} aria-label={`Ask for ${ATTENTION_COLORS[token.key]}, carrying ${ATTENTION_SHAPES[token.value]}`} onClick={() => ask(token.key)}><span className="la-source-key"><i />{ATTENTION_COLORS[token.key]}</span><Shape value={token.value} /><strong>{ATTENTION_SHAPES[token.value]}</strong><span className="la-route-score">score <b>{blocked === slot ? '−∞' : fixed(trace.scores[slot])}</b></span><span className="la-route-weight">{blocked === slot ? 'blocked' : pct(trace.weights[slot])}</span></button>)}</div>
      <div className="la-route-legend"><span>Scored keys → normalized routes</span><span>Thicker = more weight</span></div>
      <div className="la-route-stage"><svg className="la-routing" viewBox="0 0 600 145" preserveAspectRatio="none" role="img" aria-label={`Attention routes: ${scene.tokens.map((token, slot) => `${ATTENTION_COLORS[token.key]} ${pct(trace.weights[slot])}`).join(', ')}. ${blocked === undefined ? 'All routes active.' : `${ATTENTION_COLORS[scene.tokens[blocked].key]} route blocked.`}`}>
        {scene.tokens.map((token, slot) => <g key={slot}><path d={`M${100 + slot * 200} 0 C${100 + slot * 200} 70 300 50 300 121`} stroke={colors[token.key]} strokeWidth={blocked === slot ? 2 : 2 + trace.weights[slot] * 27} strokeDasharray={blocked === slot ? '5 7' : undefined} opacity={blocked === slot ? .25 : .4 + trace.weights[slot] * .6} fill="none" /><circle cx={100 + slot * 200} cy="5" r="4" fill={colors[token.key]} /></g>)}
      </svg><span className="la-mix-node" aria-hidden="true">+</span></div>
      <div className="la-mix-label"><span>Mix the shape values</span><small>Each source writes its route weight into its shape.</small></div>
      <div className="la-output-row" aria-label="Actual output distribution">{ATTENTION_SHAPES.map((name, value) => <div key={name} className={trace.prediction === value ? 'is-predicted' : ''}><Shape value={value} /><span>{name}</span><div className="la-probability-track"><i style={{ width: `${trace.probabilities[value] * 100}%` }} /></div><output>{pct(trace.probabilities[value])}</output><small>{trace.prediction === value ? 'prediction' : '\u00a0'}</small></div>)}</div>
      <div className="la-scene-result" role="status"><strong>{view === 'before' ? 'Before training' : `After ${training.updates} updates`}{blocked !== undefined && ' · route removed'}</strong><p>Predicts <b>{ATTENTION_SHAPES[trace.prediction]}</b>. The requested shape is <b>{targetName}</b>.</p><p className="la-change-message">{message}</p></div>
    </div>
    <div className="la-manipulations"><button onClick={swap}>Swap two shapes <span aria-hidden="true">⇄</span></button><button onClick={() => { setPlaying(false); setBlocked(undefined); const next = (sceneIndex + 1) % testScenes.length; setSceneIndex(next); setScene(copy(testScenes[next])); setMessage('Another measured-only binding: familiar colors and shapes, in a withheld arrangement. No update was taken.'); }}>Another test scene <span aria-hidden="true">→</span></button></div>
    <AttentionRouteWalkthrough trace={trace} scene={scene} blocked={blocked} updates={view === 'before' ? 0 : training.updates} onAsk={ask} onSwap={swap} />
    <div className="la-comparison"><div><span>On this question · probability of {targetName}</span><div className="la-before-after"><button aria-pressed={view === 'before'} onClick={() => selectView('before')}><span>Before training</span><strong>{pct(before.probabilities[before.target])}</strong></button><button aria-pressed={view === 'current'} onClick={() => selectView('current')}><span>Current weights</span><strong>{pct(current.probabilities[current.target])}</strong></button></div></div><p>Switch the whole scene between the same initial seed and current weights. Changing a question or a shape takes no training step.</p></div>
    <details className="la-details la-interventions"><summary>Does the route carry the answer? <span>Remove a route and compare +</span></summary><div><p>A wide route is a mixing weight. Test its effect on the answer with the same weights, same question and same sources.</p><div className="la-intervention-buttons"><button aria-pressed={blocked === undefined} onClick={() => intervene()}>Clean routes</button><button aria-pressed={blocked === trace.targetSlot} onClick={() => intervene(trace.targetSlot)}>Block requested route</button><button aria-pressed={blocked === competitor} onClick={() => intervene(competitor)}>Block another route</button></div><div className="la-effect" role="status"><span>Probability of the requested {targetName}</span><strong>{pct(clean.probabilities[clean.target])} → {pct(trace.probabilities[trace.target])}</strong><span>{((trace.probabilities[trace.target] - clean.probabilities[clean.target]) * 100).toFixed(1)} percentage points</span></div><p>Blocking sets one score to −∞ before softmax and renormalizes the survivors; it does not retrain. Here every source carries a unique shape, so removing the requested route removes its only path to the output. The other route is a control, but its removal can still change probabilities through normalization.</p><p className="la-boundary">This is a causal result inside this constructed head. Larger models can have repeated values, redundant paths and later computation. A route picture alone does not establish their explanation or safety.</p></div></details>
    <details className="la-details"><summary>Open the learned mechanism <span>Vectors, gradients and measured bindings +</span></summary><div className="la-mechanism"><div><h4>The geometry that changed</h4><p>The question and each color key look up a learned two-number vector. The route walkthrough above works through their arithmetic. This view puts all vectors on one scale; directions and lengths both affect the score.</p><KeyGeometry trace={clean} scene={scene} uid={uid} /><div className="la-vector-numbers"><p>Query [{clean.query.map(fixed).join(', ')}]</p>{scene.tokens.map((token, slot) => <p key={token.key}>{ATTENTION_COLORS[token.key]} key [{clean.keys[slot].map(fixed).join(', ')}]</p>)}</div><p className="la-equation">Training loss = mean(−log p(requested shape))</p><p>Only the four query rows and four key rows are learned: 16 numbers. Values are supplied one-hot shape vectors; copying and permutation behavior are built into this architecture. There is no learned value or output projection, MLP, residual stream, normalization layer, position encoding or language generation.</p><p>Each update averages analytic cross-entropy gradients over all {ATTENTION_TRAINING_EXAMPLES.length} training examples, then subtracts {ATTENTION_LEARNING_RATE} × gradient. The two withheld shape permutations never contribute to updates.</p></div><div><h4>Training and measurement</h4><div className="la-metrics"><div><span>Training loss · {ATTENTION_TRAINING_EXAMPLES.length} examples</span><strong>{fixed(latest.training)}</strong></div><div><span>Measured-only loss · {ATTENTION_HELD_OUT_EXAMPLES.length} examples</span><strong>{fixed(latest.heldOut)}</strong></div><div><span>Measured-only correct</span><strong>{pct(metrics.accuracy)}</strong></div></div><p>All 24 ordered selections of three out of four colors appear. Four of six shape permutations train; the last two are measured only. Every question names a present color and every source has a different shape.</p><p>The measurement tests new bindings of familiar symbols. Because this head routes by color and directly copies fixed values, train and held-out losses are equal up to rounding. This is a property of the task and architecture, not evidence of broad generalization.</p><LossHistory training={training} /><h4>Competing questions · current weights</h4><div className="la-competing">{scene.tokens.map(token => { const candidate = { ...scene, query: token.key }; const result = learnedAttentionForward(training.model, candidate); return <button key={token.key} onClick={() => { setView('current'); ask(token.key); }}><span>Ask {ATTENTION_COLORS[token.key]}</span><strong>{ATTENTION_SHAPES[result.prediction]}</strong><small>{pct(result.probabilities[result.target])} on requested shape</small></button>; })}</div></div></div></details>
    <details className="la-details la-sources"><summary>Sources and limits <span>What this head demonstrates +</span></summary><div><p>A trained single query-to-memory attention head retrieves synthetic shapes. It is not a full transformer, self-attention over a text sequence, a pretrained language model, or a test of language understanding. The authored keys, values and objective deliberately make the task small and legible.</p><a href="https://arxiv.org/html/1706.03762v7#S3.SS2" target="_blank" rel="noreferrer">Vaswani et al. · Attention Is All You Need (2017), §3.2 ↗</a><p>Primary source for scaled dot-product attention and learned query/key projections. Our lookup rows are projections of one-hot color identities. Fixed values, a direct output mixture and this retrieval dataset are teaching choices, not a reproduction of the paper’s transformer.</p><a href="https://aclanthology.org/N19-1357/" target="_blank" rel="noreferrer">Jain &amp; Wallace · Attention is not Explanation (2019) ↗</a><p>Experiments showing limits of reading attention weights as explanations in their studied NLP models. Our known toy intervention is narrower: it measures an output change from an explicitly removed route.</p></div></details>
    <p className="la-local-note">Local, synthetic and bounded · {MAX_ATTENTION_UPDATES} updates per reset · paused when this tab is hidden · clears on reload · no AI service or saved session.</p>
  </section>;
}

function Shape({ value }: { value: number }) {
  return <svg className="la-shape" viewBox="0 0 40 40" aria-hidden="true">{value === 0 ? <circle cx="20" cy="20" r="13" /> : value === 1 ? <path d="M20 5L36 33H4Z" /> : <rect x="7" y="7" width="26" height="26" rx="2" />}</svg>;
}
function KeyGeometry({ trace, scene, uid }: { trace: Trace; scene: RetrievalExample; uid: string }) {
  const maximum = Math.max(1, ...[trace.query, ...trace.keys].flat().map(Math.abs)) * 1.22;
  const point = (vector: number[]) => [160 + vector[0] / maximum * 122, 145 - vector[1] / maximum * 122];
  const q = point(trace.query);
  return <svg className="la-geometry" viewBox="0 0 320 300" role="img" aria-label={`Learned query/key geometry for ${ATTENTION_COLORS[scene.query]}, shown on a common scale from minus ${fixed(maximum)} to ${fixed(maximum)}.`}><defs><marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="context-stroke" /></marker></defs><circle cx="160" cy="145" r="100" fill="none" stroke="#29434b" /><path d="M25 145H295M160 18V272" stroke="#526a72" />{trace.keys.map((key, slot) => { const p = point(key); return <g key={slot}><path d={`M160 145L${p[0]} ${p[1]}`} stroke={colors[scene.tokens[slot].key]} strokeWidth="3" markerEnd={`url(#${uid}-arrow)`} /><circle cx={p[0]} cy={p[1]} r="5" fill={colors[scene.tokens[slot].key]} /><text x={p[0]} y={p[1] + (p[1] < 145 ? -12 : 20)} textAnchor="middle" fill={colors[scene.tokens[slot].key]}>{ATTENTION_COLORS[scene.tokens[slot].key]}</text></g>; })}<path d={`M160 145L${q[0]} ${q[1]}`} stroke="#f4f1e5" strokeWidth="2" strokeDasharray="5 3" markerEnd={`url(#${uid}-arrow)`} /><circle cx={q[0]} cy={q[1]} r="7" fill="none" stroke="#f4f1e5" strokeWidth="2" /><text x="160" y="294" textAnchor="middle">dashed white = query · common scale ±{maximum.toFixed(1)}</text></svg>;
}
function LossHistory({ training }: { training: AttentionTraining }) {
  const maximum = Math.max(1, ...training.history.map(point => point.training));
  const path = training.history.map((point, index) => `${index ? 'L' : 'M'}${34 + point.step / MAX_ATTENTION_UPDATES * 300},${135 - point.training / maximum * 110}`).join(' ');
  return <figure className="la-loss"><figcaption>Measured training loss · lower is better</figcaption><svg viewBox="0 0 360 170" role="img" aria-label={`Training loss from ${fixed(training.history[0].training)} to ${fixed(training.history.at(-1)!.training)} over ${training.updates} updates.`}><path d="M34 15V135H334" fill="none" stroke="#526a72" /><path d={path} fill="none" stroke="#8ed8cb" strokeWidth="3" /><text x="34" y="160">0 updates</text><text x="334" y="160" textAnchor="end">{MAX_ATTENTION_UPDATES}</text><text x="29" y="27" textAnchor="end">{maximum.toFixed(1)}</text></svg></figure>;
}
