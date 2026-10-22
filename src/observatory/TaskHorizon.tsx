import { useId, useRef, useState, type CSSProperties } from 'react';
import { HORIZON_AGENTS, HORIZON_PROVENANCE, HORIZON_TASKS, type HorizonAgentId, type HorizonRequirement } from './task-horizon-data.ts';
import { attemptReading, horizonCurve, horizonEstimate, horizonPosition, HORIZON_AXIS, HORIZON_TICKS, humanInterval, humanTime, reportedTaskRate } from './task-horizon-model.ts';
import './task-horizon.css';

type Earlier = { agent: HorizonAgentId; requirement: HorizonRequirement };
const agents = Object.keys(HORIZON_AGENTS) as HorizonAgentId[];

function HorizonRuler({ agent, requirement }: { agent: HorizonAgentId; requirement: HorizonRequirement }) {
  const value = horizonEstimate(agent, requirement);
  const low = horizonPosition(value.low), high = horizonPosition(value.high), point = horizonPosition(value.estimate);
  return <div className="th-ruler" role="img" aria-label={`${requirement}% task-completion horizon: ${humanTime(value.estimate)} of human-reference work. Reported 95% confidence interval ${humanTime(value.low)} to ${humanTime(value.high)}.`}>
    <div className="th-ruler-track"><div className="th-sparse" style={{ left: `${horizonPosition(960)}%` }}/><i className="th-range" style={{ left: `${low}%`, width: `${high - low}%` }}/><i className="th-pointer" style={{ left: `${point}%` }}><b/></i></div>
    <div className="th-ticks" aria-hidden="true">{HORIZON_TICKS.map(tick => <span key={tick} style={{ left: `${horizonPosition(tick)}%` }}><i/>{tick === 960 ? '16 hr' : tick === 3840 ? '64 hr' : humanTime(tick)}</span>)}</div>
    <p className="th-axis-note">Human-reference task duration · logarithmic scale<br/>Hatching: above 16 human hours, sparse evidence</p>
  </div>;
}

function FitInspection({ agent, requirement, taskIndex, revealed }: { agent: HorizonAgentId; requirement: HorizonRequirement; taskIndex: number; revealed: boolean }) {
  const estimate = horizonEstimate(agent, requirement), task = HORIZON_TASKS[taskIndex];
  const x = (minutes: number) => 46 + horizonPosition(minutes) * 5.1, y = (rate: number) => 207 - rate * 175;
  const curve = Array.from({ length: 101 }, (_, index) => { const m = HORIZON_AXIS.min * (HORIZON_AXIS.max / HORIZON_AXIS.min) ** (index / 100); return `${index ? 'L' : 'M'}${x(m)},${y(horizonCurve(agent, m))}`; }).join('');
  return <details className="th-depth th-fit"><summary>How can one successful task sit beyond the fitted horizon?</summary><div>
    <p>A horizon summarizes the wider suite. An individual task can be easier or harder than its human time suggests. The dots below are just our six selected examples; the curve is not fitted to them.</p>
    <svg viewBox="-24 0 604 248" role="img" aria-label={`Estimated success against human task duration. The requirement is ${requirement}%. The published horizon is ${humanTime(estimate.estimate)}. Selected task ${revealed ? `observed success ${Math.round(reportedTaskRate(task, agent) * 100)}% from a small sample` : 'outcome remains concealed'}.`}>
      {[0, .5, .8, 1].map(rate => <g key={rate}><path d={`M46 ${y(rate)}H556`} className="th-grid"/><text x="37" y={y(rate) + 5} textAnchor="end">{rate * 100}%</text></g>)}
      <path d={curve} className="th-fit-curve"/><path d={`M46 ${y(requirement / 100)}H556`} className="th-requirement-line"/>
      <path d={`M${x(estimate.low)} ${y(requirement / 100)}H${x(estimate.high)}`} className="th-fit-interval"/>
      <circle cx={x(estimate.estimate)} cy={y(requirement / 100)} r="6" className="th-fit-point"/>
      {revealed && HORIZON_TASKS.map((item, index) => <circle key={item.id} cx={x(item.humanMinutes)} cy={y(reportedTaskRate(item, agent))} r={index === taskIndex ? 6 : 3.5} className={`th-observed${index === taskIndex ? ' is-selected' : ''}`}><title>{item.short}: {item.attempts[agent].successes}/{item.attempts[agent].runs} passed</title></circle>)}
      {HORIZON_TICKS.filter(tick => tick !== 240).map(tick => <text key={tick} x={x(tick)} y="237" textAnchor="middle">{humanTime(tick)}</text>)}
    </svg>
    <div className="th-fit-key"><span><i/>Illustrative rendering of the published fit</span><span><b/>Selected task counts{revealed ? '' : ' · reveal to show'}</span></div>
    <p>The curve interpolates METR’s reported P50 and P80 with its logistic-in-log-time shape. The band at the selected requirement is the reported 95% confidence interval for the horizon. No curve uncertainty band or new statistical fit is calculated here.</p>
  </div></details>;
}

