import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { transformerWordPath, wordPathPoint } from './transformer-word-path-model.ts';
import './transformer-word-path.css';

type Path = ReturnType<typeof transformerWordPath>;
type Props = {
  path: Path; stage: number; progress: number; playing: boolean; reduced: boolean;
  query: string; gain: number; mlp: number; residual: boolean; source: number;
  onPlay: () => void; onStep: (stage: number) => void; onQuery: (query: string) => void;
  onAttention: () => void; onMlp: () => void; onResidual: () => void; onSource: (source: number) => void;
};

const LESSON = [
  { title: 'Words enter. “door” gets a starting state.', detail: 'This fixed toy looks up assigned numbers. The amber route carries “door” straight past the attention mixer.' },
  { title: 'Attention makes a little copy from every word.', detail: 'The query changes the shares. Wider routes copy more. All six weighted values meet in one mixture.' },
  { title: 'Add the mixture. Keep what was already there.', detail: 'The cyan contribution joins the amber one. Follow the colored segments: the new state includes both additions.' },
  { title: 'Read that state to make one more contribution.', detail: 'The MLP takes weighted sums, keeps their positive parts, then combines them into a new write. It uses fixed weights here.' },
  { title: 'Add again. The earlier contributions stay.', detail: 'The violet write extends the same running state. It does not replace the earlier additions.' },
  { title: 'One final state. Four possible labels.', detail: 'Fixed output weights give each label a score. Softmax turns the four scores into the probabilities below.' },
];
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const n = (value: number) => (Math.abs(value) < .0005 ? 0 : value).toFixed(3).replace('-', '−');
const vector = (values: number[]) => `[${values.map(n).join(', ')}]`;
const curve = (from: number[], bend: number[], to: number[]) => `M${from.join(' ')} Q${bend.join(' ')} ${to.join(' ')}`;

