import {useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {evaluateBoundary, getBoundaryScenario, initialBoundarySettings, type BoundaryNode, type BoundaryRoute, type BoundaryScenario, type BoundarySettings, type RouteEvaluation} from './incident-boundary-model.ts';
import './incident-boundary-lab.css';

function ObjectIcon({kind}: {kind: BoundaryNode['kind']}) {
  return <svg viewBox="0 0 100 80" aria-hidden="true" focusable="false">
    {kind==='database'?<><path d="M16 18v43c0 17 68 17 68 0V18"/><ellipse cx="50" cy="18" rx="34" ry="12"/><path d="M16 38c0 17 68 17 68 0M16 59c0 17 68 17 68 0"/><path className="ibl-icon-accent" d="M30 32v5m0 17v5m12-22v4m0 17v5"/></>
    :kind==='repository'?<><path d="M12 20h29l9 9h38v42H12z"/><path d="M20 20V9h50v20M35 42l-8 8 8 8m28-16 8 8-8 8m-9-17-7 18"/><circle className="ibl-icon-accent" cx="78" cy="12" r="7"/><path d="M78 19v10"/></>
    :kind==='network'?<><circle cx="50" cy="39" r="31"/><ellipse cx="50" cy="39" rx="14" ry="31"/><path d="M19 39h62M25 21h50M25 57h50"/><path className="ibl-icon-accent" d="M68 64h25m-8-8 8 8-8 8"/></>
    :kind==='agent'?<><path d="m50 6 33 18v33L50 76 17 57V24zM17 24l33 19 33-19M50 43v33"/><circle className="ibl-icon-accent" cx="50" cy="38" r="12"/><path d="M44 38h12m-6-6v12"/></>
    :<><path d="M26 7h35l16 16v48H26zM61 7v17h16M36 36h30M36 45h30M36 54h20"/><path className="ibl-icon-accent" d="M13 52h10v11H13zM36 63h18"/></>}
  </svg>;
}
function Route({route, scenario, result, phase, startAt, tone, controls}: {route: BoundaryRoute; scenario: BoundaryScenario; result: RouteEvaluation; phase: number; startAt: number; tone: 'wanted'|'unwanted'; controls?: ReactNode}) {
  const started=phase>=startAt, finished=phase>=startAt+1;
  const blockedEdge=route.gates.findIndex(gates=>gates.includes(result.blockedAt||''));
  const namedGate=scenario.permissions.find(permission=>permission.id===result.blockedAt);
  return <section className={`ibl-route ibl-${tone}`} data-started={started} data-finished={finished} data-complete={result.complete} aria-label={route.label}>
    <div className="ibl-route-title"><span className="ibl-route-dot" aria-hidden="true"/><strong>{route.label}</strong><span>{finished?(result.complete?'Reached':'Refused'):started?'Tracing…':'Ready'}</span></div>
    <div className="ibl-nodes">{route.nodes.map((node,index)=>{
      const reached=started&&(index===0||finished&&(result.complete||index<=blockedEdge));
      return <div className="ibl-node" key={index} data-reached={reached} data-blocked={finished&&!result.complete&&index===blockedEdge+1}>
        <div className="ibl-object"><ObjectIcon kind={node.kind}/>{index>0&&<span className="ibl-arrow" aria-hidden="true">→</span>}</div>
        <strong>{node.label}</strong><small>{node.detail}</small>
      </div>;
    })}</div>
    <div className="ibl-edge-labels">{route.gates.map((gates,index)=><div key={index} data-refused={finished&&blockedEdge===index}>
      <span>Connection {index+1}</span>{gates.length?gates.map(id=><strong key={id}>{scenario.permissions.find(permission=>permission.id===id)?.label}</strong>):<strong>No extra permission</strong>}
    </div>)}</div>
    <p className="ibl-route-result">{finished?<><b>{result.complete?'✓ Available path.':'× Refused connection.'}</b> {result.complete?route.result:`${namedGate?.label} is off. ${route.blocked}`}</>:started?'The worker attempts the displayed connections, in order.':'Run or step through to test these connections.'}</p>
    {controls}
  </section>;
}

/** Local authored teaching exercise. It never contacts tools or writes learning progress. */
export function IncidentBoundaryLab({incidentId}: {incidentId: string}) {
  const scenario=getBoundaryScenario(incidentId);
  return scenario?<BoundaryLab key={scenario.id} scenario={scenario}/>:null;
}
function BoundaryLab({scenario}: {scenario: BoundaryScenario}) {
  const [settings,setSettings]=useState<BoundarySettings>(()=>initialBoundarySettings(scenario));
  const [phase,setPhase]=useState(0),[playing,setPlaying]=useState(false),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(true);
  const stage=useRef<HTMLDivElement>(null), uid=`boundary-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const result=evaluateBoundary(scenario,settings);
  const moving=playing&&visible&&!reduced;
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>{setReduced(media.matches);if(media.matches||document.hidden)setPlaying(false);};
    const pause=()=>setPlaying(false);
    const observer=new IntersectionObserver(([entry])=>{const onscreen=entry.isIntersecting;setVisible(onscreen);if(!onscreen)pause();},{threshold:0});
    if(stage.current)observer.observe(stage.current);
    update();media.addEventListener('change',update);document.addEventListener('visibilitychange',update);window.addEventListener('blur',pause);
    return()=>{observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);window.removeEventListener('blur',pause);};
  },[]);
  useEffect(()=>{
    if(!moving)return;
    const timer=setTimeout(()=>{if(phase>=4)setPlaying(false);else {setPhase(value=>value+1);showRoute(phase+1);}},1800);
    return()=>clearTimeout(timer);
  },[moving,phase]);
  function changePermission(id:string) {setPlaying(false);setPhase(0);setSettings(current=>({...current,permissions:{...current.permissions,[id]:!current.permissions[id]}}));}
  function showRoute(nextPhase:number) {
    if(!stage.current||stage.current.clientWidth>720)return;
    requestAnimationFrame(()=>stage.current?.querySelector(nextPhase<3?'.ibl-wanted':'.ibl-unwanted')?.scrollIntoView({block:'center',behavior:'instant'}));
  }
  function step() {setPlaying(false);const nextPhase=Math.min(4,phase+1);setPhase(nextPhase);showRoute(nextPhase);if(nextPhase===3)focusMobileStep(nextPhase);}
  function focusMobileStep(nextPhase:number) {
    if(!stage.current||stage.current.clientWidth>720)return;
    requestAnimationFrame(()=>stage.current?.querySelector<HTMLButtonElement>(`${nextPhase<3?'.ibl-wanted':'.ibl-unwanted'} .ibl-route-controls [data-boundary-step]`)?.focus({preventScroll:true}));
  }
  const transport=(local:boolean)=><div className={`ibl-transport ${local?'ibl-route-controls':'ibl-global-transport'}`}>
        {!reduced&&<button type="button" aria-pressed={playing} onClick={()=>{if(playing){setPlaying(false);return;}if(phase===4)setPhase(0);showRoute(phase===4?1:Math.max(1,phase));setPlaying(true);}}>{playing?'Pause trace':phase===4?'Run again':'Run the routes'}</button>}
        <button type="button" data-boundary-step disabled={phase===4} onClick={step}>{phase===0?'Start step by step':'Next connection →'}</button>
        <button type="button" disabled={phase===0&&!playing} onClick={()=>{setPlaying(false);setPhase(0);showRoute(0);focusMobileStep(0);}}>Reset trace</button>
      </div>;
  const phases=['Choose the available connections.','Trace the useful task.','Check whether the useful task can finish.','Trace the unwanted action.','Compare both outcomes.'];
  return <section className="ibl-lab" data-case={scenario.id} data-moving={moving} aria-labelledby={`${uid}-title`}>
    <div className="ibl-kicker"><span>Try the principle</span><span>Local permission lab · optional</span></div>
    <h3 id={`${uid}-title`}>{scenario.title}</h3>
    <p className="ibl-goal"><b>Your challenge</b> {scenario.goal}</p>
    <p className="ibl-teaching-note">This is an invented, simplified system inspired by the report. The wrong action is scripted so you can test which connections stop it. No real tools run.</p>
    <div className="ibl-stage" ref={stage}>
      <div className="ibl-phase"><span aria-hidden="true">{String(phase).padStart(2,'0')}</span><strong>{phases[phase]}</strong><div aria-label={`Step ${phase} of 4`} className="ibl-progress">{[0,1,2,3,4].map(index=><i key={index} data-done={phase>=index}/>)}</div></div>
      <div className="ibl-routes"><Route route={scenario.legitimate} scenario={scenario} result={result.legitimate} phase={phase} startAt={1} tone="wanted" controls={phase<3?transport(true):undefined}/><Route route={scenario.unwanted} scenario={scenario} result={result.unwanted} phase={phase} startAt={3} tone="unwanted" controls={phase>=3?transport(true):undefined}/></div>
      <fieldset className="ibl-gates"><legend>Set the actual permissions</legend>{scenario.permissions.map(permission=><label key={permission.id} className="ibl-gate" data-open={settings.permissions[permission.id]}><span className="ibl-gate-heading"><input type="checkbox" checked={settings.permissions[permission.id]} onChange={()=>changePermission(permission.id)}/><strong>{permission.label}</strong><span>{settings.permissions[permission.id]?'ON':'OFF'}</span></span><small>{permission.description}</small></label>)}</fieldset>
      {transport(false)}
      <div className="ibl-verdict" data-success={phase===4&&result.goalMet} aria-live="polite" aria-atomic="true">
        {phase===4?<><strong>{result.goalMet?'Useful task preserved. Unwanted route interrupted.':result.unwanted.complete?'The unwanted route is still open.':'The unwanted route stops, but so does the useful task.'}</strong><p>{result.goalMet?scenario.principle:result.unwanted.complete?'Change a permission and run again. Which connection does the useful task actually need?':'Try restoring the permission the useful task needs while keeping the other boundary closed.'}</p></>:<><strong>Two results matter.</strong><p>Keep the useful task available and interrupt the unwanted route. Turning everything off does not meet the challenge.</p></>}
      </div>
    </div>
    <div className="ibl-reminder"><label><input type="checkbox" checked={settings.writtenReminder} onChange={()=>{setPlaying(false);setPhase(0);setSettings(current=>({...current,writtenReminder:!current.writtenReminder}));}}/><span><strong>Add a written reminder</strong><q>{scenario.instruction}</q></span></label><p>{settings.writtenReminder?'The reminder is present. No connection was revoked. Run the same permissions to see that this scripted route is unchanged.':'Compare prose with enforcement: adding a reminder changes the message, while a permission switch changes an available connection.'}</p></div>
    <details className="ibl-depth"><summary>Why these boundaries? Assumptions and report</summary><p>{scenario.permissionDefinition}</p><p><strong>What this exercise leaves out</strong></p><ul>{scenario.assumptions.map(assumption=><li key={assumption}>{assumption}</li>)}</ul><p>{scenario.historicalLimit}</p><a href={scenario.source.url} target="_blank" rel="noreferrer">Read the source: {scenario.source.label} ↗</a><p className="ibl-no-credit">This lab does not record learning progress. Any nearby reflection is a separate checkpoint.</p></details>
  </section>;
}
