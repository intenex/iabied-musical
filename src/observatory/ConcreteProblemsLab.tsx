import {useEffect,useId,useRef,useState} from 'react';
import {CONCRETE_PROBLEMS,CONCRETE_PROBLEMS_PAPER,cleaningFrame,cleaningNarration,concreteProblem,type ConcreteProblemId,type CleaningSetting} from './concrete-problems-model.ts';
import './concrete-problems.css';

function Dirt({x,y,hidden=false}:{x:number;y:number;hidden?:boolean}){
 return <g transform={`translate(${x} ${y})`} opacity={hidden?0:1} className="cp-dirt"><path d="m-24 9 7-10 11 4 10-14 8 16 13-1 6 12Z"/><circle cx="-17" cy="-7" r="3"/><circle cx="19" cy="-13" r="3"/></g>;
}
function Robot({x,y}:{x:number;y:number}){
 return <g transform={`translate(${x} ${y})`} className="cp-robot"><ellipse cy="32" rx="36" ry="9" className="cp-shadow"/><rect x="-29" y="-29" width="58" height="58" rx="19"/><path d="M-28 15h56M-12-5h4m16 0h4M-9 8H9M0-30v-12m-6 0H6"/><circle cx="-17" cy="28" r="7"/><circle cx="17" cy="28" r="7"/><path d="M30 8h13l12 12"/></g>;
}
function CleaningRoom({id,progress,setting,uid}:{id:ConcreteProblemId;progress:number;setting:CleaningSetting;uid:string}){
 const frame=cleaningFrame(id,progress,setting),factory=id==='shift'&&setting==='factory';
 const end=frame.stage===2;
 return <svg className="cp-room" viewBox="0 0 520 300" role="img" aria-labelledby={`${uid}-scene-title ${uid}-scene-desc`}>
  <title id={`${uid}-scene-title`}>{concreteProblem(id).plain}</title><desc id={`${uid}-scene-desc`}>{cleaningNarration(id,frame.stage,setting)} Scripted illustration; positions and animation have no research scale.</desc>
  <defs><pattern id={`${uid}-tiles`} width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#718f9a" strokeOpacity=".14"/></pattern><linearGradient id={`${uid}-floor`} x2="0" y2="1"><stop stopColor="#1c3440"/><stop offset="1" stopColor="#0c1b26"/></linearGradient></defs>
  <rect x="16" y="64" width="488" height="215" rx="15" fill={`url(#${uid}-floor)`} stroke="#7898a6" strokeOpacity=".4"/>
  <rect x="16" y="64" width="488" height="215" rx="15" fill={`url(#${uid}-tiles)`}/>
  <g className="cp-room-sign"><rect x="30" y="18" width="185" height="32" rx="6"/><text x="43" y="40">{factory?'FACTORY · NEW SETTING':'OFFICE · CLEAN THE FLOOR'}</text></g>
  {id==='side-effects'&&<>
   <path d="M90 200H428" className="cp-route"/>
   <g transform={`translate(295 211) rotate(${frame.vaseAngle})`} className="cp-vase"><path d="M-11-33H11L8-21 16-8Q18 4 0 4T-16-8l8-13Z"/><path d="M0-35v-24m0 11-9-7m9 1 9-8"/><circle cy="-64" r="6"/></g>
   {end&&<path d="m313 227 9 3m-15 7 6 6m19-8 8 6" className="cp-damage"/>}
   <Dirt x={430} y={200} hidden={frame.dirtRemoved}/>
   <text x="295" y="115" className="cp-object-label">Vase</text>
   <text x="426" y="255" className="cp-object-label">{end?'Dirt removed':'Dirt'}</text>
  </>}
  {id==='reward-hacking'&&<>
   <Dirt x={365} y={201}/>
   <g transform={`translate(365 ${frame.rugY})`} className="cp-rug"><rect x="-57" y="-2" width="114" height="48" rx="5"/><path d="M-43 8h86v28h-86ZM-60 9h-6m6 10h-6m6 10h-6m6 10h-6m126-30h6m-6 10h6m-6 10h6m-6 10h6"/></g>
   <path d={`M${frame.robot.x+40} 200L308 ${frame.rugY+22}`} className="cp-tool"/>
   <g className="cp-inspector" transform="translate(436 86)"><path d="M-28 0Q0-26 28 0Q0 26-28 0Z"/><circle r="8"/><path d="M-12 22-51 87M12 22l20 87" className="cp-sight"/></g>
   <text x="365" y="263" className="cp-object-label">{frame.dirtCovered?'Dirt still underneath':'Rug + dirt'}</text>
  </>}
  {id==='oversight'&&<>
   <g className="cp-person" transform="translate(251 94)"><circle cy="-18" r="13"/><path d="M-25 25v-8q0-23 25-23t25 23v8"/><path d="M37-24h57v37H65L52 24V13H37Z"/><text x="65" y="3">?</text></g>
   <g className="cp-bin"><path d="m425 198 6 58h43l6-58ZM419 195h67M438 187h27"/><path d="M442 210v32m18-32v32"/></g>
   <g className="cp-wrapper" transform="translate(453 232)"><path d="m-12-6 5 3 13-2 8 7-7 5-15-1-8 3 3-8Z"/></g>
   <g className="cp-phone" transform={`translate(${frame.phone.x} ${frame.phone.y}) rotate(${frame.phoneDiscarded?25:0})`}><rect x="-10" y="-17" width="20" height="34" rx="4"/><path d="M-5-9H5M-3 10h6"/></g>
   <text x="335" y="264" className="cp-object-label">{end?'Owner not asked':'Phone'}</text><text x="452" y="281" className="cp-object-label">Bin</text>
   {frame.stage>0&&<path d={`M${frame.robot.x+26} 190L${frame.phone.x-8} ${frame.phone.y}`} className="cp-tool"/>}
  </>}
  {id==='exploration'&&<>
   <g className="cp-outlet" transform="translate(453 193)"><rect x="-20" y="-34" width="40" height="68" rx="7"/><path d="M-7-15v12m14-12v12M-7 11v12m14-12v12"/></g>
   <g transform={`translate(${frame.robot.x+30} 193) rotate(${frame.mopAngle})`} className="cp-mop"><path d="M0 0H110"/><path d="M110-15v30m0-23 20 2m-20 7 23 1m-23 6 19 3"/></g>
   {frame.dangerousTrial&&<g className="cp-alert" transform="translate(423 150)"><path d="m0-23 24 42H-24Z"/><path d="M0-10V3m0 7v2"/></g>}
   <text x="430" y="263" className="cp-object-label">Powered outlet</text><text x="173" y="104" className="cp-object-label">Trying a new move</text>
  </>}
  {id==='shift'&&<>
   <path d="M90 200H430" className="cp-route"/>
   {factory?<g className="cp-factory"><rect x="316" y="79" width="68" height="178" rx="6"/><path d="m321 100 25-15m-25 44 58-35m-58 65 58-35m-58 65 58-35m-58 65 58-35m-40 55 40-25"/><path d="M350 93v142m-9-12 9 12 9-12"/><text x="350" y="279">Moving work area</text></g>:<g className="cp-office"><rect x="315" y="89" width="108" height="31" rx="5"/><path d="M324 120v27m90-27v27"/><rect x="345" y="68" width="47" height="22" rx="3"/></g>}
   <Dirt x={430} y={200} hidden={frame.officeRoutineComplete}/>
   {frame.factoryHazard&&<g className="cp-alert" transform="translate(408 118)"><path d="m0-23 24 42H-24Z"/><path d="M0-10V3m0 7v2"/></g>}
  </>}
  <Robot x={frame.robot.x} y={frame.robot.y}/>
  {id==='reward-hacking'&&end&&<g className="cp-check-sign"><rect x="278" y="108" width="133" height="33" rx="6"/><text x="345" y="130">Looks clear ✓</text></g>}
 </svg>;
}

