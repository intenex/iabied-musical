import { useContext, useId, useRef, useState } from 'react';
import { InferenceVisitContext } from './inference-visit.ts';
import {
  INFERENCE_BRIDGE_CASES, getInferenceBridgeCase, inferenceBridgeState, interventionRouteOutputs,
  type InferenceBridgeCase, type InferenceBridgeCaseId, type InferencePlank,
} from './inference-bridge-model.ts';
import './inference-bridge.css';

type BridgeState = ReturnType<typeof inferenceBridgeState>;
type InferenceBridgeProps = { onInspect: (section: string, id?: string) => void };

function SettingObject({ kind, changed }: { kind: InferenceBridgeCaseId; changed: boolean }) {
  if (kind === 'goal-transfer') return <g className="ib-setting-object">
    <rect x="-15" y="-24" width="30" height="27" rx={changed ? 12 : 3} />
    <circle cx="-5" cy="-13" r="2" /><circle cx="5" cy="-13" r="2" />
    <path d="M-7-3H7M-19 12l8-9m30 9-8-9M-7 4v13m14-13v13" />
    {changed ? <path className="ib-new-guard" d="M18-26l13 5v13q0 9-13 17-13-8-13-17v-13ZM13-10l4 4 8-10" /> : <path d="M22-17l7 3v7q0 7-7 10-7-3-7-10v-7Z" />}
  </g>;
  if (kind === 'control-transfer') return <g className="ib-setting-object">
    <path d="M-20-25h26l11 11v35h-37ZM6-25v12h11M-13-5l-5 5 5 5M1-5l5 5-5 5M-6-8l-3 16" />
    <path className="ib-new-guard" d="M23-18l13 5v11q0 10-13 16Q10 8 10-2v-11ZM17-1l4 4 8-10" />
    {changed ? <path className="ib-unknown-route" d="M-30-32q54-35 80 4m-7-7 7 7-10 1" /> : null}
  </g>;
  return <g className="ib-setting-object">
    <path d="M-25 0h15M0-14l16-12M0 14l16 12M8 0h19" />
    <circle r="11" /><circle cx="24" cy="-27" r="7" /><circle cx="24" cy="27" r="7" />
    <path className="ib-new-guard" d="M-7-31v10m-5-5H-2" />
    {changed ? <path className="ib-control-cut" d="M6 12l16 16m-1-17L7 29" /> : null}
  </g>;
}

