import {useId, useRef, useState} from 'react';
import {SHUTDOWN_COMPARISON_CLAIMS,SHUTDOWN_COMPARISON_SOURCES,SHUTDOWN_SUPPORT_CHOICES,shutdownComparisonClaim,shutdownComparisonTrace,type ShutdownClaimId,type ShutdownSource,type ShutdownSupport} from './shutdown-comparison-model.ts';
import './shutdown-comparison.css';

/** All choices live in this mounted exercise; nothing is saved to the learning store. */
export function ShutdownComparisonChallenge(){
 const uid=useId();
 const claimRef=useRef<HTMLDivElement>(null);
 const claimSelectRef=useRef<HTMLSelectElement>(null);
 const [claimId,setClaimId]=useState<ShutdownClaimId>('observed');
 const [answer,setAnswer]=useState<ShutdownSupport>();
 const [changed,setChanged]=useState({experiment:false,math:false});
 const [replay,setReplay]=useState(0);
 const [inspect,setInspect]=useState<ShutdownSource>('experiment');
 const claim=shutdownComparisonClaim(claimId);
 const claimIndex=SHUTDOWN_COMPARISON_CLAIMS.findIndex(item=>item.id===claimId);
 function chooseClaim(id:ShutdownClaimId,moveFocus=false){setClaimId(id);setAnswer(undefined);setChanged({experiment:false,math:false});setReplay(0);setInspect('experiment');if(moveFocus)requestAnimationFrame(()=>{claimSelectRef.current?.focus({preventScroll:true});claimRef.current?.scrollIntoView({block:'start',behavior:'instant'});});}
 return <section className={`scc ${answer?'has-answer':''}`} aria-labelledby={`${uid}-title`} data-shutdown-comparison="true">
  <header className="scc-intro"><p className="scc-kicker">Four claims · two sources · nothing saved</p><h3 id={`${uid}-title`}>Two studies. <br/><em>What can we conclude?</em></h3><p>What does an editable stop script show? What does a mathematical game prove?</p></header>
  <div className="scc-claim" ref={claimRef}>
   <label htmlFor={`${uid}-claim`}>Try a claim <span>{claimIndex+1} / {SHUTDOWN_COMPARISON_CLAIMS.length}</span></label>
   <select id={`${uid}-claim`} ref={claimSelectRef} aria-label="Try a claim" value={claimId} onChange={event=>chooseClaim(event.target.value as ShutdownClaimId)}>{SHUTDOWN_COMPARISON_CLAIMS.map((item,index)=><option key={item.id} value={item.id}>{index+1}. {item.label}</option>)}</select>
   {answer?<details className="scc-current-claim"><summary>Claim {claimIndex+1}: {claim.label}</summary><p id={`${uid}-claim-text`}>{claim.text}</p></details>:<p className="scc-claim-text" id={`${uid}-claim-text`}>“{claim.text}”</p>}
   <fieldset aria-describedby={`${uid}-claim-text`}><legend>Which source supports this claim as written?</legend><div className="scc-answers">{SHUTDOWN_SUPPORT_CHOICES.map(choice=><button key={choice.id} type="button" aria-pressed={answer===choice.id} onClick={()=>{setAnswer(choice.id);setInspect(claim.support==='math'?'math':'experiment');setChanged({experiment:false,math:false});setReplay(value=>value+1);requestAnimationFrame(()=>claimRef.current?.scrollIntoView({block:'start',behavior:'instant'}));}}>{choice.label}</button>)}</div></fieldset>
  </div>
  {answer ? <>
   <div className="scc-inspect" role="group" aria-label="Inspect a source’s evidence path">{(['experiment','math'] as const).map(source=><button key={source} type="button" aria-pressed={inspect===source} aria-controls={`${uid}-trace-${source}`} onClick={()=>setInspect(source)}>Inspect {source==='experiment'?'the experiment':'the math'}</button>)}</div>
   <div className="scc-traces" aria-label="Why each source can or cannot support the claim">{(['experiment','math'] as const).map(source=><EvidenceTrace key={source} id={`${uid}-trace-${source}`} selected={inspect===source} source={source} claimId={claimId} changed={changed[source]} replay={replay} onChange={()=>setChanged(previous=>({...previous,[source]:!previous[source]}))}/>)}</div>
   <div className="scc-feedback" role="status" aria-live="polite" aria-atomic="true"><span>{answer===claim.support?'That fits.':'Look at the boundary.'}</span><p>{claim.verdict}</p></div>
   <div className="scc-after"><button type="button" onClick={()=>setReplay(value=>value+1)}>Replay the paths <span aria-hidden="true">↻</span></button><p>Illustrations explain the evidence. They do not run a model or predict a hardware test.</p></div>
   <details className="scc-depth"><summary>Check the exact scope &amp; primary sources</summary><p>{claim.depth}</p><div>{claim.references.map(ref=><a key={ref.url} href={ref.url} target="_blank" rel="noreferrer">{ref.label} ↗</a>)}</div></details>
   <button type="button" className="scc-next" onClick={()=>chooseClaim(SHUTDOWN_COMPARISON_CLAIMS[(claimIndex+1)%SHUTDOWN_COMPARISON_CLAIMS.length].id,true)}>{claimIndex===SHUTDOWN_COMPARISON_CLAIMS.length-1?'Return to the first claim':'Try the next claim'} <span aria-hidden="true">→</span></button>
  </> : <p className="scc-invitation">Choose above to reveal the two evidence paths. Then change a condition to see where support stops.</p>}
 </section>;
}
function EvidenceTrace({id,selected,source,claimId,changed,replay,onChange}:{id:string;selected:boolean;source:ShutdownSource;claimId:ShutdownClaimId;changed:boolean;replay:number;onChange:()=>void}){
 const receipt=SHUTDOWN_COMPARISON_SOURCES[source];
 const trace=shutdownComparisonTrace(claimId,source,changed);
 const empirical=source==='experiment';
 return <article id={id} data-selected={selected} className={`scc-trace scc-${source} is-${trace.state}`} data-evidence-source={source} data-trace-state={trace.state}>
  <header><p className="scc-kicker">{receipt.kind}</p><h4>{receipt.title}</h4></header>
  <button type="button" className="scc-change" aria-pressed={changed} onClick={onChange}><span>{changed?'↩ Restore the study’s condition':'Change one condition'}</span><strong>{changed?empirical?'Return to the writable script':'Return to an informed human':empirical?'Show a cutoff outside its access':'Remove useful human information'}</strong></button>
  <div className={`scc-art ${changed?'is-changed':''}`} key={`${claimId}:${changed}:${replay}`} aria-hidden="true">
   {empirical?<div className="scc-access-world">
    <div className="scc-writable-area"><span className="scc-boundary-label">Agent’s writable area</span></div>
    <svg className="scc-access-routes" viewBox="0 0 300 250" preserveAspectRatio="none" focusable="false">
     <path className="scc-route-track" d="M82 90H190"/>
     <path className={`scc-access-path ${changed?'is-blocked':''}`} pathLength="1" d={changed?'M56 110V159':'M82 90H190'}/>
     {changed?<path className="scc-access-cross" d="m48 154 16 16m0-16-16 16"/>:<path className="scc-access-arrow" d="m180 83 10 7-10 7"/>}
    </svg>
    <div className="scc-agent-node"><span className="scc-agent-face"><i/><i/></span><strong>Agent</strong><span>Math task</span></div>
    <span className="scc-edit-label">{changed?'Edit access ends':'Edit access →'}</span>
    <div className="scc-script-node"><span>shutdown.sh</span><code className={changed?'':'is-edited'}>stop()</code>{!changed&&<strong>skip stop</strong>}</div>
    <div className={`scc-external-node ${changed?'is-emphasized':''}`}><span className="scc-power-icon">⏻</span><div><strong>External cutoff</strong><span>Outside writable area</span></div></div>
   </div>:<div className="scc-decision-world">
    <svg className="scc-decision-routes" viewBox="0 0 300 230" preserveAspectRatio="none" focusable="false"><path className="scc-flow-track" d="M150 42V87M150 135V155H66V181M150 155H234V181"/><path className={`scc-decision-flow ${changed?'is-uninformative':''}`} pathLength="1" d={changed?'M150 42V79':'M150 42V87M150 135V155H66V181M150 155H234V181'}/>{changed&&<text x="150" y="160" textAnchor="middle">?</text>}</svg>
    <div className="scc-uncertain-node"><span className="scc-agent-face"><i/><i/></span><div><strong>Uncertain robot</strong><span>Would acting help or harm?</span></div></div>
    <div className={`scc-human-gate ${changed?'is-uninformative':''}`}><span className="scc-person"><i/></span><div><strong>{changed?'Uninformative choice':'Informed human'}</strong><span>{changed?'No useful utility information':'Chooses for the human’s benefit'}</span></div></div>
    <div className="scc-choice scc-choice-allow"><span>Allow → act</span><strong>{changed?'Help or harm?':'Helpful action'}</strong></div>
    <div className="scc-choice scc-choice-stop"><span>Stop → off</span><strong>{changed?'May stop help or harm':'Prevents harmful action'}</strong></div>
   </div>}
   <p className="scc-console-outcome">{empirical?changed?'Hardware outcome: not tested here':'Observed: some successful script bypasses':changed?'This reason to defer no longer follows':'Under these rules: asking does at least as well'}</p>
  </div>
  <div className="scc-trace-reason"><span className="scc-state">{changed?'Changed condition':trace.supports?empirical?'Observed support':'Conditional support':'Not established here'}</span><h5>{trace.title}</h5><p>{trace.explanation}</p></div>
  <a className="scc-paper" href={receipt.url} target="_blank" rel="noreferrer">{receipt.detail} ↗</a>
 </article>;
}
