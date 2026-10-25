import { useId, useMemo, useRef, useState } from 'react';
import { canContinueTask, toolRouteAt, type LabSettings, type Sample, type SampleStage, type ToolConstraints } from './objection-scene-model.ts';
import { BASELINE_LAB, materialComparison, materialLabAt, materialLabTrace, materialStation, type MaterialLabTrace } from './material-lab-trace.ts';
import './objection-scenes.css';
import { DistributedDefense } from './DistributedDefense.tsx';
import { ResearchFeedback } from './ResearchFeedback.tsx';
import { ResourceAppetite } from './ResourceAppetite.tsx';
import { TaskHorizon } from './TaskHorizon.tsx';
import { CorrectionWindowLab } from './CorrectionWindowLab.tsx';
import { FailureOverlapLab } from './FailureOverlapLab.tsx';
import { MoralConcernLab } from './MoralConcernLab.tsx';

export const hasObjectionScene = (id: string) => id === 'bounded-agency' || id === 'physical-friction' || id === 'distributed-defense' || id === 'slow-feedback' || id === 'satiation' || id === 'scaling-ceiling' || id === 'iteration' || id === 'certainty' || id === 'moral-learning';

function StationIcon({ kind }: { kind: 'model' | 'paper' | 'review' | 'shelf' | 'memory' | 'design' | 'make' | 'test' | 'result' }) {
  return <svg viewBox="0 0 84 76" aria-hidden="true" focusable="false">
    {kind === 'model' ? <><path d="m42 8 27 15v30L42 68 15 53V23ZM15 23l27 15 27-15M42 38v30"/><path d="m28 30 7 4m14 0 7-4M31 49l11 6 11-6"/></> : null}
    {kind === 'paper' || kind === 'design' ? <><path d="M23 7h28l12 13v48H23ZM51 7v15h12M32 32h22M32 42h22M32 52h13"/>{kind === 'design' ? <path d="m50 53 15-21 6 5-15 21-8 4z"/> : null}</> : null}
    {kind === 'review' ? <><circle cx="42" cy="20" r="10"/><path d="M21 57V45c0-15 42-15 42 0v12M28 65h28M28 47v12m28-12v12"/><path d="m64 14 7 7-7 7M70 21H58"/></> : null}
    {kind === 'shelf' ? <><path d="M11 12v56m62-56v56M11 36h62M11 62h62"/><rect x="20" y="18" width="17" height="18" rx="2"/><rect x="46" y="43" width="18" height="19" rx="2"/><path d="M28 18v8m27 17v8"/></> : null}
    {kind === 'memory' ? <><path d="M20 16h44v13H20zM20 34h44v13H20zM20 52h44v13H20zM28 22h4m-4 18h4m-4 18h4"/></> : null}
    {kind === 'make' ? <><path d="M13 65h59M20 65V18h44v47M20 29h44M31 18V9h22v9M42 29v15m-8 4h16v12H34z"/><path d="m28 38 5 5m23-5-5 5"/></> : null}
    {kind === 'test' ? <><path d="M17 65h53M30 9h17v9H30zM39 18v24l-15 9m15-16 16 11M24 51h32M60 22v31c0 9-8 12-18 12M22 58h34"/><circle cx="39" cy="43" r="4"/></> : null}
    {kind === 'result' ? <><path d="M20 8h44v60H20zM29 21h25M29 32h25M29 43h9"/><path d="m40 51 6 6 12-15"/></> : null}
  </svg>;
}