/** The words, copied values, bypass and additions are one visible material route. */
export function TransformerWordPath(props: Props) {
  const { path, stage, progress, playing, reduced, query, gain, mlp, residual, source } = props;
  const root = useRef<HTMLDivElement>(null), [narrow, setNarrow] = useState(false);
  const id = useId().replaceAll(':', ''), [showNumbers, setShowNumbers] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < 620));
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  const w = narrow ? 350 : 900, h = narrow ? 555 : 415;
  const sourceXs = narrow ? [30, 88, 146, 204, 262, 320] : [72, 218, 364, 510, 656, 802];
  const sourceY = narrow ? 42 : 40;
  const mix = narrow ? { x: 36, y: 154, w: 168, h: 73 } : { x: 175, y: 161, w: 200, h: 78 };
  const state = narrow ? { x: 30, y: 276, w: 290, h: 150 } : { x: 534, y: 160, w: 316, h: 163 };
  const mlpBox = narrow ? { x: 30, y: 458, w: 166, h: 68 } : { x: 238, y: 324, w: 198, h: 72 };
  const gather = [mix.x + mix.w / 2, mix.y];
  const doorRoute = { from: [sourceXs[5], sourceY + 23], bend: narrow ? [346, 195] : [890, 128], to: [state.x + state.w - 18, state.y + 24] };
  const contextRoute = { from: [mix.x + mix.w, mix.y + mix.h / 2], bend: narrow ? [256, 228] : [457, 200], to: [state.x + 18, state.y + 39] };
  const readRoute = { from: [state.x + 35, state.y + state.h], bend: narrow ? [8, 451] : [548, 373], to: [mlpBox.x + mlpBox.w, mlpBox.y + 20] };
  const writeRoute = { from: [mlpBox.x + mlpBox.w, mlpBox.y + 49], bend: narrow ? [283, 530] : [486, 413], to: [state.x + state.w - 38, state.y + state.h] };
  const outputRoute = { from: [state.x + state.w - 16, state.y + state.h - 20], bend: narrow ? [337, 494] : [868, 365], to: narrow ? [273, 547] : [700, 403] };
  const plot = { x: state.x + 32, y: state.y + 40, w: state.w - 64, h: state.h - 76 };
  // Fixed axis scales cover every allowed control setting. Removing an addend
  // therefore never enlarges the remaining addends through an automatic zoom.
  const at = (point: number[]) => [plot.x + (point[0] + .5) / 4.6 * plot.w, plot.y + (3.5 - point[1]) / 4.5 * plot.h];
  const origin = at([0, 0]), end = at(path.trace.final);
  const currentEnd = at(stage < 2 ? path.contributions[0].to : stage < 4 ? path.trace.mixed : path.trace.final);
  const arrivals = [0, 2, 4];
  const packets: { label: string; kind: string; point: number[] }[] = [];
  if (!reduced && progress > 0 && progress < 1) {
    if (stage === 1) path.words.forEach((word, index) => {
      const local = Math.max(0, Math.min(1, (progress - index * .07) / .55));
      if (local > 0 && local < 1) packets.push({ label: word, kind: 'attention', point: wordPathPoint([sourceXs[index], sourceY + 23], [sourceXs[index], mix.y - 35], gather, local) });
    });
    else {
      const route = [doorRoute, contextRoute, contextRoute, readRoute, writeRoute, outputRoute][stage];
      if (!(stage === 0 && !residual) && !(stage === 2 && gain === 0) && !(stage === 4 && mlp === 0)) packets.push({ label: ['door', 'copies', 'context', 'state', 'write', 'scores'][stage], kind: ['original', 'attention', 'attention', 'ink', 'mlp', 'ink'][stage], point: wordPathPoint(route.from, route.bend, route.to, progress) });
    }
  }
  const lesson = stage === 0 && !residual ? { title: 'The words enter, but the “door” bypass is removed.', detail: 'Attention can still copy from all six words. The first addition receives zero from the amber path.' } : stage === 2 && gain === 0 ? { title: 'No context write. The “door” path can still arrive.', detail: residual ? 'Attention is set to zero. The cyan contribution vanishes; the amber starting state still reaches the MLP.' : 'Both the context write and the original path are zero. This MLP has no biases, so nothing is added later either.' } : LESSON[stage];
  const biggest = path.words[path.largestSource];
  function revealDrawing() { root.current?.querySelector('.wp-drawing')?.scrollIntoView({ block: 'start', behavior: 'instant' }); }
  return <div className="wp-exhibit" ref={root} data-word-path data-stage={stage} data-playing={playing} data-progress={progress.toFixed(3)} data-reduced={reduced}>
    <div className="wp-intro"><span className="wp-eyebrow">A tiny transformer, opened up</span><h3>Follow the words through.</h3><p>Watch one running state collect contributions, then give four labels their chances.</p></div>
    <div className="wp-query"><span>Change the query.<small>These are two assigned settings.</small></span><div role="group" aria-label="Compare two fixed attention queries"><button aria-pressed={query === 'object'} onClick={() => props.onQuery('object')}>More from <b>key</b></button><button aria-pressed={query === 'color'} onClick={() => props.onQuery('color')}>More from <b>blue</b></button></div></div>
    <div className="wp-drawing" style={{ aspectRatio: `${w} / ${h}` }}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Six words feed an attention mixture. The door bypass, attention write and MLP write add into one two-coordinate state. ${residual ? 'The original path is present.' : 'The original path is removed.'} ${gain === 0 ? 'The attention write is zero.' : `The largest attention share comes from ${biggest}.`}`}>
        <defs>{['original', 'attention', 'mlp', 'ink'].map(kind => <marker key={kind} id={`${id}-${kind}`} markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1 1L5.5 3.5L1 6" className={`wp-arrow-${kind}`} /></marker>)}</defs>
        <text className="wp-drawing-label" x={narrow ? 18 : 23} y={narrow ? 10 : 13}>WORDS ALREADY IN THE CONTEXT</text>
        {path.routes.weights.map((weight, i) => <path key={i} className={`wp-copy-route ${source === i ? 'wp-route-inspected' : ''} ${stage === 1 ? 'wp-route-active' : ''}`} d={curve([sourceXs[i], sourceY + 23], [sourceXs[i], mix.y - 35], gather)} strokeWidth={weight * (narrow ? 12 : 19)} data-word-route={i} data-share={weight} />)}
        <path className={`wp-route wp-original-route ${!residual ? 'wp-route-removed' : ''} ${stage === 0 ? 'wp-route-active' : ''}`} d={curve(doorRoute.from, doorRoute.bend, doorRoute.to)} markerEnd={`url(#${id}-original)`} />
        <text className="wp-route-label wp-original-text" x={narrow ? 285 : 817} y={narrow ? 205 : 118} textAnchor="middle">{residual ? 'keep door' : 'removed'}</text>
        <path className={`wp-route wp-attention-route ${gain === 0 ? 'wp-route-removed' : ''} ${stage === 2 ? 'wp-route-active' : ''}`} d={curve(contextRoute.from, contextRoute.bend, contextRoute.to)} markerEnd={`url(#${id}-attention)`} />
        <text className="wp-route-label wp-attention-text" x={narrow ? 222 : 446} y={narrow ? 253 : 184} textAnchor="middle">{gain === 0 ? 'zero write' : '+ context'}</text>
        <path className={`wp-route wp-read-route ${stage === 3 ? 'wp-route-active' : ''}`} d={curve(readRoute.from, readRoute.bend, readRoute.to)} markerEnd={`url(#${id}-ink)`} />
        <text className="wp-route-label" x={narrow ? 39 : 512} y={narrow ? 446 : 350} textAnchor="middle">read</text>
        <path className={`wp-route wp-mlp-route ${mlp === 0 ? 'wp-route-removed' : ''} ${stage === 4 ? 'wp-route-active' : ''}`} d={curve(writeRoute.from, writeRoute.bend, writeRoute.to)} markerEnd={`url(#${id}-mlp)`} />
        <text className="wp-route-label wp-mlp-text" x={narrow ? 248 : 514} y={narrow ? 489 : 399} textAnchor="middle">{mlp === 0 ? 'zero write' : '+ MLP write'}</text>
        <path className={`wp-route wp-output-route ${stage === 5 ? 'wp-route-active' : ''}`} d={curve(outputRoute.from, outputRoute.bend, outputRoute.to)} markerEnd={`url(#${id}-ink)`} />
        <text className="wp-route-label" x={narrow ? 271 : 758} y={narrow ? 540 : 391} textAnchor="middle">four scores</text>
        <g className={`wp-mixer ${stage === 1 ? 'wp-object-active' : ''}`}>
          <rect x={mix.x} y={mix.y} width={mix.w} height={mix.h} rx="7" />
          <text className="wp-object-title" x={mix.x + mix.w / 2} y={mix.y + 22} textAnchor="middle">Mix the copies</text>
          <text className="wp-object-note" x={mix.x + mix.w / 2} y={mix.y + 42} textAnchor="middle">{narrow ? 'sum of share × value' : 'sum of share × assigned value'}</text>
          <text className="wp-object-small" x={mix.x + mix.w / 2} y={mix.y + 61} textAnchor="middle">{gain === 0 ? 'write switched off' : `largest share: ${biggest}`}</text>
        </g>
        <g className={`wp-state ${stage === 2 || stage === 4 ? 'wp-object-active' : ''}`} data-running-state={JSON.stringify(path.trace.final)}>
          <rect x={state.x} y={state.y} width={state.w} height={state.h} rx="9" />
          <text className="wp-object-title" x={state.x + 18} y={state.y + 23}>One running state</text>
          <path className="wp-coordinate-guide" d={`M${plot.x} ${origin[1]}H${plot.x + plot.w}M${origin[0]} ${plot.y}V${plot.y + plot.h}`} />
          <circle cx={origin[0]} cy={origin[1]} r="2.5" className="wp-zero" />
          {path.contributions.map((part, i) => { const from = at(part.from), to = at(part.to); return <path key={part.kind} className={`wp-addend wp-addend-${part.kind} ${stage < arrivals[i] ? 'wp-addend-future' : ''}`} d={`M${from.join(' ')}L${to.join(' ')}`} markerEnd={part.value.every(value => value === 0) ? undefined : `url(#${id}-${part.kind})`} data-addend={part.kind} data-vector={JSON.stringify(part.value)} />; })}
          {stage < 4 && <circle className="wp-final-preview" cx={end[0]} cy={end[1]} r="4" />}
          <circle className="wp-state-tip" cx={currentEnd[0]} cy={currentEnd[1]} r="5" />
          <text className="wp-state-legend wp-original-text" x={state.x + 18} y={state.y + state.h - 13}>{residual ? 'door' : 'no door'}</text>
          <text className="wp-state-legend wp-attention-text" x={state.x + (narrow ? 95 : 107)} y={state.y + state.h - 13}>+ context</text>
          <text className="wp-state-legend wp-mlp-text" x={state.x + (narrow ? 201 : 222)} y={state.y + state.h - 13}>+ MLP</text>
        </g>
        <g className={`wp-mlp-box ${stage === 3 ? 'wp-object-active' : ''}`}>
          <rect x={mlpBox.x} y={mlpBox.y} width={mlpBox.w} height={mlpBox.h} rx="7" />
          <text className="wp-object-title" x={mlpBox.x + mlpBox.w / 2} y={mlpBox.y + 23} textAnchor="middle">MLP · make a write</text>
          <text className="wp-object-note" x={mlpBox.x + mlpBox.w / 2} y={mlpBox.y + 43} textAnchor="middle">{narrow ? 'sum → positive part' : 'weighted sums → keep positives'}</text>
          <text className="wp-object-small" x={mlpBox.x + mlpBox.w / 2} y={mlpBox.y + 59} textAnchor="middle">{narrow ? 'then combine' : 'combine with fixed weights'}</text>
        </g>
        {packets.map((packet, i) => <g key={`${stage}-${i}`} className={`wp-packet wp-packet-${packet.kind}`} transform={`translate(${packet.point.join(' ')})`} aria-hidden="true"><rect x="-25" y="-12" width="50" height="24" rx="4" /><text textAnchor="middle" y="4">{packet.label}</text></g>)}
      </svg>
      {path.words.map((word, i) => <button key={i} className={`wp-word ${i === 5 ? 'wp-word-door' : ''}`} style={{ left: `${sourceXs[i] / w * 100}%`, top: `${sourceY / h * 100}%`, '--wp-share': path.routes.weights[i] } as CSSProperties} aria-pressed={source === i} aria-label={`Inspect ${word}, position ${i + 1}, ${percent(path.routes.weights[i])} of attention share`} onClick={() => props.onSource(i)}><span>{word}</span><i aria-hidden="true" /></button>)}
    </div>
    <p className="wp-copy-note" aria-live="polite"><b>{path.words[source]}</b> gets <b>{percent(path.routes.weights[source])}</b> of the copying share. <span>Click a word to inspect its route.</span></p>
    <div className="wp-story"><div aria-live="polite" aria-atomic="true"><span className="wp-eyebrow">{String(stage + 1).padStart(2, '0')} / 06</span><h4>{lesson.title}</h4><p>{lesson.detail}</p></div><div className="wp-transport"><button className="wp-play" onClick={()=>{if(!playing)revealDrawing();props.onPlay();}} aria-pressed={playing}>{reduced ? 'Next step →' : playing ? 'Ⅱ Pause' : progress > 0 && !(stage === 5 && progress === 1) ? '▷ Resume' : stage === 5 ? '↺ Watch again' : '▷ Watch the route'}</button><div><button disabled={stage === 0} onClick={() => {props.onStep(stage - 1);revealDrawing();}} aria-label="Previous word-path step">←</button><button onClick={() => {props.onStep(stage === 5 ? 0 : stage + 1);revealDrawing();}}>{stage === 5 ? 'Start over' : 'Step →'}</button></div></div></div>
    <div className="wp-candidates"><div className="wp-candidate-heading"><span>Four-label {stage === 5 ? 'result' : 'preview'}</span><small>Softmax · total 100% · no word drawn</small></div><div className="wp-choice-grid" role="group" aria-label="Actual four-label probabilities">{path.choices.map(choice => <div className="wp-choice" key={choice.word} data-word-choice={choice.word} data-probability={choice.probability} style={{ '--wp-chance': `${choice.probability * 100}%` } as CSSProperties}><span>{choice.word}</span><output>{percent(choice.probability)}</output><i aria-hidden="true" /></div>)}</div><p>{stage < 5 ? 'Preview uses the full calculation with your settings. ' : ''}These are invented labels and fixed weights, so this is not a test of English grammar.</p></div>
    <div className="wp-experiment"><p><b>Try taking one contribution away.</b><span>The other paths still run. Watch which colored segment disappears and how all four chances change.</span></p><div role="group" aria-label="Include or remove actual contributions"><button aria-pressed={gain !== 0} onClick={props.onAttention}><i className="wp-attention-dot" />Context <span>{gain === 0 ? 'off' : 'on'}</span></button><button aria-pressed={residual} onClick={props.onResidual}><i className="wp-original-dot" />Keep door <span>{residual ? 'on' : 'off'}</span></button><button aria-pressed={mlp !== 0} onClick={props.onMlp}><i className="wp-mlp-dot" />MLP <span>{mlp === 0 ? 'off' : 'on'}</span></button></div></div>
    <div className="wp-footnote"><p>Each colored segment is a real two-coordinate addition. The axes have no language meaning. This hand-assigned toy has no training, positions, normalization or multiple heads.</p><label><input type="checkbox" checked={showNumbers} onChange={event => setShowNumbers(event.target.checked)} />Show the additions</label></div>
    {showNumbers && <div className="wp-number-receipt" aria-label="Exact vector additions"><span className="wp-original-text">{vector(path.original)}</span><b>+</b><span className="wp-attention-text">{vector(path.trace.context)}</span><b>+</b><span className="wp-mlp-text">{vector(path.trace.mlp)}</span><b>=</b><strong>{vector(path.trace.final)}</strong><small>Rounded to 3 decimals. Full-precision values drive the calculation.</small></div>}
  </div>;
}
