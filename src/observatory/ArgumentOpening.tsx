import {useCallback,useEffect,useRef,useState} from 'react';
import { ARGUMENT } from './copy/backstage.ts';
import {ARGUMENT_CLAIMS} from './content.ts';
import './argument-opening.css';
import {courierExample,courierScenario,type CourierScenario} from './argument-courier-model.ts';
import {CourierNeighborhood} from './CourierNeighborhood.tsx';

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
  {story:'A family needs dinner at home. You choose how the delivery system finds its way there.',question:'Can it find a way home?',choices:['Find a way around','Try straight across'],rule:'The straight rule tries moving across, then up. The search rule checks neighbouring squares until it finds a route. This restriction illustrates one aspect of planning; it does not define intelligence.',result:['Searching around the walls gets dinner home. This illustrates planning on one small task.','The straight rule stops at the first wall. The family was always the destination; only the route-finding rule changed.']},
  {story:'The family still needs dinner. But suppose a counter awards points for bringing the parcel there instead.',question:'Who gets the delivery?',choices:['Go to the point counter','Deliver to the family'],rule:'The route search stays the same. Only its destination changes: the point counter or the family. In this invented task, going to the counter earns points even though dinner never reaches the family.',result:['It takes dinner to the point counter. The system follows its assigned goal, but that goal misses what the family needs.','It takes dinner home because that is now its goal. Its route-finding skill stayed the same.']},
  {story:'The system is still taking dinner to the point counter. A person can close the gate on its route.',question:'Can a person stop the delivery?',choices:['Leave the gate open','Close the gate'],rule:'The goal is still the point counter. The gate is the only crossing through the long wall. Closing it stops the planned route at the crossing. The family still needs a delivery; blocking a route does not solve that task.',result:['The system carries dinner to the point counter through the open gate.','The closed gate stops the delivery. This person can limit where the system goes in the toy world.']},
] as const;