export function TaskHorizon({ compact = false, contextInNewTab = false }: { compact?: boolean; contextInNewTab?: boolean }) {
  const [agent, setAgent] = useState<HorizonAgentId>('mythos');
  const [requirement, setRequirement] = useState<HorizonRequirement>(50);
  const [taskIndex, setTaskIndex] = useState(3);
  const [revealed, setRevealed] = useState(false);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [earlier, setEarlier] = useState<string | null>(null);
  const [earlierHorizon, setEarlierHorizon] = useState<Earlier | null>(null);
  const [motion, setMotion] = useState(true);
  const board = useRef<HTMLDivElement>(null);
  const uid = `task-horizon-${useId().replace(/:/g, '')}`;
  const task = HORIZON_TASKS[taskIndex], current = HORIZON_AGENTS[agent], attempts = task.attempts[agent], estimate = horizonEstimate(agent, requirement);
  const last = earlierHorizon && horizonEstimate(earlierHorizon.agent, earlierHorizon.requirement);
  function keepAttempt() { if (revealed) setEarlier(`${current.name} · ${task.short}: ${attempts.successes}/${attempts.runs} passed.`); setRevealed(false); setPrediction(null); }
  function changeAgent(value: HorizonAgentId) { if (value === agent) return; keepAttempt(); setEarlierHorizon({ agent, requirement }); setAgent(value); }
  function changeRequirement(value: HorizonRequirement) { if (value === requirement) return; setEarlierHorizon({ agent, requirement }); setRequirement(value); }
  const linkProps = contextInNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  return <section className={`th-exhibit${compact ? ' th-compact' : ''}`} aria-labelledby={`${uid}-title`} data-agent={agent} data-requirement={requirement} data-revealed={revealed} data-motion={motion ? 'on' : 'off'}>
    <p className="th-eyebrow">Real reported results · dated archive</p>
    <h3 id={`${uid}-title`}>{compact ? 'Raise the reliability bar.' : <>An hour of work.<br/><em>How often does it finish?</em></>}</h3>
    <p className="th-intro">{compact ? 'Ask the same agent to succeed more reliably. The estimated length of work it can handle gets shorter.' : 'Choose an archived agent and a real task. Open its results. Then ask for more dependable success.'}</p>
    <p className="th-archive">METR TH1.1 · collection last updated 8 September 2026. These are historical agent-plus-tool measurements, not a current leaderboard.</p>
    <div className="th-selectors">
      <label><span>Choose an archived agent + tools</span><select aria-label="Choose an archived agent" value={agent} onChange={e => changeAgent(e.target.value as HorizonAgentId)}>{agents.map(id => <option key={id} value={id}>{HORIZON_AGENTS[id].name}</option>)}</select><small className="th-agent-context">Model released {current.released} · {current.tools}</small></label>
      {!compact && <label><span>Choose a measured task</span><select aria-label="Choose a measured task" value={taskIndex} onChange={e => { keepAttempt(); setTaskIndex(Number(e.target.value)); }}>{HORIZON_TASKS.map((item, index) => <option key={item.id} value={index}>{item.label} · {humanTime(item.humanMinutes)} human time</option>)}</select></label>}
    </div>
    {!compact && <div className="th-attempt-bench" ref={board}>
      <div className="th-task-sheet"><svg viewBox="0 0 65 80" aria-hidden="true"><path d="M9 4h31l15 15v56H9ZM40 4v17h15M18 33h26M18 43h20M18 53h25M18 63h14"/><circle cx="46" cy="58" r="12"/><path d="m40 58 4 4 8-10"/></svg><div><span>One task from the archive</span><h4>{task.label}</h4><p>{task.description}</p></div><div className="th-human-time"><strong>{humanTime(task.humanMinutes)}</strong><span>reported human time</span></div></div>
      <p className="th-time-warning">This time describes a human doing the task. It is <strong>not how long the AI ran.</strong> Some human times are estimates.</p>
      <div className="th-attempt-tray" aria-label={revealed ? `${attempts.successes} of ${attempts.runs} reported attempts passed. Tokens are grouped, not chronological.` : `${attempts.runs} recorded attempts; results concealed.`}>
        {Array.from({ length: attempts.runs }, (_, index) => <span key={`${agent}-${task.id}-${revealed}-${index}`} className={`th-attempt${revealed ? index < attempts.successes ? ' is-pass' : ' is-fail' : ''}`} style={{ '--th-delay': `${index * 40}ms` } as CSSProperties} aria-hidden="true"><svg viewBox="0 0 48 62"><path className="th-ticket" d="M7 3h25l9 10v45H7ZM32 3v12h9"/>{revealed ? index < attempts.successes ? <path className="th-ticket-result" d="m14 34 7 7 14-18"/> : <path className="th-ticket-result" d="m16 27 16 16m0-16L16 43"/> : <text x="24" y="43" textAnchor="middle">?</text>}</svg></span>)}
      </div>
      {!revealed && <details className="th-predict"><summary>Make a prediction first (optional)</summary><div role="group" aria-label="Predict the archived attempt results">{['All pass', 'Some pass', 'None pass'].map(value => <button key={value} type="button" aria-pressed={prediction === value} onClick={() => setPrediction(value)}>{value}</button>)}</div></details>}
      <button type="button" className="th-reveal" aria-disabled={revealed} onClick={() => { if (revealed) return; setRevealed(true); requestAnimationFrame(() => board.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })); }}>{revealed ? 'Archived results open' : 'Open the recorded results →'}</button>
      <div className="th-attempt-reading" role="status" aria-live="polite" aria-atomic="true"><strong>{revealed ? `${attempts.successes} / ${attempts.runs} passed` : 'The outcomes are still sealed.'}</strong><p>{revealed ? attemptReading(task, agent) : 'No AI is running here. Opening the envelope reveals METR’s published counts.'}</p>{revealed && prediction && <p>Your prediction: {prediction.toLowerCase()}. Compare it with the observed counts.</p>}</div>
      <p className="th-token-note">One ticket = one reported attempt. Grouped by result; the source does not give a run order here.</p>
      {earlier && <p className="th-earlier">Earlier result · {earlier}</p>}
    </div>}

    <div className="th-horizon-bench">
      <div className="th-horizon-head"><div><span className="th-step">{compact ? 'Change the requirement' : 'Now look across the wider task suite'}</span><h4>How dependable should success be?</h4></div>{!compact && <button type="button" className="th-motion" aria-pressed={!motion} onClick={() => setMotion(value => !value)}>{motion ? 'Pause motion' : 'Resume motion'}</button>}</div>
      <div className="th-requirements" role="group" aria-label="Required task success rate">{([50, 80] as const).map(value => <button key={value} type="button" aria-pressed={requirement === value} onClick={() => changeRequirement(value)}><b>{value}%</b><span>{value === 50 ? 'About half the time' : 'About four times in five'}</span></button>)}</div>
      <HorizonRuler agent={agent} requirement={requirement}/>
      <div className="th-estimate" role="status" aria-live="polite" aria-atomic="true"><span>Published {requirement}% task-completion horizon</span><strong>{humanTime(estimate.estimate)}</strong><p>of <b>human-reference work</b> at this success requirement.</p><p className="th-ci">95% confidence interval: <b>{humanInterval(estimate.low, estimate.high)}</b></p></div>
      {estimate.estimate > 960 && <p className="th-sparse-warning">Sparse evidence at this end: METR warns that horizons above 16 human hours are unreliable in this suite. The point estimate is not a dependable 17-hour work shift.</p>}
      <p className="th-horizon-reading">{requirement === 80 ? 'A higher success requirement moves the horizon toward shorter tasks. ' : 'Half-time success can demonstrate ability while leaving substantial failure. '}This is a fitted summary over the suite, not a promise about every task of that duration.</p>
      {earlierHorizon && last && <p className="th-earlier">Previous · {HORIZON_AGENTS[earlierHorizon.agent].name}, {earlierHorizon.requirement}%: {humanTime(last.estimate)}.</p>}
    </div>
    {compact ? <a className="th-context-link" href="#/research/metr-task-horizons" {...linkProps}>Inspect the task attempts and measurement limits{contextInNewTab ? ' in a new tab' : ''} →</a> : <>
      <FitInspection agent={agent} requirement={requirement} taskIndex={taskIndex} revealed={revealed}/>
      <details className="th-depth th-record"><summary>Inspect this task, its tools and the frozen data</summary><div><dl><dt>Exact task ID</dt><dd><code>{task.id}</code></dd><dt>Task description checked against</dt><dd>{task.definitionScope} <a href={task.definition} target="_blank" rel="noreferrer">Read the primary definition ↗</a></dd><dt>Agent context</dt><dd>{current.name}, model released {current.released}; {current.tools}. Different scaffolds and task configurations mean this comparison does not isolate a model-only cause.</dd><dt>What the examples were selected for</dt><dd>Nearest shared tasks to 1, 4, 15, 60, 240 and 960 human minutes, with alphabetical ties. Selection did not use success rates. These six examples are not a representative sample, a new aggregate score, or the data used to fit this display.</dd><dt>Source versions</dt><dd>{HORIZON_PROVENANCE.dataset}; long-task commit <code>{HORIZON_PROVENANCE.longTasksVersion}</code>. Snapshot retrieved 23 October 2026. Descriptions are original paraphrases; private task contents are not reproduced.</dd></dl><a href={HORIZON_PROVENANCE.tasks} target="_blank" rel="noreferrer">Official per-task counts ↗</a><a href={HORIZON_PROVENANCE.summary} target="_blank" rel="noreferrer">Official horizon estimates and intervals ↗</a></div></details>
      <details className="th-depth th-limits"><summary>What can change the meaning of the curve?</summary><div><h4>Change the task distribution</h4><p>These are mainly self-contained software, machine-learning and security tasks with clear scores. Real work can require context, ambiguous goals, people and physical experiments. An hour in this suite is not an hour in every job.</p><h4>Change the benchmark or the fit</h4><p>METR’s January 2026 update changed the suite from 170 to 228 tasks and shifted some estimates. A recent statistical reanalysis finds a flatter relationship between human time and AI difficulty around 2–30 minutes: equal horizon multipliers need not mean equal capability gains.</p><h4>Keep observations separate from a forecast</h4><p>The historical rise is evidence of progress on these tasks. Continuing that trend into new tasks is a conditional extrapolation. Neither a current failure nor a rising curve settles whether superintelligence is feasible, when it arrives, or whether people lose control.</p><a href="https://arxiv.org/html/2503.14499v4" target="_blank" rel="noreferrer">Kwa et al. · methods and external validity ↗</a><a href="https://metr.org/blog/2026-01-29-time-horizon-1-1/" target="_blank" rel="noreferrer">METR · the changed task suite ↗</a><a href="https://arxiv.org/html/2610.12466v1" target="_blank" rel="noreferrer">Nguyen &amp; Fithian · statistical reanalysis, October 2026 ↗</a><a href="https://metr.org/time-horizons/" target="_blank" rel="noreferrer">METR’s dated official collection and explorable ↗</a></div></details>
      <p className="th-next"><a href="#/objections/scaling-ceiling">Examine the capability objection →</a><a href="#/map/beyond-human">Return to the book’s starting premise →</a></p>
    </>}
  </section>;
}
