import { useEffect, useRef, useState } from 'react';
import { TRANSFORMER_MLP_READ, TRANSFORMER_MLP_WRITE, transformerMlpTrace } from './transformer-mlp-model.ts';
import { TransformerNeuronTest } from './TransformerNeuronTest.tsx';
import './transformer-mlp-circuit.css';

const number = (value: number) => (Math.abs(value) < .0005 ? 0 : value).toFixed(3).replace('-', '−');
const signed = (value: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(3)}`;
const labels = ['x', 'y'];
const span = 3;
const position = (value: number) => 50 + value / span * 50;

/** Opens station 04's actual MLP; selecting a neuron never changes the calculation. */
export function TransformerMlpCircuit({ input, gain, onInteract }: { input: number[]; gain: number; onInteract: () => void }) {
  const [unit, setUnit] = useState(1), [part, setPart] = useState(0), [moving, setMoving] = useState(false), [progress, setProgress] = useState(1);
  const [reduced, setReduced] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const panel = useRef<HTMLDivElement>(null), elapsed = useRef(0);
  const trace = transformerMlpTrace(input, gain), pre = trace.preactivations[unit], activation = trace.hidden[unit];
  const productInFlight = progress < .15 ? 0 : progress < .3 ? 1 : -1;
  const flightProgress = productInFlight < 0 ? 1 : (progress - productInFlight * .15) / .15;
  const stop = () => { setMoving(false); setProgress(1); elapsed.current = 0; };
  useEffect(stop, [input[0], input[1], gain, unit]);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { setReduced(media.matches); if (media.matches) stop(); };
    const hide = () => { if (document.hidden) setMoving(false); };
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) setMoving(false); });
    if (panel.current) observer.observe(panel.current);
    media.addEventListener('change', sync); document.addEventListener('visibilitychange', hide);
    return () => { observer.disconnect(); media.removeEventListener('change', sync); document.removeEventListener('visibilitychange', hide); };
  }, []);
  useEffect(() => {
    if (!moving) return;
    let frame = 0, previous: number | undefined;
    const tick = (time: number) => {
      if (previous !== undefined) elapsed.current += time - previous;
      previous = time;
      const next = Math.min(1, elapsed.current / 5000);
      setProgress(next);
      setPart(next < .6 ? 0 : 1);
      if (next === 1) setMoving(false); else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [moving]);
  function animate() {
    onInteract();
    if (moving) { setMoving(false); return; }
    if (progress === 1) { elapsed.current = 0; setProgress(0); setPart(0); }
    setMoving(true);
  }
  return <div className="tm-circuit" ref={panel} data-unit={unit} data-part={part} data-reduced={reduced} data-input={JSON.stringify(input)} data-gain={gain} data-moving={moving} data-progress={progress.toFixed(3)} data-preactivation={pre} data-activation={activation}>
    <div className="tm-heading"><span>Open one neuron</span><div role="group" aria-label="Inspect an MLP neuron">{trace.hidden.map((value, index) => <button key={index} aria-label={`Inspect MLP neuron h${index + 1}`} aria-pressed={unit === index} onClick={() => { onInteract(); setUnit(index); }}><span>h{index + 1}</span><output>{number(value)}</output></button>)}</div></div>
    <p className="tm-guide">Both neurons read x and y. Follow h{unit + 1}: multiply, add, then keep only the positive part.</p>
    <div className="tm-mobile-steps" role="group" aria-label="Follow the selected neuron">{['Read & gate', 'Write back'].map((label, index) => <button key={label} aria-pressed={part === index} onClick={() => { onInteract(); stop(); setPart(index); }}>{index + 1} · {label}</button>)}</div>
    <div className="tm-read" data-arrived={progress >= .3}>
      {trace.products[unit].map((product, coordinate) => <div className="tm-product" key={coordinate} data-product={coordinate} data-value={product}>
        <div><span>{labels[coordinate]}</span><b>{number(input[coordinate])}</b><span>× {number(TRANSFORMER_MLP_READ[unit][coordinate])}</span></div>
        <div className="tm-product-result"><span>adds</span><output>{signed(product)}</output></div>
      </div>)}
    </div>
    <div className="tm-write-source">h{unit + 1} after ReLU <output>{number(activation)}</output><span>Same activation · two outgoing weights</span></div>
    <div className="tm-merge" aria-hidden="true"><svg viewBox="0 0 400 26" preserveAspectRatio="none"><path d="M100 0V7Q100 15 115 15H185Q200 15 200 26M300 0V7Q300 15 285 15H215Q200 15 200 26"/></svg><i>+</i>{!reduced && productInFlight >= 0 && <span className="tm-travelling-value" style={{ left: `${(productInFlight ? 75 : 25) + (productInFlight ? -25 : 25) * flightProgress}%`, top: `${flightProgress * 26}px` }}>{signed(trace.products[unit][productInFlight])}</span>}</div>
    <div className="tm-gate" data-arrived={progress >= .6}>
      <div className="tm-gate-head"><span>Sum before ReLU <output data-pre>{number(pre)}</output></span><b aria-hidden="true">→</b><span>h{unit + 1} after ReLU <output data-hidden>{number(activation)}</output></span></div>
      <div className="tm-gate-axis" aria-hidden="true"><div className="tm-negative-zone"><span>negative → 0</span></div><div className="tm-positive-zone"><span>positive → unchanged</span></div><i className="tm-zero"/><i className="tm-pre-dot" style={{ left: `${position(pre)}%` }}/><i className="tm-post-dot" style={{ left: `${position(activation)}%` }}/>{pre < 0 && <i className="tm-clipped-path" style={{ left: `${position(pre)}%`, width: `${position(activation) - position(pre)}%` }}/>}</div>
      <div className="tm-axis-labels"><span>−3</span><span>0</span><span>+3</span></div>
      <p><span className="tm-mark-pre">○</span> before <span className="tm-mark-post">◆</span> after <b>{pre < 0 ? 'Negative sum: this neuron sends zero.' : pre === 0 ? 'At zero: this neuron sends zero.' : 'Positive sum: send it unchanged.'}</b></p>
    </div>
    <div className="tm-fan" aria-hidden="true"><svg viewBox="0 0 400 26" preserveAspectRatio="none"><path d="M200 0V6Q200 14 185 14H115Q100 14 100 26M200 6Q200 14 215 14H285Q300 14 300 26"/></svg><span>One activation · two outgoing weights</span>{!reduced && progress >= .6 && progress < .9 && [0, 1].map(coordinate => <b key={coordinate} className="tm-travelling-value" style={{ left: `${50 + (coordinate ? 25 : -25) * (progress - .6) / .3}%`, top: `${(progress - .6) / .3 * 26}px` }}>{number(activation)}</b>)}</div>
    <div className="tm-write" data-arrived={progress >= .9}>{trace.write.map((value, coordinate) => <div key={coordinate} data-write-coordinate={coordinate} data-value={value}>
      <span>Write to {labels[coordinate]}</span><p className="tm-selected-product">{number(activation)} × {number(TRANSFORMER_MLP_WRITE[coordinate][unit])}<output data-selected-write={trace.writeProducts[coordinate][unit]}>{signed(trace.writeProducts[coordinate][unit])}</output></p>
      <p className="tm-other-product">h{2 - unit} also adds <b>{signed(trace.writeProducts[coordinate][1 - unit])}</b></p>
      <div className="tm-total"><span>sum × {gain.toFixed(2)}</span><output>{number(value)}</output></div>
    </div>)}</div>
    <div className="tm-foot"><p>{pre <= 0 ? 'Zero activation means zero contribution along both outgoing wires.' : 'One activation can add to one coordinate and subtract from another.'}</p>{reduced ? <span>Reduced motion · use the steps</span> : <button onClick={animate} aria-pressed={moving}>{moving ? 'Pause flow' : progress < 1 ? 'Resume flow' : 'Trace this neuron'}</button>}<button className="tm-mobile-next" onClick={() => { onInteract(); stop(); setPart(value => 1 - value); }}>{part === 0 ? 'Follow the write →' : '← Back to the gate'}</button></div>
    <p className="tm-try">Try <b>Color direction</b>, then vary <b>Attention contribution</b>. Can you make h2 cross zero? Neuron selection only inspects; the controls change the actual stream.</p>
    <TransformerNeuronTest key={unit} input={input} gain={gain} unit={unit} onInteract={() => { onInteract(); stop(); }}/>
  </div>;
}
