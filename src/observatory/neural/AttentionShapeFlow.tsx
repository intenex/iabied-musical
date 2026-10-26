import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { ATTENTION_COLORS, ATTENTION_SHAPES, type RetrievalExample, type learnedAttentionForward } from './learned-attention-model.ts';
import { attentionShapePercent, attentionShapePoint, attentionShapeRoutes } from './attention-shape-flow-model.ts';
import './attention-shape-flow.css';

type Trace = ReturnType<typeof learnedAttentionForward>;
const colors = ['#eda18e', '#8ed8cb', '#c4b1ef', '#e3bf75'];
const duration = 3300;
const startAt = (slot: number) => slot * .32;
const endAt = (slot: number) => (slot + 1) * .32;

/** A view of the parent's real forward pass. Replaying only moves its receipts. */
export function AttentionShapeFlow({ scene, trace, blocked, checkpoint, onAsk, onSwap, onReplayStart }: {
  scene: RetrievalExample; trace: Trace; blocked?: number; checkpoint: string;
  onAsk: (query: number) => void; onSwap: () => void; onReplayStart: () => void;
}) {
  const transportRegion = useRef<HTMLDivElement>(null);
  const identity = JSON.stringify([checkpoint, scene.query, scene.tokens, trace.query, trace.keys, trace.weights, trace.probabilities, blocked]);
  const [transport, setTransport] = useState(() => ({ identity, progress: 1, playing: false }));
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const current = transport.identity === identity;
  const progress = current ? transport.progress : 1;
  const moving = current && transport.playing && !reduced && !hidden && visible;
  const routes = attentionShapeRoutes(scene, trace);

  useEffect(() => {
    setTransport(previous => previous.identity === identity ? previous : { identity, progress: 1, playing: false });
  }, [identity]);

  useEffect(() => {
    const settle = () => setTransport(previous => ({ ...previous, progress: 1, playing: false }));
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { setReduced(preference.matches); if (preference.matches) settle(); };
    const visibility = () => { setHidden(document.hidden); if (document.hidden) settle(); };
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (!entry.isIntersecting) settle();
    }, { threshold: .1 });
    if (transportRegion.current) observer.observe(transportRegion.current);
    preference.addEventListener('change', sync);
    document.addEventListener('visibilitychange', visibility);
    return () => { observer.disconnect(); preference.removeEventListener('change', sync); document.removeEventListener('visibilitychange', visibility); };
  }, []);

  useEffect(() => {
    if (!moving) return;
    // Capture the paused position once. Frame updates do not restart the clock.
    const initialProgress = transport.progress;
    let frame = 0, start: number | undefined;
    const tick = (time: number) => {
      start ??= time;
      const next = Math.min(1, initialProgress + (time - start) / duration);
      setTransport(previous => previous.identity === identity && previous.playing
        ? { ...previous, progress: next, playing: next < 1 }
        : previous);
      if (next < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [moving, identity]);

  const replay = () => {
    if (reduced || hidden || !visible) return;
    if (!(current && transport.playing)) onReplayStart();
    setTransport(previous => {
      if (previous.identity === identity && previous.playing) return { ...previous, playing: false };
      return { identity, progress: previous.identity === identity && previous.progress < 1 ? previous.progress : 0, playing: true };
    });
  };

  return <div className="asf-flow" data-testid="attention-shape-flow" data-moving={moving} data-progress={progress.toFixed(4)} data-reduced={reduced} data-checkpoint={checkpoint}>
    <div className="la-question asf-question">
      <span>Ask for a color</span>
      <div className="asf-ask-options" role="group" aria-label="Change the query color">{scene.tokens.map(token => <button key={token.key} aria-label={`Ask for ${ATTENTION_COLORS[token.key]}`} aria-pressed={scene.query === token.key} style={{ '--asf-color': colors[token.key] } as CSSProperties} onClick={() => onAsk(token.key)}><i aria-hidden="true" />{ATTENTION_COLORS[token.key]}</button>)}</div>
    </div>

    <div className="la-source-row asf-drawers" aria-label="Three sources: color tags and fixed shape values">{scene.tokens.map((token, slot) => <div key={token.key} className={`asf-drawer ${scene.query === token.key ? 'is-requested' : ''} ${blocked === slot ? 'is-blocked' : ''}`} style={{ '--asf-color': colors[token.key] } as CSSProperties} data-source-slot={slot} data-source-key={token.key} data-source-shape={token.value} data-source-score={blocked === slot ? '-Infinity' : trace.scores[slot]}>
      <span className="la-source-key asf-tag"><i aria-hidden="true" />{ATTENTION_COLORS[token.key]}<small>tag</small></span>
      <div className="asf-cubby"><ToyShape value={token.value} /><i className="asf-shelf-edge" aria-hidden="true" /></div>
      <strong>{ATTENTION_SHAPES[token.value]}</strong>
      <span className="la-route-weight" data-source-share={trace.weights[slot]}>{attentionShapePercent(trace.weights[slot])}</span>
      {blocked === slot ? <small className="asf-blocked-label">route blocked</small> : null}
    </div>)}</div>

    <div className="asf-transport">
      <div className="asf-flow-controls"><p>Question + tag choose the share.<br /><b>The shape is what travels.</b></p><div className="asf-flow-actions">{reduced ? <span className="asf-reduced">Static mix<br />reduced motion</span> : <button className="asf-replay" disabled={!visible || hidden} aria-pressed={moving} onClick={replay}>{moving ? 'Pause mix' : progress < 1 ? 'Resume mix' : 'Watch the mix'}<span aria-hidden="true">{moving ? 'Ⅱ' : '▷'}</span></button>}<button className="asf-swap" onClick={onSwap}>Swap two shapes<span aria-hidden="true">⇄</span></button></div></div>
      <div className="la-route-stage asf-track-area" ref={transportRegion}>
        <svg className="la-routing asf-routing" viewBox="0 0 600 150" preserveAspectRatio="none" role="img" aria-label={`Attention routes: ${routes.map(route => `${ATTENTION_COLORS[route.key]} sends ${attentionShapePercent(route.amount)} ${ATTENTION_SHAPES[route.shape]}`).join(', ')}. Route widths show shares; all three contributions form the output.`}>{routes.map(route => <g key={route.slot} data-flow-route={route.slot} data-route-shape={route.shape} data-route-amount={route.amount}>
          <path className="asf-route-guide" d={route.path} strokeDasharray={blocked === route.slot ? '4 6' : undefined} />
          <path className="asf-route-share" d={route.path} stroke={colors[route.key]} strokeWidth={route.amount * 23} />
          <circle cx={route.from.x} cy="2" r="3" fill={colors[route.key]} />
          <circle cx={route.to.x} cy="148" r="4" fill={colors[route.key]} />
        </g>)}</svg>
        {routes.map(route => {
          if (!route.amount || progress < startAt(route.slot) || progress >= endAt(route.slot)) return null;
          const local = (progress - startAt(route.slot)) / .32;
          const point = attentionShapePoint(route, local);
          return <div key={route.slot} className="asf-cargo" style={{ left: `${point.x / 6}%`, top: `${point.y / 1.5}%`, '--asf-color': colors[route.key] } as CSSProperties} data-flow-cargo={route.slot} data-cargo-shape={route.shape} data-cargo-amount={route.amount} aria-hidden="true"><ToyShape value={route.shape} /><span>{attentionShapePercent(route.amount)}</span></div>;
        })}
      </div>

      <div className="asf-output-caption"><span>One calculated mix</span><small>All three shares add to 100%</small></div>
      <div className="la-output-row asf-trays" aria-label="Actual output distribution">{ATTENTION_SHAPES.map((name, value) => {
        const source = routes.find(route => route.shape === value)!;
        const arrived = progress < 1 && progress >= endAt(source.slot);
        return <div key={name} className={`asf-tray ${trace.prediction === value ? 'is-predicted' : ''}`} data-output-shape={value} data-arrived={arrived} style={{ '--asf-color': colors[source.key] } as CSSProperties}>
          <ToyShape value={value} /><span>{name}</span><div className="la-probability-track"><i style={{ width: `${trace.probabilities[value] * 100}%`, background: colors[source.key] }} /></div><output data-output-amount={trace.probabilities[value]}>{attentionShapePercent(trace.probabilities[value])}</output><small>{trace.prediction === value ? 'prediction' : '\u00a0'}</small>
        </div>;
      })}</div>
    </div>
    <p className="asf-receipt-note">{progress < 1 ? 'Tracing the same mix · the full answer stays visible.' : 'Route widths show amounts. Toy badges identify shapes.'}</p>
  </div>;
}

function ToyShape({ value }: { value: number }) {
  const id = useId().replaceAll(':', '');
  return <svg className="asf-toy" viewBox="0 0 56 56" aria-hidden="true"><defs><linearGradient id={`${id}-toy`} x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stopColor="#fff3cf" /><stop offset=".48" stopColor="#e5c68d" /><stop offset="1" stopColor="#ad783d" /></linearGradient></defs><ellipse className="asf-toy-shadow" cx="28" cy="45" rx="18" ry="5" />{value === 0 ? <><circle cx="28" cy="27" r="18" fill={`url(#${id}-toy)`} /><path d="M16 23a13 13 0 0 1 18-9" /></> : value === 1 ? <><path d="M28 7L49 43H7Z" fill={`url(#${id}-toy)`} /><path d="M27 15L14 38" /></> : <><rect x="10" y="9" width="36" height="36" rx="5" fill={`url(#${id}-toy)`} /><path d="M16 18v-3h23" /></>}</svg>;
}
