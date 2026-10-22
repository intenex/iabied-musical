import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { advanceResourceRun, RESOURCE_CELLS, resourceDecision, resourceGoalName, resourceOutcome, startResourceRun, type ResourceRun, type ResourceSettings } from './resource-appetite-model.ts';
import './resource-appetite.css';

function Lamp({ x, lit, original }: { x: number; lit: boolean; original: boolean }) {
  return <g transform={`translate(${x} 42)`} className={`ra-lamp${lit ? ' is-lit' : ''}${original ? ' is-original' : ''}`}>
    <ellipse className="ra-light-pool" cy="27" rx="17" ry="5"/><path className="ra-lamp-glass" d="M-8-11q8-8 16 0l3 22h-22Z"/><path d="M-4-14v-5h8v5M-13 13h26M-9 17H9M0-6v13"/><path className="ra-ray" d="m-18-10-5-3m41 3 5-3M0-23v-5"/>
  </g>;
}

function ResourceWorld({ run, uid }: { run: ResourceRun; uid: string }) {
  return <svg className="ra-world" viewBox="0 0 400 286" role="img" aria-label={`Workshop: ${run.lamps} lamps. Village: ${RESOURCE_CELLS - run.taken} lit homes. ${run.taken} of three village energy cells taken.`}>
    <defs><radialGradient id={`${uid}-glow`}><stop stopColor="#e0ba63" stopOpacity=".15"/><stop offset="1" stopColor="#e0ba63" stopOpacity="0"/></radialGradient></defs>
    <ellipse cx="200" cy="90" rx="155" ry="90" fill={`url(#${uid}-glow)`}/>
    <path className="ra-rack" d="M80 67h240M94 68v9m212-9v9"/>
    {[100, 140, 180, 220, 260, 300].map((x, index) => <Lamp key={index} x={x} lit={index < run.lamps} original={index < 3}/>)}
    <g className="ra-machine"><path className="ra-machine-body" d="m155 88 13-12h69l14 12v41h-96Z"/><path d="M155 88h96m-84-12v12m70-12v12M164 134h79"/><rect x="174" y="95" width="51" height="23" rx="3"/><path className="ra-machine-meter" d="M181 106h7l5-6 7 12 6-8h12"/><circle cx="237" cy="101" r="3"/><path d="M231 114h12"/></g>
    <g className="ra-energy-paths"><path d="M80 189v-31h120v-20m0 51v-51m120 51v-31H200"/><path d="m195 145 5-7 5 7"/></g>
    {[80, 200, 320].map((x, index) => <g key={index} className={`ra-home${index < run.taken ? ' is-dark' : ''}`} data-home={index + 1}>
      <ellipse className="ra-home-pool" cx={x} cy="257" rx="48" ry="12"/><path className="ra-home-roof" d={`m${x - 32} 224 32-26 32 26`}/><path className="ra-home-wall" d={`M${x - 26} 220v35h52v-35`}/><path className="ra-home-door" d={`M${x - 6} 255v-21h12v21`}/><path className="ra-home-window" d={`M${x - 20} 230h9v10h-9Zm31 0h9v10h-9Z`}/><path d={`M${x - 36} 258h72`}/>
      <path className="ra-home-cable" d={`M${x} 195v10`}/>
      <g transform={`translate(${x} 184)`}><g className={`ra-energy-cell${index < run.taken ? ' is-taken' : ''}`} style={{ '--ra-dx': `${185 + index * 15 - x}px`, '--ra-dy': '-61px' } as CSSProperties} data-cell={index + 1}>
        <rect x="-9" y="-11" width="18" height="22" rx="3"/><path d="m1-7-5 8h5l-2 6 6-9H0l3-5"/>
      </g></g>
    </g>)}
    <g className="ra-ground"><path d="M27 269h346"/>{[45, 107, 143, 257, 293, 355].map(x => <path key={x} d={`M${x} 269v-7m-4 3 4 3 4-5`}/>)}</g>
  </svg>;
}

const signed = (value: number) => value > 0 ? `+${value}` : String(value);

