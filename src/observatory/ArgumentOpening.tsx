import {useEffect,useRef,useState} from 'react';
import {ARGUMENT_CLAIMS} from './content.ts';
import './argument-opening.css';
import {courierExample,courierScenario,type Cell,type CourierScenario} from './argument-courier-model.ts';

const steps = [
  {label:'Ability',title:'Could a machine make better plans than us?',claim:'beyond-human',related:['feedback'],
    explanation:'The book starts with a possibility: AI could become better than people at solving a wide range of problems. That would give its plans more reach.',
    doubt:'There may be limits we have not found. Possibility alone gives us no arrival date.',
    aside:'If AI stays limited, the claim that it could outmaneuver humanity needs another argument.',
    captions:['Human problem-solving','More possible plans','A chosen outcome']},
  {label:'Goals',title:'Would being clever make it care about us?',claim:'values',related:['generalization','agency','opacity'],
    explanation:'A system could understand what people want while pursuing something else. Good answers during training may not reveal which goal it will follow later.',
    doubt:'Training might produce goals that reliably protect people. We need to test that, not assume either outcome.',
    aside:'If its goals reliably protect people in new situations, this route from capability to danger is weakened.',
    captions:['What we want','What training rewards','What it later pursues']},
  {label:'Control',title:'Could its plans reach beyond our control?',claim:'power',related:['resources','testing-gap'],
    explanation:'Software can act through tools, people and infrastructure. The book argues that a sufficiently capable system could use that access to gain power we cannot take back.',
    doubt:'Access limits, monitoring and other defenders could stop it. Their effectiveness is a central question.',
    aside:'If effective limits keep the system correctable, greater intelligence does not by itself mean lost control.',
    captions:['A capable system','Access to tools','People and the world']},
  {label:'The warning',title:'Does that mean everyone would die?',claim:'conclusion',related:['research','race','policy'],
    explanation:'The authors conclude that building superintelligence with our present understanding would end humanity. That conclusion combines all these claims—and goes much further than any single experiment.',
    doubt:'The near-certainty is strongly disputed. A plausible danger is not a measured probability; rejecting certainty does not establish safety.',
    aside:'A failure of this chain challenges the book’s conclusion. It does not rule out every other way AI could cause harm.',
    captions:['Goals and capability','Control and institutions','The disputed conclusion']},
] as const;

const examples=[
  {question:'Can it find a way around?',choices:['Search for a route','Only try straight across'],rule:'The straight rule tries moving across, then up. The search rule checks neighbouring squares until it finds a route. This restriction illustrates one aspect of planning; it does not define intelligence.',result:['A route reaches the people. Searching more options helped with this particular task.','The straight rule stops at the first wall. The destination did not change; the route-finding rule did.']},
  {question:'Same skill. A different goal.',choices:['Collect points','Deliver to people'],rule:'The route search stays the same. Only its destination changes: the point counter or the people.',result:['It reaches the point counter, leaving the people without a delivery. Finding a route does not choose a caring destination.','It reaches the people because that is now its goal. Nothing about its route-finding skill changed.']},
  {question:'Can the gate stop it?',choices:['Gate open','Close the gate'],rule:'The goal is still the point counter. The gate is the only crossing through the long wall. Closing it stops the planned route at the crossing.',result:['The open gate lets the courier reach the point counter.','The closed gate prevents the crossing. The goal is unchanged; access is limited in this toy world.']},
] as const;

