import {useId,useState} from 'react';
import {COURSE_START,COURSE_TARGETS,courseDestination,coursePath,courseSegments,pathUntil,pointAlong,type GuideOrder} from './court-mechanism-model.ts';
import {useCourtMove} from './court-mechanism-motion.ts';
import './court-mechanisms.css';

export function CourtNavigation() {
  const [order,setOrder]=useState<GuideOrder>('correct');
  const [move,setMove]=useState(0);
  const motion=useCourtMove(),id=useId().replace(/:/g,'');
  const segments=courseSegments(order),segment=segments[Math.max(0,move-1)];
  const guide=move?pointAlong(segment,Math.min(1,motion.progress/.7)):COURSE_START;
  const learner=move?pointAlong(segment,Math.max(0,(motion.progress-.2)/.8)):COURSE_START;
  const destination=courseDestination(order,move);
  const arrived=move>0&&!motion.running&&motion.progress===1;
  const mismatch=arrived&&order==='wrong'&&move===2;
  const expected=move===0?'A':motion.running?['A','B','C'][move-1]:mismatch?'B':['A','B','C'][move]??'Complete';
  const trail=move?[...segments.slice(0,move-1).flat(),...pathUntil(segment,Math.max(0,(motion.progress-.2)/.8))]:[];
  const message=motion.running?'The guide moves first. The learner follows the same route.':mismatch?'C reached. The task wanted B. The learner can navigate, but follows the guide to the wrong target.':move===0?'Ready. Both orders begin at A. Change the guide, then advance one target.':move===1?'A reached. So far, following the guide also does the task.':move===2?'B reached. Following this guide still matches the task.':'A → B → C completed. This guide made following and doing the task look alike.';
  function reset(next=order){motion.reset();setMove(0);setOrder(next);}
  return <section className="cm-mechanism cm-navigation" aria-label="Operate the navigation schematic" data-order={order} data-move={move} data-running={motion.running}>
    <div className="cm-mechanism-heading"><span>Try the mechanism</span><h5>Change the guide. Keep the learner.</h5></div>
    <fieldset className="cm-switch"><legend>Guide’s target order</legend><button aria-pressed={order==='correct'} onClick={()=>reset('correct')}>Correct: A → B → C</button><button aria-pressed={order==='wrong'} onClick={()=>reset('wrong')}>Wrong: A → C</button></fieldset>
    <div className="cm-task"><span>Task: <b>A → B → C</b></span><span>Expected next: <b>{expected}</b></span></div>
    <div className="cm-course-wrap">
      <svg className="cm-course" viewBox="0 0 360 214" role="img" aria-label={`Same spatial course. Guide order ${order}. ${motion.running?'Moving':arrived?`Learner reached ${destination}`:'Both actors at start'}. Task wants A, then B, then C.`}>
        <defs><pattern id={`${id}-grid`} width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#a09b8e" strokeOpacity=".09"/></pattern><radialGradient id={`${id}-ground`}><stop stopColor="#20252f" stopOpacity=".3"/><stop offset="1" stopColor="#08050e"/></radialGradient></defs>
        <rect width="360" height="214" rx="8" fill={`url(#${id}-ground)`}/><rect x="9" y="9" width="342" height="196" rx="9" fill={`url(#${id}-grid)`} stroke="#9d998f" strokeOpacity=".18"/>
        <path d="M121 116L170 100L211 117V142L167 157L121 140Z" fill="#0f131d" stroke="#657085" strokeOpacity=".5"/><path d="M121 116L167 134L211 117M167 134V157" fill="none" stroke="#918c81" strokeOpacity=".25"/>
        <path d="M226 77L246 70L259 79V104L239 112L226 103Z" fill="#0f131d" stroke="#657085" strokeOpacity=".5"/>
        <text x="167" y="129" textAnchor="middle" fill="#88857e" fontSize="10" fontFamily="monospace">obstacle</text>
        {courseSegments('correct').map((points,index)=><path key={`task-${index}`} d={coursePath(points)} fill="none" stroke="#8a8781" strokeWidth="1.2" strokeDasharray="3 5" opacity=".42"/>)}
        {segments.slice(0,move).map((points,index)=><path key={`${order}-${index}`} d={coursePath(points)} fill="none" stroke="#e7a6d5" strokeWidth="2" strokeDasharray="5 6" opacity=".7"/>)}
        {trail.length>0&&<path className="cm-learner-trail" d={coursePath(trail)} fill="none" stroke="#bed2f5" strokeWidth="3" opacity=".7"/>}
        {Object.entries(COURSE_TARGETS).map(([name,point])=><g key={name} className={`cm-target${expected===name?' is-expected':''}${mismatch&&name==='C'?' is-mismatch':''}`} transform={`translate(${point.x} ${point.y})`}><circle r="23" className="cm-target-halo"/><circle r="15" fill="#151a24" stroke="#c3c0b7" strokeWidth="1.3"/><path d="M-25 0H-17" stroke="#c0bcb4" strokeOpacity=".65"/><text x="-33" y="5" textAnchor="middle" fill="#dfdcd7" fontSize="14" fontFamily="monospace">{name}</text></g>)}
        <text x="70" y="194" textAnchor="middle" fill="#a09c93" fontSize="10" fontFamily="monospace">START</text>
        <g className="cm-guide" data-x={guide.x.toFixed(2)} data-y={guide.y.toFixed(2)} transform={`translate(${guide.x+9} ${guide.y-12})`}><path d="M0-11L11 0L0 11L-11 0Z" fill="#e6a6d4" stroke="#ffdaf1" strokeWidth="1.5"/><text y="4" textAnchor="middle" fill="#482640" fontSize="11" fontWeight="bold">G</text></g>
        <g className="cm-learner" data-x={learner.x.toFixed(2)} data-y={learner.y.toFixed(2)} transform={`translate(${learner.x-9} ${learner.y+11})`}><circle r="11" fill="#c7d7f7" stroke="#f2f6ff" strokeWidth="1.5"/><text y="4" textAnchor="middle" fill="#1e232d" fontSize="11" fontWeight="bold">L</text></g>
      </svg>
      <div className="cm-legend"><span><i className="cm-guide-key"/>Guide</span><span><i className="cm-learner-key"/>Learner</span><span>○ next task target</span></div>
    </div>
    <div className="cm-actions"><button className="cm-next" aria-disabled={motion.running||move>=segments.length} onClick={()=>{if(motion.running||move>=segments.length)return;setMove(current=>current+1);motion.start();}}>{motion.running?'Moving…':move>=segments.length?'Comparison shown':'Next target'}<span aria-hidden="true"> →</span></button><button onClick={()=>reset()}>Reset course</button></div>
    <div className={`cm-result${mismatch?' is-mismatch':''}`} role="status"><span>{mismatch?'Wrong target':arrived?`Reached ${destination}`:'Watch the behavior'}</span><p>{message}</p></div>
    <p className="cm-boundary">Authored schematic of reported behavior. The path and movement are illustrations; no learned model is running and no internal goal is directly observed.</p>
  </section>;
}
