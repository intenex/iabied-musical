import { useEffect, useMemo, useRef, useState } from 'react';
import { BP_PARAMETERS, initialBackpropNetwork, type BackpropParameter } from './backprop-model.ts';
import { backpropNudge, formatNudgeValue as fixed } from './BackpropNudgeModel.ts';
import './backprop-nudge.css';

const START = initialBackpropNetwork();
const signed = (value: number, places = 6) => `${value > 0 ? '+' : ''}${fixed(value, places)}`;

/** A finite perturbation witnesses the meaning of this model's backward derivative. */
export function BackpropNudgeFocus({ parameter }: { parameter: BackpropParameter }) {
  const [delta, setDelta] = useState(.05);
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [progress, setProgress] = useState(1);
  const [replay, setReplay] = useState(0);
  const panel = useRef<HTMLDetailsElement>(null);
  const frame = useRef(0);
  const [onScreen, setOnScreen] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const nudge = useMemo(() => backpropNudge(START, parameter, delta), [parameter, delta]);
  const selected = BP_PARAMETERS.find(item => item.id === parameter)!;
  const stage = nudge.stages[index];
  const motionAllowed = expanded && onScreen && documentVisible && !reducedMotion;
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const visibility = () => setDocumentVisible(document.visibilityState === 'visible');
    const motion = () => setReducedMotion(preference.matches);
    visibility(); motion();
    document.addEventListener('visibilitychange', visibility);
    preference.addEventListener('change', motion);
    const observer = new IntersectionObserver(entries => setOnScreen(entries.some(entry => entry.isIntersecting && entry.intersectionRatio > 0)));
    if (panel.current) observer.observe(panel.current);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', visibility); preference.removeEventListener('change', motion); };
  }, []);
  useEffect(() => { if (!motionAllowed) setRunning(false); }, [motionAllowed]);
  useEffect(() => {
    if (!running || !motionAllowed) return;
    const timer = window.setTimeout(() => {
      if (index === nudge.stages.length - 1) setRunning(false);
      else setIndex(value => value + 1);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [running, motionAllowed, index, nudge]);
  useEffect(() => {
    if (!motionAllowed) { setProgress(1); return; }
    const start = performance.now();
    setProgress(0);
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 800);
      setProgress(t * t * (3 - 2 * t));
      if (t < 1) frame.current = window.requestAnimationFrame(tick);
    };
    frame.current = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame.current);
  }, [motionAllowed, index, nudge, replay]);

  const [minX, maxX] = stage.domain;
  const allY = [...stage.points.map(point => point.y), stage.before, stage.after];
  const lowY = Math.min(...allY), highY = Math.max(...allY), padY = Math.max(1e-6, (highY - lowY) * .12);
  const minY = lowY - padY, maxY = highY + padY;
  const x = (value: number) => 14 + (value - minX) / (maxX - minX) * 292;
  const y = (value: number) => 166 - (value - minY) / (maxY - minY) * 148;
  const path = stage.points.map((point, i) => `${i ? 'L' : 'M'}${x(point.x)} ${y(point.y)}`).join(' ');
  const travelingInput = stage.beforeInput + (stage.afterInput - stage.beforeInput) * progress;
  function chooseDelta(value: number) { setRunning(false); setIndex(0); setDelta(value); }
  function chooseStage(value: number) { setRunning(false); setIndex(value); }
  const stageChange = stage.after - stage.before;
  return <details ref={panel} className="bp-nudge" onToggle={event => {
    if (event.target !== event.currentTarget) return;
    const open = event.currentTarget.open;
    setExpanded(open);
    if (!open) { setRunning(false); setIndex(0); }
  }}>
    <summary>What does a loss slope mean? Send a tiny change forward <span aria-hidden="true">+</span></summary>
    <div className="bp-nudge-body">
      <header><p className="bp-nudge-kicker">Same machine · one small intervention</p><h4>Touch {selected.name}. Watch the change travel.</h4><p>A slope predicts the effect of a tiny increase. Check it: change only {selected.name}, then pass the new value through each connected calculation.</p></header>
      <div className="bp-nudge-choices" role="group" aria-label={`Choose a small change to ${selected.name}`}>
        {[-.05, -.005, .005, .05].map(value => <button key={value} aria-pressed={delta === value} onClick={() => chooseDelta(value)}>{signed(value, 3)}</button>)}
      </div>
      <p className="bp-nudge-setting">{selected.name}: <strong>{fixed(nudge.beforeParameter, 3)} → {fixed(nudge.afterParameter, 3)}</strong><span>The other eight numbers and the target stay fixed.</span></p>
      <div className="bp-nudge-workspace">
        <div className="bp-nudge-relay">
          <ol aria-label="Connected calculations">{nudge.stages.map((node, i) => <li key={node.id} className={i === index ? 'is-current' : i < index ? 'is-passed' : ''}><button onClick={() => chooseStage(i)} aria-current={i === index ? 'step' : undefined}><span className="bp-nudge-node" aria-hidden="true">{i + 1}</span><span>{node.outputLabel}</span><span aria-hidden="true">{i === index ? '●' : '↓'}</span></button></li>)}</ol>
          <div className="bp-nudge-controls"><button disabled={!motionAllowed && !running} onClick={() => {
            if (running) { setRunning(false); window.cancelAnimationFrame(frame.current); }
            else { if (index === nudge.stages.length - 1) setIndex(0); setReplay(value => value + 1); setRunning(true); }
          }} aria-pressed={running}>{running ? 'Pause route' : 'Play route'} <span aria-hidden="true">{running ? 'Ⅱ' : '▶'}</span></button><button disabled={index === nudge.stages.length - 1} onClick={() => chooseStage(index + 1)}>Next <span aria-hidden="true">→</span></button><button aria-label="Reset the change to the first calculation" onClick={() => { setRunning(false); setIndex(0); setReplay(value => value + 1); }}>Reset</button></div>
          {reducedMotion && <p className="bp-nudge-motion-note">Reduced motion: choose a calculation or use Next. Values update immediately.</p>}
        </div>
        <figure className="bp-nudge-operation">
          <figcaption aria-live={running ? 'off' : 'polite'}><span>Operation {index + 1} of {nudge.stages.length}</span><strong>{stage.inputLabel} → {stage.outputLabel}</strong><p>{stage.operation}</p></figcaption>
          <div className="bp-nudge-axis-title">{stage.outputLabel} ↑</div>
          <svg viewBox="0 0 320 184" role="img" aria-label={`Exact local operation. Input ${fixed(stage.beforeInput)} becomes ${fixed(stage.afterInput)}. ${stage.outputLabel} changes from ${fixed(stage.before)} to ${fixed(stage.after)}. Curve axes magnify this operation only.`}>
            <path className="bp-nudge-grid" d="M14 18V166H306M14 92H306" />
            <path className="bp-nudge-curve" d={path} />
            <path className="bp-nudge-guide" d={`M${x(stage.beforeInput)} 166V${y(stage.before)}H14M${x(stage.afterInput)} 166V${y(stage.after)}H14`} />
            <circle className="bp-nudge-before" cx={x(stage.beforeInput)} cy={y(stage.before)} r="6" />
            <circle className="bp-nudge-endpoint" cx={x(stage.afterInput)} cy={y(stage.after)} r="6" />
            <circle className="bp-nudge-traveler" cx={x(travelingInput)} cy={y(stage.evaluate(travelingInput))} r="4" aria-hidden="true" />
          </svg>
          <div className="bp-nudge-axis-limits"><span>{fixed(minX, 4)}</span><span>{fixed(maxX, 4)}</span></div><div className="bp-nudge-axis-title bp-nudge-x-title">{stage.inputLabel} →</div>
          <p className="bp-nudge-scale">Each curve magnifies its own local range.</p>
          <div className="bp-nudge-pair"><div><span><i />Before</span><output>{fixed(stage.before)}</output></div><div><span><i />With nudge</span><output>{fixed(stage.after)}</output></div></div>
          <p className="bp-nudge-change" aria-live={running ? 'off' : 'polite'}>{stage.outputLabel} {stageChange < 0 ? 'falls' : 'rises'} by <strong>{fixed(Math.abs(stageChange))}</strong>.</p>
        </figure>
      </div>
      <div className={`bp-nudge-verdict${index === nudge.stages.length - 1 ? ' is-complete' : ''}`}>
        <h5>The complete run: did loss rise or fall?</h5><p>Loss <strong>{fixed(nudge.before.loss)} → {fixed(nudge.after.loss)}</strong> for a {signed(delta, 3)} change in {selected.name}.</p>
        <div><span>Measured change ÷ nudge <output data-testid="bp-nudge-secant">{signed(nudge.measuredSlope)}</output></span><span>Exact slope at the start <output data-testid="bp-nudge-analytic">{signed(nudge.gradient)}</output></span></div>
        <p>{nudge.gradient > 0 ? `A tiny increase in ${selected.name} raises loss.` : `A tiny increase in ${selected.name} lowers loss.`} These two slopes differ because the nudge has a finite size. Try ±0.005 to get closer to the slope at the starting point.</p>
      </div>
      <details className="bp-nudge-depth"><summary>Why do the local effects multiply?</summary><p>At the starting point, each operation has a local slope. Multiply those slopes to obtain the analytic loss gradient. For a finite nudge, multiply each measured output change divided by its input change; the intermediate changes cancel, leaving total loss change divided by the original nudge.</p><ol>{nudge.stages.map(node => <li key={node.id}><span>{node.inputLabel} → {node.outputLabel}</span><strong>× {signed(node.localSlope)}</strong></li>)}</ol><p>All curves and endpoints rerun this fixed teaching network. The moving dot evaluates the current operation along the changed input. No parameters are trained or saved by this check.</p><a className="bp-nudge-source" href="https://www.deeplearningbook.org/contents/mlp.html" target="_blank" rel="noreferrer">Deep Learning · §6.5.2–6.5.3: chain rule and backpropagation ↗</a><p>This primary textbook explains derivative multiplication and reuse in a computation graph. The finite-nudge relay is this panel’s local illustration.</p></details>
    </div>
  </details>;
}
