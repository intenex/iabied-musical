import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ENTRY_EXAMPLE, ENTRY_UPDATE_LIMIT, entryLoss, entryLossGradient, entryLossPoint, entryPrediction, entryPossibleRules, entryRulePoint, entryUpdateWeight, learnEntryExample, newEntryLearner, type EntryLearningStep } from './entry-neuron-model.ts';
import { useHomeMotion } from './home-motion.ts';
import { ChallengePreview } from './ChallengePreview.tsx';
import { TestCluePreview } from './TestCluePreview.tsx';
import { DecidePreview } from './DecidePreview.tsx';
import { FutureAccessPreview } from './FutureAccessPreview.tsx';
import { BuildTeachingScene } from './BuildTeachingScene.tsx';
import './home-route-illustration.css';
import './build-preview.css';

const COPY: Record<string, { action: string; undo: string; before: string; after: string }> = {
  decide: { action: 'Add: keep the park', undo: 'Try just: more homes', before: '“Build more homes.” This proposal builds over the park.', after: 'The park stays. The homes move farther away. What else matters?' },
  imagine: { action: 'Make space for nature', undo: 'Return to the first design', before: 'A city grows. What should it leave room for?', after: 'A different choice gives trees room to grow.' },
};

export function HomeRouteIllustration({ kind }: { kind: string }) {
  if (kind === 'decide') return <DecidePreview />;
  if (kind === 'build') return <BuildPreview />;
  if (kind === 'test') return <TestCluePreview />;
  if (kind === 'challenge') return <ChallengePreview />;
  if (kind === 'imagine') return <FutureAccessPreview />;
  return <IllustratedRoute kind={kind} />;
}

function PreviewMaterials({ id }: { id: string }) {
  return <defs>
    <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e2eff0"/><stop offset=".22" stopColor="#8393b2"/><stop offset=".45" stopColor="#1a1f28"/><stop offset=".65" stopColor="#b9c0ce"/><stop offset="1" stopColor="#191e27"/></linearGradient>
    <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#bcccea" stopOpacity=".24"/><stop offset=".45" stopColor="#1e232d" stopOpacity=".8"/><stop offset="1" stopColor="#0d111a"/></linearGradient>
    <radialGradient id={`${id}-halo`}><stop stopColor="currentColor" stopOpacity=".18"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
  </defs>;
}

function PreviewMotionControl({ motion }: { motion: ReturnType<typeof useHomeMotion<HTMLDivElement>> }) {
  return <button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced ? 'Route animation off: reduced motion' : motion.paused ? 'Play route illustration' : 'Pause route illustration'}>{motion.reduced ? 'Motion off' : motion.paused ? '▶ Play' : 'Ⅱ Pause'}</button>;
}