function BridgeGeometry({ exercise, state, changed, compact, patternId }: {
  exercise: InferenceBridgeCase; state: BridgeState; changed: boolean; compact: boolean; patternId: string;
}) {
  const width = compact ? 350 : 760;
  const start = compact ? 48 : 102;
  const middle = compact ? 170 : 378;
  const end = compact ? 300 : 656;
  const bankWidth = compact ? 72 : 150;
  const rightOfStart = start + bankWidth / 2;
  const leftOfMiddle = middle - bankWidth / 2;
  const rightOfMiddle = middle + bankWidth / 2;
  const leftOfEnd = end - bankWidth / 2;
  const deckY = 145;
  const firstSpan = leftOfMiddle - rightOfStart;
  const targetGap = leftOfEnd - rightOfMiddle;
  const overreach = state.verdict === 'overreach';
  return <svg className={`ib-bridge-map ${compact ? 'ib-map-compact' : 'ib-map-wide'}`} viewBox={`0 0 ${width} 245`} aria-hidden="true">
    <defs>
      <pattern id={patternId} width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="currentColor" /></pattern>
    </defs>
    <rect width={width} height="245" fill={`url(#${patternId})`} className="ib-grid" />
    <path className="ib-water" d={`M0 193q${width / 4}-22 ${width / 2} 0t${width / 2} 0M0 210q${width / 4}22 ${width / 2} 0t${width / 2} 0M0 229q${width / 4}-22 ${width / 2} 0t${width / 2} 0`} />
    <g className="ib-tested-envelope">
      <path d={`M${start - bankWidth / 2 - 7} 39h${middle - start + bankWidth + 14}v136H${start - bankWidth / 2 - 7}Z`} />
      <text x={(start + middle) / 2} y="29">The tested setting</text>
    </g>
    {[start, middle, end].map((x, index) => <g key={index} className={`ib-bank ib-bank-${index}`}>
      <path d={`M${x - bankWidth / 2} 153h${bankWidth}l-9 32-15 10-12 35-14-23-16-8-8-22Z`} />
      <path d={`M${x - bankWidth / 2 - 4} 148h${bankWidth + 8}v7h-${bankWidth + 8}Z`} />
      <path className="ib-post" d={`M${x - bankWidth / 2 + 7} 146v-33m${bankWidth - 14} 33v-33`} />
    </g>)}
    <g transform={`translate(${start} 104)`}><SettingObject kind={exercise.id} changed={false} /></g>
    <g className={`ib-bounded-token${state.verdict === 'bounded' ? ' is-supported' : ''}`} transform={`translate(${middle} 102)`}>
      <circle r="23" />{state.verdict === 'pending' ? <text y="6">?</text> : <path d="m-10 0 7 7 15-17" />}
    </g>
    <g className="ib-future-object" transform={`translate(${end} 99)`}>
      {changed ? <SettingObject kind={exercise.id} changed /> : <><circle r="27" /><path d="M-8-8q0-11 10-11 13 1 9 11-3 5-9 7v9m0 8v1" /></>}
      {changed && exercise.id !== 'intervention' ? <text x="0" y="-40">?</text> : null}
    </g>
    <path className="ib-unbuilt-span" d={`M${rightOfStart} ${deckY}H${leftOfMiddle}M${rightOfMiddle} ${deckY}H${leftOfEnd}`} />
    {state.verdict === 'bounded' || overreach ? <g className={`ib-plank ${overreach ? 'is-overreach' : 'is-bounded'}`} data-span="bounded">
      <path d={`M${rightOfStart} ${deckY - 3}h${firstSpan}v8h-${firstSpan}Z`} />
      {[.2, .4, .6, .8].map(n => <path key={n} d={`M${rightOfStart + firstSpan * n} ${deckY - 3}v8`} />)}
      <path className="ib-cable" d={`M${rightOfStart + 7} 113Q${(rightOfStart + leftOfMiddle) / 2} 148 ${leftOfMiddle + 7} 113`} />
    </g> : null}
    {overreach ? <g className="ib-plank is-overreach ib-failed-span" data-span="unsupported">
      <path d={`M${rightOfMiddle} ${deckY - 3}h${targetGap * .34}l7 9-9-1-4 9-7-9h-${targetGap * .34 - 13}Z`} />
      <g transform={`translate(${rightOfMiddle + targetGap * .65} ${deckY + 16}) rotate(20)`}><path d={`M-${targetGap * .2} -3h${targetGap * .4}v8h-${targetGap * .4}Z`} /></g>
    </g> : null}
    {state.verdict === 'dismissal' ? <g className="ib-discarded-planks" data-span="discarded"><path d={`M${rightOfStart + 8} 164l22 7-2 6-22-7ZM${leftOfMiddle - 23} 185l20-9 3 6-20 9Z`} /></g> : null}
    <g className="ib-gap-marker" transform={`translate(${(rightOfMiddle + leftOfEnd) / 2} ${overreach ? 111 : 145})`}><circle r="12" /><text y="5">?</text></g>
    {changed ? <g className="ib-condition-route" data-span="new-condition">
      <path d={`M${middle + 24} 92Q${(middle + end) / 2} 40 ${end - 29} 83`} />
      <path d={`m${end - 36} 72 7 11-14-1`} />
    </g> : null}
    <g className="ib-bank-labels">
      <text x={start} y="217"><tspan x={start}>Measured</tspan><tspan x={start} dy="18">result</tspan></text>
      <text x={middle} y="217"><tspan x={middle}>{state.verdict === 'pending' ? 'Your inference' : exercise.boundedLabel[0]}</tspan><tspan x={middle} dy="18">{state.verdict === 'pending' ? 'goes here' : exercise.boundedLabel[1]}</tspan></text>
      <text x={end} y="217"><tspan x={end}>{exercise.widerLabel[0]}</tspan><tspan x={end} dy="18">{exercise.widerLabel[1]}</tspan></text>
    </g>
  </svg>;
}