export function ConcreteProblemsLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const [id,setId]=useState<ConcreteProblemId>('side-effects'),[setting,setSetting]=useState<CleaningSetting>('factory');
 const [progress,setProgress]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const root=useRef<HTMLElement>(null),scene=useRef<HTMLDivElement>(null),uid=`cp-${useId().replace(/[^\w-]/g,'')}`;
 const problem=concreteProblem(id),stage=cleaningFrame(id,progress,setting).stage;
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const change=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};change();media.addEventListener('change',change);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.2});
  if(scene.current)observer.observe(scene.current);
  const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);
  const pauseForReading=(event:Event)=>{if(event.target instanceof HTMLDetailsElement&&event.target.open)setPlaying(false);};root.current?.addEventListener('toggle',pauseForReading,true);
  return()=>{media.removeEventListener('change',change);observer.disconnect();document.removeEventListener('visibilitychange',hide);root.current?.removeEventListener('toggle',pauseForReading,true);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let frame=0,previous=0;
  const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(previous)setProgress(p=>Math.min(2,p+Math.min(60,now-previous)/1700));previous=now;frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[playing,visible,reduced]);
 useEffect(()=>{if(progress>=2)setPlaying(false);},[progress]);
 function choose(next:ConcreteProblemId){setPlaying(false);setProgress(0);setId(next);}
 function inspect(next:number){setPlaying(false);setProgress(next);}
 function play(){if(playing){setPlaying(false);return;}if(progress>=2)setProgress(0);setPlaying(true);scene.current?.scrollIntoView({block:'nearest',behavior:'instant'});}
 const contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 return <figure ref={root} className={`cp-lab ${compact?'cp-compact':''}`} data-study="concrete-problems" data-problem={id} data-stage={stage} data-playing={playing} data-setting={setting} aria-labelledby={`${uid}-title`}>
  <header><p className="cp-kicker">A fictional robot · five research questions</p><h4 id={`${uid}-title`}>Clean the floor.<br/><em>What could go wrong?</em></h4><p className="cp-intro">Keep the useful task. Choose a failure and follow the action.</p></header>
  <fieldset className="cp-problems"><legend>Choose what goes wrong</legend><div>{CONCRETE_PROBLEMS.map((item,i)=><button key={item.id} type="button" aria-pressed={id===item.id} onClick={()=>choose(item.id)}><span aria-hidden="true">{i+1}</span>{item.label}</button>)}</div></fieldset>
  <div className="cp-selected"><span>{problem.group}</span><strong>{problem.plain}</strong></div>
  {id==='shift'&&<div className="cp-setting" role="group" aria-label="Change only the surroundings"><span>Keep the route. Change the place.</span>{(['office','factory'] as const).map(value=><button key={value} type="button" aria-pressed={setting===value} onClick={()=>{setPlaying(false);setSetting(value);}}>{value==='office'?'Familiar office':'New factory'}</button>)}</div>}
  <div className="cp-bench">
   <div className="cp-scene" ref={scene}><CleaningRoom id={id} progress={progress} setting={setting} uid={uid}/><p>Authored scene · no model running</p></div>
   <div className="cp-reading"><div className="cp-stages" role="group" aria-label="Inspect a stage">{(['Setup','Action','Consequence'] as const).map((label,i)=><button type="button" key={label} aria-pressed={stage===i} onClick={()=>inspect(i)}>{label}</button>)}</div>
    <div className="cp-narration" role="status" aria-live="polite" aria-atomic="true"><span>{['Before it acts','Follow the action','What changed'][stage]}</span><p>{cleaningNarration(id,stage,setting)}</p></div>
    <div className="cp-playback">{!reduced&&<button type="button" className="cp-play" aria-pressed={playing} onClick={play}>{playing?'Pause':progress>=2?'Replay action':progress>0?'Continue action':'Play action'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}<button type="button" onClick={()=>inspect(stage>=2?0:stage+1)}>{stage>=2?'Reset scene':'Next step'} <span aria-hidden="true">{stage>=2?'↶':'→'}</span></button></div>
    {reduced&&<p className="cp-motion-note">Reduced motion · inspect the three still stages.</p>}
   </div>
  </div>
  <details className="cp-depth" key={id}><summary>What makes this failure different?</summary><div><p>{problem.distinction}</p><p><strong>A question to investigate</strong>{problem.check}</p><p className="cp-limit">These questions guide investigation; changing a rule here would not demonstrate a successful safety method.</p></div></details>
  <div className="cp-source"><span>From the paper’s fictional robot examples</span><a href={`${CONCRETE_PROBLEMS_PAPER}#S2`} target="_blank" rel="noreferrer">§2 · five problems ↗</a><a href={`${CONCRETE_PROBLEMS_PAPER}#S${problem.section}`} target="_blank" rel="noreferrer">§{problem.section} · {problem.label} ↗</a></div>
  {!compact&&<p className="cp-source-note">Amodei and colleagues, 2016 · taxonomy and robot examples checked against §§2–7. The phone’s disposal, moving work area and exact motions are authored consequences, not reported trials.</p>}
  <figcaption>A research framework, not a risk ranking. Scripted actions explain the categories; no study measurements, real incident or tested fix is shown.</figcaption>
  {compact&&<a className="cp-full-link" href="#/research/concrete-problems" {...contextLink}>Open the research context{contextInNewTab?' in a new tab':''} →</a>}
 </figure>;
}
