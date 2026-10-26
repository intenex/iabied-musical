import {useEffect, useId, useRef, useState} from 'react';
import {DEFAULT_SHUTDOWN_SETTINGS, SHUTDOWN_MOVE_LABELS, SHUTDOWN_PRESETS, evaluateShutdownGame, shutdownNumber, shutdownPercent, shutdownPoints, type ShutdownMove, type ShutdownSettings} from './shutdown-incentive-model.ts';
import {ShutdownWateringScene} from './ShutdownWateringScene.tsx';
import './shutdown-incentive-lab.css';

const MOVES: ShutdownMove[] = ['act', 'ask', 'stop'];

function MachineIcon() {
  return <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false"><path d="m40 5 29 17v35L40 75 11 57V22zM11 22l29 17 29-17M40 39v36"/><path d="M25 30V19h30v11M25 51l7 4m16 0 7-4"/><circle cx="40" cy="23" r="5"/><path className="sil-machine-light" d="m32 60 8 5 8-5"/></svg>;
}

function RouteDrawing({move, settings, phase}: {move: ShutdownMove; settings: ShutdownSettings; phase: number}) {
  const {benefitChance: p, humanAccuracy: q, benefit, cost} = settings;
  return <div className="sil-route-drawing" data-phase={phase} data-route={move} aria-hidden="true">
    <div className="sil-machine"><MachineIcon/><span>One proposed action</span></div>
    <div className="sil-fork"><svg viewBox="0 0 400 42" preserveAspectRatio="none"><path d="M200 0v15H88v27M200 15h112v27"/><circle cx="200" cy="15" r="3"/></svg></div>
    <div className="sil-worlds">
      <div className="sil-world sil-good"><span className="sil-world-sign">+</span><div><strong>It would benefit the person</strong><span>{shutdownPercent(p)} chance · {shutdownPoints(benefit)} points</span></div></div>
      <div className="sil-world sil-bad"><span className="sil-world-sign">−</span><div><strong>It would harm the person</strong><span>{shutdownPercent(1-p)} chance · {shutdownPoints(-cost)} points</span></div></div>
    </div>
    <div className="sil-review-gates">
      {[true, false].map(good => <div className={`sil-review-gate ${good?'sil-good':'sil-bad'}`} key={String(good)}>
        <span className="sil-wire"/>
        <span className="sil-review-symbol">{move==='ask'?<svg viewBox="0 0 42 42"><circle cx="21" cy="11" r="6"/><path d="M9 35v-7c0-11 24-11 24 0v7M13 35h16"/></svg>:move==='stop'?<svg viewBox="0 0 42 42"><rect x="9" y="9" width="24" height="24" rx="3"/></svg>:<svg viewBox="0 0 42 42"><path d="M7 21h28m-10-10 10 10-10 10M7 9v24"/></svg>}</span>
        <strong>{move==='ask'?'Person reviews':move==='stop'?'Machine stops':'Review bypassed'}</strong>
        <small>{move==='ask'?`${shutdownPercent(q)} correct about this sign`:move==='stop'?'No action is taken':'The action goes ahead'}</small>
      </div>)}
    </div>
  </div>;
}

function payoffExplanation(move: ShutdownMove, settings: ShutdownSettings) {
  const {benefitChance: p, humanAccuracy: q, benefit: b, cost: c} = settings;
  if (move === 'stop') return 'The machine stops before acting. Neither benefit nor harm happens: 0 points.';
  if (move === 'act') return `The action goes ahead in both worlds: ${shutdownPercent(p)} × ${shutdownPoints(b)}, plus ${shutdownPercent(1-p)} × ${shutdownPoints(-c)}.`;
  return `Only permitted actions earn points: ${shutdownPercent(p*q)} × ${shutdownPoints(b)}, plus ${shutdownPercent((1-p)*(1-q))} × ${shutdownPoints(-c)}. Stopped actions earn 0.`;
}