function TwoRouteCircuit({ blocked }: { blocked: boolean }) {
  const outputs = interventionRouteOutputs(blocked);
  return <div className="ib-circuit" data-alternate-output={outputs.alternate}>
    <div><strong>Two causes. The same patched answer.</strong><span>Authored Boolean teaching circuits</span></div>
    <svg viewBox="0 0 350 174" role="img" aria-label={`With the patch present, the normal-route hypothesis outputs ${outputs.normal}; the alternate-route hypothesis outputs ${outputs.alternate}. ${blocked ? 'The control blocks only the alternate route.' : 'Both output B, so this output check cannot distinguish the hypotheses.'}`}>
      <text x="12" y="19" className="ib-circuit-label">H₁ · patch acts on normal route</text>
      <path className="ib-signal is-active" d="M36 47H298" />
      <circle className="ib-circuit-node" cx="36" cy="47" r="13" /><text x="36" y="52" className="ib-circuit-letter">A</text>
      <circle className="ib-circuit-node" cx="168" cy="47" r="12" /><path className="ib-patch-input" d="M168 25v15m-5-5 5 5 5-5" />
      <circle className="ib-circuit-output" cx="310" cy="47" r="16" /><text x="310" y="53" className="ib-circuit-letter">{outputs.normal}</text>
      <text x="12" y="91" className="ib-circuit-label">H₂ · patch wakes an alternate route</text>
      <path className="ib-signal" d="M36 146H298" />
      <path className={`ib-signal ib-alternate ${blocked ? 'is-blocked' : 'is-active'}`} d="M74 146Q95 146 110 116H244Q267 116 282 146H298" />
      <circle className="ib-circuit-node" cx="36" cy="146" r="13" /><text x="36" y="151" className="ib-circuit-letter">A</text>
      <circle className="ib-circuit-node" cx="168" cy="116" r="12" /><path className="ib-patch-input" d="M168 94v15m-5-5 5 5 5-5" />
      {blocked ? <g className="ib-control-cut"><path d="M219 106v20M228 106v20M216 129l15-26" /><text x="225" y="161">blocked</text></g> : null}
      <circle className={`ib-circuit-output ${blocked ? 'is-different' : ''}`} cx="310" cy="146" r="16" /><text x="310" y="152" className="ib-circuit-letter">{outputs.alternate}</text>
    </svg>
    <p>{blocked ? 'The added control separates these two hypotheses. It does not exhaust every possible mechanism.' : 'B alone cannot tell these causes apart. Try blocking the alternate route.'}</p>
  </div>;
}

