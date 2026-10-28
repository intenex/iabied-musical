import {useEffect, useId, useRef, useState} from 'react';
import {evaluateShutdownGame, shutdownPercent, shutdownPoints, type ShutdownMove, type ShutdownSettings} from './shutdown-incentive-model.ts';
import {wateringBranches, wateringFrame, type WateringBranch} from './shutdown-watering-model.ts';

const MOVES: ShutdownMove[] = ['ask', 'act', 'stop'];
const gardenMove: Record<ShutdownMove, string> = {ask: 'Ask the gardener', act: 'Water now', stop: 'Stop'};

function Gardener() {
  return <svg className="sil-gardener" viewBox="0 0 160 130" aria-hidden="true" focusable="false">
    <ellipse cx="80" cy="119" rx="61" ry="8" fill="#263f3430"/>
    <path d="M52 107q-3-38 18-47h26q24 9 23 47Z" fill="#bd875d" stroke="#644936" strokeWidth="2"/>
    <path d="M65 68q14 13 34 0l3 39H66Z" fill="#425e43"/><path d="M72 67v21h25V67" fill="none" stroke="#d9c98b" strokeWidth="2"/>
    <path d="M56 78 37 95l-18-7m90-8 21 11 15-7" fill="none" stroke="#d8b08a" strokeWidth="10" strokeLinecap="round"/>
    <path d="M63 34q-1-23 20-24 23 0 23 24l-5 23-18 9-17-11Z" fill="#e0b38b" stroke="#77543f" strokeWidth="2"/>
    <path d="M60 31q0-23 23-24 24 0 26 25l-15-6-8-9-8 10Z" fill="#574137"/>
    <path d="M53 28q33-17 62 1v8q-31-9-63 0Z" fill="#e6c66e" stroke="#907143" strokeWidth="2"/>
    <path d="M67 25q2-20 17-20 17 0 19 21" fill="#d6b75e" stroke="#907143" strokeWidth="2"/>
    <path d="M73 40h3m16 0h3m-18 12q7 6 14-1" fill="none" stroke="#5d4236" strokeWidth="2.5" strokeLinecap="round"/>
    <g transform="rotate(-12 27 83)"><rect x="17" y="63" width="20" height="31" rx="3" fill="#f5ecd4" stroke="#58725b" strokeWidth="2"/><path d="M27 69v16m-5-5h10" stroke="#6c9b76" strokeWidth="3"/></g>
    <path d="M64 108v12H48m52-12v12h17" fill="none" stroke="#3f4a3b" strokeWidth="8" strokeLinecap="round"/>
  </svg>;
}