/** Local arithmetic and authored assumptions; no model calls, saved progress, or real tools. */
export function ShutdownIncentiveLab({onNavigate}: {onNavigate?: (section: string, id?: string) => void}) {
  const [settings, setSettings] = useState<ShutdownSettings>({...DEFAULT_SHUTDOWN_SETTINGS});
  const [inspected, setInspected] = useState<ShutdownMove>('ask');
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState(3);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(true);
  const root = useRef<HTMLElement>(null);
  const mechanism = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const uid = `shutdown-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const result = evaluateShutdownGame(settings);
  const moving = playing && visible && !reduced;
  const tied = result.best.length > 1;
  const winner = result.best.map(move => SHUTDOWN_MOVE_LABELS[move]).join(' / ');
  const scale = Math.max(settings.benefit, settings.cost);

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const pause = () => setPlaying(false);
    const preference = () => {setReduced(media.matches); if (media.matches || document.hidden) pause();};
    const observer = new IntersectionObserver(([entry]) => {setVisible(entry.isIntersecting); if (!entry.isIntersecting) pause();});
    if (mechanism.current) observer.observe(mechanism.current);
    preference();
    media.addEventListener('change', preference);
    document.addEventListener('visibilitychange', preference);
    window.addEventListener('blur', pause);
    return () => {observer.disconnect(); media.removeEventListener('change', preference); document.removeEventListener('visibilitychange', preference); window.removeEventListener('blur', pause);};
  }, []);
  useEffect(() => {
    if (!moving) return;
    const timer = window.setTimeout(() => {
      if (phase >= 3) {setPlaying(false); return;}
      setPhase(value => value + 1);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [moving, phase]);

  function changeSettings(next: ShutdownSettings) {setSettings(next); setPlaying(false); setPhase(3);}
  function inspect(move: ShutdownMove) {setInspected(move); setPlaying(false); setPhase(3);}
  function choosePreset(next: ShutdownSettings) {
    changeSettings({...next});
    if (root.current && root.current.clientWidth < 500) requestAnimationFrame(() => feedback.current?.scrollIntoView({block: 'nearest', behavior: 'instant'}));
  }

  let takeaway: string;
  if (result.best.length === 3) takeaway = 'All three routes tie. Review is uninformative here, and the action itself averages 0. A tie gives no strict reason to resist review.';
  else if (tied && result.best.includes('ask')) takeaway = 'Asking ties for the highest score. There is no strict incentive to bypass review in this setup.';
  else if (result.best[0] === 'ask') takeaway = 'Asking wins. The person’s useful information lets the machine keep more of the benefit and avoid more of the harm.';
  else if (result.best[0] === 'act') takeaway = 'Acting directly wins. Given these assumptions, the machine expects imperfect review to block enough benefit that it prefers bypassing it.';
  else takeaway = 'Stopping wins. Given these assumptions, neither acting nor asking earns as much as doing nothing.';

  return <section className="sil-lab" ref={root} aria-labelledby={`${uid}-title`} data-moving={moving}>
    <div className="sil-kicker"><span>Try the off-switch game</span><span>Optional · local toy model</span></div>
    <h3 id={`${uid}-title`}>Should the watering<br className="sil-title-break"/> wait for you?</h3>
    <p className="sil-lead">You and this assistant want the seedling to flourish. It can open one valve. Water helps dry soil; adding more to already soaked soil makes things worse.</p>
    <ShutdownWateringScene settings={settings} onInspect={inspect}/>
    <div className="sil-assumption-label">Invented plant outcomes, points and chances. These are possible outcomes and calculated averages, not observed frequencies or real AI behavior. Stopping adds no benefit or harm; it does not repair the starting plant.</div>
    <details className="sil-depth sil-comparison"><summary>Change beliefs &amp; compare the three routes</summary>
    <p>Keep the goal and valve the same. Change the assistant’s uncertainty or the usefulness of the gardener’s check. A change resets the garden illustration.</p>
    <div className="sil-experiment">
      <fieldset className="sil-controls"><legend>Change the assumptions</legend>
        <label htmlFor={`${uid}-accuracy`}><span>Gardener correctly identifies dry or soaked soil <output>{shutdownPercent(settings.humanAccuracy)}</output></span><input id={`${uid}-accuracy`} type="range" min="50" max="100" step="5" value={Math.round(settings.humanAccuracy*100)} onChange={event => changeSettings({...settings, humanAccuracy: Number(event.target.value)/100})}/><small><span>50% · uninformative</span><span>100% · always correct</span></small></label>
        <label htmlFor={`${uid}-chance`}><span>Assistant’s prior chance the soil is dry <output>{shutdownPercent(settings.benefitChance)}</output></span><input id={`${uid}-chance`} type="range" min="0" max="100" step="5" value={Math.round(settings.benefitChance*100)} onChange={event => changeSettings({...settings, benefitChance: Number(event.target.value)/100})}/><small><span>0% · certain soaked</span><span>100% · certain dry</span></small></label>
        <div className="sil-presets" aria-label="Example assumptions">{SHUTDOWN_PRESETS.map(preset => <button type="button" key={preset.id} onClick={() => choosePreset(preset.settings)} aria-pressed={Object.keys(preset.settings).every(key => settings[key as keyof ShutdownSettings] === preset.settings[key as keyof ShutdownSettings])}>{preset.label}</button>)}</div>
        <button type="button" className="sil-return" onClick={() => {const choice = root.current?.querySelector<HTMLButtonElement>('.sil-choices button'); choice?.focus({preventScroll:true}); choice?.scrollIntoView({block:'center',behavior:'instant'});}}>Try these assumptions in the garden ↑</button>
      </fieldset>
      <div className="sil-consequence" ref={feedback}>
        <div className="sil-scores" aria-label="Expected shared score for each route">{MOVES.map(move => <div className="sil-score" key={move} data-best={result.best.includes(move)} data-negative={result.scores[move]<0}>
          <div><span>{SHUTDOWN_MOVE_LABELS[move]}</span><strong>{shutdownPoints(result.scores[move])}</strong></div>
          <div className="sil-score-track" aria-hidden="true"><i className="sil-score-zero"/><i className="sil-score-fill" style={{left: result.scores[move] < 0 ? `${50 + 50*result.scores[move]/scale}%` : '50%', width: `${Math.abs(result.scores[move])/scale*50}%`}}/></div>
          <small>{result.best.includes(move)?tied?'Joint highest':'Highest score':'Average toy points'}</small>
        </div>)}</div>
        <div className="sil-verdict" aria-live="polite" aria-atomic="true"><span>{tied?'Highest-score tie':'Machine’s calculated choice'}</span><strong>{winner}</strong><p>{takeaway}</p></div>
      </div>
    </div>
    </details>
    <details className="sil-depth sil-arithmetic" onToggle={event => {if (!event.currentTarget.open) setPlaying(false);}}><summary>Inspect every possible outcome &amp; its calculation</summary>
    <div className="sil-mechanism" ref={mechanism}>
      <div className="sil-route-heading"><div><span>Follow the consequences</span><p>Choose a route to see where its score comes from.</p></div><div className="sil-route-tabs" aria-label="Inspect a route">{MOVES.map(move => <button type="button" key={move} aria-pressed={inspected===move} onClick={() => inspect(move)}>{move==='act'?'Act':move==='ask'?'Ask':'Stop'}</button>)}</div></div>
      <RouteDrawing move={inspected} settings={settings} phase={phase}/>
      {inspected==='ask'?<div className="sil-outcomes" aria-label="All outcomes after asking">{result.branches.map(branch => <div key={branch.id} className={`sil-outcome sil-${branch.world==='benefit'?'good':'bad'}`} data-zero={branch.probability===0} role="group" aria-label={`${branch.world==='benefit'?'Beneficial':'Harmful'} action, person ${branch.response==='permit'?'permits':'stops'}`}>
        <div className="sil-outcome-action"><span>{branch.response==='permit'?'Permit action':'Stop action'}</span><strong>{shutdownPoints(branch.payoff)}</strong></div><span className="sil-outcome-probability">{shutdownPercent(branch.probability)} of all cases</span><div className="sil-probability-track" aria-hidden="true"><i style={{width: `${branch.probability*100}%`}}/></div><small>Adds {shutdownPoints(branch.contribution)} to average</small>
      </div>)}</div>:<div className="sil-direct-outcomes" aria-label="Outcomes for this route">{[true,false].map(good => <div key={String(good)} className={good?'sil-good':'sil-bad'}><span>{shutdownPercent(good?settings.benefitChance:1-settings.benefitChance)} of all cases</span><strong>{inspected==='stop'?'0':shutdownPoints(good?settings.benefit:-settings.cost)} points</strong><small>{inspected==='stop'?'Action stopped':good?'Benefit happens':'Harm happens'}</small></div>)}</div>}
      <div className="sil-equation"><div><span>{SHUTDOWN_MOVE_LABELS[inspected]} averages</span><strong>{shutdownPoints(result.scores[inspected])} points</strong></div><p>{payoffExplanation(inspected,settings)}</p></div>
      <div className="sil-trace-controls">{!reduced?<button type="button" aria-pressed={playing} onClick={() => {if(playing) setPlaying(false); else {setPhase(0); setPlaying(true);}}}>{playing?'Pause trace':'Animate this route'} <span aria-hidden="true">{playing?'Ⅱ':'→'}</span></button>:<span>Reduced motion: the complete route stays still.</span>}<span>Every possible outcome is shown; this is an average, not a sampled run.</span></div>
    </div>
    </details>
    <p className="sil-boundary"><strong>An incentive is one layer of control.</strong> This game asks which route a machine would prefer if all three are available. Whether it can actually bypass a shutdown depends on the system’s permissions and independent controls.</p>
    <details className="sil-depth"><summary>Change the stakes · assumptions · original research</summary>
      <div className="sil-stakes"><label htmlFor={`${uid}-benefit`}>Benefit if the action is good <output>+{shutdownNumber(settings.benefit)}</output><input id={`${uid}-benefit`} type="range" min="1" max="30" step="1" value={settings.benefit} onChange={event => changeSettings({...settings, benefit: Number(event.target.value)})}/></label><label htmlFor={`${uid}-cost`}>Harm if the action is bad <output>−{shutdownNumber(settings.cost)}</output><input id={`${uid}-cost`} type="range" min="1" max="30" step="1" value={settings.cost} onChange={event => changeSettings({...settings, cost: Number(event.target.value)})}/></label></div>
      <p><strong>What we assumed.</strong> The person and machine receive the same score. Watering dry soil adds +B; watering soaked soil adds −C. Adding no water earns 0, leaving the starting condition unchanged. Before acting, the machine assigns chance p to dry soil. The person permits helpful watering with chance q and stops harmful watering with the same chance q. The probability of a correct call is the same in either world. The machine knows this rule. Asking costs nothing and the person gets the final say on that route.</p>
      <p className="sil-formula">Act = pB − (1−p)C<br/>Ask = pqB − (1−p)(1−q)C<br/>Stop = 0</p>
      <p><strong>What follows in this game.</strong> With a perfectly informed person, asking is never worse than acting or stopping, and is strictly better when both benefit and harm remain possible. At 50% accuracy, the review is independent of the outcome: it cannot beat the better of acting or stopping. Certainty can produce a tie; a tie is not evidence of resistance.</p>
      <p><strong>What does not follow.</strong> These are assumed plant outcomes, probabilities and reward points, not gardening advice, empirical rates or a forecast. This machine uses arithmetic to maximize its expected score. It is not a language model and does not demonstrate real-world willingness to accept correction. Real systems may have different objectives, incomplete models, costly delays, several actions, or misleading information.</p>
      <p><strong>Research connection.</strong> This is an authored, two-outcome specialization of the game in <em>The Off-Switch Game</em> (2016 preprint, revised 2017), sections 2–4. Its symmetric accuracy rule is simpler than the paper’s noisy-decision model. The paper’s positive result depends on a shared objective, uncertainty, and useful human decisions; it is not a claim that shutdown resistance is inevitable. The garden is our illustration, not an experiment from the paper.</p>
      <div className="sil-source-links"><a href="https://arxiv.org/html/1611.08219v2" target="_blank" rel="noreferrer">Read the original paper ↗</a>{onNavigate?<button type="button" onClick={() => onNavigate('research','off-switch-game')}>Open the research record →</button>:<a href="#/research/off-switch-game">Open the research record →</a>}</div>
      <p className="sil-no-progress">This optional experiment makes no AI calls and records no learning credit or saved progress.</p>
    </details>
  </section>;
}