function BoundedToolScene() {
  const [settings, setSettings] = useState<ToolConstraints>({ ongoingTask: false, automaticAction: false });
  const [step, setStep] = useState(0);
  const [cycles, setCycles] = useState(1);
  const scene = useRef<HTMLDivElement>(null);
  const uid = `bounded-${useId().replace(/:/g, '')}`;
  const route = toolRouteAt(step, settings);
  const done = step >= 3;
  const canContinue = canContinueTask(step, settings);
  function change(next: ToolConstraints) { setSettings(next); setStep(0); setCycles(1); }
  function advance() {
    if (canContinue) { setStep(1); setCycles(value => value + 1); }
    else setStep(value => Math.min(3, value + 1));
    requestAnimationFrame(() => scene.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  }
  const status = route === 'ready' ? 'A person asks: “Suggest what to restock.” Follow one request through the same model.'
    : route === 'thinking' ? `Request ${cycles}: the model prepares a restocking suggestion. Its reasoning ability has not changed.`
    : route === 'proposal' ? 'A useful suggestion exists. A suggestion is still different from permission to place an order.'
    : route === 'review' ? 'The automatic route stops at the permission gate. A person must decide what happens next; their review can still fail.'
    : 'The open tool route places the toy order. Someone chose to allow that access; intelligence alone did not grant it.';
  return <section className="os-scene os-bounded" aria-labelledby={`${uid}-title`} data-route={route} data-ongoing={settings.ongoingTask} data-automatic={settings.automaticAction}>
    <p className="os-eyebrow">Try it · a simplified example</p>
    <h3 id={`${uid}-title`}>A useful answer. Who gets to act?</h3>
    <p className="os-intro">Keep the model the same. Change the boundaries around a small restocking job.</p>
    <fieldset className="os-tool-controls"><legend>Choose what the AI can do</legend>
      <label><input type="checkbox" checked={settings.ongoingTask} onChange={event => change({ ...settings, ongoingTask: event.target.checked })}/><span><strong>Keep an ongoing task</strong><small>Remember this job and initiate another check.</small></span></label>
      <label><input type="checkbox" checked={settings.automaticAction} onChange={event => change({ ...settings, automaticAction: event.target.checked })}/><span><strong>Allow automatic orders</strong><small>Open the external action route.</small></span></label>
    </fieldset>
    <div className="os-working-view" ref={scene}><div className="os-tool-floor">
      <div className={`os-tool-station os-model${step >= 1 ? ' is-active' : ''}`}><StationIcon kind="model"/><span>The same model</span></div>
      <div className={`os-tool-station os-proposal${step >= 2 ? ' is-active' : ''}`}><StationIcon kind="paper"/><span>Suggestion</span></div>
      <div className={`os-tool-station os-gate${route === 'review' ? ' is-active' : ''}`}><StationIcon kind="review"/><span>Person decides</span><small>{settings.automaticAction ? 'Automatic route bypasses this gate' : 'Automatic action is blocked'}</small></div>
      <div className={`os-tool-station os-shelf${route === 'acted' ? ' is-active' : ''}`}><StationIcon kind="shelf"/><span>External order</span>{!settings.automaticAction ? <i className="os-locked" aria-hidden="true">×</i> : null}</div>
      {step > 0 ? <div key={`${cycles}-${step}`} className={`os-travel os-travel-${route}`} aria-hidden="true"><i/>{route === 'thinking' ? 'request' : route === 'acted' ? 'order' : 'plan'}</div> : null}
      <svg className="os-tool-wires" viewBox="0 0 560 300" preserveAspectRatio="none" aria-hidden="true"><path className={step >= 2 ? 'is-lit' : ''} d="M128 75H215"/><path className={route === 'review' ? 'is-lit' : ''} d="M280 119V195"/><path className={settings.automaticAction ? 'is-open' : 'is-closed'} d="M345 75H444"/>{!settings.automaticAction ? <path className="os-barrier" d="M383 58v34m10-34v34M378 97l20-44"/> : null}<path className={`os-loop ${settings.ongoingTask ? 'is-open' : ''}`} d="M240 119H175V248H60V75H68m-8-7 8 7-8 7"/></svg>
      <div className={`os-memory${settings.ongoingTask ? ' is-active' : ''}`}><StationIcon kind="memory"/><span>{settings.ongoingTask ? 'Job retained · another check can start' : 'Task ends after this request'}</span></div>
    </div>
    <div className="os-actions"><button type="button" className="ob-button" disabled={done && !canContinue} onClick={advance}>{canContinue ? 'Start the next check ↶' : done ? settings.automaticAction ? 'Toy order placed' : 'Waiting for a person' : step === 0 ? 'Send one request →' : step === 1 ? 'See the suggestion →' : 'Follow the action route →'}</button><button type="button" className="os-reset" onClick={() => { setStep(0); setCycles(1); }}>Reset route</button></div>
    <p className="os-status" role="status" aria-live="polite">{status}</p>
    </div>
    {done ? <div className="os-implication"><strong>{settings.ongoingTask ? 'Memory keeps the task going.' : 'A single request can end here.'} {settings.automaticAction ? 'Tool access opens the action route.' : 'Memory alone does not open tool access.'}</strong><p>Giving useful answers does not automatically give a system permission to act on its own. The book asks whether people will keep these limits when agents that keep working are profitable.</p></div> : null}
    <details className="os-limits"><summary>What this toy leaves out</summary><p>The routes are enforced by this drawing, not by a tested AI system. A suggestion can still mislead its reader; human review can fail; other channels, composition, or changed permissions can break a real boundary. This demonstrates a distinction to investigate, not a safety certification or a model’s inner goals.</p></details>
  </section>;
}

const materialStations = ['Design', 'Make', 'Test', 'Result'];
const stageLabels: Record<SampleStage, string> = { idea: 'needs a design', design: 'design ready', making: 'making a specimen', waiting: 'waiting for a test bench', setup: 'setting up the test', observing: 'observing the test', result: 'test recorded' };

function MaterialMark({ sample }: { sample: Sample }) {
  const paper = sample.stage === 'idea' || sample.stage === 'design' || sample.stage === 'result';
  return <svg className="os-trace-token" viewBox="0 0 36 40" aria-hidden="true">
    {paper ? <><path d="M7 3h15l7 7v27H7ZM22 3v8h7"/>{sample.stage === 'result' ? <path className="os-trace-check" d="m11 23 5 5 10-12"/> : sample.stage === 'idea' ? <path className="os-trace-question" d="M14 18c0-6 10-6 10 0 0 4-6 3-6 7m0 4v1"/> : <path d="M12 17h12m-12 6h12m-12 6h7"/>}</> : <><path d="m4 13 14-8 14 8-14 8Zm0 0v16l14 8 14-8V13M18 21v16"/>{sample.stage === 'waiting' && <path className="os-trace-wait" d="M11 25h1m5 3h1m5-3h1"/>}{sample.stage === 'setup' && <path className="os-trace-setup" d="M1 17h5v15H1m34-15h-5v15h5"/>}{sample.stage === 'observing' && <g className="os-trace-observing"><path d="M8 25q10-13 20 0-10 13-20 0Z"/><circle cx="18" cy="25" r="3"/></g>}</>}
  </svg>;
}

function MaterialLane({ trace, baseline, step, selected, onSelect }: { trace: MaterialLabTrace; baseline: boolean; step: number; selected: string; onSelect: (id: string) => void }) {
  const samples = materialLabAt(trace, step);
  const results = samples.filter(sample => sample.stage === 'result').length;
  const sample = samples.find(item => item.id === selected)!;
  const description = `${trace.settings.quickDesign ? 'Designs together' : 'Designs one at a time'} · ${trace.settings.benches === 1 ? 'one test bench' : 'two test benches'}`;
  return <section className={`os-trace-lane${baseline ? ' is-baseline' : ''}`} aria-label={`${baseline ? 'Starting' : 'Changed'} lab`} data-lab={baseline ? 'baseline' : 'changed'} data-results={results}>
    <header><div><h4>{baseline ? 'Starting lab' : 'Changed lab'}</h4><p>{description}</p></div><p className="os-trace-count"><strong>{results}<span> / 3</span></strong><span>results</span></p></header>
    <div className="os-trace-track-head" aria-hidden="true"><span/>{materialStations.map(station => <span key={station}>{station}</span>)}</div>
    <div className="os-trace-tracks">{samples.map(item => <button key={item.id} type="button" className="os-trace-track" data-stage={item.stage} aria-pressed={selected === item.id} aria-label={`Follow material ${item.id}: ${stageLabels[item.stage]}${item.bench ? `, bench ${item.bench}` : ''}`} onClick={() => onSelect(item.id)}>
      <span className="os-trace-id">{item.id}</span>{materialStations.map((station, index) => <span className="os-trace-cell" aria-hidden="true" data-current={materialStation(item.stage) === index} key={station}>{materialStation(item.stage) === index && <span className={`os-trace-piece is-${item.stage}`}><MaterialMark sample={item}/>{item.bench && <small>{item.bench}</small>}</span>}</span>)}
    </button>)}</div>
    <p className="os-trace-selected"><strong>Material {selected}:</strong> {stageLabels[sample.stage]}{sample.bench ? ` on bench ${sample.bench}` : ''}.</p>
    <p className="os-trace-finish">{step >= trace.finishStep ? 'All results recorded at' : 'All results arrive at'} <strong>step {trace.finishStep}</strong>.</p>
  </section>;
}

/** On phones, compare each specimen in neighboring rows instead of two distant boards. */
function MaterialMobilePair({ baseline, changed, step, selected, onSelect }: { baseline: MaterialLabTrace; changed: MaterialLabTrace; step: number; selected: string; onSelect: (id: string) => void }) {
  const runs=[{name:'Starting',trace:baseline},{name:'Changed',trace:changed}];
  return <div className="os-mobile-pair" aria-label="Both labs, material by material">
    <div className="os-mobile-totals">{runs.map(run=><div key={run.name}><strong>{run.name} lab</strong><span>{materialLabAt(run.trace,step).filter(s=>s.stage==='result').length} / 3 results</span><small>Finishes at step {run.trace.finishStep}</small></div>)}</div>
    <div className="os-trace-track-head" aria-hidden="true"><span/>{materialStations.map(station=><span key={station}>{station}</span>)}</div>
    {['A','B','C'].map(id=><div className="os-mobile-specimen" key={id} data-selected={selected===id}>{runs.map(run=>{
      const sample=materialLabAt(run.trace,step).find(s=>s.id===id)!;
      return <button type="button" className="os-trace-track" key={run.name} data-stage={sample.stage} aria-pressed={selected===id} aria-label={`${run.name} lab, follow material ${id}: ${stageLabels[sample.stage]}${sample.bench?`, bench ${sample.bench}`:''}`} onClick={()=>onSelect(id)}><span className="os-trace-id"><b>{id}</b><small>{run.name}</small></span>{materialStations.map((station,index)=><span className="os-trace-cell" key={station} aria-hidden="true">{materialStation(sample.stage)===index&&<span className={`os-trace-piece is-${sample.stage}`}><MaterialMark sample={sample}/>{sample.bench&&<small>{sample.bench}</small>}</span>}</span>)}</button>;
    })}</div>)}
    <div className="os-mobile-status">{runs.map(run=>{const sample=materialLabAt(run.trace,step).find(s=>s.id===selected)!;return <p key={run.name}><strong>{run.name} · {selected}:</strong> {stageLabels[sample.stage]}{sample.bench?` on bench ${sample.bench}`:''}.</p>})}</div>
  </div>;
}

function PhysicalFrictionScene() {
  const [settings, setSettings] = useState<LabSettings>({ quickDesign: true, benches: 1 });
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState('A');
  const uid = `friction-${useId().replace(/:/g, '')}`;
  const baseline = useMemo(() => materialLabTrace(BASELINE_LAB), []);
  const changed = useMemo(() => materialLabTrace(settings), [settings.quickDesign, settings.benches]);
  const lastStep = Math.max(baseline.finishStep, changed.finishStep);
  const comparisonStep = Math.min(baseline.finishStep, changed.finishStep);
  const outcome = materialComparison(changed);
  function change(next: LabSettings) { setSettings(next); setStep(0); }
  function move(next: number) { setStep(Math.max(0, Math.min(lastStep, next))); }
  const baselineSamples = materialLabAt(baseline, step), changedSamples = materialLabAt(changed, step);
  const baselineSample = baselineSamples.find(item => item.id === selected)!;
  const changedSample = changedSamples.find(item => item.id === selected)!;
  const status = `Step ${step}. Material ${selected}: starting lab ${stageLabels[baselineSample.stage]}; changed lab ${stageLabels[changedSample.stage]}.`;
  return <section className="os-scene os-material os-material-comparison" aria-labelledby={`${uid}-title`}>
    <p className="os-eyebrow">Try it · a simplified example</p>
    <h3 id={`${uid}-title`}>Which change actually finishes the work sooner?</h3>
    <p className="os-intro">Follow the same three materials in two labs. Prepare designs earlier, add a test bench, or try both. Each lab still makes only one specimen at a time.</p>
    <fieldset className="os-lab-controls"><legend>Change the second lab</legend>
      <label><input type="checkbox" checked={settings.quickDesign} onChange={event => change({ ...settings, quickDesign: event.target.checked })}/><span><strong>Prepare all designs together</strong><small>Make all three designs ready at step 1.</small></span></label>
      <label><input type="checkbox" checked={settings.benches === 2} onChange={event => change({ ...settings, benches: event.target.checked ? 2 : 1 })}/><span><strong>Add a second test bench</strong><small>Test two specimens at once.</small></span></label>
    </fieldset>
    <div className="os-lab-comparison">
      <div className="os-shared-clock"><div className="os-clock-title"><strong>One shared teaching step</strong><output htmlFor={`${uid}-step`}>{step} / {lastStep}</output></div>
        <label className="os-clock-slider" htmlFor={`${uid}-step`}><span className="ob-sr-only">Compare the labs at a teaching step</span><input id={`${uid}-step`} type="range" min="0" max={lastStep} step="1" value={step} onChange={event => move(Number(event.target.value))}/></label>
        <div className="os-clock-actions"><button type="button" disabled={step === 0} onClick={() => move(step - 1)}>← Previous</button><button type="button" disabled={step === lastStep} onClick={() => move(step + 1)}>{step === 0 ? 'Start the work' : 'Next step'} →</button><button type="button" onClick={() => move(step >= comparisonStep ? 0 : comparisonStep)}>{step >= comparisonStep ? 'Start again ↺' : 'Compare the finish'}</button></div>
        <p>These steps have no real time scale. Changing a setting restarts both labs.</p>
      </div>
      <div className="os-lab-pair"><MaterialLane trace={baseline} baseline step={step} selected={selected} onSelect={setSelected}/><MaterialLane trace={changed} baseline={false} step={step} selected={selected} onSelect={setSelected}/></div>
      <MaterialMobilePair baseline={baseline} changed={changed} step={step} selected={selected} onSelect={setSelected}/>
      <p className="os-trace-hint">Choose A, B or C in either lab to follow the same material in both. A ? needs a design; a lined page is ready. Brackets mean test setup; an eye means observation. Dashed specimens wait for a bench; small numbers identify benches.</p>
      <p className="ob-sr-only" role="status">{status}</p>
    </div>
    <div className="os-implication os-comparison-outcome"><strong>{outcome.title}</strong><p>{outcome.explanation}</p><p>Every result still needs a made specimen, test setup and observation. Earlier plans and more physical capacity change different parts of the work.</p></div>
    <details className="os-limits"><summary>What this toy leaves out</summary><p>These are authored workflow steps, not hours, measured speedups or forecasts. This example assumes one sample-making station and physical validation of each material. Better validated simulations could replace some experiments; better tools could change every stage. A recorded observation is not proof that a material works. The book’s reply is that better models and tools could reduce or parallelize the work; how much they help needs real evidence.</p></details>
  </section>;
}

export function ObjectionScene({ id }: { id: string }) {
  if (id === 'moral-learning') return <MoralConcernLab/>;
  if (id === 'certainty') return <FailureOverlapLab/>;
  if (id === 'iteration') return <CorrectionWindowLab/>;
  if (id === 'scaling-ceiling') return <TaskHorizon/>;
  if (id === 'satiation') return <ResourceAppetite/>;
  if (id === 'slow-feedback') return <ResearchFeedback/>;
  if (id === 'distributed-defense') return <DistributedDefense/>;
  if (id === 'bounded-agency') return <BoundedToolScene/>;
  if (id === 'physical-friction') return <PhysicalFrictionScene/>;
  return null;
}
