import { useId, useLayoutEffect, useRef, useState } from 'react';
import { advanceMaterialLab, canContinueTask, initialSamples, toolRouteAt, type LabSettings, type Sample, type SampleStage, type ToolConstraints } from './objection-scene-model.ts';
import './objection-scenes.css';
import { DistributedDefense } from './DistributedDefense.tsx';
import { ResearchFeedback } from './ResearchFeedback.tsx';
import { ResourceAppetite } from './ResourceAppetite.tsx';
import { TaskHorizon } from './TaskHorizon.tsx';
import { CorrectionWindowLab } from './CorrectionWindowLab.tsx';
import { FailureOverlapLab } from './FailureOverlapLab.tsx';

export const hasObjectionScene = (id: string) => id === 'bounded-agency' || id === 'physical-friction' || id === 'distributed-defense' || id === 'slow-feedback' || id === 'satiation' || id === 'scaling-ceiling' || id === 'iteration' || id === 'certainty';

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

const stations = [
  { id: 'design', name: 'Design desk', icon: 'design', stages: ['idea', 'design'] },
  { id: 'make', name: 'Make a sample', icon: 'make', stages: ['making'] },
  { id: 'test', name: 'Test benches', icon: 'test', stages: ['waiting', 'setup', 'observing'] },
  { id: 'result', name: 'Observed result', icon: 'result', stages: ['result'] },
] as const;
const stageLabels: Record<SampleStage, string> = { idea: 'needs a design', design: 'design ready', making: 'making a specimen', waiting: 'waiting for a bench', setup: 'setting up the test', observing: 'observing the test', result: 'test recorded' };

function MaterialToken({ sample }: { sample: Sample }) {
  const paper = sample.stage === 'idea' || sample.stage === 'design' || sample.stage === 'result';
  return <div data-sample={sample.id} role="group" aria-label={`Material ${sample.id}: ${stageLabels[sample.stage]}`} className={`os-sample is-${sample.stage}`}>
    <svg className="os-material-token" viewBox="0 0 62 72" aria-hidden="true">
      {paper ? <><path className="os-token-paper" d="M9 4h31l13 13v51H9Z"/><path d="M40 4v14h13"/>
        {sample.stage === 'result' ? <g className="os-observation-record"><path d="M18 37h25M18 45h18M18 53h23"/><circle cx="22" cy="23" r="5"/><path d="m26 27 5 5"/></g>
          : <><path className="os-draft-outline" d="m19 30 12-7 12 7v15l-12 7-12-7Zm0 0 12 7 12-7m-12 7v15"/><path d="M17 58h28"/></>}
      </> : <><path className="os-specimen-top" d="m10 24 21-12 21 12-21 13Z"/><path className="os-specimen-left" d="m10 24 21 13v26L10 50Z"/><path className="os-specimen-right" d="m31 37 21-13v26L31 63Z"/><path className="os-specimen-edge" d="M10 24 31 37 52 24M31 37v26"/>
        {sample.stage === 'making' ? <g className="os-fabrication-head"><path d="M5 9h52M31 2v15"/><path d="M20 18h22"/></g> : null}
      </>}
      <text x={sample.stage === 'result' ? 40 : paper ? 18 : 20} y={sample.stage === 'result' ? 30 : paper ? 20 : 48}>{sample.id}</text>
    </svg>
    <span><b>Material {sample.id}</b><small>{stageLabels[sample.stage]}</small></span>
  </div>;
}

function TestBenches({ samples, count }: { samples: Sample[]; count: 1 | 2 }) {
  const occupied = samples.filter(sample => sample.stage === 'setup' || sample.stage === 'observing');
  const waiting = samples.filter(sample => sample.stage === 'waiting');
  return <div className="os-bench-area">
    <div className={`os-bench-rack os-benches-${count}`}>{Array.from({ length: count }, (_, index) => {
      const sample = occupied.find(item => item.bench === index + 1);
      return <div key={index} className="os-bench-slot" data-bench={index + 1} data-state={sample?.stage ?? 'empty'}>
        <span className="os-bench-label">Bench {index + 1}</span>
        <div className="os-bench-fixture"><i className="os-clamp os-clamp-left" aria-hidden="true"/><i className="os-clamp os-clamp-right" aria-hidden="true"/>
          {sample ? <MaterialToken sample={sample}/> : <span className="os-empty-socket" aria-label={`Bench ${index + 1} is available`}>Open socket</span>}
          {sample?.stage === 'observing' ? <i key={sample.id} className="os-probe-pass" aria-hidden="true"/> : null}
        </div>
      </div>;
    })}</div>
    {waiting.length > 0 ? <div className="os-bench-waiting"><span>Waiting outside the occupied bench</span><div>{waiting.map(sample => <MaterialToken key={sample.id} sample={sample}/>)}</div></div> : null}
  </div>;
}

