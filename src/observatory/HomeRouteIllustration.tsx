import { useId, useState, type CSSProperties } from 'react';
import { ENTRY_EXAMPLE, ENTRY_UPDATE_LIMIT, entryPrediction, learnEntryExample, newEntryLearner, type EntryLearningStep } from './entry-neuron-model.ts';
import { useHomeMotion } from './home-motion.ts';
import { ChallengePreview } from './ChallengePreview.tsx';
import { TestCluePreview } from './TestCluePreview.tsx';
import { DecidePreview } from './DecidePreview.tsx';
import { FutureAccessPreview } from './FutureAccessPreview.tsx';
import './home-route-illustration.css';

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
    <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e2eff0"/><stop offset=".22" stopColor="#7399ab"/><stop offset=".45" stopColor="#173347"/><stop offset=".65" stopColor="#abc5ce"/><stop offset="1" stopColor="#163147"/></linearGradient>
    <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#99d9dc" stopOpacity=".24"/><stop offset=".45" stopColor="#173e4b" stopOpacity=".8"/><stop offset="1" stopColor="#071a2b"/></linearGradient>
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
  const motion = useHomeMotion<HTMLDivElement>();
  const prediction = entryPrediction(model, ENTRY_EXAMPLE.input);
  const testPrediction = entryPrediction(model, testInput);
  const display = (value: number) => value.toFixed(2);
  function learn() {
    const step = learnEntryExample(model);
    if (!step) return;
    setModel(step.after); setLastStep(step);
  }
  function reset() { setModel(newEntryLearner()); setLastStep(null); setTestInput(3); }
  return <div className="home-route-art route-build entry-learner" data-motion={motion.running ? 'running' : 'paused'} data-updates={model.updates} data-weight={model.weight}>
    <p className="entry-learn-example"><span>One teaching example</span><strong>Show 2. Ask for 6.</strong></p>
    <div className="entry-learn-mechanism" ref={motion.ref}>
      <svg viewBox="0 0 360 142" role="img" aria-label={`Training input 2, multiplier ${display(model.weight)}, prediction ${display(prediction)}, target 6. ${lastStep ? `Before learning: multiplier ${display(lastStep.before.weight)}, prediction ${display(lastStep.beforePrediction)}.` : 'No learning steps yet.'}`}>
        <PreviewMaterials id={id}/>
        <path d="m16 112 157-53 169 53-159 28Z" fill={`url(#${id}-glass)`} stroke="#82a8b9" strokeOpacity=".3"/>
        <path d="M77 66h48m108 0h45" fill="none" stroke="#3c6673" strokeWidth="4"/>
        <g><circle cx="48" cy="66" r="28" fill={`url(#${id}-metal)`} stroke="#bddce1"/><circle cx="48" cy="66" r="23" fill="#0a2430"/><text className="entry-learn-value" x="48" y="75" textAnchor="middle">2</text><text className="entry-learn-label" x="48" y="123" textAnchor="middle">INPUT</text></g>
        <g><path d="m124 29 54-19 55 19v69l-55 21-54-21Z" fill={`url(#${id}-metal)`} stroke="#c0dce0"/><path d="m124 29 54 22 55-22m-55 22v68" fill="none" stroke="#b6d5dc" strokeWidth=".7"/><rect x="130" y="48" width="97" height="39" rx="4" fill="#092431" stroke="#9bc9c7" strokeWidth=".7"/><text className="entry-learn-weight" x="178" y="74" textAnchor="middle">× {display(model.weight)}</text><text className="entry-learn-label" x="178" y="138" textAnchor="middle">MULTIPLIER</text></g>
        <g><circle cx="310" cy="66" r="32" fill={`url(#${id}-metal)`} stroke="#c0dce0"/><circle cx="310" cy="66" r="27" fill="#0a2430"/><text className="entry-learn-value" x="310" y="74" textAnchor="middle">{display(prediction)}</text><text className="entry-learn-label" x="310" y="123" textAnchor="middle">ANSWER</text></g>
        {lastStep && <g key={model.updates} className="entry-learn-signal" fill="none" stroke="currentColor" strokeWidth="3"><path className="entry-learn-send" d="M79 66h43"/><path className="entry-learn-send entry-learn-send-out" d="M235 66h41"/></g>}
      </svg>
      <div className="entry-learn-comparison" aria-label="Prediction compared with the teaching example" style={{ '--entry-before': `${(lastStep?.beforePrediction ?? prediction) / 6 * 100}%`, '--entry-after': `${prediction / 6 * 100}%` } as CSSProperties}>
        <div className="entry-learn-comparison-labels"><span>{lastStep ? <>Before <b>{display(lastStep.beforePrediction)}</b></> : <>First answer <b>{display(prediction)}</b></>}</span><span>Target <b>6.00</b></span></div>
        <div className="entry-learn-track" aria-hidden="true"><span className="entry-learn-gap"/><i className="entry-learn-before"/><i key={model.updates} className="entry-learn-now"/><i className="entry-learn-target"/></div>
        <p className="entry-learn-receipt" aria-live="polite" aria-atomic="true">{lastStep ? <>Learning step {model.updates}: <strong>{display(lastStep.beforePrediction)} → {display(prediction)}</strong><span>Multiplier {display(lastStep.before.weight)} → {display(model.weight)}. Closer to 6.</span></> : <>The answer is <strong>{display(6 - prediction)} too low.</strong><span>Learning will change the multiplier.</span></>}</p>
      </div>
    </div>
    <div className="entry-learn-actions"><button type="button" onClick={learn} disabled={model.updates >= ENTRY_UPDATE_LIMIT}>{model.updates >= ENTRY_UPDATE_LIMIT ? '8 steps complete' : model.updates ? 'Learn once more' : 'Learn from this example'}<span aria-hidden="true">→</span></button><button type="button" onClick={reset} aria-label="Reset the learning example">Reset ↺</button></div>
    <div className="entry-learn-test"><label htmlFor={`${id}-test`}>Try another input <output aria-hidden="true">{testInput}</output></label><input id={`${id}-test`} type="range" min="0" max="4" step="1" value={testInput} onChange={event => setTestInput(Number(event.target.value))} aria-describedby={`${id}-test-result ${id}-test-boundary`}/><p id={`${id}-test-result`}>Input {testInput} <span aria-hidden="true">→</span> answer <strong>{display(testPrediction)}</strong></p><p id={`${id}-test-boundary`}>Testing uses the current multiplier. It does not teach.</p></div>
    <details className="entry-learn-math"><summary>How did the multiplier change? <span aria-hidden="true">+</span></summary><p>Only one number can change: the multiplier. Each step reduces squared error on the teaching example.</p>{lastStep ? <p>Error: 6 − {lastStep.beforePrediction} = {lastStep.error}.<br/>Adjustment: ⅛ × 2 × {lastStep.error} = {lastStep.adjustment}.<br/>New multiplier: {model.weight}.</p> : <p>Prediction = input × multiplier.<br/>Adjustment = ⅛ × input × (target − prediction).</p>}<p>Values shown are rounded. One example cannot establish the right rule for other inputs.</p></details>
    <div className="route-preview-foot"><p>A tiny model with one learned multiplier.<br/>This is not a test of a powerful AI.</p><PreviewMotionControl motion={motion}/></div>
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
        <linearGradient id={`${id}-metal`} gradientUnits="userSpaceOnUse" x1="40" y1="30" x2="310" y2="230"><stop stopColor="#e4eff0"/><stop offset=".18" stopColor="#7195a7"/><stop offset=".35" stopColor="#1b374b"/><stop offset=".52" stopColor="#c6dbe2"/><stop offset=".72" stopColor="#3f627b"/><stop offset="1" stopColor="#132337"/></linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b6d9ea" stopOpacity=".35"/><stop offset=".4" stopColor="#214259" stopOpacity=".8"/><stop offset="1" stopColor="#0c1c30"/></linearGradient>
        <radialGradient id={`${id}-glow`}><stop stopColor="currentColor" stopOpacity=".19"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="180" cy="133" rx="174" ry="119" fill={`url(#${id}-glow)`}/><ellipse cx="180" cy="225" rx="133" ry="16" fill="#020812" opacity=".7"/>
      {kind !== 'decide' && <path d="m41 202 136-62 143 62-136 44Z" fill={`url(#${id}-glass)`} stroke="#98b9ca" strokeOpacity=".3" strokeWidth=".7"/>}
      {kind === 'decide' && <g className="route-wish-city">
        <text x="180" y="24" textAnchor="middle" className="route-wish-request">{changed ? 'MORE HOMES + KEEP THE PARK' : 'THE REQUEST: MORE HOMES'}</text>
        <path d="m25 164 136-60 127 58-137 64-126-55Z" fill="#0a1b2a" stroke="#6b93a4" strokeWidth=".7"/><path d="m25 164 136-60 127 58-137 57Z" fill="#294c48" stroke="#95b4ae" strokeWidth=".8"/>
        <path d="m40 164 115-52 111 52" fill="none" stroke="#c7b58e" strokeWidth="7"/>
        {[[68,147,44],[119,124,55],[176,107,43]].map(([x,y,h],i)=><g key={i}><path d={`M${x-15} ${y}v-${h}l17-8 17 8v${h}l-17 8Z`} fill="#ac8770" stroke="#ddc3a0" strokeWidth=".65"/><path d={`m${x-15} ${y-h} 17-8 17 8-17 8Z`} fill="#d6b18a" stroke="#f6d9ad" strokeWidth=".5"/><path d={`M${x+2} ${y-h+8}v${h}l17-8v-${h}`} fill="#455f62" stroke="#b1bdb0" strokeWidth=".5"/>{[0,1].map(n=><path key={n} d={`m${x-10} ${y-h+12+n*13} 6 3v7l-6-3Zm18 1 6-3v7l-6 3Z`} fill="#ffcf8c"/>)}</g>)}
        <g className="route-wish-park"><path d="m103 177 65-30 65 30-66 31Z" fill="#497641" stroke="#bacd91" strokeWidth="1.2"/><path d="m116 177 49-22 54 23" fill="none" stroke="#e5d4a7" strokeWidth="4"/><ellipse cx="171" cy="185" rx="17" ry="8" fill="#70a5a9" stroke="#bbd6c4" strokeWidth=".7"/>
          {[[125,174],[162,157],[213,178]].map(([x,y],i)=><g key={i}><path d={`M${x} ${y}v-19`} stroke="#dec298" strokeWidth="2"/><path d={`M${x-8} ${y-9}q-8-13 8-25q17 13 8 25Z`} fill="#4f9e70" stroke="#bfd1a1" strokeWidth=".8"/></g>)}
          <path d="m143 184 15 7v4l-15-7Z" fill="#d9b17b"/><circle cx="194" cy="181" r="3" fill="#edc79a"/><path d="M194 184v9m0-6-5 5m5-2 4 5" stroke="#e4b677" strokeWidth="2.5"/>
        </g>
        <g className="route-wish-proposal">{[[134,176,70],[185,153,81],[219,184,66]].map(([x,y,h],i)=><g key={i}><path d={`M${x-17} ${y}v-${h}l19-9 19 9v${h}l-19 9Z`} fill="#73b8e94d" stroke="#c4efff" strokeWidth=".8" strokeDasharray="3 2"/><path d={`m${x-17} ${y-h} 19 10 19-10m-19 10v${h}`} fill="none" stroke="#b2dffa" strokeWidth=".7"/>{[0,1,2].map(n=><path key={n} d={`m${x-11} ${y-h+14+n*14} 9 5m11 0 9-5`} stroke="#d7f4ff" strokeWidth="1.3"/>)}</g>)}</g>
        <g className="route-wish-remote"><path d="m269 211 45-21 34 16-45 21Z" fill="#214752" stroke="#83bbcb" strokeWidth=".8"/>
          {[[298,204,38],[324,192,44]].map(([x,y,h],i)=><g key={i}><path d={`M${x-11} ${y}v-${h}l12-6 12 6v${h}l-12 6Z`} fill="#69b3e54d" stroke="#c3ebfa" strokeWidth=".8" strokeDasharray="3 2"/><path d={`m${x-11} ${y-h} 12 6 12-6m-12 6v${h}`} fill="none" stroke="#b5e2f7" strokeWidth=".7"/></g>)}
          <path d="M201 201Q220 251 267 241T299 222" fill="none" stroke="#cbb992" strokeWidth="7"/><path className="route-flow" d="M201 201Q220 251 267 241T299 222" fill="none" stroke="#fff0bd" strokeWidth="1.5"/>
        </g>
        <text x="165" y="235" textAnchor="middle" className="route-wish-label">{changed ? 'PARK KEPT' : 'PARK LEFT OUT'}</text><text x="291" y="266" textAnchor="middle" className="route-wish-distance">LONGER JOURNEY</text>
      </g>}
      {kind === 'imagine' && <g>
        <circle cx="252" cy="65" r="23" fill="currentColor" opacity=".65"/><path d="M55 193 180 138l131 53-127 50Z" fill="#183d3d" stroke="#769f9f" strokeWidth=".8"/>
        {[[91,178,70],[148,161,91],[215,190,65]].map(([x,y,h],i)=><g className={`route-city-building route-city-${i}`} key={i}><path d={`M${x} ${y}v${-h}l30-13 25 13v${h}l-25 13Z`} fill={`url(#${id}-metal)`} stroke="#c3d7df" strokeWidth=".7"/><path d={`m${x} ${y-h} 25 12 30-12m-30 12v${h}`} fill="none" stroke="#d0e1e7" strokeWidth=".6"/>{[0,1,2].map(n=><path key={n} d={`m${x+5} ${y-h+21+n*16} 15 7`} stroke="currentColor" strokeWidth="2"/>)}</g>)}
        <g className="route-future-trees" fill="#499b7c" stroke="#b0d3b3" strokeWidth=".7">{[[122,211],[211,213],[278,186]].map(([x,y])=><g key={x}><path d={`M${x} ${y}v-27`} stroke="#c7bd94" strokeWidth="2"/><path d={`M${x-12} ${y-12}Q${x-18} ${y-30} ${x} ${y-44}Q${x+19} ${y-30} ${x+12} ${y-12}Z`}/></g>)}</g>
        <path d="m67 197 62-24 54 25 95-30" fill="none" stroke="#9cbdad" strokeWidth="4" opacity=".6"/>
      </g>}
    </svg>
    <p className="home-route-caption" aria-live="polite">{changed ? copy.after : copy.before}</p>
    <div className="home-route-controls"><button type="button" className="home-route-try" aria-pressed={changed} onClick={() => setChanged(value => !value)}>{changed ? copy.undo : copy.action}<span aria-hidden="true">↗</span></button><button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced ? 'Route animation off: reduced motion' : motion.paused ? 'Play route illustration' : 'Pause route illustration'}>{motion.reduced ? 'Motion off' : motion.paused ? '▶ Play' : 'Ⅱ Pause'}</button></div>
  </div>;
}