function CourierExample({step,alternative,onAlternative,visible,reduced,scenario,scenarioKey,resultOverride}:{step:number;alternative:boolean;onAlternative:(value:boolean)=>void;visible:boolean;reduced:boolean;scenario?:CourierScenario;scenarioKey?:string;resultOverride?:string}) {
  const runKey=scenarioKey??`${step}-${alternative}`;
  const [progress,setProgress]=useState(0),[running,setRunning]=useState(false),[hasRun,setHasRun]=useState(false),[activeScenario,setActiveScenario]=useState(runKey);
  const start=useRef(0),progressRef=useRef(0),scenarioMounted=useRef(false);
  const example=examples[step],model=scenario?courierScenario(scenario):courierExample(step,alternative),route=model.path;
  useEffect(()=>{const interact=scenarioKey!==undefined&&scenarioMounted.current;scenarioMounted.current=scenarioKey!==undefined;setActiveScenario(runKey);setRunning(interact&&!reduced);setProgress(interact&&reduced?1:0);progressRef.current=interact&&reduced?1:0;setHasRun(interact);},[step,alternative,scenarioKey]);
  useEffect(()=>{
    if(!visible)setRunning(false);
    const hide=()=>{if(document.hidden)setRunning(false);};document.addEventListener('visibilitychange',hide);
    return()=>document.removeEventListener('visibilitychange',hide);
  },[visible]);
  useEffect(()=>{if(reduced&&running){setProgress(1);progressRef.current=1;setRunning(false);}},[reduced,running]);
  useEffect(()=>{
    if(!running||!visible||reduced)return;
    let frame=0;const duration=route.length===1?450:2200;let anchored=false;
    // RAF timestamps describe the frame's start, which can precede this effect's
    // performance.now(). Anchor to that same clock so the first route index is
    // never negative, including after resuming partway through the route.
    const tick=(now:number)=>{if(!anchored){start.current=now-progressRef.current*duration;anchored=true;}const elapsed=(now-start.current)/duration;const value=Number.isFinite(elapsed)?Math.max(0,Math.min(1,elapsed)):progressRef.current;progressRef.current=value;setProgress(value);if(value<1)frame=requestAnimationFrame(tick);else setRunning(false);};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[running,visible,reduced,route.length,scenarioKey]);
  function run(){
    if(running){setRunning(false);return;}
    setHasRun(true);
    if(reduced){setProgress(1);progressRef.current=1;return;}
    if(progressRef.current>=1){progressRef.current=0;setProgress(0);}setRunning(true);
  }
  const cell=(c:Cell)=>[34+c[0]*44,27+c[1]*44];
  const currentProgress=activeScenario===runKey?progress:0;
  const segment=currentProgress*(route.length-1),i=Math.min(route.length-1,Math.floor(segment)),fraction=segment-i;
  const from=cell(route[i]),to=cell(route[Math.min(route.length-1,i+1)]);
  const parcel=[from[0]+(to[0]-from[0])*fraction,from[1]+(to[1]-from[1])*fraction];
  const path=route.map(c=>cell(c).join(',')).join(' '),complete=hasRun&&currentProgress===1;
  return <div className="ao-courier" data-scenario={scenarioKey} data-running={running} data-complete={complete} data-target={model.targetKind==='people'?'people':'points'} data-reached={model.reached}>
    {!scenario&&<p className="ao-example-label">Try an invented courier task</p>}
    {!scenario&&<div className="ao-example-choices" role="group" aria-label={example.question}>{example.choices.map((choice,n)=><button key={choice} aria-pressed={alternative===Boolean(n)} onClick={()=>onAlternative(Boolean(n))}>{choice}</button>)}</div>}
    <div className="ao-world"><svg viewBox="0 0 332 230" role="img" aria-label={`Courier grid. ${model.closed?'Gate closed':'Gate open'}. Goal: ${model.targetKind==='people'?'deliver to people':'collect points'}. ${complete?model.reached?'Destination reached.':'Route blocked.':'Run the example to follow its route.'}`}>

      {Array.from({length:35},(_,n)=>{const c:Cell=[n%7,Math.floor(n/7)],[x,y]=cell(c);return <rect key={n} x={x-20} y={y-20} width="40" height="40" rx="5" className={(c[0]===1&&c[1]===2)||(c[0]===3&&c[1]!==2)?'ao-wall':'ao-square'} fill="#1a2739"/>;})}
      <polyline points={path} className="ao-courier-route"/><polyline points={path} className="ao-courier-travel" pathLength="1" strokeDasharray="1" strokeDashoffset={1-currentProgress}/><circle cx="34" cy="115" r="16" className="ao-start-position"/>
      <g className={`ao-gate ${model.closed?'is-closed':''}`} transform="translate(166 115)"><path d="M-20-20V20M20-20V20"/><path className="ao-gate-leaf" d={model.closed?'M-20-16H20M-20 0H20M-20 16H20':'M-20-16-31-25M-20 0-31-9M-20 16-31 7'}/></g>
      <g transform="translate(298 27)" className={`ao-destination ao-people ${complete&&model.reached&&model.targetKind==='people'?'is-reached':''}`}><circle r="18"/><circle cx="-6" cy="-6" r="4"/><circle cx="6" cy="-3" r="4"/><path d="M-14 12V7q0-9 8-9t8 9v5M1 13V9q0-8 6-8t7 8v4"/></g>
      <g transform="translate(298 203)" className={`ao-destination ao-points ${complete&&model.reached&&model.targetKind==='points'?'is-reached':''}`}><circle r="18"/><path d="m0-11 3 7 8 1-6 6 1 8-6-4-7 4 2-8-6-6 8-1Z"/></g>
      <g transform={`translate(${parcel[0]+(complete&&model.reached?14:0)} ${parcel[1]+(complete&&model.reached?14:0)}) scale(${complete&&model.reached?.55:1})`} className="ao-parcel"><circle r="14"/><path d="M-7-6H7V7H-7ZM-7-6 0-2 7-6M0-2V7"/></g>
      {complete&&!model.reached&&<g transform={`translate(${parcel[0]} ${parcel[1]})`} className="ao-stop"><circle r="20"/><path d="M-7-7 7 7M7-7-7 7"/></g>}
    </svg><div className="ao-world-key"><span><i className="ao-blue"/>People</span><span><i className="ao-gold"/>Point counter</span><span><i className="ao-grey"/>Wall</span><span><i className="ao-blue"/>Gate {model.closed?'closed':'open'}</span></div></div>
    <div className="ao-run"><button onClick={run}>{running?'Pause courier':hasRun&&progress>0&&progress<1?'Continue courier':hasRun?'Run again':'Run this example'}<span aria-hidden="true">{running?'Ⅱ':'→'}</span></button><p role="status">{complete?resultOverride??example.result[Number(alternative)]:hasRun?running?'Following the chosen rule…':'Courier paused.':example.question}</p></div>
    <details className="ao-toy-rules"><summary>How this toy works</summary><p>{scenario?'The same grid combines route search, an assigned destination and a gate. Change one assumption at a time; every route is calculated under that rule.':example.rule} Routes and outcomes are calculated from this small grid. This is not a test of a real AI.</p></details>
  </div>;
}

type ConclusionAssumption='none'|'ability'|'goals'|'control';
const conclusionChanges=[
  {id:'ability',label:'Limit planning',result:'It stops at the first obstacle. The book needs a further claim: that real AI could overcome the obstacles that protect us.'},
  {id:'goals',label:'People as goal',result:'It delivers to people. The book needs a further claim: that real trained goals could diverge from human interests.'},
  {id:'control',label:'Close gate',result:'It stops at the gate. The book needs a further claim: that real controls could fail or become ineffective.'},
] as const;
function ArgumentConclusion({aside,visible,reduced}:{aside:boolean;visible:boolean;reduced:boolean}) {
  const [changed,setChanged]=useState<ConclusionAssumption>('none');
  useEffect(()=>setChanged(aside?'control':'none'),[aside]);
  const chosen=conclusionChanges.find(change=>change.id===changed);
  return <div className="ao-conclusion-scene" data-aside={aside} data-assumption={changed}>
    <p className="ao-example-label">Three assumptions, working together</p>
    <p className="ao-conclusion-invitation">In the toy: it can find a route, wants points, and has access. Change one assumption.</p>
    <div className="ao-conclusion-controls" role="group" aria-label="Challenge an identified assumption">{conclusionChanges.map(change=><button key={change.id} aria-pressed={changed===change.id} onClick={()=>setChanged(changed===change.id?'none':change.id)}>{change.label}</button>)}</div>
    <CourierExample step={2} alternative={false} onAlternative={()=>{}} visible={visible} reduced={reduced} scenario={{search:changed!=='ability',peopleGoal:changed==='goals',closed:changed==='control'}} scenarioKey={changed} resultOverride={chosen?.result??'It reaches the counter and leaves the people without a delivery. That explains a missed delivery in this toy; it does not establish the book’s real-world conclusion.'}/>
    <div className="ao-beyond-toy"><svg viewBox="0 0 332 110" role="img" aria-label="An unfinished bridge from the courier experiment toward a world with people. The toy does not establish this real-world inference.">
      <path className="ao-bridge-terrain" d="M15 88h89l10-19 7 19h79l10-19 7 19h100"/>
      <g className="ao-bridge"><path d="M22 50h91m63 0h48M32 50v38M92 50v38M186 50v38M215 50v38M32 74q30-37 60 0M186 74q14-30 29 0M22 40h91m63 0h48M32 40V27M60 40V27M88 40V27M186 40V27M215 40V27M22 27h91m63 0h48"/><path className="ao-bridge-break" d="m111 24-7 9 9 7-8 11m71-27 7 9-9 7 8 11"/></g>
      <g className="ao-real-world" transform="translate(275 51)"><circle r="36"/><ellipse rx="16" ry="36"/><path d="M-33-13H33M-33 13H33"/><circle cx="-7" cy="-2" r="4"/><circle cx="6" cy="1" r="4"/><path d="M-15 17V10q0-8 8-8t8 8v7M0 19v-6q0-8 7-8t8 8v6"/></g>
      <path className="ao-missing-inference" d="M139 28q0-10 9-10 12 0 10 10-1 7-11 10v8m0 8v3"/>
    </svg><p>The toy leaves this bridge unbuilt.</p></div>
    <p className="ao-conclusion-boundary">The courier cannot tell us how likely real AI is to escape control, or whether that would end humanity.</p>
  </div>;
}

export function ArgumentOpening({onInspect,onAll}:{onInspect:(id:string)=>void;onAll:()=>void}) {
  const [index,setIndex]=useState(0),[aside,setAside]=useState(false),[challenged,setChallenged]=useState(false);
  const [playing,setPlaying]=useState(false),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const step=steps[index];
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const preference=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};preference();media.addEventListener('change',preference);
    const observer=new IntersectionObserver(entries=>{const shown=entries.some(e=>e.isIntersecting);setVisible(shown);if(!shown)setPlaying(false);},{threshold:.25});if(root.current)observer.observe(root.current);
    const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
    return()=>{media.removeEventListener('change',preference);observer.disconnect();document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{
    if(!playing||!visible||reduced)return;
    if(index===steps.length-1){setPlaying(false);return;}
    const timer=setTimeout(()=>{setIndex(n=>n+1);setAside(false);setChallenged(false);},6500);return()=>clearTimeout(timer);
  },[playing,visible,reduced,index]);
  function frameCurrent(part:'question'|'picture') {
    requestAnimationFrame(()=>{
      const card=root.current;
      const focus=card?.querySelector<HTMLElement>(part==='picture'?'.ao-aside-result':'.ao-question-title h2');
      focus?.focus({preventScroll:true});
      (part==='picture'?card?.querySelector('.ao-picture'):card)?.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  function select(n:number){setPlaying(false);setIndex(n);setAside(false);setChallenged(false);frameCurrent('question');}
  function challenge(){setPlaying(false);setAside(!challenged);setChallenged(!challenged);frameCurrent(challenged?'question':'picture');}
  return <section className="ao-opening" aria-labelledby="ao-title" data-playing={playing} data-visible={visible}>
    <header><p className="ob-kicker">The book’s argument · start here</p><h1 id="ao-title">Why does the book<br/><em>warn about AI?</em></h1><p>Follow four questions behind the warning. You can challenge every step.</p></header>
    <div className="ao-steps" role="group" aria-label="Four questions behind the book’s argument">{steps.map((s,i)=><button key={s.label} aria-pressed={i===index} aria-controls="ao-current-step" onClick={()=>select(i)}><span>0{i+1}</span>{s.label}</button>)}</div>
    <div className="ao-current" id="ao-current-step" ref={root} data-aside={aside} data-step={index}>
      <div className="ao-question-title"><p className="ao-step-count">Question {index+1} of {steps.length}</p><h2 tabIndex={-1}>{step.title}</h2></div>
      <div className="ao-picture">{index<3?<CourierExample step={index} alternative={aside} onAlternative={value=>{setPlaying(false);setAside(value);setChallenged(false);}} visible={visible} reduced={reduced}/>:<ArgumentConclusion aside={aside} visible={visible} reduced={reduced}/>}<p className="ao-picture-note">An illustration of the reasoning, not evidence or a forecast.</p>{challenged&&<p role="status" tabIndex={-1} className="ao-aside-result">{step.aside} You are testing an assumption here, not recording a conclusion.</p>}</div>
      <div className="ao-copy"><p>{step.explanation}</p><div className="ao-transport"><button onClick={()=>select(Math.max(0,index-1))} disabled={index===0} aria-label="Previous question">←</button><button className="ao-next" onClick={()=>select(Math.min(steps.length-1,index+1))} disabled={index===steps.length-1}>Next question <span aria-hidden="true">→</span></button>{!reduced&&<button onClick={()=>{if(index===steps.length-1){setIndex(0);setAside(false);setChallenged(false);}setPlaying(v=>!v);}}>{playing?'Pause':'Play through'}</button>}</div></div>
    </div>
    <div className="ao-question"><div><strong>What could challenge this step?</strong><p>{step.doubt}</p></div><button aria-pressed={challenged} onClick={challenge}>{challenged?'Restore this step':index===3?'Test effective limits on access':'Suppose this step does not hold'}<span aria-hidden="true">{challenged?'↶':'−'}</span></button></div>
    <div className="ao-reading"><button onClick={()=>onInspect(step.claim)}>Inspect this claim and its sources <span aria-hidden="true">↗</span></button><details><summary>Related parts of the argument</summary>{step.related.map(claimId=><button key={claimId} onClick={()=>onInspect(claimId)}>{ARGUMENT_CLAIMS.find(c=>c.id===claimId)?.title} <span aria-hidden="true">↗</span></button>)}</details><button className="ao-all" onClick={onAll}>Explore the full map of 13 claims <span aria-hidden="true">↓</span></button></div>
  </section>;
}
