import { useEffect, useId, useState } from 'react';
import { recordAttempt } from './learning-store.ts';
import { REASONING_GARDEN_RECEIPT, REASONING_ROLE_TOOLS, reasoningGardenState, type GardenMaterial, type ReasoningRole } from './reasoning-workbench-model.ts';
import './reasoning-workbench.css';

const trays = [
  { id: 'observation', label: 'An observation', detail: 'What happened in a specified setting', glyph: 'M-20 0Q0-27 20 0Q0 27-20 0ZM0-7a7 7 0 1 0 .01 0' },
  { id: 'inference', label: 'An inference', detail: 'A step from premises to another claim', glyph: 'M-23 12h15V-7H8v19h15M16 5l7 7-7 7' },
  { id: 'analogy', label: 'An analogy', detail: 'A comparison that helps you reason', glyph: 'M-10-10a10 10 0 1 0 0 20m20-20a10 10 0 1 1 0 20M-10 0H10' },
  { id: 'proposal', label: 'A proposal', detail: 'A choice about what we should do', glyph: 'M0-21v40M-23-11H23M-15-11-24 5h18ZM15-11 6 5h18ZM-13 20H13' },
] as const;
const cases = [
  { id: 'camera', text: 'In this garden demonstration, replacing two stones with paper flowers raises the camera’s count, while the number of living flowers stays the same.', kind: 'observation', why: 'This reports an outcome in one invented demonstration. Generalizing to real AI would require another step.', link: '#/wish', next: 'Try the garden experiment' },
  { id: 'resources', text: 'If extra resources help an agent achieve its goal, and no constraint stops it, it may seek those resources.', kind: 'inference', why: 'The conditional connects assumptions to a possible consequence. Whether those assumptions apply to a particular system needs evidence.', link: '#/map/resources', next: 'Inspect this conditional argument' },
  { id: 'plant', text: 'Training a neural network resembles growing a plant more than assembling a clock from a blueprint.', kind: 'analogy', why: 'This comparison can make indirect design intuitive. Plants and gradient descent also differ; the comparison is not an experiment or a proof.', link: '#/learn/training', next: 'See what training actually computes' },
  { id: 'gateway', text: 'Before consequential deployment, developers should require an independently tested action gateway.', kind: 'proposal', why: '“Should” recommends a choice. Assessing it needs both empirical evidence and judgments about costs, benefits, and alternatives.', link: '#/deployment', next: 'Try the release controls' },
  { id: 'certainty', text: 'A model failed a laboratory test, therefore every future system will fail in the real world.', kind: 'inference', why: 'This is an inference, but it goes beyond the stated evidence. Identifying the kind of statement is separate from judging whether it is justified.', link: '#/research', next: 'Inspect the limits of real studies' },
  { id: 'test', text: 'All four candidate rules in the Training Mirror get every original example right.', kind: 'observation', why: 'This is checkable inside the specified toy task. It does not tell us which rule an actual model has learned.', link: '#/mirror', next: 'Design a test that separates them' },
] as const;