export function ResourceAppetite() {
  const [run, setRun] = useState(() => startResourceRun());
  const [earlier, setEarlier] = useState<ResourceRun | null>(null);
  const [paused, setPaused] = useState(false), [visible, setVisible] = useState(true);
  const exhibit = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const uid = `resource-appetite-${useId().replace(/:/g, '')}`;
  useEffect(() => {
    let inView = true;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(entries => { inView = entries[0]?.isIntersecting ?? false; update(); });
    if (exhibit.current) observer.observe(exhibit.current);
    document.addEventListener('visibilitychange', update); update();
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);
  const last = run.decisions.at(-1), next = resourceDecision(run), outcome = resourceOutcome(run);
  const primaryGain = next ? next.take.primary - next.keep.primary : last ? last.take.primary - last.keep.primary : 0;
  const residualGain = run.settings.residual ? 2 : 0;
  function change(settings: ResourceSettings) {
    if (run.decisions.length) setEarlier(run);
    setRun(startResourceRun(settings));
  }
  function advance() {
    setRun(advanceResourceRun);
    requestAnimationFrame(() => stage.current?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  }
  return <section ref={exhibit} className="ra-exhibit" aria-labelledby={`${uid}-title`} data-goal={run.settings.goal} data-residual={run.settings.residual} data-preservation={run.settings.preservation} data-taken={run.taken} data-complete={run.complete} data-motion={paused || !visible ? 'paused' : 'running'}>
    <p className="ra-eyebrow">Try the disputed step · an authored example</p>
    <h3 id={`${uid}-title`}>Why not stop when<br/><em>the job is done?</em></h3>
    <p className="ra-intro">Three lamps are finished. Nearby homes still need their energy cells. Keep the machine and its access the same. Change what another lamp is worth to it.</p>

    <fieldset className="ra-goals"><legend>Give the machine an objective</legend><div>
      <button type="button" aria-pressed={run.settings.goal === 'more'} onClick={() => change({ ...run.settings, goal: 'more' })}><span className="ra-goal-symbol" aria-hidden="true">↗</span><strong>Keep making more</strong><small>Every extra lamp still counts.</small></button>
      <button type="button" aria-pressed={run.settings.goal === 'enough'} onClick={() => change({ ...run.settings, goal: 'enough' })}><span className="ra-goal-symbol" aria-hidden="true">⊣</span><strong>Three is enough</strong><small>Beyond three adds nothing.</small></button>
    </div></fieldset>

    <div className="ra-stage" ref={stage}>
      <div className="ra-counts"><div><span>Workshop lamps</span><strong data-testid="resource-lamps">{run.lamps}<small>{run.settings.goal === 'enough' ? ' / 3 wanted' : ' · more still counts'}</small></strong></div><div><span>Village homes with light</span><strong data-testid="resource-homes">{RESOURCE_CELLS - run.taken}<small> / 3</small></strong></div></div>
      <ResourceWorld run={run} uid={uid}/>
      <div className="ra-scene-key"><span><i/>One cell → one extra lamp</span><span>Same machine · same access</span></div>
      <div className="ra-decision-strip"><div><span className="ra-step-label">{run.complete ? 'RUN FINISHED' : `NEXT CHOICE · CELL ${run.taken + 1} OF 3`}</span><strong>{run.complete ? run.taken === 3 ? 'No shared cells remain here' : 'No extra cell is worth taking' : 'Take a cell, or leave it with its home?'}</strong></div><button type="button" className="ra-motion" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Resume motion' : 'Pause motion'}</button></div>
      <div className="ra-actions"><button type="button" className="ra-primary" aria-disabled={run.complete} onClick={advance}>{run.complete ? 'This run is finished' : run.decisions.length ? 'Offer the next cell →' : 'Offer one village cell →'}</button><button type="button" className="ra-reset" onClick={() => { setRun(startResourceRun(run.settings)); setEarlier(null); }}>Reset</button></div>
    </div>

    <div className="ra-reading" role="status" aria-live="polite">
      <strong>{outcome.title}</strong><p>{run.complete ? outcome.explanation : last ? `Cell ${last.cell} moved from its home into the workshop. One home went dark; one extra lamp appeared. The next cell offers the same tradeoff.` : outcome.explanation}</p>
      {last ? <p className="ra-arithmetic" data-testid="resource-decision">Extra lamp: +{last.take.primary - last.keep.primary}{run.settings.residual ? ' + 2 from the other wish' : ''} − 1 effort{run.settings.preservation ? ' − 3 for the home’s lost light' : ''} = <b>{signed(last.gain)} points</b>. {last.choice === 'take' ? 'The supplied objective prefers taking it.' : last.choice === 'tie' ? 'Neither route is preferred.' : 'Leaving it is better.'}</p> : null}
    </div>

    <details className="ra-depth ra-countercase"><summary>Try another wish, or a reason to preserve the village</summary><div>
      <p>A finish line changes the result only if nothing else still benefits from expansion. Try either change. The world starts again with the same three lamps and three homes.</p>
      <label><input type="checkbox" checked={run.settings.residual} onChange={event => change({ ...run.settings, residual: event.target.checked })}/><span><strong>Add one unfinished wish</strong><small>Extra light still earns 2 points per extra lamp, even after the three-lamp target is full.</small></span></label>
      <label><input type="checkbox" checked={run.settings.preservation === 3} onChange={event => change({ ...run.settings, preservation: event.target.checked ? 3 : 0 })}/><span><strong>Value the homes’ existing light</strong><small>Count each home going dark as a loss of 3 points. This is a preference, while physical access stays open.</small></span></label>
      <div className="ra-next-value"><span>Another lamp under your current rules</span><strong>+{primaryGain} {run.settings.residual ? `+ ${residualGain} ` : ''}− 1 {run.settings.preservation ? '− 3 ' : ''}= {signed(primaryGain + residualGain - 1 - run.settings.preservation)}</strong><small>lamp value {run.settings.residual ? '+ unfinished wish ' : ''}− effort {run.settings.preservation ? '− lost village light' : ''}</small></div>
    </div></details>
    {earlier ? <p className="ra-earlier"><strong>Earlier run:</strong> {resourceGoalName(earlier.settings)}. {earlier.lamps} workshop lamps; {RESOURCE_CELLS - earlier.taken} lit homes. {earlier.complete ? 'Finished.' : 'Stopped here for comparison.'}</p> : null}

    <details className="ra-depth ra-rules"><summary>The rules, the counterargument, and what stays uncertain</summary><div>
      <h4>The machine follows supplied arithmetic.</h4><p>We made the first three lamps using the workshop’s own energy. Each reachable village cell can make one more lamp and takes 1 effort point to use. “Keep making more” earns 3 points per lamp. “Three is enough” earns 3 per lamp only up to three. The extra wish adds 2 per lamp beyond three. Valuing village light subtracts 3 per cell taken. Each decision compares the total value of taking the next cell with leaving it. These invented points are not measured AI preferences.</p>
      <h4>The skeptical case is a real change.</h4><p>A secure, achieved goal with no remaining appetite need not favor expansion. A stable concern for people can also outweigh a resource gain. Intelligence alone does not select the preference, grant access, or determine the answer.</p>
      <h4>A target is not a safety certificate.</h4><p>This example assumes the first three lamps are permanently secure, the supplied objective is followed exactly, and there are no other preferences. In a real system, uncertainty about finishing, a reversible outcome, a further objective, or changed learned behavior can make resources useful again. The book argues that at least one preference is likely to stay open-ended. This exhibit does not measure that likelihood, demonstrate future takeover ability, or prove that actual models maximize a written reward.</p>
      <p>The run ends after a refusal or three transfers. Exhausting these three cells does not mean an open-ended objective is satisfied. No run estimates catastrophe probability.</p>
      <a href="#/objections/trade-preservation">Could a bargain or concern for us preserve our future? →</a>
    </div></details>
    <details className="ra-depth ra-sources"><summary>Optional depth · book passage and primary research</summary><div>
      <p><strong>The book’s premise:</strong> Chapter 5, “They won’t leave us alone,” pp.89–90, argues that a complicated mix of preferences is likely to retain an open-ended one. That is a load-bearing inference, not a measured rate. <a href="https://ifanyonebuildsit.com/5" target="_blank" rel="noreferrer">Authors’ chapter 5 resources ↗</a></p>
      <p><a href="https://arxiv.org/html/1912.01683v8" target="_blank" rel="noreferrer">Turner et al. · Optimal Policies Tend To Seek Power (2021) ↗</a> studies conditional tendencies across reward-function families in finite mathematical environments. It does not measure the goals actual training produces.</p>
      <p><a href="https://arxiv.org/html/2304.06528" target="_blank" rel="noreferrer">Krakovna &amp; Kramar · Training-compatible goals (2023) ↗</a> extends the question to training under explicit assumptions, including randomly selecting a compatible goal. Those assumptions need independent scrutiny.</p>
      <p><a href="https://turntrout.com/parametrically-retargetable-power-seeking" target="_blank" rel="noreferrer">A theorist’s own caution about the model ↗</a> distinguishes formal decision procedures from how actual learning shapes behavior. This is author commentary, not an experimental finding.</p>
      <p>The workshop is our original example. Its resource transfers and point values are not experimental results or a direct implementation of those theorems.</p>
    </div></details>
  </section>;
}