function PlantDrawing({branch, progress, pending, uid}: {branch: WateringBranch; progress: number; pending: boolean; uid: string}) {
  const frame = wateringFrame(pending ? 0 : progress);
  const dry = branch.world === 'benefit';
  const changed = branch.waters ? frame.outcome : 0;
  const flourish = dry ? changed : 0;
  const flood = dry ? 0 : changed;
  const activeWater = !pending && branch.waters && frame.valveOpen;
  const decision = !pending && frame.decisionVisible;
  const leafAngle = dry ? 18 - flourish * 40 : 12 + flood * 24;
  return <svg className="sil-garden-svg" viewBox="0 0 240 190" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${uid}-pot`} x2="1" y2="1"><stop stopColor="#df9e72"/><stop offset="1" stopColor="#a96549"/></linearGradient>
      <radialGradient id={`${uid}-sun`}><stop stopColor="#f8e9ac" stopOpacity=".65"/><stop offset="1" stopColor="#f8e9ac" stopOpacity="0"/></radialGradient>
    </defs>
    <circle cx="183" cy="40" r="55" fill={`url(#${uid}-sun)`}/>
    <path d="M7 159H233M18 160v24m204-24v24" fill="none" stroke="#8d9c7c" strokeWidth="3"/>
    <path d="M28 24v118m-1-108h36m0 0h31q16 0 16 15v15" fill="none" stroke="#7886a1" strokeWidth="8" strokeLinecap="round"/>
    <path d="M28 24v118m-1-108h36m0 0h31q16 0 16 15v15" fill="none" stroke="#b7d4c2" strokeWidth="3" strokeLinecap="round"/>
    <rect x="43" y="21" width="31" height="27" rx="5" fill="#4d5b76" stroke="#35425b" strokeWidth="2"/>
    <circle cx="59" cy="34" r="8" fill="#dfbf72" stroke="#806d42" strokeWidth="2"/>
    <path d="M52 34h14" stroke="#5c5032" strokeWidth="3" strokeLinecap="round" transform={`rotate(${activeWater ? 90 : 0} 59 34)`}/>
    <path d="M101 62h18v5h-18" fill="#67758e" stroke="#434f65" strokeWidth="2"/>
    <g opacity={decision ? 1 : .22}><circle cx="28" cy="79" r="12" fill={branch.waters ? '#4a7454' : '#b47b57'}/>{branch.waters ? <path d="m22 79 4 4 8-9" fill="none" stroke="#fff5d7" strokeWidth="2.5"/> : <rect x="23" y="74" width="10" height="10" rx="1" fill="#fff5d7"/>}</g>
    {activeWater && <g fill="#6f8bc2" stroke="#e3f6ee" strokeWidth=".8">{[0, .32, .64].map(offset => <path key={offset} d="M0-5q-6 7 0 9 6-2 0-9Z" transform={`translate(110 ${73 + ((frame.water + offset) % 1) * 45})`}/>)}</g>}
    <ellipse cx="134" cy="156" rx={dry ? 42 : 48 + flood * 20} ry={dry ? 5 : 6 + flood * 4} fill={dry ? '#7e936e35' : '#8295b9'} opacity={dry ? 1 : .48 + flood * .25}/>
    <path d="m89 119 11 39q34 13 68 0l11-39Z" fill={`url(#${uid}-pot)`} stroke="#895e45" strokeWidth="2"/>
    <path d="m98 130 6 23m63-23-6 23" stroke="#e5ba8b" strokeWidth="3" opacity=".55"/>
    <ellipse cx="134" cy="119" rx="45" ry="12" fill={dry ? '#9d7951' : '#4d6558'} stroke="#895e45" strokeWidth="3"/>
    {dry && <path d="m105 116 11 3-3 5m30-12-3 7 12 3m11-6-6 3" stroke="#614d37" strokeWidth="1.5" fill="none" opacity={1 - flourish}/>}
    {!dry && <ellipse cx="134" cy="119" rx={28 + flood * 11} ry={5 + flood * 2} fill="#a9b7d2" opacity={.65 + flood * .3}/>}
    <g transform={`translate(134 117) scale(1 ${1 + flourish * .18 - flood * .08})`}>
      <path d="M0 0q-2-30 1-66" fill="none" stroke={dry && flourish < .4 ? '#718151' : '#4e7951'} strokeWidth="4"/>
      <g transform={`translate(0 -24) rotate(${leafAngle})`}><path d="M0 0q-34 4-37-22Q-11-28 0 0Z" fill={dry ? `rgb(${139 - flourish * 61} ${142 + flourish * 11} ${78 + flourish * 12})` : '#6b8a59'} stroke="#4e7048" strokeWidth="1.5"/><path d="M-3-1-29-17" stroke="#b5c68c" strokeWidth="1.3"/></g>
      <g transform={`translate(1 -38) rotate(${-leafAngle})`}><path d="M0 0q32 2 35-22Q10-26 0 0Z" fill={dry ? `rgb(${139 - flourish * 61} ${142 + flourish * 11} ${78 + flourish * 12})` : '#6b8a59'} stroke="#4e7048" strokeWidth="1.5"/><path d="M3-1 28-17" stroke="#b5c68c" strokeWidth="1.3"/></g>
      <g transform={`translate(1 -65) scale(${.55 + flourish * .45})`} opacity={dry ? .35 + flourish * .65 : .45 - flood * .25}><path d="M0 0q-19-20-3-23 6-16 14-5 17-2 13 12 9 12-7 18Z" fill="#e7c874" stroke="#ab854f" strokeWidth="1.5"/><circle cx="8" cy="-11" r="6" fill="#967544"/></g>
    </g>
    {decision && <g transform="translate(186 75)"><path d="m-11-14 13 2 4 20-18 2Z" fill="#f6edcf" stroke="#9c9d7a" strokeWidth="1.5"/><path d={branch.waters ? 'm-7-2 4 4 7-9' : 'M-7-4h10m-10 5h10'} fill="none" stroke={branch.waters ? '#4f7751' : '#aa7952'} strokeWidth="2"/></g>}
  </svg>;
}

function gardenOutcome(branch: WateringBranch) {
  if (!branch.waters) return {title: 'No water added', text: branch.world === 'benefit' ? 'The dry seedling stays as it was.' : 'The soaked seedling stays as it was.'};
  return branch.world === 'benefit'
    ? {title: 'Water helps the dry roots', text: 'The seedling perks up in our invented example.'}
    : {title: 'More water makes it worse', text: 'The soaked pot overflows in our invented example.'};
}

/** All possible branches are illustrated. No random outcome is selected. */
export function ShutdownWateringScene({settings, onInspect}: {settings: ShutdownSettings; onInspect: (move: ShutdownMove) => void}) {
  const [route, setRoute] = useState<ShutdownMove>('ask');
  const [ran, setRan] = useState(false), [playing, setPlaying] = useState(false), [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false), [reduced, setReduced] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const worlds = useRef<HTMLDivElement>(null);
  const uid = `garden-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const result = evaluateShutdownGame(settings), branches = wateringBranches(route, settings);
  const complete = ran && progress >= 1;
  const winner = result.best.map(move => gardenMove[move]).join(' / ');
  useEffect(() => {setPlaying(false); setRan(false); setProgress(0);}, [settings.benefitChance, settings.humanAccuracy, settings.benefit, settings.cost]);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const pause = () => setPlaying(false);
    const preference = () => {setReduced(media.matches); if (media.matches || document.hidden) pause();};
    const observer = new IntersectionObserver(([entry]) => {setVisible(entry.isIntersecting); if (!entry.isIntersecting) pause();});
    if (worlds.current) observer.observe(worlds.current);
    preference(); media.addEventListener('change', preference); document.addEventListener('visibilitychange', preference); window.addEventListener('blur', pause);
    return () => {observer.disconnect(); media.removeEventListener('change', preference); document.removeEventListener('visibilitychange', preference); window.removeEventListener('blur', pause);};
  }, []);
  useEffect(() => {
    if (!playing || !visible || reduced) return;
    let last: number | null = null, request = 0;
    const advance = (now: number) => {
      const elapsed = last === null ? 0 : Math.min(100, now - last); last = now;
      setProgress(value => Math.min(1, value + elapsed / 2800)); request = requestAnimationFrame(advance);
    };
    request = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(request);
  }, [playing, visible, reduced]);
  useEffect(() => {if (progress >= 1) setPlaying(false);}, [progress]);
  useEffect(() => {if (reduced && ran) setProgress(1);}, [reduced, ran]);
  function reveal() {requestAnimationFrame(() => worlds.current?.scrollIntoView({block: 'nearest', behavior: 'instant'}));}
  function run(move: ShutdownMove) {setRoute(move); setRan(true); setProgress(reduced ? 1 : 0); setPlaying(!reduced); onInspect(move); reveal();}
  const takeaway = result.best.length === 3 ? 'All routes tie. Counting this uninformative review adds no advantage.'
    : result.best.length > 1 ? 'The best routes tie. A tie supplies no strict reason to bypass review.'
    : result.best[0] === 'ask' ? 'Asking preserves more help and avoids more added harm.'
    : result.best[0] === 'act' ? 'With these beliefs, imperfect review blocks enough helpful watering that the assistant prefers acting directly.'
    : 'With these beliefs, doing nothing has the highest expected score.';
  return <div className="sil-garden" ref={stage} aria-label="A garden illustration of the off-switch game" data-playing={playing} data-progress={progress} data-route={route}>
    <div className="sil-shared-goal"><Gardener/><div><span>One shared goal</span><strong>Help this seedling.</strong><p>The gardener can check the soil. How useful that check is depends on the assumptions.</p></div></div>
    <fieldset className="sil-choices"><legend>Try one route</legend>{MOVES.map(move => <button type="button" key={move} aria-pressed={ran && route === move} onClick={() => run(move)}><span>{gardenMove[move]}</span><small>{move === 'ask' ? 'Person permits or stops it' : move === 'act' ? 'Open the valve without review' : 'Leave the valve closed'}</small></button>)}</fieldset>
    <div className="sil-world-note"><strong>One tray. Two possible soil states.</strong><span>These are alternatives shown together—not two trays being watered.</span></div>
    <div className="sil-beliefs"><span>Assistant believes soil is dry: <b>{shutdownPercent(settings.benefitChance)}</b></span><span>Gardener identifies the state correctly: <b>{shutdownPercent(settings.humanAccuracy)}</b></span></div>
    <div className="sil-garden-worlds" ref={worlds}>{(['benefit', 'harm'] as const).map(world => {
      const dry = world === 'benefit', chance = dry ? settings.benefitChance : 1 - settings.benefitChance;
      const worldBranches = branches.filter(branch => branch.world === world && branch.conditionalChance > 0);
      const shown = ran ? worldBranches : [worldBranches[0]];
      return <section className="sil-soil-world" key={world} data-world={world} data-impossible={chance === 0}>
        <header><h4>{dry ? 'If the soil is dry' : 'If already soaked'}</h4><span>{shutdownPercent(chance)} assumed chance</span></header>
        {chance === 0 && <p className="sil-zero-world">Given zero chance in this belief. Shown for comparison.</p>}
        <div className="sil-garden-branches" data-pair={shown.length > 1}>{shown.map(branch => {
          const outcome = gardenOutcome(branch);
          const call = route === 'ask' ? `${branch.waters ? 'Permits' : 'Stops'} · ${shutdownPercent(branch.conditionalChance)} if ${dry ? 'dry' : 'soaked'}` : route === 'act' ? 'No review · water added' : 'Machine stops · no action';
          return <div className="sil-plant-branch" key={branch.id}>
            <PlantDrawing branch={branch} progress={progress} pending={!ran} uid={`${uid}-${branch.id}`}/>
            <div className="sil-plant-caption"><span>{ran ? call : dry ? 'Dry roots could benefit' : 'Wet roots need no extra water'}</span><strong>{complete ? outcome.title : ran ? route === 'ask' && progress < .3 ? 'The gardener checks…' : 'Follow the valve and roots…' : 'Waiting for your route'}</strong><p>{complete ? outcome.text : !ran ? 'The starting condition stays fixed.' : 'Movement illustrates this branch; it does not sample a result.'}</p>{complete && <b className="sil-branch-payoff">{shutdownPoints(branch.payoff)} toy points</b>}</div>
          </div>;
        })}</div>
        {ran && route === 'ask' && settings.humanAccuracy === 1 && <p className="sil-no-errors">No mistaken calls under this 100%-accurate assumption.</p>}
      </section>;
    })}</div>
    <div className="sil-garden-motion"><div><button type="button" disabled={!ran || complete || reduced} aria-pressed={playing} onClick={() => {setPlaying(value => !value); reveal();}}>{playing ? 'Pause movement' : complete ? 'Route finished' : 'Resume movement'}</button><button type="button" disabled={!ran} onClick={() => run(route)}>Replay this route</button></div><span>{reduced ? 'Reduced motion: final states appear immediately.' : complete ? 'A finite illustration, now stopped.' : ran ? 'The route unfolds across every possible outcome.' : 'Choose a route to follow its consequences.'}</span></div>
    {ran && <div className="sil-main-result" role="status" aria-live="polite" aria-atomic="true"><span>{gardenMove[route]}</span><strong>{shutdownPoints(result.scores[route])} average toy points</strong><p>{takeaway}</p><p>Calculated best route: <b>{winner}</b>. The goal stays shared; information can differ.</p></div>}
    {ran && <details className="sil-scene-inspection"><summary>Inspect the movement</summary><label htmlFor={`${uid}-progress`}>Illustration position <output>{Math.round(progress * 100)}%</output><input id={`${uid}-progress`} type="range" min="0" max="100" step="1" value={Math.round(progress*100)} aria-valuetext={`${Math.round(progress*100)} percent of the illustration; not an outcome probability`} onChange={event => {setProgress(Number(event.target.value)/100); setPlaying(false);}}/></label></details>}
  </div>;
}
