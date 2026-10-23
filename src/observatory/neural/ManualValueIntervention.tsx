import { useEffect, useId, useState } from 'react';
import { TOKENS } from './model.ts';
import type { manualAttentionTrace } from './manual-attention-model.ts';
import { manualValueIntervention, type ValueCoordinate } from './manual-value-model.ts';
import './manual-value-intervention.css';

type Trace = ReturnType<typeof manualAttentionTrace>;
const number = (value: number) => (value !== 0 && Math.abs(value) < .0005 ? value.toExponential(2) : value.toFixed(3)).replace('-', '−');
const share = (weight: number) => `${weight > 0 && weight * 100 < .05 ? (weight * 100).toExponential(2) : (weight * 100).toFixed(1)}%`;
const vector = (value: number[]) => `[${value.map(number).join(', ')}]`;
const coordinateNames = ['Object', 'Color'];

/** Optional, static counterfactual. It cannot mutate the lesson's assigned values or delivery. */
export function ManualValueIntervention({ trace, source, receiver, contextKey, onSelect, onPause }: {
  trace: Trace; source: number; receiver: number; contextKey: string;
  onSelect: (source: number) => void; onPause: () => void;
}) {
  const id = useId();
  const [edit, setEdit] = useState<{ contextKey: string; coordinate: ValueCoordinate; value: number }>({ contextKey, coordinate: 1, value: trace.routes[source].value[1] });
  const coordinate = edit.coordinate;
  const route = trace.routes[source];
  // Baseline changes reset synchronously; delivery frames and disclosure toggles do not.
  const replacement = edit.contextKey === contextKey ? edit.value : route.value[coordinate];
  useEffect(() => {
    setEdit(previous => previous.contextKey === contextKey ? previous : { contextKey, coordinate: previous.coordinate, value: route.value[previous.coordinate] });
  }, [contextKey, route.value[0], route.value[1]]);
  const result = manualValueIntervention(trace, source, coordinate, replacement);
  const changed = replacement !== route.value[coordinate];
  const setValue = (value: number) => { onPause(); setEdit({ contextKey, coordinate, value }); };
  return <details className="ma-exact mv-disclosure" onToggle={event => { if (event.currentTarget.open) onPause(); }}>
    <summary>What if the same route carried a different value?</summary>
    <div className="mv-experiment" data-value-intervention={JSON.stringify(result)} data-changed={changed}>
      <p>A key helps decide the share. Its value decides what travels. Change one assigned signal below and see what reaches “{TOKENS[receiver]}”. This separate experiment uses the complete mixture and keeps every score, share and mask fixed.</p>
      <p className="mv-authored">Authored value experiment · no training or change to the delivery above</p>
      <div className="mv-pickers">
        <label>Source to inspect<select aria-label="Source in value experiment" value={source} onChange={event => { onPause(); onSelect(Number(event.target.value)); }}>{TOKENS.map((token, index) => <option key={index} value={index}>{index + 1} · {token}</option>)}</select></label>
        <label>Value coordinate<select aria-label="Value coordinate to change" value={coordinate} onChange={event => { onPause(); const next = Number(event.target.value) as ValueCoordinate; setEdit({ contextKey, coordinate: next, value: route.value[next] }); }}><option value={0}>Object signal</option><option value={1}>Color signal</option></select></label>
      </div>
      <label className="mv-value-label" htmlFor={`${id}-value`}>{coordinateNames[coordinate]} signal carried by “{TOKENS[source]}” <output>{number(replacement)}</output></label>
      <input id={`${id}-value`} className="mv-value-range" aria-label={`${coordinateNames[coordinate]} value in separate experiment`} type="range" min="-1" max="1" step=".05" value={replacement} onChange={event => setValue(Number(event.target.value))} />
      <div className="mv-presets">{[-1, 0, 1].map(value => <button key={value} aria-pressed={replacement === value} onClick={() => setValue(value)}>Set {value === -1 ? '−1' : value === 1 ? '+1' : '0'}</button>)}<button disabled={!changed} onClick={() => setValue(route.value[coordinate])}>Restore assigned value</button></div>
      <p className="mv-fixed-share">“{TOKENS[source]}” → “{TOKENS[receiver]}” · unchanged share <strong>{share(route.weight)}</strong>{!route.allowed ? ' · blocked by the mask' : ''}</p>
      <div className="mv-plots">
        <ValuePlot id={`${id}-contribution`} title="1 · What this route writes" before={result.beforeContribution} after={result.afterContribution} description={`${share(route.weight)} times this source's value. Original contribution ${vector(result.beforeContribution)}. Edited contribution ${vector(result.afterContribution)}.`} />
        <ValuePlot id={`${id}-output`} title="2 · Complete receiver mixture" before={result.beforeOutput} after={result.afterOutput} others={result.others} description={`All other routes contribute ${vector(result.others)}. Add the selected route's contribution to get original mixture ${vector(result.beforeOutput)} or edited mixture ${vector(result.afterOutput)}.`} />
      </div>
      <div className="mv-legend"><span><i className="mv-legend-before" />Assigned value</span><span><i className="mv-legend-after" />Edited value</span><span><i className="mv-legend-others" />Other routes</span></div>
      <p className="mv-reading">Arrows carry signed numbers: left subtracts object; down subtracts color. Both plots keep the same −1 to +1 axes. In plot 2, the selected route starts where all other routes end. Points coincide until a value changes.</p>
      <div className="mv-addition" role="table" aria-label="Edited complete receiver mixture calculation">
        <div role="row"><span role="cell">All other routes</span><output role="cell">{vector(result.others)}</output></div>
        <div role="row"><span role="cell">+ edited route</span><output role="cell">{vector(result.afterContribution)}</output></div>
        <div role="row"><strong role="cell">= edited mixture</strong><output role="cell">{vector(result.afterOutput)}</output></div>
      </div>
      <p className="mv-effect" role="status">{!route.allowed ? <>This route is blocked: its share is exactly zero, so any value change still adds <b>[0.000, 0.000]</b>.</> : <>{coordinateNames[coordinate]} value change <b>{number(result.deltaValue[coordinate])}</b> × unchanged share <b>{share(route.weight)}</b> ≈ receiver change <b>{number(result.deltaOutput[coordinate])}</b>. The other coordinate stays fixed.</>}</p>
      <p className="mv-scope">Selecting another source or changing the receiving word, query, temperature or mask restores that source’s assigned value. Numbers are rounded. Very small nonzero values use scientific notation; their movement can be smaller than one pixel. These invented signals illustrate one head’s weighted sum; they are not learned word meanings or a final answer.</p>
      <a href="https://arxiv.org/html/1706.03762v7#S3.SS2.1" target="_blank" rel="noreferrer">Vaswani et al. · query/key scores weight the values, §3.2 ↗</a>
    </div>
  </details>;
}