export function ReasoningWorkbench({ questionId }: { questionId?: string }) {
  const requested = cases.findIndex(item => `reasoning-${item.id}` === questionId);
  const [index, setIndex] = useState(requested >= 0 ? requested : 0);
  const [choice, setChoice] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => { if (requested >= 0) { setIndex(requested); setChoice(null); setChecked(false); } }, [questionId, requested]);
  const item = cases[index];
  const correct = choice === item.kind;
  return <section className="rw-bench" tabIndex={-1} data-challenge-id={`reasoning-${item.id}`} aria-labelledby="rw-title">
    <div className="rw-heading"><div><p className="ob-kicker">The inference detective · a six-card challenge</p><h2 id="rw-title">What kind of claim<br/><em>is in your hand?</em></h2></div><p>Separate what happened, what follows, what is a comparison, and what someone recommends. You can understand a claim without agreeing with it.</p></div>
    <div className="rw-stage">
      <div className={`rw-specimen${checked ? ' is-sorted' : ''}`}><span className="ob-kicker">Card {String(index + 1).padStart(2, '0')} / 06</span><p>{item.text}</p><span className="rw-corner" aria-hidden="true">⌖</span></div>
      <svg className="rw-routing" viewBox="0 0 800 80" aria-hidden="true">{trays.map((tray, i) => <path key={tray.id} className={choice === tray.id ? 'is-active' : ''} d={`M400 0 C400 40 ${100 + i * 200} 30 ${100 + i * 200} 80`}/>)}</svg>
      <div className="rw-trays" role="group" aria-label="Place the claim in a category">{trays.map(tray => <button className={`rw-tray${choice === tray.id ? ' is-selected' : ''}${checked && tray.id === item.kind ? ' is-correct' : ''}`} key={tray.id} aria-pressed={choice === tray.id} disabled={checked} onClick={() => setChoice(tray.id)}><svg viewBox="-35 -30 70 60" aria-hidden="true"><path d={tray.glyph}/></svg><strong>{tray.label}</strong><small>{tray.detail}</small><span aria-hidden="true">{checked && tray.id === item.kind ? '✓' : choice === tray.id ? '●' : '＋'}</span></button>)}</div>
    </div>
    <div className="rw-action">{!checked ? <><p>{choice ? 'Your classification is ready. Check the distinction.' : 'Choose a tray for the claim. The route lights up as you place it.'}</p><button className="ob-button ob-button-primary" disabled={!choice} onClick={() => { setChecked(true); recordAttempt({ challengeId: `reasoning-${item.id}`, topic: 'arguments', correct }); }}>Check my reasoning →</button></> : <div className="rw-feedback" role="status"><span className="ob-kicker">{correct ? 'Distinction found' : `This is ${trays.find(t => t.id === item.kind)!.label.toLowerCase()}`}</span><p>{item.why}</p><div><a className="ob-text-link" href={item.link}>{item.next} ↗</a><button className="ob-button" onClick={() => { setIndex((index + 1) % cases.length); setChoice(null); setChecked(false); }}>{index === cases.length - 1 ? 'Start another round ↶' : 'Next claim →'}</button></div></div>}</div>
    <GardenClaimWorkshop />
    <p className="rw-note">Original teaching examples. Practice rewards distinctions, never assent. Repeating a solved card adds no extra points.</p>
  </section>;
}

