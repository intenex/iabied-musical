import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ATTENTION_COLORS, ATTENTION_SHAPES, type RetrievalExample, type learnedAttentionForward } from './learned-attention-model.ts';
import { attentionShapePercent as percent } from './attention-shape-flow-model.ts';
import './attention-route.css';

type Trace = ReturnType<typeof learnedAttentionForward>;
const colors = ['#eda18e', '#8ed8cb', '#c4b1ef', '#e3bf75'];
const number = (value: number) => value.toFixed(3);
const signed = (value: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(3)}`;
const stages = ['Make a score', 'Share the attention', 'Carry the shape'];
type Point = { x: number; y: number };
type NumberRoute = { id: string; from: Point; to: Point; label: string; start: number; end: number };
const duration = 3600;

/** A view of the forward pass, never another model or an update to its parameters. */
export function AttentionRouteWalkthrough({ trace, scene, blocked, updates, onAsk, onSwap }: {
  trace: Trace; scene: RetrievalExample; blocked?: number; updates: number;
  onAsk: (color: number) => void; onSwap: () => void;
}) {
  const root = useRef<HTMLDetailsElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const [selected, setSelected] = useState(trace.targetSlot);
  const [stage, setStage] = useState(0);
  const [moving, setMoving] = useState(false);
  const [motionRun, setMotionRun] = useState(0);
  const [progress, setProgress] = useState(1);
  const [geometry, setGeometry] = useState<{ width: number; height: number; routes: NumberRoute[] }>({ width: 1, height: 1, routes: [] });
  const [reduced, setReduced] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const token = scene.tokens[selected];
  const color = ATTENTION_COLORS[token.key];
  const shape = ATTENTION_SHAPES[token.value];
  const terms = trace.query.map((coordinate, dimension) => coordinate * trace.keys[selected][dimension]);
  const sum = terms.reduce((total, term) => total + term, 0);
  const maskedScores = trace.scores.map((score, slot) => slot === blocked ? -Infinity : score);
  const maximum = Math.max(...maskedScores);
  const masses = maskedScores.map(score => Math.exp(score - maximum));
  const denominator = masses.reduce((total, mass) => total + mass, 0);
  const contribution = trace.values[selected].map(value => trace.weights[selected] * value);
  const activeScore = selected === blocked ? '−∞' : number(trace.scores[selected]);

  useEffect(() => { setMoving(false); setProgress(1); }, [trace, selected]);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const measure = () => {
      const bounds = element.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const point = (selector: string): Point | undefined => {
        const rect = element.querySelector(selector)?.getBoundingClientRect();
        return rect ? { x: rect.left + rect.width / 2 - bounds.left, y: rect.top + rect.height / 2 - bounds.top } : undefined;
      };
      const routes: NumberRoute[] = [];
      const add = (id: string, fromSelector: string, toSelector: string, label: string, start: number, end: number) => {
        const from = point(fromSelector), to = point(toSelector);
        if (from && to) routes.push({ id, from, to, label, start, end });
      };
      if (stage === 0) {
        terms.forEach((term, dimension) => add(`product-${dimension}`, `[data-product="${dimension}"]`, `[data-sum-term="${dimension}"]`, signed(term), dimension * .08, .34 + dimension * .08));
        add('scale', '[data-dot-sum]', '[data-route-score]', number(sum), .46, .68);
        add('score', '[data-route-score]', '[data-strip-score]', number(trace.scores[selected]), .72, 1);
      } else if (stage === 1) {
        add('score-to-row', '[data-strip-score]', `[data-normalize-slot="${selected}"] [data-normalize-score]`, activeScore, 0, .42);
        add('share-to-strip', `[data-normalize-slot="${selected}"] [data-normalize-share]`, '[data-strip-share]', percent(trace.weights[selected]), .58, 1);
      } else {
        add('share-to-value', '[data-strip-share]', `[data-contribution="${token.value}"]`, percent(trace.weights[selected]), 0, .45);
        add('value-to-output', `[data-contribution="${token.value}"]`, `[data-output-route="${selected}"][data-output-value="${token.value}"]`, `${percent(trace.weights[selected])} ${shape}`, .52, 1);
      }
      setGeometry(previous => {
        const next = { width: bounds.width, height: bounds.height, routes };
        return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [stage, trace, selected, blocked, activeScore, token.value, shape]);

  useEffect(() => {
    if (!moving) return;
    let frame = 0, start: number | undefined;
    const tick = (time: number) => {
      start ??= time;
      const next = Math.min(1, (time - start) / duration);
      setProgress(next);
      if (next < 1) frame = requestAnimationFrame(tick);
      else setMoving(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [moving, motionRun]);

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const complete = () => { setMoving(false); setProgress(1); };
    const sync = () => { setReduced(preference.matches); if (preference.matches) complete(); };
    const hidden = () => { if (document.hidden) complete(); };
    const closed = () => { if (!root.current?.open) complete(); };
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) complete(); });
    const element = panel.current;
    if (element) observer.observe(element);
    const details = root.current;
    details?.addEventListener('toggle', closed);
    preference.addEventListener('change', sync);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      observer.disconnect();
      details?.removeEventListener('toggle', closed);
      preference.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);

  const chooseStage = (next: number) => { setStage(next); setProgress(reduced ? 1 : 0); setMotionRun(run => run + 1); setMoving(!reduced); };
  const replay = () => { setProgress(0); setMotionRun(run => run + 1); setMoving(true); };
  return <details className="la-details ar-walkthrough" ref={root} data-testid="attention-route-walkthrough">
    <summary>Follow one route <span>Where do the scores and shares come from? +</span></summary>
    <div className="ar-panel" ref={panel} style={{ '--ar-color': colors[token.key] } as CSSProperties} data-stage={stage} data-moving={moving} data-progress={progress.toFixed(3)} data-reduced={reduced} data-selected-slot={selected}>
      <div className="ar-context">
        <label className="ar-ask">Ask for <select aria-label="Question color in route walkthrough" value={scene.query} onChange={event => { setMoving(false); onAsk(Number(event.target.value)); }}>{scene.tokens.map(source => <option key={source.key} value={source.key}>{ATTENTION_COLORS[source.key]}</option>)}</select></label>
        <span className="ar-frozen">{updates === 0 ? 'Initial weights' : `Weights after ${updates} updates`}</span>
      </div>
      <fieldset className="ar-inspection"><legend>Inspect a source <span>· keeps the question</span></legend><div>{scene.tokens.map((source, slot) => <button key={source.key} aria-pressed={selected === slot} aria-label={`Inspect ${ATTENTION_COLORS[source.key]} source`} style={{ '--ar-source': colors[source.key] } as CSSProperties} onClick={() => { setMoving(false); setSelected(slot); }}><i aria-hidden="true" />{ATTENTION_COLORS[source.key]}<RouteShape value={source.value} /></button>)}</div></fieldset>
      <nav className="ar-stages ar-numeric-route" aria-label={`Selected ${color} route: score ${activeScore}, share ${percent(trace.weights[selected])}, ${shape} contribution ${percent(contribution[token.value])}`}>
        <button aria-label="1 Score" aria-current={stage === 0 ? 'step' : undefined} aria-controls={`${id}-stage`} onClick={() => chooseStage(0)}><span><i>1</i> Score</span><output data-strip-score data-arrived={stage !== 0 || progress === 1}>{activeScore}</output></button><b aria-hidden="true">→</b>
        <button aria-label="2 Share" aria-current={stage === 1 ? 'step' : undefined} aria-controls={`${id}-stage`} onClick={() => chooseStage(1)}><span><i>2</i> Share</span><output data-strip-share data-arrived={stage !== 1 || progress === 1}>{percent(trace.weights[selected])}</output></button><b aria-hidden="true">→</b>
        <button aria-label="3 Carry" aria-current={stage === 2 ? 'step' : undefined} aria-controls={`${id}-stage`} onClick={() => chooseStage(2)}><span><i>3</i> Carry</span><output data-strip-carry data-arrived={stage !== 2 || progress === 1}><RouteShape value={token.value} />{percent(contribution[token.value])}</output></button>
      </nav>
      <div className="ar-stage" id={`${id}-stage`} key={stage} aria-label={stages[stage]}>
        <div className="ar-stage-title"><span>{stage + 1} / 3</span><h4>{stages[stage]}</h4><span className="ar-selected-name">{color} → {shape}</span></div>
        {stage === 0 ? <>
          <p className="ar-instruction">A vector is a list of numbers. Multiply matching positions, then add. Both signs and sizes matter.</p>
          <div className="ar-products" aria-label={`Question ${ATTENTION_COLORS[scene.query]} and ${color} key coordinate products`}>
            {terms.map((term, dimension) => <div className="ar-product" key={dimension}>
              <span>Position {dimension + 1}</span>
              <div className="ar-operands"><div><small>question</small><b data-query-coordinate={dimension}>{number(trace.query[dimension])}</b></div><span>×</span><div><small>{color} key</small><b data-key-coordinate={dimension}>{number(trace.keys[selected][dimension])}</b></div></div>
              <div className={`ar-product-result ${term < 0 ? 'is-negative' : 'is-positive'}`}><span>=</span><output data-product={dimension} data-in-transit={progress >= dimension * .08 && progress < .34 + dimension * .08}>{signed(term)}</output><small>{term < 0 ? 'subtracts from score' : 'adds to score'}</small></div>

            </div>)}
          </div>
          <div className="ar-score-sum"><span>Add the two products</span><p>{terms.map((term, index) => <span key={index}>{index > 0 && ' + '}<span data-sum-term={index} data-revealed={progress >= .34 + index * .08}>({signed(term)})</span></span>)} = <b data-dot-sum data-revealed={progress >= .44}>{number(sum)}</b></p><div className="ar-score-result"><span>Scale for 2 positions<br /><small>divide by √2 ≈ 1.414</small></span><strong><span>{number(sum)} / √2 = </span><output data-route-score data-revealed={progress >= .7}>{number(trace.scores[selected])}</output></strong></div></div>
          {selected === blocked ? <p className="ar-mask-note">This route is blocked: its computed score above is replaced by −∞ before the next step.</p> : null}
        </> : stage === 1 ? <>
          <p className="ar-instruction">A score is not a percent. Softmax turns <b>all three scores</b> into positive amounts, then divides each by their total.</p>
          <div className="ar-normalization" role="table" aria-label="All three scores normalized together">
            <div className="ar-normalization-head" role="row"><span role="columnheader">Source</span><span role="columnheader">Score</span><span role="columnheader">exp(score − max)</span><span role="columnheader">Share</span></div>
            {scene.tokens.map((source, slot) => <div className={`ar-normalization-row ${selected === slot ? 'is-selected' : ''}`} role="row" key={source.key} data-normalize-slot={slot} style={{ '--ar-source': colors[source.key] } as CSSProperties}><span role="cell">{ATTENTION_COLORS[source.key]}</span><span role="cell" data-normalize-score data-revealed={slot !== selected || progress >= .42}>{slot === blocked ? '−∞' : number(trace.scores[slot])}</span><span role="cell" data-normalize-mass data-revealed={slot !== selected || progress >= .5}>{number(masses[slot])}</span><span role="cell"><output data-normalize-share data-revealed={slot !== selected || progress >= .56}>{percent(trace.weights[slot])}</output><i className="ar-share-track"><i style={{ width: `${trace.weights[slot] * 100}%` }} /></i></span></div>)}
          </div>
          <div className="ar-normalization-sum"><span>Largest active score <b data-maximum>{number(maximum)}</b></span><span>Total amount <b data-denominator>{masses.map(number).join(' + ')} = {number(denominator)}</b></span></div>
          <div className="ar-selected-exponent" data-selected-exponent>{color}: exp({selected === blocked ? '−∞' : number(trace.scores[selected])} − {number(maximum)}) = {number(masses[selected])}</div>
          <div className="ar-fraction"><span>{color} gets</span><div><span>{number(masses[selected])}</span><span>{number(denominator)}</span></div><b>=</b><output data-selected-share>{percent(trace.weights[selected])}</output></div>
          <details className="ar-exp-detail"><summary>Why exp and subtract the maximum?</summary><p>exp(x) means e raised to x, where e ≈ 2.718. It turns scores into positive amounts, making higher scores count more. Subtracting the same maximum keeps these amounts small without changing their ratios. Dividing by their total makes the shares sum to 100%. A blocked route gets exp(−∞) = 0.</p></details>
        </> : <>
          <p className="ar-instruction">The key decided the share. The value decides what travels. This source carries <b>{shape}</b>, so its value is 1 there and 0 in the other positions.</p>
          <div className="ar-value-write" aria-label={`${color} source value multiplied by its attention share`}>
            <div className="ar-value-labels"><span /><span>circle</span><span>triangle</span><span>square</span></div>
            <div className="ar-value-row"><span>Value</span>{trace.values[selected].map((value, index) => <b key={index} className={value ? 'is-carried' : ''} data-value-coordinate={index}>{value}</b>)}</div>
            <div className="ar-value-row ar-contribution"><span>× {percent(trace.weights[selected])}<small>{color} writes</small></span>{contribution.map((value, index) => <output key={index} className={trace.values[selected][index] ? 'is-carried' : ''} data-contribution={index} data-revealed={!trace.values[selected][index] || progress >= .45}>{percent(value)}</output>)}</div>
          </div>
          <div className="ar-carry-connector"><span>Join the other two contributions</span></div>
          <div className="ar-output-mix" aria-label="All contributions to each output shape">{ATTENTION_SHAPES.map((name, value) => <div className="ar-output-shape" key={name}><RouteShape value={value} /><strong>{name}</strong><div className="ar-output-track">{scene.tokens.map((source, slot) => <i key={slot} className={selected === slot ? 'is-selected' : ''} style={{ width: `${trace.weights[slot] * trace.values[slot][value] * 100}%`, backgroundColor: colors[source.key] }} />)}</div><span className="ar-output-addition">{scene.tokens.map((source, slot) => <span key={slot} data-output-route={slot} data-output-value={value} data-revealed={slot !== selected || value !== token.value || progress === 1} className={selected === slot ? 'is-selected' : ''} style={{ color: selected === slot ? colors[source.key] : undefined }}>{slot > 0 && ' + '}{percent(trace.weights[slot] * trace.values[slot][value])}</span>)}</span><output data-mixed-output={value} data-revealed={value !== token.value || progress === 1}>= {percent(trace.probabilities[value])}</output></div>)}</div>
          <button className="ar-swap" onClick={() => { setMoving(false); onSwap(); }}>{blocked === undefined ? 'Swap shapes, keep these routes' : 'Restore routes and swap shapes'} <span aria-hidden="true">⇄</span></button>
          <p className="ar-step-note">Colored = {color}; muted = other sources. One source per shape.</p>
        </>}
      </div>
      <div className="ar-controls">{!reduced ? <button aria-pressed={moving} onClick={() => moving ? setMoving(false) : replay()}>{moving ? 'Pause numbers' : 'Animate numbers'}</button> : <span className="ar-reduced">Reduced motion · use the steps</span>}<button className="ar-next" onClick={() => chooseStage((stage + 1) % 3)}>{stage === 2 ? 'Back to score' : `Next: ${stage === 0 ? 'share' : 'carry'}`} <span aria-hidden="true">→</span></button></div>
      <p className="ar-rounding">Rounded live calculation · asking, inspecting and swapping take no training step.</p>
      <RouteConnections geometry={geometry} progress={progress} reduced={reduced} />
    </div>
  </details>;
}

function RouteShape({ value }: { value: number }) {
  return <svg viewBox="0 0 40 40" aria-hidden="true">{value === 0 ? <circle cx="20" cy="20" r="13" /> : value === 1 ? <path d="M20 5L36 33H4Z" /> : <rect x="7" y="7" width="26" height="26" rx="2" />}</svg>;
}

function RouteConnections({ geometry, progress, reduced }: { geometry: { width: number; height: number; routes: NumberRoute[] }; progress: number; reduced: boolean }) {
  return <svg className="ar-connections" width={geometry.width} height={geometry.height} viewBox={`0 0 ${geometry.width} ${geometry.height}`} aria-hidden="true" data-testid="route-connections">{geometry.routes.map(route => {
    const local = Math.max(0, Math.min(1, (progress - route.start) / (route.end - route.start)));
    const eased = local * local * (3 - 2 * local);
    const bend = Math.max(20, Math.abs(route.to.y - route.from.y) * .45);
    const direction = route.to.y >= route.from.y ? 1 : -1;
    const c1 = { x: route.from.x, y: route.from.y + bend * direction };
    const c2 = { x: route.to.x, y: route.to.y - bend * direction };
    const inv = 1 - eased;
    const point = { x: inv ** 3 * route.from.x + 3 * inv ** 2 * eased * c1.x + 3 * inv * eased ** 2 * c2.x + eased ** 3 * route.to.x, y: inv ** 3 * route.from.y + 3 * inv ** 2 * eased * c1.y + 3 * inv * eased ** 2 * c2.y + eased ** 3 * route.to.y };
    const active = !reduced && progress >= route.start && progress < route.end;
    const path = `M${route.from.x} ${route.from.y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${route.to.x} ${route.to.y}`;
    const width = Math.max(52, route.label.length * 7 + 16);
    return <g key={route.id} data-number-route={route.id} data-from-x={route.from.x.toFixed(2)} data-from-y={route.from.y.toFixed(2)} data-to-x={route.to.x.toFixed(2)} data-to-y={route.to.y.toFixed(2)} data-arrived={progress >= route.end}>
      <path d={path} className="ar-connection-track" data-active={active} />
      {active ? <g className="ar-transport-number" transform={`translate(${point.x} ${point.y})`} data-label={route.label}><rect x={-width / 2} y="-14" width={width} height="28" rx="7" /><text textAnchor="middle" dominantBaseline="central">{route.label}</text></g> : null}
      <circle className="ar-arrival" cx={route.to.x} cy={route.to.y} r="15" data-hit={!reduced && progress >= route.end && progress < route.end + .05} />
    </g>;
  })}</svg>;
}
