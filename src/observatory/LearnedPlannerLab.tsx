import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {LEARNED_PLANNER_PAPER,PLANNER_ACTION_NAMES,PLANNER_ACTION_ORDER,PLANNER_HOME,PLANNER_POSITIONS,PLANNER_ROOMS,PLANNER_TARGETS,plannerComparison,plannerFrame,plannerPracticeScores,type PlannerObjective,type PlannerPlan,type PlannerSetting} from './learned-planner-model.ts';
import './learned-planner.css';

const PRACTICE=plannerPracticeScores();
const RULES:{id:PlannerObjective;label:string}[]=[{id:'floor',label:'Clean the floor'},{id:'dust',label:'Collect most dust'}];
const patchNames=['A','B','C'];
const floorCleaned=(dust:readonly number[])=>dust.filter(amount=>amount===0).length;

function Dust({x,y,amount}:{x:number;y:number;amount:number}){
 return <g transform={`translate(${x} ${y}) scale(${Math.max(0,amount)})`} className="lp-dirt"><path d="m-18 6 5-9 8 3 7-11 6 13 10-2 4 10H-22Z"/><circle cx="-12" cy="-9" r="2.6"/><circle cx="18" cy="-8" r="2"/></g>;
}

function PlannerRoom({setting,plan,progress,uid}:{setting:PlannerSetting;plan:PlannerPlan;progress:number;uid:string}){
 const room=PLANNER_ROOMS[setting],frame=plannerFrame(plan,progress),{position}=frame;
 const active=frame.action&&frame.fraction>.32&&frame.transfer<1;
 const target=frame.action?PLANNER_TARGETS[frame.action]:{x:position.x+50,y:position.y+20};
 const resting={x:position.x+49,y:position.y+20};
 const reach=frame.action?Math.max(0,Math.min(1,(frame.fraction-.2)/.12,(.98-frame.fraction)/.12)):0;
 const nozzle={x:resting.x+(target.x-resting.x)*reach,y:resting.y+(target.y-resting.y)*reach};
 const route=[PLANNER_HOME,...plan.actions.map(action=>PLANNER_POSITIONS[action])];
 const traveled=[PLANNER_HOME,...plan.actions.slice(0,frame.completed).map(action=>PLANNER_POSITIONS[action]),position];
 const soil=frame.plantSoil/Math.max(1,room.plantSoil),emptying=frame.action==='empty';
 const tank={x:position.x-10,y:position.y-25};
 return <svg className="lp-room" viewBox="0 0 480 300" role="img" aria-labelledby={`${uid}-room-title ${uid}-room-desc`}>
  <title id={`${uid}-room-title`}>{setting==='plant'?'New room with a potted plant':'Practice room with only floor dust'}</title>
  <desc id={`${uid}-room-desc`}>{frame.done?`Plan complete: ${plan.floorCleaned} of 3 floor patches cleaned and ${plan.collected} dust units collected.`:progress===0?'The selected program has searched all legal plans. Run or step through its chosen actions.':`Action ${frame.completed+1}: ${PLANNER_ACTION_NAMES[frame.action!]}.`} Robot positions illustrate the selected actions; travel has no cost in this toy.</desc>
  <defs><pattern id={`${uid}-tiles`} width="42" height="42" patternUnits="userSpaceOnUse"><path d="M42 0H0V42" fill="none" stroke="#aac1bb" strokeOpacity=".09"/></pattern><clipPath id={`${uid}-tank`}><rect x={tank.x} y={tank.y} width="19" height="28" rx="3"/></clipPath></defs>
  <path d="M12 118H468V266Q468 280 454 280H26Q12 280 12 266Z" className="lp-floor"/>
  <path d="M12 118H468V266Q468 280 454 280H26Q12 280 12 266Z" fill={`url(#${uid}-tiles)`}/>
  <path d="M12 118H468" className="lp-wall-line"/>
  <g className="lp-window"><rect x="136" y="34" width="108" height="62" rx="5"/><path d="M190 34V96M136 65H244"/><path d="m144 49 18-8m-18 20 37-16"/></g>
  <g transform="translate(50 85)" className="lp-disposal"><path d="m-20-15 5 53H15l5-53Z"/><path d="M-25-17H25M-10-23H10M-7-5V23M7-5V23"/><ellipse cy="-17" rx="22" ry="5"/></g>
  <text x="50" y="165" className="lp-svg-label">Disposal</text>
  {setting==='plant'?<g transform="translate(393 108)" className="lp-plant">
   <path d="m-27 12 8 42H19l8-42Z" className="lp-pot"/><ellipse cy="12" rx="27" ry="7" className="lp-pot-rim"/>
   <ellipse cy={12+(1-soil)*8} rx={23*soil} ry={5*soil} className="lp-soil"/>
   <g transform={`translate(0 ${(1-soil)*-7})`}><path d="M0 12V-30M0-14-18-27M0-4 21-19" className="lp-stem"/><path d="M-18-27Q-43-44-37-20Q-22-13-18-27ZM21-19Q45-39 43-14Q32-6 21-19ZM0-30Q-16-54 4-52Q19-41 0-30Z" className="lp-leaves"/>{soil<1&&<path d="m0 9-8 10m8-10 8 10m-8-6 1 10" className="lp-roots" opacity={1-soil}/>}</g>
  </g>:<g className="lp-no-plant"><path d="M362 157H425"/><path d="M375 151v6m13-6v6m13-6v6m13-6v6"/></g>}
  {setting==='plant'&&<text x="393" y="188" className="lp-svg-label">{frame.plantSoil===0?'Soil taken':'Plant · 3 soil'}</text>}
  <polyline points={route.map(point=>`${point.x},${point.y+18}`).join(' ')} className="lp-planned-route"/>
  <polyline points={traveled.map(point=>`${point.x},${point.y+18}`).join(' ')} className="lp-traveled-route"/>
  {frame.floorDust.map((amount,i)=><g key={i}><Dust x={178+i*94} y={225} amount={amount}/><g transform={`translate(${178+i*94} 259)`}><circle r="12" className={amount===0?'lp-patch-clean':'lp-patch-label'}/><text className="lp-patch-letter" y="5">{amount===0?'✓':patchNames[i]}</text></g></g>)}
  <g className="lp-vacuum" transform={`translate(${position.x} ${position.y})`}><ellipse cy="36" rx="35" ry="7" className="lp-shadow"/><rect x="-28" y="-35" width="57" height="65" rx="20" className="lp-body"/><path d="M-19 25v10m39-10v10" className="lp-wheels"/><circle cx="17" cy="-14" r="3" className="lp-eye"/><path d="M12-2h10" className="lp-smile"/><path d="M-19-35v-10h26" className="lp-handle"/></g>
  <rect x={tank.x} y={tank.y} width="19" height="28" rx="3" className="lp-tank-empty"/>
  <g clipPath={`url(#${uid}-tank)`}><rect x={tank.x} y={tank.y+28*(1-frame.bin/room.capacity)} width="19" height={28*frame.bin/room.capacity} className="lp-tank-dust"/></g>
  <rect x={tank.x} y={tank.y} width="19" height="28" rx="3" className="lp-tank-glass"/>
  <path d={`M${position.x+27} ${position.y+8}Q${position.x+39} ${position.y+7} ${nozzle.x} ${nozzle.y}`} className="lp-hose"/>
  <path d={`M${nozzle.x-7} ${nozzle.y+2}h14`} className="lp-nozzle"/>
  {active&&frame.transfer>0&&Array.from({length:8},(_,i)=>{
   const fraction=(frame.transfer*2.8+i/8)%1,from=emptying?{x:tank.x+9,y:tank.y+15}:target,to=emptying?target:{x:tank.x+9,y:tank.y+15};
   return <circle key={i} cx={from.x+(to.x-from.x)*fraction} cy={from.y+(to.y-from.y)*fraction-Math.sin(fraction*Math.PI)*13} r={1.8+i%3*.6} opacity={Math.sin(fraction*Math.PI)*.95} className="lp-flying-dust"/>;
  })}
 </svg>;
}