type PlaybackState='idle'|'playing'|'paused';
type CourierPlayback={playback:PlaybackState;onManual:()=>void;onPlaybackComplete:()=>void};
function CourierExample({step,alternative,onAlternative,visible,reduced,scenario,scenarioKey,resultOverride,playback,onManual,onPlaybackComplete}:{step:number;alternative:boolean;onAlternative:(value:boolean)=>void;visible:boolean;reduced:boolean;scenario?:CourierScenario;scenarioKey?:string;resultOverride?:string}&CourierPlayback) {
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
  useEffect(()=>{if(playback==='paused')setRunning(false);},[playback]);
  useEffect(()=>{
    if(playback!=='playing'||!visible||reduced)return;
    setHasRun(true);
    if(progressRef.current>=1){progressRef.current=0;setProgress(0);}
    setRunning(true);
  },[playback,runKey,visible,reduced]);
  useEffect(()=>{
    if(!running||!visible||reduced)return;
    let frame=0;const duration=route.length===1?450:2200;let anchored=false;
    // RAF timestamps describe the frame's start, which can precede this effect's
    // performance.now(). Anchor to that same clock so the first route index is
    // never negative, including after resuming partway through the route.
    const tick=(now:number)=>{if(!anchored){start.current=now-progressRef.current*duration;anchored=true;}const elapsed=(now-start.current)/duration;const value=Number.isFinite(elapsed)?Math.max(0,Math.min(1,elapsed)):progressRef.current;progressRef.current=value;setProgress(value);if(value<1)frame=requestAnimationFrame(tick);else{setRunning(false);if(playback==='playing')onPlaybackComplete();}};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[running,visible,reduced,route.length,scenarioKey,playback,onPlaybackComplete]);
  function run(){
    onManual();
    if(running){setRunning(false);return;}
    setHasRun(true);
    if(reduced){setProgress(1);progressRef.current=1;return;}
    if(progressRef.current>=1){progressRef.current=0;setProgress(0);}setRunning(true);
  }
  const currentProgress=activeScenario===runKey?progress:0;
  const complete=hasRun&&currentProgress===1;
  const delivered=complete&&model.reached&&model.targetKind==='people';
  const outcome=complete?delivered?'Dinner reaches the family.':model.reached?'The family is still waiting.':'The delivery stops.':hasRun?running?'Dinner is on the road.':'The delivery is paused.':'A family is waiting for dinner.';
  return <div className="ao-courier" data-scenario={scenarioKey} data-running={running} data-complete={complete} data-target={model.targetKind==='people'?'people':'points'} data-reached={model.reached}>
    {!scenario&&<><p className="ao-example-label">An invented story · a dinner delivery</p><p className="ao-story">{example.story}</p></>}
    {!scenario&&<div className="ao-example-choices" role="group" aria-label={example.question}>{example.choices.map((choice,n)=><button key={choice} aria-pressed={alternative===Boolean(n)} onClick={()=>onAlternative(Boolean(n))}>{choice}</button>)}</div>}
    <p className="ao-instruction">Its instruction: <strong>{model.targetKind==='people'?'take dinner to the family.':'take dinner to the point counter.'}</strong></p>
    <div className="ao-world"><CourierNeighborhood model={model} progress={currentProgress} complete={complete} hasRun={hasRun}/></div>
    <div className="ao-run"><button onClick={run}>{running?'Pause courier':hasRun&&progress>0&&progress<1?'Continue courier':hasRun?'Run again':'Run this example'}<span aria-hidden="true">{running?'Ⅱ':'→'}</span></button><div className="ao-family-outcome" data-delivered={delivered} role="status"><strong>{outcome}</strong><p>{complete?resultOverride??example.result[Number(alternative)]:hasRun?running?'Following the instruction above…':'Run again or continue when you are ready.':example.question}</p></div></div>
    <details className="ao-toy-rules"><summary>How this invented task works</summary><p>{scenario?'The same grid combines route search, an assigned destination and a gate. Change one assumption at a time; every route is calculated under that rule.':example.rule} The dinner story and rules are authored for this illustration. Routes and outcomes are calculated from this small grid. This is not a test of a real AI.</p></details>
  </div>;
}

type ConclusionAssumption='none'|'ability'|'goals'|'control';
const conclusionChanges=[
  {id:'ability',label:'Limit planning',result:'It stops at the first obstacle. The book needs a further claim: that real AI could overcome the obstacles that protect us.'},
  {id:'goals',label:'People as goal',result:'It delivers to people. The book needs a further claim: that real trained goals could diverge from human interests.'},
  {id:'control',label:'Close gate',result:'It stops at the gate. The book needs a further claim: that real controls could fail or become ineffective.'},
] as const;
function ArgumentConclusion({aside,visible,reduced,playback,onManual,onPlaybackComplete}:{aside:boolean;visible:boolean;reduced:boolean}&CourierPlayback) {
  const [changed,setChanged]=useState<ConclusionAssumption>('none');
  useEffect(()=>setChanged(aside?'control':'none'),[aside]);
  const chosen=conclusionChanges.find(change=>change.id===changed);
  return <div className="ao-conclusion-scene" data-aside={aside} data-assumption={changed}>
    <p className="ao-example-label">Three assumptions, working together</p>
    <p className="ao-conclusion-invitation">It can find a route, takes dinner to the point counter, and can pass the gate. Change one assumption.</p>
    <div className="ao-conclusion-controls" role="group" aria-label="Challenge an identified assumption">{conclusionChanges.map(change=><button key={change.id} aria-pressed={changed===change.id} onClick={()=>{onManual();setChanged(changed===change.id?'none':change.id);}}>{change.label}</button>)}</div>
    <CourierExample step={2} alternative={false} onAlternative={()=>{}} visible={visible} reduced={reduced} playback={playback} onManual={onManual} onPlaybackComplete={onPlaybackComplete} scenario={{search:changed!=='ability',peopleGoal:changed==='goals',closed:changed==='control'}} scenarioKey={changed} resultOverride={chosen?.result??'It reaches the counter and leaves the people without a delivery. That explains a missed delivery in this toy; it does not establish the book’s real-world conclusion.'}/>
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
  const [playback,setPlayback]=useState<PlaybackState>('idle'),[walkthroughFinished,setWalkthroughFinished]=useState(false),[walkthroughEnded,setWalkthroughEnded]=useState(false),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(false);
  const playing=playback==='playing';
  const manual=useCallback(()=>{setPlayback('idle');setWalkthroughFinished(false);setWalkthroughEnded(false);},[]);
  const playbackComplete=useCallback(()=>setWalkthroughFinished(true),[]);
  const root=useRef<HTMLDivElement>(null);
  const step=steps[index];
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const preference=()=>{setReduced(media.matches);if(media.matches)setPlayback('paused');};preference();media.addEventListener('change',preference);
    const observer=new IntersectionObserver(entries=>{const shown=entries.some(e=>e.isIntersecting);setVisible(shown);if(!shown)setPlayback('paused');},{threshold:.25});if(root.current)observer.observe(root.current);
    const hidden=()=>{if(document.hidden)setPlayback('paused');};document.addEventListener('visibilitychange',hidden);
    return()=>{media.removeEventListener('change',preference);observer.disconnect();document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{
    if(!playing||!visible||reduced||!walkthroughFinished)return;
    // Leave the computed outcome on screen for reading. Advance only after
    // the courier actually finishes, including on a slow or interrupted frame.
    const timer=setTimeout(()=>{setWalkthroughFinished(false);if(index===steps.length-1){setPlayback('idle');setWalkthroughEnded(true);return;}setIndex(n=>n+1);setAside(false);setChallenged(false);},4300);return()=>clearTimeout(timer);
  },[playing,visible,reduced,index,walkthroughFinished]);
  function frameCurrent(part:'question'|'picture') {
    requestAnimationFrame(()=>{
      const card=root.current;
      const focus=card?.querySelector<HTMLElement>(part==='picture'?'.ao-aside-result':'.ao-question-title h2');
      focus?.focus({preventScroll:true});
      (part==='picture'?card?.querySelector('.ao-picture'):card)?.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  function select(n:number){setPlayback('paused');setWalkthroughFinished(false);setWalkthroughEnded(false);setIndex(n);setAside(false);setChallenged(false);frameCurrent('question');}
  function challenge(){setPlayback('paused');setWalkthroughFinished(false);setWalkthroughEnded(false);setAside(!challenged);setChallenged(!challenged);frameCurrent(challenged?'question':'picture');}
  function togglePlayback(){setWalkthroughFinished(false);if(playing){setPlayback('paused');return;}if(walkthroughEnded){setIndex(0);setAside(false);setChallenged(false);}setWalkthroughEnded(false);setPlayback('playing');}
  return <section className="ao-opening" aria-labelledby="ao-title" data-playing={playing} data-visible={visible}>
    <header><h1 id="ao-title">Why does the book<br/><em>warn about AI?</em></h1><p>Four questions sit behind the warning. Watch each one play out with a delivery robot, then push back on any step.</p><p className="bs-argument-pointer">{ARGUMENT.mapLine} <a href={ARGUMENT.href}>{ARGUMENT.page}</a>.</p></header>
    <div className="ao-steps" role="group" aria-label="Four questions behind the book’s argument">{steps.map((s,i)=><button key={s.label} aria-pressed={i===index} aria-controls="ao-current-step" onClick={()=>select(i)}><span>0{i+1}</span>{s.label}</button>)}</div>
    <div className="ao-current" id="ao-current-step" ref={root} data-aside={aside} data-step={index}>
      <div className="ao-question-title"><p className="ao-step-count">Question {index+1} of {steps.length}</p><h2 tabIndex={-1}>{step.title}</h2></div>
      <div className="ao-picture">{index<3?<CourierExample step={index} alternative={aside} onAlternative={value=>{manual();setAside(value);setChallenged(false);}} visible={visible} reduced={reduced} playback={playback} onManual={manual} onPlaybackComplete={playbackComplete}/>:<ArgumentConclusion aside={aside} visible={visible} reduced={reduced} playback={playback} onManual={manual} onPlaybackComplete={playbackComplete}/>}<p className="ao-picture-note">An illustration of the reasoning, not evidence or a forecast.</p>{challenged&&<p role="status" tabIndex={-1} className="ao-aside-result">{step.aside} You are testing an assumption here, not recording a conclusion.</p>}</div>
      <div className="ao-copy"><p>{step.explanation}</p><div className="ao-transport"><button onClick={()=>select(Math.max(0,index-1))} disabled={index===0} aria-label="Previous question">←</button><button className="ao-next" onClick={()=>select(Math.min(steps.length-1,index+1))} disabled={index===steps.length-1}>Next question <span aria-hidden="true">→</span></button>{!reduced&&<button onClick={togglePlayback}>{playing?'Pause':walkthroughEnded?'Replay walkthrough':'Play through'}</button>}</div></div>
    </div>
    <div className="ao-question"><div><strong>What could challenge this step?</strong><p>{step.doubt}</p></div><button aria-pressed={challenged} onClick={challenge}>{challenged?'Restore this step':index===3?'Test effective limits on access':'Suppose this step does not hold'}<span aria-hidden="true">{challenged?'↶':'−'}</span></button></div>
    <div className="ao-reading"><button onClick={()=>onInspect(step.claim)}>Inspect this claim and its sources <span aria-hidden="true">↗</span></button><details><summary>Related parts of the argument</summary>{step.related.map(claimId=><button key={claimId} onClick={()=>onInspect(claimId)}>{ARGUMENT_CLAIMS.find(c=>c.id===claimId)?.title} <span aria-hidden="true">↗</span></button>)}</details><button className="ao-all" onClick={onAll}>Explore the full map of 13 claims <span aria-hidden="true">↓</span></button></div>
  </section>;
}