function BuildPreview() {
  const id = `build-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [model, setModel] = useState(newEntryLearner);
  const [lastStep, setLastStep] = useState<EntryLearningStep | null>(null);
  const [testInput, setTestInput] = useState(3);
  const [showPossibilities, setShowPossibilities] = useState(false);
  const [inspectionReset, setInspectionReset] = useState(0);
  const [inFlight, setInFlight] = useState(false);
  const [progress, setProgress] = useState(1);
  const pending = useRef<EntryLearningStep | null>(null);
  const elapsed = useRef(0);
  const motion = useHomeMotion<HTMLDivElement>();
  const finish = useCallback(() => {
    const step = pending.current;
    if (!step) return;
    setProgress(1); setInFlight(false);
    pending.current = null;
  }, []);
  useEffect(() => {
    if (!inFlight) return;
    if (motion.reduced) { finish(); return; }
    if (!motion.running) return;
    let frame = 0;
    let previous: number | null = null;
    const tick = (now: number) => {
      if (previous !== null) elapsed.current += Math.min(now - previous, 80);
      previous = now;
      const next = Math.min(elapsed.current / 1100, 1);
      setProgress(next);
      if (next === 1) finish();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inFlight, motion.running, motion.reduced, finish]);

  // Learn commits one real update immediately; the setting and measured water replay it.
  const visualWeight = inFlight && pending.current ? entryUpdateWeight(pending.current, progress) : model.weight;
  const visualPrediction = visualWeight * ENTRY_EXAMPLE.input;
  const prediction = entryPrediction(model, ENTRY_EXAMPLE.input);
  const testPrediction = entryPrediction(model, testInput);
  const visualTestPrediction = visualWeight * testInput;
  const previousWeight = (inFlight ? pending.current?.before.weight : lastStep?.before.weight) ?? model.weight;
  const start = entryRulePoint(0, 0);
  const end = entryRulePoint(4, visualWeight * 4);
  const oldEnd = entryRulePoint(4, previousWeight * 4);
  const teaching = entryRulePoint(2, visualPrediction);
  const target = entryRulePoint(2, 6);
  const probe = entryRulePoint(testInput, visualTestPrediction);
  const possibilities = entryPossibleRules(testInput);
  const possibleThree = entryRulePoint(testInput, possibilities.timesThree);
  const possiblePlus = entryRulePoint(testInput, possibilities.addFour);
  const display = (value: number) => String(value);
  const updates = model.updates;

  function learn() {
    if (inFlight) { finish(); return; }
    if (updates >= ENTRY_UPDATE_LIMIT) return;
    const step = learnEntryExample(model);
    if (!step) return;
    setModel(step.after); setLastStep(step);
    // An explicit action still works with motion paused, reduced, or offscreen.
    if (!motion.running) return;
    pending.current = step; elapsed.current = 0; setProgress(0); setInFlight(true);
  }
  function reset() {
    pending.current = null; elapsed.current = 0; setInFlight(false); setProgress(1);
    setModel(newEntryLearner()); setLastStep(null); setTestInput(3); setInspectionReset(value => value + 1);
  }
  function tryInput(value: number) {
    finish(); // End only the replay. Testing never commits or changes a model update.
    setTestInput(value);
  }
  function comparePossibilities(open: boolean) {
    finish();
    setShowPossibilities(open);
  }

  return <div ref={motion.ref} className="home-route-art route-build entry-learner entry-rule-lab" data-motion={motion.running ? 'running' : 'paused'} data-updates={updates} data-weight={model.weight} data-animating={inFlight} data-progress={progress.toFixed(3)} data-possibilities={showPossibilities}>
    <p className="entry-learn-example"><span>One invented nursery task</span><strong>Teach the watering machine.</strong></p>
    <div className="entry-teaching-request"><span>You set the example</span><p>For <strong>2 seedlings</strong>, dispense <strong>6 water measures.</strong></p><small>Quantities chosen only for this lesson.</small></div>
    <BuildTeachingScene id={id} weight={visualWeight} water={visualPrediction} replaying={inFlight} progress={progress}/>
    <div className="entry-machine-setting"><p>The machine’s one setting<strong>{inFlight ? 'Changing…' : <>{display(model.weight)} <span>measures per seedling</span></>}</strong></p><span>{updates} of {ENTRY_UPDATE_LIMIT}<br/>learning steps</span></div>
    <p className="entry-learn-receipt" aria-live="polite" aria-atomic="true">{inFlight ? <>One setting turns. More water reaches the batch.<span>{motion.paused ? 'Replay paused. Play or finish this step.' : 'Replaying one update. Your 6-measure mark stays fixed.'}</span></> : lastStep ? <>Same 2 seedlings: <strong>{display(lastStep.beforePrediction)} → {display(prediction)} measures.</strong><span>{updates >= ENTRY_UPDATE_LIMIT ? 'Eight steps approach your mark without reaching it. Other seedling counts remain unchecked.' : `The shortfall shrank from ${display(lastStep.error)} to ${display(6 - prediction)} measures.`}</span></> : <>Its first batch is too small.<span>Learn compares this batch with your mark, then changes one multiplier.</span></>}</p>
    <div className="entry-learn-actions"><button type="button" onClick={learn} aria-disabled={updates >= ENTRY_UPDATE_LIMIT && !inFlight}>{inFlight ? 'Finish this step' : updates >= ENTRY_UPDATE_LIMIT ? 'Eight steps applied' : updates ? 'Learn once more' : 'Learn from this example'}<span aria-hidden="true">{updates >= ENTRY_UPDATE_LIMIT && !inFlight ? '✓' : '→'}</span></button><button type="button" onClick={reset} aria-label="Reset the learning example">Reset ↺</button></div>
    <div className="entry-learn-test"><label htmlFor={`${id}-test`}>Try a different seedling count <output aria-hidden="true">{testInput}</output></label><input id={`${id}-test`} type="range" min="0" max="4" step="1" value={testInput} onChange={event => tryInput(Number(event.target.value))} aria-valuetext={`${testInput} ${testInput === 1 ? 'seedling' : 'seedlings'}`} aria-describedby={`${id}-test-result ${id}-test-boundary`}/><p id={`${id}-test-result`}>{inFlight ? <>Slide to try the machine’s updated setting.</> : <>For {testInput} {testInput === 1 ? 'seedling' : 'seedlings'}:<strong>{display(testPrediction)}</strong><span>water measures</span></>}</p><p id={`${id}-test-boundary`}>{testInput === 2 ? 'This is your teaching example. Sliding only asks for a prediction; it does not teach.' : `You gave no target for ${testInput} ${testInput === 1 ? 'seedling' : 'seedlings'}. This prediction is unchecked. Sliding does not teach.`}</p></div>
    <details className="entry-learn-math entry-rule-alternatives" onToggle={event => { if (event.target === event.currentTarget) comparePossibilities(event.currentTarget.open); }}><summary>Could another rule fit? <span aria-hidden="true">+</span></summary><p>Yes. “Multiply by 3” and “add 4” both give 6 measures for 2 seedlings. These are authored comparison rules, not extra learners.</p>
      <div className="entry-rule-heading"><span>{inFlight ? <>Replaying multiplier <strong>{display(pending.current!.before.weight)} → {display(model.weight)}</strong></> : <>The learned rule <strong>input × {display(model.weight)}</strong></>}</span><span>{updates} learning {updates === 1 ? 'step' : 'steps'}</span></div>
    <div className="entry-rule-plot">
      <span className="entry-rule-answer-axis">Answer</span>
      <svg viewBox="0 0 360 252" role="img" aria-label={`The rule is a straight line through zero. ${inFlight ? `Illustrating one adjustment from multiplier ${display(pending.current!.before.weight)} to ${display(pending.current!.after.weight)}.` : `Multiplier ${display(model.weight)}; input 2 gives ${display(prediction)}.`} The diamond at input 2, answer 6 is the only teaching target. The ring marks your test input ${testInput}.${showPossibilities ? ' Two authored possible rules, input times 3 and input plus 4, both meet the target but disagree at other inputs.' : ''}`}>
        <PreviewMaterials id={id}/>
        <defs><clipPath id={`${id}-plot`}><rect x="18" y="8" width="330" height="226" rx="3"/></clipPath></defs>
        <path d="M30 18h304v204H30Z" fill={`url(#${id}-glass)`} stroke="#8795ae4d"/>
        {[0, 3, 6, 9, 12].map(answer => <path key={answer} d={`M30 ${entryRulePoint(0, answer).y}h304`} className="entry-rule-grid"/>)}
        {[1, 2, 3, 4].map(input => <path key={input} d={`M${entryRulePoint(input, 0).x} 18v204`} className="entry-rule-grid"/>)}
        <g clipPath={`url(#${id}-plot)`}>
          {showPossibilities && <g className="entry-rule-possibilities"><path className="entry-rule-three" d="M30 222 334 18"/><path className="entry-rule-plus" d="M30 154 334 86"/><circle className="entry-rule-three" cx={possibleThree.x} cy={possibleThree.y} r="5"/><rect className="entry-rule-plus" x={possiblePlus.x - 5} y={possiblePlus.y - 5} width="10" height="10" rx="1"/></g>}
          {(lastStep || inFlight) && <path className="entry-rule-before" d={`M${start.x} ${start.y} ${oldEnd.x} ${oldEnd.y}`}/>}
          <path className="entry-rule-gap" d={`M${target.x} ${target.y}V${teaching.y}`}/>
          <path className="entry-rule-beam-shadow" d={`M${start.x} ${start.y} ${end.x} ${end.y}`}/>
          <path className="entry-rule-beam" d={`M${start.x} ${start.y} ${end.x} ${end.y}`}/>
          {[1, 2, 3, 4].map(input => { const point = entryRulePoint(input, visualWeight * input); return <circle key={input} cx={point.x} cy={point.y} r="2.5" className="entry-rule-notch"/>; })}
          <path className="entry-rule-probe-guide" d={`M${probe.x} 222V${probe.y}`}/>
          <circle className="entry-rule-probe" cx={probe.x} cy={probe.y} r="10"/>
          <circle className="entry-rule-current" cx={teaching.x} cy={teaching.y} r="5"/>
          <path className="entry-rule-target" d={`m${target.x} ${target.y - 7} 7 7-7 7-7-7Z`}/>
          <circle className="entry-rule-hinge" cx={start.x} cy={start.y} r="5"/>
        </g>
      </svg>
      {[0, 6, 12].map(answer => <span key={answer} className="entry-rule-y-tick" style={{ top: `${entryRulePoint(0, answer).y / 252 * 100}%` }}>{answer}</span>)}
      {[0, 1, 2, 3, 4].map(input => <span key={input} className="entry-rule-x-tick" style={{ left: `${entryRulePoint(input, 0).x / 360 * 100}%` }}>{input}</span>)}
      <span className="entry-rule-input-axis">Input</span>
      <span className="entry-rule-target-label">◇ Want 6</span>
    </div>
    <p className="entry-rule-key"><span><i className="entry-rule-key-answer"/> Model’s answer</span><span><i className="entry-rule-key-probe"/> Your input</span></p>
      <div className="entry-rule-hypothesis-key"><p><i className="entry-rule-three"/><span>Input × 3<strong>{testInput} × 3 = {possibilities.timesThree}</strong></span></p><p><i className="entry-rule-plus"/><span>Input + 4<strong>{testInput} + 4 = {possibilities.addFour}</strong></span></p></div><p>{testInput === 2 ? 'Slide the seedling count away from 2 to see them disagree.' : `For ${testInput} ${testInput === 1 ? 'seedling' : 'seedlings'}, they disagree. Your one example cannot tell us which amount is right.`} Our tiny model can only multiply; that restriction comes from its design.</p></details>
    <details className="entry-learn-math entry-loss-detail"><summary>How did the multiplier change? <span aria-hidden="true">+</span></summary><EntryStepInspection key={`${inspectionReset}-${lastStep?.after.updates ?? 0}`} id={id} step={lastStep ?? learnEntryExample(model)!} preview={!lastStep}/></details>
    <div className="route-preview-foot"><p>A real, tiny learning model.<br/>One example leaves other inputs unproven.</p><PreviewMotionControl motion={motion}/></div>
  </div>;
}


/** This inspection only samples the endpoints of one update; it never trains. */
function EntryStepInspection({ id, step, preview }: { id: string; step: EntryLearningStep; preview: boolean }) {
  const [trace, setTrace] = useState(0);
  const weight = entryUpdateWeight(step, trace);
  const before = entryLossPoint(step.before.weight);
  const after = entryLossPoint(step.after.weight);
  const point = entryLossPoint(weight);
  const gradient = entryLossGradient(step.before.weight);
  const tangentLeft = entryLossPoint(step.before.weight - .4, entryLoss(step.before.weight) - .4 * gradient);
  const tangentRight = entryLossPoint(step.before.weight + .4, entryLoss(step.before.weight) + .4 * gradient);
  const curve = Array.from({ length: 81 }, (_, index) => {
    const p = entryLossPoint(index / 20);
    return `${index ? 'L' : 'M'}${p.x} ${p.y}`;
  }).join(' ');
  const number = (value: number) => value.toFixed(3);
  const lossNumber = (value: number) => value.toFixed(value < .01 ? 5 : 3);
  const phase = preview ? 'Preview the first step' : `Replay learning step ${step.after.updates}`;
  return <div className="entry-loss-inspection" data-trace={trace} data-inspected-weight={weight}>
    <p className="entry-loss-phase">{phase}<span>{preview ? 'Press Learn above to apply it.' : 'This step is already applied.'} Tracing changes only this illustration.</span></p>
    <div className="entry-loss-plot">
      <span className="entry-loss-axis">Teaching loss ½ × gap²</span>
      <svg viewBox="0 0 360 190" role="img" aria-label={`Teaching loss versus multiplier. The curve has its minimum at multiplier 3. At the start of this step, the slope is ${number(gradient)}. The update moves right from ${number(step.before.weight)} to ${number(step.after.weight)}. Trace at ${Math.round(trace * 100)} percent shows multiplier ${number(weight)} with loss ${lossNumber(entryLoss(weight))}. The dashed tangent shows the slope at the start, not the path taken.`}>
        <defs><clipPath id={`${id}-loss-clip`}><rect x="30" y="18" width="304" height="140"/></clipPath><marker id={`${id}-loss-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 8 4 0 8Z" fill="currentColor"/></marker></defs>
        {[0, 9, 18].map(loss => <path key={loss} d={`M30 ${entryLossPoint(0, loss).y}H334`} className="entry-rule-grid"/>)}
        {[0, 1, 2, 3, 4].map(value => <path key={value} d={`M${entryLossPoint(value).x} 21V156`} className="entry-rule-grid"/>)}
        <g clipPath={`url(#${id}-loss-clip)`}>
          <path d={curve} className="entry-loss-curve"/>
          <path d={`M${tangentLeft.x} ${tangentLeft.y}L${tangentRight.x} ${tangentRight.y}`} className="entry-loss-tangent"/>
          <path d={`M${point.x} ${point.y}V156`} className="entry-rule-probe-guide"/>
          <circle cx={before.x} cy={before.y} r="5" className="entry-loss-before"/>
          <circle cx={after.x} cy={after.y} r="5" className="entry-loss-after"/>
          <circle cx={point.x} cy={point.y} r="8" className="entry-rule-probe"/>
        </g>
        <path d={`M${before.x} 177H${after.x}`} className="entry-loss-move" markerEnd={`url(#${id}-loss-arrow)`}/>
      </svg>
      {[0, 9, 18].map(loss => <span key={loss} className="entry-loss-y" style={{ top: `${entryLossPoint(0, loss).y / 190 * 100}%` }}>{loss}</span>)}
      {[0, 1, 2, 3, 4].map(value => <span key={value} className="entry-loss-x" style={{ left: `${entryLossPoint(value).x / 360 * 100}%` }}>{value}</span>)}
      <span className="entry-loss-multiplier">Multiplier</span>
    </div>
    <p className="entry-loss-key"><span><i/> Loss curve</span><span><i/> Starting slope</span><span><i/> One update →</span></p>
    <p className="entry-loss-reason">The gap is {number(step.error)}. Slope = −input × gap = −2 × {number(step.error)} = <strong>{number(gradient)}</strong>. It slopes down to the right, so the update increases the multiplier by <strong>{number(step.adjustment)}</strong> (−⅛ × slope).</p>
    <label className="entry-loss-trace-label" htmlFor={`${id}-trace`}>Trace this one step <output aria-hidden="true">{Math.round(trace * 100)}%</output></label>
    <input id={`${id}-trace`} className="entry-loss-trace" type="range" min="0" max="1" step="0.01" value={trace} onChange={event => setTrace(Number(event.target.value))} aria-valuetext={`${Math.round(trace * 100)} percent; illustrated multiplier ${number(weight)}, teaching loss ${lossNumber(entryLoss(weight))}`} aria-describedby={`${id}-trace-result ${id}-trace-boundary`}/>
    <p id={`${id}-trace-result`} className="entry-loss-result">Multiplier <strong>{number(weight)}</strong><span>Loss <strong>{lossNumber(entryLoss(weight))}</strong></span></p>
    <p id={`${id}-trace-boundary`} className="entry-loss-boundary">{number(step.before.weight)} → {number(step.after.weight)} is one update. Points between are a visual trace, not extra training. Fixed axes make later moves look small. Eight steps approach the target without reaching it. Lower teaching loss does not check other inputs.</p>
    <p className="entry-loss-source">Gradient descent: <a href="https://www.deeplearningbook.org/contents/optimization.html">Deep Learning, chapter 8 ↗</a></p>
  </div>;
}

function IllustratedRoute({ kind }: { kind: string }) {
  const id = `route-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [changed, setChanged] = useState(false);
  const motion = useHomeMotion<HTMLDivElement>();
  const copy = COPY[kind] ?? COPY.decide;
  return <div ref={motion.ref} className={`home-route-art route-${kind}`} data-motion={motion.running ? 'running' : 'paused'} data-changed={changed}>
    <svg viewBox="0 0 360 260" role="img" aria-label={changed ? copy.after : copy.before}>
      <defs>
        <linearGradient id={`${id}-metal`} gradientUnits="userSpaceOnUse" x1="40" y1="30" x2="310" y2="230"><stop stopColor="#e4eff0"/><stop offset=".18" stopColor="#808fad"/><stop offset=".35" stopColor="#1c212b"/><stop offset=".52" stopColor="#c6dbe2"/><stop offset=".72" stopColor="#545e72"/><stop offset="1" stopColor="#121720"/></linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c8d3e8" stopOpacity=".35"/><stop offset=".4" stopColor="#353e51" stopOpacity=".8"/><stop offset="1" stopColor="#0e131c"/></linearGradient>
        <radialGradient id={`${id}-glow`}><stop stopColor="currentColor" stopOpacity=".19"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="180" cy="133" rx="174" ry="119" fill={`url(#${id}-glow)`}/><ellipse cx="180" cy="225" rx="133" ry="16" fill="#040712" opacity=".7"/>
      {kind !== 'decide' && <path d="m41 202 136-62 143 62-136 44Z" fill={`url(#${id}-glass)`} stroke="#a9b4c7" strokeOpacity=".3" strokeWidth=".7"/>}
      {kind === 'decide' && <g className="route-wish-city">
        <text x="180" y="24" textAnchor="middle" className="route-wish-request">{changed ? 'More homes + keep the park' : 'The request: more homes'}</text>
        <path d="m25 164 136-60 127 58-137 64-126-55Z" fill="#0e121b" stroke="#7c8dac" strokeWidth=".7"/><path d="m25 164 136-60 127 58-137 57Z" fill="#39455b" stroke="#a4adbc" strokeWidth=".8"/>
        <path d="m40 164 115-52 111 52" fill="none" stroke="#c7b58e" strokeWidth="7"/>
        {[[68,147,44],[119,124,55],[176,107,43]].map(([x,y,h],i)=><g key={i}><path d={`M${x-15} ${y}v-${h}l17-8 17 8v${h}l-17 8Z`} fill="#ac8770" stroke="#ddc3a0" strokeWidth=".65"/><path d={`m${x-15} ${y-h} 17-8 17 8-17 8Z`} fill="#d6b18a" stroke="#f6d9ad" strokeWidth=".5"/><path d={`M${x+2} ${y-h+8}v${h}l17-8v-${h}`} fill="#505a6c" stroke="#b1bdb0" strokeWidth=".5"/>{[0,1].map(n=><path key={n} d={`m${x-10} ${y-h+12+n*13} 6 3v7l-6-3Zm18 1 6-3v7l-6 3Z`} fill="#ffcf8c"/>)}</g>)}
        <g className="route-wish-park"><path d="m103 177 65-30 65 30-66 31Z" fill="#497641" stroke="#bacd91" strokeWidth="1.2"/><path d="m116 177 49-22 54 23" fill="none" stroke="#e5d4a7" strokeWidth="4"/><ellipse cx="171" cy="185" rx="17" ry="8" fill="#889bbe" stroke="#bbd6c4" strokeWidth=".7"/>
          {[[125,174],[162,157],[213,178]].map(([x,y],i)=><g key={i}><path d={`M${x} ${y}v-19`} stroke="#dec298" strokeWidth="2"/><path d={`M${x-8} ${y-9}q-8-13 8-25q17 13 8 25Z`} fill="#4f9e70" stroke="#bfd1a1" strokeWidth=".8"/></g>)}
          <path d="m143 184 15 7v4l-15-7Z" fill="#d9b17b"/><circle cx="194" cy="181" r="3" fill="#edc79a"/><path d="M194 184v9m0-6-5 5m5-2 4 5" stroke="#e4b677" strokeWidth="2.5"/>
        </g>
        <g className="route-wish-proposal">{[[134,176,70],[185,153,81],[219,184,66]].map(([x,y,h],i)=><g key={i}><path d={`M${x-17} ${y}v-${h}l19-9 19 9v${h}l-19 9Z`} fill="#8eb0ef4d" stroke="#dbe7ff" strokeWidth=".8" strokeDasharray="3 2"/><path d={`m${x-17} ${y-h} 19 10 19-10m-19 10v${h}`} fill="none" stroke="#c9d8f4" strokeWidth=".7"/>{[0,1,2].map(n=><path key={n} d={`m${x-11} ${y-h+14+n*14} 9 5m11 0 9-5`} stroke="#e6efff" strokeWidth="1.3"/>)}</g>)}</g>
        <g className="route-wish-remote"><path d="m269 211 45-21 34 16-45 21Z" fill="#34415a" stroke="#a2b1cd" strokeWidth=".8"/>
          {[[298,204,38],[324,192,44]].map(([x,y,h],i)=><g key={i}><path d={`M${x-11} ${y}v-${h}l12-6 12 6v${h}l-12 6Z`} fill="#87aaec4d" stroke="#d8e4fa" strokeWidth=".8" strokeDasharray="3 2"/><path d={`m${x-11} ${y-h} 12 6 12-6m-12 6v${h}`} fill="none" stroke="#cddbf4" strokeWidth=".7"/></g>)}
          <path d="M201 201Q220 251 267 241T299 222" fill="none" stroke="#cbb992" strokeWidth="7"/><path className="route-flow" d="M201 201Q220 251 267 241T299 222" fill="none" stroke="#fff0bd" strokeWidth="1.5"/>
        </g>
        <text x="165" y="235" textAnchor="middle" className="route-wish-label">{changed ? 'Park kept' : 'Park left out'}</text><text x="291" y="266" textAnchor="middle" className="route-wish-distance">Longer journey</text>
      </g>}
      {kind === 'imagine' && <g>
        <circle cx="252" cy="65" r="23" fill="currentColor" opacity=".65"/><path d="M55 193 180 138l131 53-127 50Z" fill="#1d222c" stroke="#8897b2" strokeWidth=".8"/>
        {[[91,178,70],[148,161,91],[215,190,65]].map(([x,y,h],i)=><g className={`route-city-building route-city-${i}`} key={i}><path d={`M${x} ${y}v${-h}l30-13 25 13v${h}l-25 13Z`} fill={`url(#${id}-metal)`} stroke="#c3d7df" strokeWidth=".7"/><path d={`m${x} ${y-h} 25 12 30-12m-30 12v${h}`} fill="none" stroke="#d0e1e7" strokeWidth=".6"/>{[0,1,2].map(n=><path key={n} d={`m${x+5} ${y-h+21+n*16} 15 7`} stroke="currentColor" strokeWidth="2"/>)}</g>)}
        <g className="route-future-trees" fill="#6a88c2" stroke="#b0d3b3" strokeWidth=".7">{[[122,211],[211,213],[278,186]].map(([x,y])=><g key={x}><path d={`M${x} ${y}v-27`} stroke="#c7bd94" strokeWidth="2"/><path d={`M${x-12} ${y-12}Q${x-18} ${y-30} ${x} ${y-44}Q${x+19} ${y-30} ${x+12} ${y-12}Z`}/></g>)}</g>
        <path d="m67 197 62-24 54 25 95-30" fill="none" stroke="#9cbdad" strokeWidth="4" opacity=".6"/>
      </g>}
    </svg>
    <p className="home-route-caption" aria-live="polite">{changed ? copy.after : copy.before}</p>
    <div className="home-route-controls"><button type="button" className="home-route-try" aria-pressed={changed} onClick={() => setChanged(value => !value)}>{changed ? copy.undo : copy.action}<span aria-hidden="true">↗</span></button><button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced ? 'Route animation off: reduced motion' : motion.paused ? 'Play route illustration' : 'Pause route illustration'}>{motion.reduced ? 'Motion off' : motion.paused ? '▶ Play' : 'Ⅱ Pause'}</button></div>
  </div>;
}