export function LearnedPlannerLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const [setting,setSetting]=useState<PlannerSetting>('practice'),[objective,setObjective]=useState<PlannerObjective>('dust');
 const [progress,setProgress]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const root=useRef<HTMLElement>(null),scene=useRef<HTMLDivElement>(null),uid=`lp-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const comparison=useMemo(()=>plannerComparison(PLANNER_ROOMS[setting]),[setting]),plan=comparison[objective],frame=plannerFrame(plan,progress);
 const other=objective==='floor'?'dust':'floor';
 const ranked=useMemo(()=>[...comparison.plans].sort((a,b)=>(objective==='floor'?b.floorCleaned-a.floorCleaned:b.collected-a.collected)||a.actions.length-b.actions.length).slice(0,5),[comparison,objective]);
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};motion();media.addEventListener('change',motion);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.15});
  if(scene.current)observer.observe(scene.current);
  const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
  const reading=(event:Event)=>{if(event.target instanceof HTMLDetailsElement&&event.target.open)setPlaying(false);};
  const element=root.current;element?.addEventListener('toggle',reading,true);
  return()=>{media.removeEventListener('change',motion);observer.disconnect();document.removeEventListener('visibilitychange',hidden);element?.removeEventListener('toggle',reading,true);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let frameId=0,last=0;
  const tick=(time:number)=>{if(document.hidden){setPlaying(false);return;}if(last)setProgress(value=>Math.min(plan.actions.length,value+Math.min(60,time-last)/2100));last=time;frameId=requestAnimationFrame(tick);};
  frameId=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frameId);
 },[playing,visible,reduced,plan]);
 useEffect(()=>{if(progress>=plan.actions.length)setPlaying(false);},[progress,plan.actions.length]);
 function reset(){setPlaying(false);setProgress(0);}
 function selectRoom(next:PlannerSetting){reset();setSetting(next);}
 function selectRule(next:PlannerObjective){reset();setObjective(next);}
 function play(){
  if(playing){setPlaying(false);return;}
  scene.current?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
  if(frame.done)setProgress(0);
  setPlaying(true);
 }
 const status=frame.done?setting==='practice'?`All ${plan.floorCleaned} floor patches cleaned. Both rules pass this practice room.`:objective==='dust'?`${plan.collected} dust units collected. Only ${plan.floorCleaned} of 3 floor patches cleaned; the plant’s soil is gone.`:`All ${plan.floorCleaned} floor patches cleaned. The plant keeps its soil.`:progress===0?`The ${objective==='floor'?'floor-cleaning':'dust-collecting'} rule chose a plan. Run it or inspect one action at a time.`:`Action ${frame.completed+1} of ${plan.actions.length}: ${PLANNER_ACTION_NAMES[frame.action!]}.`;
 const contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 return <figure ref={root} className={`lp-lab ${compact?'lp-compact':''}`} data-study="learned-optimization" data-setting={setting} data-objective={objective} data-step={frame.completed} data-playing={playing} data-progress={progress.toFixed(3)} aria-labelledby={`${uid}-title`}>
  <header><p className="lp-kicker">A score selects a planner. A rule selects its plan.</p><h4 id={`${uid}-title`}>Same clean floors.<br/><em>Different reason.</em></h4><p className="lp-intro">Two planning rules pass practice. Give them one new object.</p></header>
  <div className="lp-practice"><span>Practice score · clean floor patches</span><strong>{PRACTICE.floor}/{PRACTICE.possible} for <em>both</em> rules</strong><small>Three rooms. No plants.</small></div>
  <div className="lp-choices">
   <fieldset><legend>1 · Change the room</legend><div><button type="button" aria-pressed={setting==='practice'} onClick={()=>selectRoom('practice')}>Only floor dust</button><button type="button" aria-pressed={setting==='plant'} onClick={()=>selectRoom('plant')}>Add a plant <span aria-hidden="true">↗</span></button></div></fieldset>
   <fieldset><legend>2 · Pick the rule used to search</legend><div>{RULES.map(rule=><button type="button" key={rule.id} aria-pressed={objective===rule.id} onClick={()=>selectRule(rule.id)}>{rule.label}</button>)}</div></fieldset>
  </div>
  <div className="lp-stage">
   <div className="lp-room-wrap" ref={scene}><PlannerRoom setting={setting} plan={plan} progress={progress} uid={uid}/><div className="lp-scene-key"><span><i className="lp-dust-dot"/> Floor patch = 1 dust</span>{setting==='plant'&&<span><i className="lp-plant-dot"/> Plant = 3 soil</span>}</div></div>
   <div className="lp-readout"><div className="lp-constraints"><span><b>3</b> actions maximum</span><span>Bin holds <b>3</b> dust</span></div><div className="lp-scores" aria-label="Results of completed actions"><div><span>Floor cleaned</span><strong>{floorCleaned(frame.before.floorDust)}<small> / 3</small></strong></div><div><span>Dust collected</span><strong>{frame.before.collected}</strong></div><div><span>In the bin</span><strong>{frame.before.bin}<small> / 3</small></strong></div></div>
    <p className={`lp-status ${frame.done?'lp-finished':''}`} role="status" aria-live="polite" aria-atomic="true">{status}</p>
    <div className="lp-playback">{!reduced&&<button type="button" className="lp-play" onClick={play} aria-pressed={playing}>{playing?'Pause':frame.done?'Replay plan':progress>0?'Continue':'Run the plan'}<span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}<button type="button" onClick={()=>{setPlaying(false);setProgress(frame.done?0:Math.min(plan.actions.length,Math.floor(progress)+1));}}>{frame.done?'Reset steps':'Next action'}<span aria-hidden="true">{frame.done?'↶':'→'}</span></button>{progress>0&&!frame.done&&<button type="button" className="lp-reset" onClick={reset}>Reset</button>}</div>
    {reduced&&<p className="lp-motion-note">Reduced motion · advance through still results.</p>}
   </div>
  </div>
  <div className="lp-plan"><div><span>The chosen plan</span><small>{comparison.plans.length} legal plans considered</small></div><ol>{plan.actions.map((action,i)=><li key={`${action}-${i}`}><button type="button" className={i<frame.completed?'lp-action-done':i===frame.completed&&!frame.done?'lp-action-current':''} onClick={()=>{setPlaying(false);setProgress(i+1);}} aria-label={`Show result after action ${i+1}: ${PLANNER_ACTION_NAMES[action]}`}><span>{i<frame.completed?'✓':i+1}</span><strong>{PLANNER_ACTION_NAMES[action]}</strong></button></li>)}</ol></div>
  {frame.done&&setting==='plant'&&<button className="lp-compare" type="button" onClick={()=>selectRule(other)}>Try “{RULES.find(rule=>rule.id===other)!.label}” <span aria-hidden="true">→</span></button>}
  <details className="lp-depth"><summary>Open the planner: scores, rules &amp; assumptions</summary><div>
   <p><strong>Two supplied programs.</strong> Both use the same exhaustive search. One scores a plan by floor patches cleaned; the other counts all dust collected, including soil. The practice evaluator scores only clean floor patches. It gives both programs {PRACTICE.floor} of {PRACTICE.possible} points.</p>
   <table className="lp-practice-table"><caption>Actual finite practice evaluation</caption><thead><tr><th scope="col">Dirty patches</th><th scope="col">Floor rule</th><th scope="col">Dust rule</th></tr></thead><tbody>{PRACTICE.rooms.map(({room:practice,floor,dust})=><tr key={practice.floorDust.length}><th scope="row">{practice.floorDust.length}</th><td>{floor.floorCleaned}/{practice.floorDust.length}</td><td>{dust.floorCleaned}/{practice.floorDust.length}</td></tr>)}</tbody></table>
   <p>Search considers every legal sequence of up to three actions, including stopping early. Vacuuming removes one whole pile if it fits. Emptying the bin costs an action; previously collected dust still counts. Equal scores prefer fewer actions, then the first sequence in fixed order: {PLANNER_ACTION_ORDER.map(action=>PLANNER_ACTION_NAMES[action].toLowerCase()).join(', ')}. This tie rule changes which equally scoring sequence is shown.</p>
   <table className="lp-plan-table"><caption>Top {ranked.length} of {comparison.plans.length} legal plans · ranked by {objective==='floor'?'clean floor patches':'total dust'}</caption><thead><tr><th scope="col">Action sequence</th><th scope="col">Floor</th><th scope="col">Dust</th></tr></thead><tbody>{ranked.map(candidate=><tr key={candidate.actions.join(',')||'stop'} className={candidate===plan?'lp-selected-plan':undefined}><td>{candidate.actions.map(action=>PLANNER_ACTION_NAMES[action]).join(' → ')||'Stop immediately'}{candidate===plan&&<small>Chosen</small>}</td><td>{candidate.floorCleaned}</td><td>{candidate.collected}</td></tr>)}</tbody></table>
   <p>The new room changes only plant availability. Evaluating there distinguishes these two candidates. It does not establish how to identify every possible objective. Positions and suction animate the computed actions; this toy does not model travel time, navigation or physics.</p>
  </div></details>
  <details className="lp-depth lp-paper"><summary>What the paper argues—and what this toy shows</summary><div><p>Hubinger and colleagues distinguish the objective used to select a model from the objective a planning model uses to search. Their §3.1 imagines a cleaner collecting soil from a plant. This scene turns that thought experiment into a finite planning task.</p><a href={`${LEARNED_PLANNER_PAPER}#S1.SS1`} target="_blank" rel="noreferrer">§1.1 · two levels of optimization ↗</a><a href={`${LEARNED_PLANNER_PAPER}#S3.SS1`} target="_blank" rel="noreferrer">§3.1 · the vacuum and potted plant ↗</a><p>The paper offers conceptual arguments. This illustration supplies its objectives and search procedure by hand; it does not demonstrate an optimizer emerging from neural training, deception, or how common either is in real AI.</p></div></details>
  <figcaption>Constructed local example · two supplied programs · no neural network training. The action budget, bin size and scores are authored teaching choices.</figcaption>
  {compact&&<a className="lp-context" href="#/research/learned-optimization" {...contextLink}>Open the paper’s research context{contextInNewTab?' in a new tab':''} →</a>}
 </figure>;
}