function ValuePlot({ id, title, before, after, others, description }: { id: string; title: string; before: number[]; after: number[]; others?: number[]; description: string }) {
  const point = (value: number[]) => [130 + value[0] * 98, 122 - value[1] * 98];
  const origin = point([0, 0]), start = point(others ?? [0, 0]), original = point(before), edited = point(after);
  return <figure className="mv-plot">
    <figcaption>{title}</figcaption>
    <svg viewBox="0 0 260 250" role="img" aria-labelledby={`${id}-title ${id}-description`}>
      <title id={`${id}-title`}>{title}: object and color coordinates on fixed −1 to +1 axes</title><desc id={`${id}-description`}>{description}</desc>
      <defs>{['before', 'after', 'others'].map(kind => <marker key={kind} id={`${id}-${kind}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path className={`mv-arrowhead-${kind}`} d="M0 0L8 4L0 8Z" /></marker>)}</defs>
      <path className="mv-grid" d="M32 24H228V220H32ZM81 24V220M179 24V220M32 73H228M32 171H228" />
      <path className="mv-axes" d="M32 122H228M130 24V220" />
      <g className="mv-axis-labels"><text x="130" y="13" textAnchor="middle">Color ↑</text><text x="130" y="245" textAnchor="middle">Object →</text><text x="32" y="140" textAnchor="middle">−1</text><text x="228" y="140" textAnchor="middle">+1</text><text x="137" y="34">+1</text><text x="137" y="220">−1</text><text x="136" y="140">0</text></g>
      {others && <line className="mv-vector-others" x1={origin[0]} y1={origin[1]} x2={start[0]} y2={start[1]} markerEnd={`url(#${id}-others)`} />}
      <line className="mv-vector-before" x1={start[0]} y1={start[1]} x2={original[0]} y2={original[1]} markerEnd={`url(#${id}-before)`} />
      <line className="mv-vector-after" x1={start[0]} y1={start[1]} x2={edited[0]} y2={edited[1]} markerEnd={`url(#${id}-after)`} />
      <circle className="mv-origin" cx={origin[0]} cy={origin[1]} r="2.5" />
      {others && <rect className="mv-others-point" x={start[0] - 3} y={start[1] - 3} width="6" height="6" />}
      <path className="mv-before-point" d={`M${original[0]} ${original[1] - 6}l6 6l-6 6l-6-6Z`} data-before-point={vector(before)} />
      <circle className="mv-after-point" cx={edited[0]} cy={edited[1]} r="4" data-after-point={vector(after)} />
    </svg>
    <div className="mv-plot-numbers"><span>Assigned <output>{vector(before)}</output></span><span>Edited <output>{vector(after)}</output></span></div>
  </figure>;
}