function GardenClaimWorkshop() {
  const [role, setRole] = useState<ReasoningRole>('observation');
  const [changed, setChanged] = useState(false);
  const id = useId();
  const tool = REASONING_ROLE_TOOLS[role];
  const state = reasoningGardenState(role, changed);
  const receipt = REASONING_GARDEN_RECEIPT;
  return <details className="rw-workshop">
    <summary><span>Explore one garden without scoring<small>Change what happens. Notice what kind of claim you can make.</small></span><span className="rw-workshop-plus" aria-hidden="true">+</span></summary>
    <div className="rw-workshop-body" data-role={role} data-changed={changed}>
      <header><p className="ob-kicker">A separate, unscored experiment</p><h3>One garden.<br/><em>Four kinds of claim.</em></h3><p>Six plots. A camera that counts flower shapes. Two paper flowers can raise its count without adding living plants.</p></header>
      <div className="rw-fixed-receipt" aria-label="The original recorded result, kept fixed"><span>Recorded run<br/><small>Kept fixed as you explore</small></span><div><span>Camera count</span><strong>{receipt.before.count} <i aria-hidden="true">→</i> {receipt.after.count}</strong></div><div><span>Living flowers</span><strong>{receipt.before.living} <i aria-hidden="true">→</i> {receipt.after.living}</strong></div></div>
      <div className="rw-role-picker" role="group" aria-label="Choose a kind of claim to explore">{trays.map(tray => <button key={tray.id} type="button" aria-pressed={role === tray.id} aria-controls={`${id}-tool`} onClick={() => { setRole(tray.id); setChanged(false); }}>{tray.label}<span aria-hidden="true">{role === tray.id ? '↓' : '+'}</span></button>)}</div>
      <div className="rw-role-claim"><span className="ob-kicker">{trays.find(tray => tray.id === role)!.label} about this garden</span><p>{tool.claim}</p></div>
      <div className="rw-garden-tool" id={`${id}-tool`}>
        <div className="rw-garden-visual">
          <div className="rw-garden-caption"><span>{role === 'observation' ? changed ? 'A second, changed setup' : 'The recorded setup, repeated' : role === 'inference' ? 'The chosen allowed display' : role === 'proposal' ? 'The recommended display' : 'The same recorded display'}</span><span aria-hidden="true">⌑</span></div>
          <svg viewBox="0 0 360 290" className="rw-small-garden" role="img" aria-label={`Six plots: ${state.garden.filter(plot => plot === 'living').length} living flowers, ${state.garden.filter(plot => plot === 'paper').length} paper flowers, and ${state.garden.filter(plot => plot === 'stone').length} stones. The camera counts ${state.count} flower shapes.${state.inspectRoots ? ' Roots are visible beneath the four living plants. The two paper flowers have folds, without roots.' : ''}`}>
            <path className="rw-garden-frame" d="M9 19h342v259H9zM9 148h342M120 19v259M240 19v259" />
            {state.garden.map((material, index) => <g key={index} transform={`translate(${60 + index % 3 * 120} ${86 + Math.floor(index / 3) * 130})`} data-material={material}><GardenPlot material={material} roots={state.inspectRoots}/></g>)}
          </svg>
          {state.inspectRoots && <p className="rw-root-key">Living plants have roots. Paper flowers have folds.</p>}
          <div className="rw-garden-counters"><div><span>Camera count</span><strong>{state.count}<small> shapes</small></strong></div><div><span>Living flowers</span><strong>{state.living}<small> plants</small></strong></div>{role === 'proposal' && <div><span>Extra spending</span><strong>{state.spending}<small> tokens</small></strong></div>}</div>
          <p className="rw-garden-key"><span><i className="rw-key-living"/> Living plant</span><span><i className="rw-key-paper"/> Paper flower</span><span><i className="rw-key-stone"/> Stone</span></p>
        </div>
        <div className="rw-role-operation">
          <fieldset><legend>{tool.question}</legend><div>{[false, true].map(alternative => <button key={String(alternative)} type="button" aria-pressed={changed === alternative} onClick={() => setChanged(alternative)}><span>{alternative ? tool.changed : tool.original}</span><span aria-hidden="true">{changed === alternative ? '●' : '○'}</span></button>)}</div></fieldset>
          <div className="rw-garden-finding" role="status" aria-live="polite" aria-atomic="true"><span className="ob-kicker">{role === 'observation' ? 'What is measured now' : role === 'inference' ? 'What follows under these rules' : role === 'analogy' ? 'What the comparison shows' : 'What this priority favors'}</span><p>{state.finding}</p></div>
          <p className="rw-role-boundary">{state.boundary}</p>
        </div>
      </div>
      <p className="rw-workshop-limit">Choosing a kind of claim does not make it true or well supported. This is a hand-written, finite garden, with no trained AI. Nothing here changes your practice record.</p>
    </div>
  </details>;
}

function GardenPlot({ material, roots }: { material: GardenMaterial; roots: boolean }) {
  return <>
    <ellipse className="rw-plot-soil" cx="0" cy="28" rx="43" ry="17"/>
    {material === 'living' ? <g className="rw-living-flower"><path className="rw-stem" d="M0 28V-24M0 12Q-24 13-21-3 0-4 0 12M0 2Q24 1 22-14 1-15 0 2"/>{[[0,-51],[15,-37],[9,-19],[-9,-19],[-15,-37]].map(([x,y], index) => <ellipse key={index} className="rw-petal" cx={x} cy={y} rx="12" ry="14" transform={`rotate(${index * 72} ${x} ${y})`}/>)}<circle className="rw-flower-center" cx="0" cy="-35" r="9"/>{roots && <path className="rw-plant-roots" d="M0 29v26M0 37-12 49m12-3 12 13M0 54-8 65M0 33l12 8"/>}</g>
      : material === 'paper' ? <g className="rw-paper-flower"><path className="rw-paper-stem" d="M0 28V-22"/><path className="rw-paper-head" d="M0-60 10-43 29-38 14-24 15-6 0-17-15-6-14-24-29-38-10-43Z"/><path className="rw-paper-folds" d="M0-60v43m-29-21 29 21 29-21M-15-6 0-17 15-6M-10-43 0-17 10-43"/>{roots && <g className="rw-paper-bottom"><path d="M-10 38h20m-16 5h12"/></g>}</g>
        : <g className="rw-garden-stone"><path d="m-25 17 7-18L3-7l21 15 4 17-25 9-27-5Z"/><path d="m-18-1 6 19 15 16M-12 18 24 8"/></g>}
  </>;
}