function PhysicalFrictionScene() {
  const [settings, setSettings] = useState<LabSettings>({ quickDesign: false, benches: 1 });
  const [samples, setSamples] = useState(initialSamples);
  const [turn, setTurn] = useState(0);
  const uid = `friction-${useId().replace(/:/g, '')}`;
  const scene = useRef<HTMLDivElement>(null);
  const previousPositions = useRef(new Map<string, { left: number; top: number }>());
  useLayoutEffect(() => {
    const floor = scene.current;
    if (!floor || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const base = floor.getBoundingClientRect();
    const animations: Animation[] = [];
    floor.querySelectorAll<HTMLElement>('[data-sample]').forEach(node => {
      const previous = previousPositions.current.get(node.dataset.sample!);
      if (!previous) return;
      const current = node.getBoundingClientRect();
      const x = previous.left - (current.left - base.left), y = previous.top - (current.top - base.top);
      if (Math.abs(x) + Math.abs(y) > 1) animations.push(node.animate([{ transform: `translate(${x}px,${y}px)`, opacity: .7 }, { transform: 'translate(0,0)', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.22,.7,.25,1)' }));
    });
    return () => animations.forEach(animation => animation.cancel());
  }, [samples]);
  const finished = samples.every(sample => sample.stage === 'result');
  const waiting = samples.filter(sample => sample.stage === 'waiting').length;
  function reset(next = settings) { previousPositions.current.clear(); setSettings(next); setSamples(initialSamples()); setTurn(0); }
  function advance() {
    const floor = scene.current;
    if (floor) { const base = floor.getBoundingClientRect(); floor.querySelectorAll<HTMLElement>('[data-sample]').forEach(node => { const rect = node.getBoundingClientRect(); previousPositions.current.set(node.dataset.sample!, { left: rect.left - base.left, top: rect.top - base.top }); }); }
    setSamples(value => advanceMaterialLab(value, settings)); setTurn(value => value + 1);
    requestAnimationFrame(() => scene.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  }
  return <section className="os-scene os-material" aria-labelledby={`${uid}-title`}>
    <p className="os-eyebrow">Try it · a simplified example</p>
    <h3 id={`${uid}-title`}>An idea is not yet a tested material.</h3>
    <p className="os-intro">Three candidate materials. This unfamiliar task requires making a sample and checking it on a real bench. Where does better reasoning help?</p>
    <fieldset className="os-lab-controls"><legend>Change one constraint, then rerun</legend>
      <label><input type="checkbox" checked={settings.quickDesign} onChange={event => reset({ ...settings, quickDesign: event.target.checked })}/><span><strong>Prepare all designs together</strong><small>Better reasoning fills the design queue sooner.</small></span></label>
      <label><input type="checkbox" checked={settings.benches === 2} onChange={event => reset({ ...settings, benches: event.target.checked ? 2 : 1 })}/><span><strong>Add a second test bench</strong><small>Change physical capacity separately.</small></span></label>
    </fieldset>
    <div className="os-working-view" ref={scene}><div className="os-lab-floor" aria-label="Candidate materials move from design through sample-making and physical testing to a recorded observation">
      {stations.map(station => <div className={`os-lab-station os-lab-${station.id}`} key={station.id}>
        <div className="os-lab-machine"><StationIcon kind={station.icon}/>{station.id === 'test' && settings.benches === 2 ? <StationIcon kind="test"/> : null}</div>
        <strong>{station.name}</strong><small>{station.id === 'design' ? settings.quickDesign ? 'Designs together' : 'One design at a time' : station.id === 'make' ? 'One specimen at a time' : station.id === 'test' ? `${settings.benches === 2 ? 'Two benches' : 'One bench'} · setup, then observe` : 'Evidence, not just a plan'}</small>
        {station.id === 'test' ? <TestBenches samples={samples} count={settings.benches}/> : <div className="os-sample-tray">{samples.filter(sample => (station.stages as readonly SampleStage[]).includes(sample.stage)).map(sample => <MaterialToken key={sample.id} sample={sample}/>)}</div>}
      </div>)}
    </div>
    <div className="os-actions"><button type="button" className="ob-button" disabled={finished} onClick={advance}>{turn === 0 ? 'Start the lab work →' : finished ? 'All tests recorded' : 'Advance the work →'}</button><button type="button" className="os-reset" onClick={() => reset()}>Reset lab</button></div>
    <p className="os-status" role="status" aria-live="polite">{turn === 0 ? 'Nothing has been tested yet. Start, then follow the three labeled specimens.' : finished ? 'Every recorded result required a specimen and an observation, even when the designs arrived together.' : `${samples.filter(sample => sample.stage === 'result').length} of 3 tests recorded.${waiting ? ` ${waiting} ${waiting === 1 ? 'specimen is' : 'specimens are'} waiting for a bench.` : ''} Advance to see the next work at each station.`}</p>
    </div>
    {turn > 1 ? <div className="os-implication"><strong>Ready designs still need samples and tests.</strong><p>Thinking faster does not make physical work disappear. The book’s reply is that better models and tools could shorten the work or run more tests at once. How much they help is the question to measure.</p></div> : null}
    <details className="os-limits"><summary>What this toy leaves out</summary><p>Each click is a teaching step, not an hour, a measured speedup, or a forecast. The workflow assumes this task still needs physical validation. Better validated simulations could replace some experiments; better tools could change every stage. All three tests here yield a recorded observation, not proof that the materials work or that a real laboratory is this simple.</p></details>
  </section>;
}

export function ObjectionScene({ id }: { id: string }) {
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