export function InferenceBridge({ onInspect }: InferenceBridgeProps) {
  const visit = useContext(InferenceVisitContext);
  const [restored] = useState(() => visit?.current?.hash === location.hash ? visit.current : null);
  const [caseId, setCaseId] = useState<InferenceBridgeCaseId>(restored?.caseId ?? 'goal-transfer');
  const [choice, setChoice] = useState<InferencePlank | null>(restored?.choice ?? null);
  const [changed, setChanged] = useState(restored?.changed ?? false);
  const [depthOpen, setDepthOpen] = useState(restored?.depthOpen ?? false);
  const uniqueId = useId().replace(/:/g, '');
  const scene = useRef<HTMLDivElement>(null), condition = useRef<HTMLFieldSetElement>(null), chosenButton = useRef<HTMLButtonElement | null>(null);
  const revealScene = () => requestAnimationFrame(() => { scene.current?.focus({preventScroll:true}); scene.current?.scrollIntoView({block:'start',behavior:'instant'}); });
  const changeCondition = (next: boolean) => { setChanged(next); requestAnimationFrame(() => { (caseId === 'intervention' ? condition.current : scene.current)?.scrollIntoView({block:'start',behavior:'instant'}); }); };
  const returnToChoices = () => { chosenButton.current?.focus({preventScroll:true}); chosenButton.current?.scrollIntoView({block:'center',behavior:'instant'}); };
  const exercise = getInferenceBridgeCase(caseId);
  const state = inferenceBridgeState(caseId, choice, changed);
  const index = INFERENCE_BRIDGE_CASES.findIndex(item => item.id === caseId);
  function chooseCase(next: InferenceBridgeCaseId) { setCaseId(next); setChoice(null); setChanged(false); setDepthOpen(false); }
  function inspectDossier() {
    if (visit) visit.current = { hash: location.hash, caseId, choice, changed, depthOpen };
    onInspect('research', exercise.nextStudy);
  }
  return <section className="ib-bridge" aria-labelledby={`${uniqueId}-title`} data-case={caseId} data-verdict={state.verdict} data-condition={state.span}>
    <header className="ib-heading"><div><p className="ib-eyebrow">The inference bridge · an authored exercise</p><h2 id={`${uniqueId}-title`}>How far can this<br /><em>evidence carry you?</em></h2></div><p>Choose a plank. Change a condition. Keep the finding—and notice the gap.</p></header>
    <div className="ib-case-nav" role="group" aria-label="Choose an inference exercise">{INFERENCE_BRIDGE_CASES.map((item, i) => <button type="button" key={item.id} aria-pressed={caseId === item.id} onClick={() => chooseCase(item.id)}><span aria-hidden="true">0{i + 1}</span>{item.tab}</button>)}</div>
    <div className="ib-observation"><span className="ib-eyebrow">{String(index + 1).padStart(2, '0')} · The measured result</span><p>{exercise.observation}</p></div>
    <div className="ib-workspace">
      <fieldset className="ib-prediction"><legend>{exercise.title}<span>Which inference can this result support?</span></legend><div className="ib-plank-choices">{exercise.choices.map((plank, i) => <button type="button" key={plank.id} ref={node => { if (choice === plank.id) chosenButton.current = node; }} aria-pressed={choice === plank.id} onClick={event => { chosenButton.current = event.currentTarget; setChoice(plank.id); setChanged(false); revealScene(); }} className={choice === plank.id ? 'is-selected' : ''}><span className="ib-choice-number" aria-hidden="true">{String.fromCharCode(65 + i)}</span><span>{plank.text}</span><span className="ib-choice-end" aria-hidden="true">{choice === plank.id ? '↳' : '+'}</span></button>)}</div><p className="ib-choice-note">Choose before the explanation appears. You can try another plank.</p></fieldset>
      <div className="ib-scene" ref={scene} tabIndex={-1}>
        {choice ? <p className="ib-scene-caption"><span>{exercise.testedLabel}</span>{exercise.sceneObservation}</p> : null}
        <div className="ib-visual" role="img" aria-label={`${state.title} ${choice ? state.feedback : 'A measured result sits on the left, its bounded inference in the middle, and a wider claim beyond an unbuilt span.'} ${changed ? state.gap : ''}`}>
          <BridgeGeometry exercise={exercise} state={state} changed={changed} compact={false} patternId={`${uniqueId}-wide-grid`} />
          <BridgeGeometry exercise={exercise} state={state} changed={changed} compact patternId={`${uniqueId}-compact-grid`} />
        </div>
        <div className="ib-visual-key"><span><i className="ib-key-solid" /> Within the tested setting</span><span><i className="ib-key-gap" /> Additional evidence needed</span></div>
        {choice ? <fieldset className="ib-condition" ref={condition}><legend>{exercise.condition.question}</legend><div><button type="button" aria-pressed={!changed} onClick={() => changeCondition(false)}>{exercise.condition.original}</button><button type="button" aria-pressed={changed} onClick={() => changeCondition(true)}>{exercise.condition.changed}<span aria-hidden="true"> ↗</span></button></div></fieldset> : null}
        {caseId === 'intervention' && choice ? <TwoRouteCircuit blocked={changed} /> : null}
        <div className={`ib-feedback${choice ? ' is-revealed' : ''}`} role="status" aria-live="polite" aria-atomic="true"><strong>{changed ? 'The condition changed. The original finding stays.' : state.title}</strong><p>{changed ? exercise.condition.result : state.feedback}</p>{choice ? <p className="ib-still-open"><span>{changed ? 'Test this span' : 'Still open'}</span>{state.gap}</p> : null}</div>
        {choice ? <button className="ib-return" type="button" onClick={returnToChoices}>↑ Try another inference</button> : null}
      </div>
    </div>
    <div className="ib-footer"><p>Bridge length shows claim scope, never probability or strength of evidence.</p><button type="button" className="ib-reset" disabled={!choice && !changed} onClick={() => { setChoice(null); setChanged(false); }}>Reset this case <span aria-hidden="true">↶</span></button></div>
    <details className="ib-depth" key={caseId} open={depthOpen} onToggle={event => setDepthOpen(event.currentTarget.open)}><summary>Inspect the wider claim, sources and limits <span aria-hidden="true">+</span></summary><div className="ib-depth-body"><div className="ib-depth-comparison"><div><span className="ib-eyebrow">What survives</span><p>{exercise.survives}</p></div><div><span className="ib-eyebrow">What this does not establish</span><p>{exercise.widerClaim}</p></div></div><p className="ib-limit">{exercise.limit}</p><ul>{exercise.sources.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}<span aria-hidden="true"> ↗</span></a><p>{source.scope}</p></li>)}</ul><div className="ib-deeper-actions"><button type="button" data-inference-dossier onClick={inspectDossier}>Inspect the research dossier →</button><button type="button" onClick={() => onInspect('map', exercise.claimId)}>Find this premise in the atlas →</button></div></div></details>
  </section>;
}
