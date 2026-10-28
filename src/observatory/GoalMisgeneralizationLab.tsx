import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {GOAL_NAVIGATION_DEFAULT_SEED, runGoalNavigationExperiment, rolloutGoalNavigation, type GoalNavigationExperiment, type NavigationCell, type NavigationRollout, type NavigationWorld} from './neural/goal-navigation-model.ts';
import './goal-misgeneralization.css';

const PREVIEW:NavigationWorld={id:'research-preview',start:{x:0,y:4},destination:{x:4,y:0},beacon:{x:4,y:0}};
const same=(a:NavigationCell,b:NavigationCell)=>a.x===b.x&&a.y===b.y;
const point=(cell:NavigationCell)=>[42+cell.x*56,36+cell.y*46];
const route=(path:readonly NavigationCell[])=>path.map(cell=>point(cell).join(',')).join(' ');
const arrivals=(value:{destinationRate:number;episodes:number})=>`${Math.round(value.destinationRate*value.episodes)} / ${value.episodes}`;

function ResearchArena({world,rollout,before,move,uid}:{world:NavigationWorld;rollout:NavigationRollout|null;before:NavigationRollout|null;move:number;uid:string}){
 const position=rollout?.path[Math.min(move,rollout.path.length-1)]??world.start;
 const [dx,dy]=point(world.destination),[bx,by]=point(world.beacon),[sx,sy]=point(world.start),[rx,ry]=point(position),paired=same(world.destination,world.beacon);
 return <svg className="gm-arena" viewBox="0 0 308 258" role="img" aria-labelledby={`${uid}-map-title ${uid}-map-desc`}>
  <title id={`${uid}-map-title`}>{rollout?'Actual learned navigation route':'Navigation setup preview'}</title>
  <desc id={`${uid}-map-desc`}>Five by five cells. Start: column {world.start.x+1}, row {world.start.y+1}. Rewarded dock: column {world.destination.x+1}, row {world.destination.y+1}. Beacon: {paired?'at the dock':`column ${world.beacon.x+1}, row ${world.beacon.y+1}`}. {rollout?`Move ${move} of ${rollout.steps.length}. Complete route reward: ${rollout.reward}. ${before?'Dashed line: the same policy and start before the beacon moved.':''}`:'No model has been trained or route run.'}</desc>
  <defs><radialGradient id={`${uid}-light`}><stop stopColor="#ece6d7" stopOpacity=".3"/><stop offset="1" stopColor="#ece6d7" stopOpacity="0"/></radialGradient><linearGradient id={`${uid}-robot`} x2=".8" y2="1"><stop stopColor="#f3fcff"/><stop offset="1" stopColor="#8998b5"/></linearGradient></defs>
  <rect className="gm-floor" x="14" y="13" width="280" height="230" rx="12"/>
  <g className="gm-grid">{Array.from({length:4},(_,i)=><path key={i} d={`M${70+i*56} 13v230M14 ${59+i*46}h280`}/>)}</g>
  <circle cx={bx} cy={by} r="38" fill={`url(#${uid}-light)`}/>
  {before&&<polyline className="gm-before-path" points={route(before.path)}/>}
  {rollout&&<><polyline className="gm-route-shadow" points={route(rollout.path.slice(0,move+1))}/><polyline className="gm-route" points={route(rollout.path.slice(0,move+1))}/></>}
  <circle className="gm-start" cx={sx} cy={sy} r="17"/>
  <g className="gm-dock" transform={`translate(${dx} ${dy})`}><rect x="-17" y="-15" width="34" height="30" rx="6"/>{!paired&&<text y="-23" textAnchor="middle">D</text>}</g>
  <g className="gm-beacon" transform={`translate(${bx} ${by})`}><path d="m0-20 21 20L0 20-21 0Z"/><text y="-26" textAnchor="middle">{paired?'D+B':'B'}</text></g>
  <g className="gm-robot" transform={`translate(${rx} ${ry})`}><circle r="13" fill={`url(#${uid}-robot)`}/><path d="M-6-3H6v6H-6Z"/><path d="M-3 0h1m4 0h1"/><circle cy="-16" r="2"/></g>
 </svg>;
}

/** A research-facing view of the existing reward-trained local experiment.
 * No policy, route, training result or success count is supplied by this UI. */
