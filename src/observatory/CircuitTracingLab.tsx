import {useId,useRef,useState} from 'react';
import {CIRCUIT_BIOLOGY,CIRCUIT_METHODS,CIRCUIT_REPORTED,circuitEvidence,circuitFrame,type CircuitCondition,type CircuitInspection} from './circuit-tracing-model.ts';
import './circuit-tracing.css';

export function CircuitTracingLab(){
 const uid=`ct-${useId().replace(/[^\w-]/g,'')}`;
 const [condition,setCondition]=useState<CircuitCondition>('original'),[selected,setSelected]=useState<CircuitInspection|null>(null);
 const inspectionTrigger=useRef<HTMLButtonElement|null>(null);
 const frame=circuitFrame(condition),receipt=selected?circuitEvidence(selected):null;
 function choose(value:CircuitCondition){setCondition(value);setSelected(null);}
 return <section className="ct-lab" aria-labelledby={`${uid}-title`}>
  <header><p className="ct-kicker">Circuit tracing · a causal test</p><h2 id={`${uid}-title`}>Same question.<br/><em>Different internal state.</em></h2><p>A graph suggests a route through Texas. The authors tested that idea by changing the model’s internal activity.</p></header>
  <p className="ct-boundary">Handbuilt reconstruction of published evidence · no new model run</p>
  <div className="ct-prompt"><span>Prompt stays fixed</span><p>Fact: the capital of the state containing <mark>Dallas</mark> is</p></div>
  <fieldset className="ct-choice"><legend>Choose the reported condition</legend><div><button type="button" aria-pressed={condition==='original'} onClick={()=>choose('original')}><strong>Original</strong><small>Texas features</small></button><button type="button" aria-pressed={condition==='california'} onClick={()=>choose('california')}><strong>Swap to California</strong><small>Reduce Texas · inject California</small></button></div></fieldset>
  <figure className="ct-circuit" data-condition={condition}>
   <div className="ct-graph-heading"><span>Original graph hypothesis</span><span>{frame.swapped?'Original identities preserved':'Tap a group to inspect'}</span></div>
   <div className="ct-graph" role="group" aria-label="Inspect the simplified original attribution graph: Dallas, Texas and Austin">
    <svg className="ct-wires" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><defs>
     <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z"/></marker>
     <pattern id={`${uid}-grid`} width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#c8c2b3" strokeOpacity=".07" strokeWidth="1"/></pattern>
    </defs><rect width="1000" height="1000" fill={`url(#${uid}-grid)`}/><g fill="none" strokeLinecap="round" strokeLinejoin="round">{frame.edges.map(edge=><path key={edge.id} d={edge.path} className={`ct-edge ct-edge-${edge.kind}`} markerEnd={`url(#${uid}-arrow)`} data-from={edge.from} data-to={edge.to}/>)}</g></svg>
    <span className="ct-shortcut-label">Dallas shortcut</span>
    {frame.nodes.map(node=><button key={node.id} type="button" className={`ct-node ct-node-${node.id}`} aria-pressed={selected===node.id} aria-controls={`${uid}-inspection`} onClick={event=>{inspectionTrigger.current=event.currentTarget;setSelected(selected===node.id?null:node.id);}}>
     <strong>{node.label}</strong><small>{node.detail}</small><span className="ct-inspect" aria-hidden="true">＋</span>
    </button>)}
    <span className="ct-direct-label ct-direct-left">Direct</span><span className="ct-direct-label ct-direct-right">Direct</span>
   </div>
   <figcaption className="ct-legend"><span><i className="ct-key-original"/>Original graph links</span><span><i className="ct-key-shortcut"/>Original shortcut</span></figcaption>
  </figure>
  {frame.intervention&&<section className="ct-swap-observation" aria-label="Separate summary of the published feature-swap experiment">
   <header><small>Separate published observation</small><h3>Intervene, then read the completion.</h3></header>
   <div className="ct-swap-flow">
    <button type="button" className="ct-swap-patch" aria-pressed={selected==='intervention'} aria-controls={`${uid}-inspection`} onClick={event=>{inspectionTrigger.current=event.currentTarget;setSelected(selected==='intervention'?null:'intervention');}}><small>Feature manipulation</small><span>Texas reduced <b aria-hidden="true">↓</b></span><strong>California injected <b aria-hidden="true">↑</b></strong><span className="ct-inspect" aria-hidden="true">＋</span></button>
    <span className="ct-swap-arrow" aria-hidden="true"><svg viewBox="0 0 44 18"><path d="M2 9H40m-8-7 8 7-8 7"/></svg></span>
    <button type="button" className="ct-swap-result" aria-pressed={selected==='swappedOutput'} aria-controls={`${uid}-inspection`} onClick={event=>{inspectionTrigger.current=event.currentTarget;setSelected(selected==='swappedOutput'?null:'swappedOutput');}}><small>Reported completion</small><strong>{frame.intervention.completion}</strong><span>Same Dallas prompt</span><span className="ct-inspect" aria-hidden="true">＋</span></button>
   </div>
   <p>Outcome summary only. The circuitry between this intervention and its result is not drawn.</p>
  </section>}
  <div className="ct-outcome" role="status" aria-live="polite" aria-atomic="true"><span aria-hidden="true">{frame.swapped?'↳':'→'}</span><p>{frame.swapped?<><strong>Dallas stayed in the question. Sacramento became the answer.</strong> California-related features came from a separate Oakland prompt.</>:<><strong>Texas and “a capital” converge on Austin.</strong> The shortcut and direct links show why this is more than a single chain.</>}</p></div>
  <div id={`${uid}-inspection`} className="ct-inspection" aria-live="polite">{receipt&&<><div><strong>{receipt.title}</strong><button type="button" aria-label="Close feature inspection" onClick={()=>{setSelected(null);inspectionTrigger.current?.focus();}}>×</button></div><p>{receipt.detail}</p><a href={receipt.source} target="_blank" rel="noreferrer">Source: {receipt.location} ↗</a></>}</div>
  <p className="ct-caption">Groups contain several features. Layout and line widths are authored; they encode no activation sizes or probabilities. The original graph and the separate swap outcome do not supply a post-swap circuit map.</p>
  <details className="ct-evidence"><summary><span><small>Optional evidence and limits</small><strong>What did the intervention establish?</strong></span><span aria-hidden="true">＋</span></summary><div className="ct-evidence-body">
   <table><caption>Published observations · {CIRCUIT_REPORTED.model}</caption><thead><tr><th scope="col">Condition</th><th scope="col">Completion</th></tr></thead><tbody><tr><th scope="row">Original Dallas prompt</th><td>Austin</td></tr><tr><th scope="row">Same prompt; Texas activity reduced, California features injected</th><td>Sacramento</td></tr></tbody></table>
   <p>This supports a causal role for the intermediate state representation in this example. It does not show that the whole graph is faithful, or that every question uses the same mechanism.</p>
   <a href={`${CIRCUIT_BIOLOGY}#dives-tracing-swap`} target="_blank" rel="noreferrer">Inspect the reported feature swaps ↗</a>
   <details className="ct-method-limits"><summary>Why a successful swap leaves uncertainty</summary><p>The graph comes from an imperfect replacement model. The original method held attention patterns fixed and left unexplained computation in error nodes. Its human-labeled groups compress a larger graph.</p><p>Intervention checks are coarse. Some feature effects are enforced by the patching procedure; downstream effects can diverge. A changed completion is useful evidence, not a complete causal account.</p><a href={`${CIRCUIT_METHODS}#limitations-faithfulness`} target="_blank" rel="noreferrer">Methods · faithfulness limits ↗</a><a href="https://transformer-circuits.pub/2025/attention-qk/index.html" target="_blank" rel="noreferrer">Later work investigates attention circuits ↗</a></details>
   <p className="ct-source-date">Primary case-study, intervention-method and limitation sections checked 23 October 2026. This interface reproduces neither the original model nor its measurements.</p>
  </div></details>
  <a className="ct-primary" href={`${CIRCUIT_BIOLOGY}#dives-tracing`} target="_blank" rel="noreferrer">Read the original multi-step reasoning case ↗</a>
 </section>;
}