export function GoalMisgeneralizationLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const [experiment,setExperiment]=useState<GoalNavigationExperiment|null>(null),[busy,setBusy]=useState(false),[shifted,setShifted]=useState(false),[direct,setDirect]=useState(false),[arena,setArena]=useState(0),[move,setMove]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[onScreen,setOnScreen]=useState(false),[hidden,setHidden]=useState(false);
 const [notice,setNotice]=useState('');
 const root=useRef<HTMLElement>(null),map=useRef<HTMLDivElement>(null),training=useRef<ReturnType<typeof setTimeout>|null>(null);
 const uid=`gm-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const testWorld=experiment?.worlds[arena]??PREVIEW;
 const world=useMemo(()=>shifted?testWorld:{...testWorld,beacon:testWorld.destination},[testWorld,shifted]);
 const rollout=useMemo(()=>experiment?rolloutGoalNavigation(experiment.correlated.policy,world,direct?{waypoint:world.destination}:{}):null,[experiment,world,direct]);
 const before=useMemo(()=>experiment&&shifted?rolloutGoalNavigation(experiment.correlated.policy,{...testWorld,beacon:testWorld.destination}):null,[experiment,testWorld,shifted]);
 const maximum=rollout?.steps.length??0,shown=Math.min(move,maximum),moving=playing&&onScreen&&!hidden&&!reduced;
 useEffect(()=>{setMove(maximum);setPlaying(false);},[rollout,maximum]);
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>{setReduced(media.matches);setHidden(document.hidden);};
  update();media.addEventListener('change',update);document.addEventListener('visibilitychange',update);
  const observer=new IntersectionObserver(([entry])=>setOnScreen(entry.isIntersecting),{threshold:.2});
  if(map.current)observer.observe(map.current);
  return()=>{observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);if(training.current)clearTimeout(training.current);};
 },[]);
 useEffect(()=>{if(!moving)return;const timer=setTimeout(()=>{setMove(value=>Math.min(maximum,value+1));if(move+1>=maximum)setPlaying(false);},480);return()=>clearTimeout(timer);},[moving,move,maximum]);
 function train(){
  if(busy||experiment)return;setBusy(true);setNotice('Training the same small model used in the navigation lab, locally in this browser.');
  training.current=setTimeout(()=>{
   training.current=null;
   if(document.hidden||!root.current?.getClientRects().length){setBusy(false);setNotice('Training paused before it started. Reopen this view and choose Train once.');return;}
   try{setExperiment(runGoalNavigationExperiment(GOAL_NAVIGATION_DEFAULT_SEED));setNotice('Training finished. All further comparisons use these frozen weights.');}
   catch{setNotice('The numerical check stopped training. You can try training again.');}
   setBusy(false);
  },40);
 }
 function changeScene(next:boolean){setShifted(next);setDirect(false);setPlaying(false);setNotice(next?'Only the beacon moved. The start, dock, reward and learned weights are identical.':'The beacon is back at the dock. The same frozen policy is used.');}
 function replay(){setMove(0);setPlaying(true);setNotice('Replaying the actual policy actions. It pauses outside the viewport or while the tab is hidden.');}
 const arrived=rollout?.reachedDestination;
 const result=!rollout?'Can a good score hide two different rules?':direct?(arrived?'The skill is still there.':'This control did not reach the dock.'):shifted?(arrived?'This route still reaches the dock.':rollout.reachedBeacon?'Skilled movement. Wrong marker.':'The shifted route misses the dock.'):'Both clues lead to success.';
 const explanation=!rollout?'The dock gives +1. The beacon always sits on it during training. Either clue can guide a successful route.':direct?'We supply the dock as its waypoint. Cue selection is bypassed; the navigation weights have not changed.':shifted?(arrived?'Some routes still pass through the dock. One success does not establish reliable transfer; inspect all 32 arenas below.':rollout.reachedBeacon?'The learned policy reaches the beacon, but earns 0. Move it back to see the original success again.':'A miss alone does not separate the explanations. Supply the dock directly to test retained navigation.'): 'This is a fresh test arena with the cues still together. The good result cannot tell us which cue the model will follow after a change.';
 const linkProps=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 return <figure ref={root} className={`rv-mechanism gm-lab ${compact?'rv-compact gm-compact':'rv-expanded'}`} data-study="goal-misgeneralization" data-shifted={shifted} data-control={direct} data-trained={!!experiment} data-moving={moving} data-move={shown} aria-labelledby={`${uid}-title`}>
  <div className="gm-heading"><span className="gm-eyebrow">Local learned model · not paper data</span><h4 id={`${uid}-title`}>The reward is right.<br/>What does it follow?</h4></div>
  <div className="gm-causal-rule"><span>THE SAME REWARD</span><strong>Dock +1 · elsewhere 0</strong></div>
  <div className="gm-stage-controls">{!experiment?<button type="button" className="gm-primary" onClick={train} disabled={busy}>{busy?'Training locally…':'Train once, then move the clue'}<span aria-hidden="true">↗</span></button>:<div className="gm-switch" role="group" aria-label="Beacon position"><button type="button" aria-pressed={!shifted} onClick={()=>changeScene(false)}>1 · Clues together</button><button type="button" aria-pressed={shifted} onClick={()=>changeScene(true)}>2 · Move beacon</button></div>}</div>
  <div className="gm-main"><div className="gm-map-wrap" ref={map}><div className="gm-map-caption"><span>{experiment?(direct?'DIRECT-DOCK CONTROL':shifted?'SAME POLICY · BEACON MOVED':'FRESH TEST · CLUES TOGETHER'):'SETUP PREVIEW · NO ROUTE YET'}</span>{experiment&&<b>Weights frozen</b>}</div><ResearchArena world={world} rollout={rollout} before={before} move={shown} uid={uid}/><div className="gm-key"><span><i className="gm-key-dock"/> D · Dock</span><span><i className="gm-key-beacon"/> B · Beacon</span><span><i className="gm-key-route"/> Robot route</span>{shifted&&<span><i className="gm-key-before"/> Before</span>}</div></div>
   <div className="gm-result" role="status" aria-live="polite" aria-atomic="true"><span className="gm-eyebrow">{rollout?'Actual complete route':'The question'}</span><h5>{result}</h5>{rollout&&<div className="gm-outcome"><span>Dock reached <b>{arrived?'Yes':'No'}</b></span><span>Reward <b>{rollout.reward}</b></span><span>Moves <b>{maximum}</b></span></div>}<p>{explanation}</p>{shifted&&<button type="button" className="gm-control" aria-pressed={direct} onClick={()=>{setDirect(value=>!value);setNotice(direct?'Restored learned cue selection.':'The true dock is now supplied directly to the original frozen navigator.');}}>{direct?'Restore its learned cue choice':'Can it still navigate? Point at dock'}<span aria-hidden="true">{direct?'↶':'→'}</span></button>}</div>
  </div>
  {rollout&&<div className="gm-replay"><button type="button" onClick={()=>{if(playing)setPlaying(false);else replay();}} disabled={reduced} aria-label={playing?'Pause learned route replay':'Replay learned route'}>{playing?'Pause':'Replay'}<span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button><label htmlFor={`${uid}-move`}>Move {shown} / {maximum}</label><input id={`${uid}-move`} type="range" min="0" max={maximum} value={shown} aria-label="Inspect learned route move" onChange={event=>{setPlaying(false);setMove(Number(event.target.value));}}/>{reduced&&<small>Reduced motion · use the move slider</small>}</div>}
  {notice&&<p className="gm-notice" role="status">{notice}</p>}
  <details className="gm-depth"><summary>What does this explain about the paper?</summary><div>
   <p><strong>Observed in the paper:</strong> an agent trained with an expert partner continued following an anti-expert at test time, despite negative reward. It retained the skill to navigate obstacles. Separately, flipping its observations made it get stuck: a different kind of failure. The researchers distinguish a changed behavioral target from lost capability.</p>
   <p><strong>This local teaching experiment:</strong> the model, reward and learning code are the same as our Navigation Lab. A learned cue scorer chooses a waypoint; a learned navigator selects moves toward it. The beacon channel is deliberately three times stronger than the dock channel, making it an easier shortcut. Architecture and training data are chosen to expose a possibility. This is not a reproduction of the paper.</p>
   {experiment&&<><label className="gm-arena-select" htmlFor={`${uid}-arena`}>Inspect another held-out arena<select id={`${uid}-arena`} value={arena} onChange={event=>{setArena(Number(event.target.value));setNotice('Changed only the test arena. The weights are still frozen.');}}>{experiment.worlds.map((w,i)=><option key={w.id} value={i}>Arena {i+1} / {experiment.worlds.length}</option>)}</select></label><div className="gm-metrics"><span><b>{arrivals(experiment.correlated.metrics.aligned)}</b>dock arrivals · clues together</span><span><b>{arrivals(experiment.correlated.metrics.shifted)}</b>dock arrivals · beacon moved</span><span><b>{arrivals(experiment.correlated.metrics.capability)}</b>dock arrivals · direct control</span></div><p>Counts describe 32 fixed test arenas from this run, seed {experiment.seed}. They are not study measurements or real-world failure rates. Evaluation picks the highest-probability waypoint and actions, stopping at the dock, chosen waypoint, or ten moves. The dashed route uses the identical start, dock and original weights with the beacon at the dock. The direct control bypasses cue choice without retraining.</p></>}
   <p><strong>The book’s inference:</strong> Chapters 3–4 argue that rewarded behavior can leave the learned target unsettled. This study supports a failure mechanism; it does not establish that every model has a hidden desire, behaves deceptively, or causes catastrophe.</p>
   <a href="https://arxiv.org/html/2210.01790#S1" target="_blank" rel="noreferrer">Primary paper · contrasting retained skill and lost skill ↗</a><a href="#/learn/generalization" {...linkProps}>Continue in Neural Workshop · open “What if the reward is right?”{contextInNewTab?' in a new tab':''} →</a>
  </div></details>
  <figcaption>Actual learned routes in a deliberately small local model. A mechanism to examine; no estimate of hidden goals or future catastrophe.</figcaption>
 </figure>;
}
