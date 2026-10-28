import {useId,useRef,useState} from 'react';
import {type CourtReading} from './court-inference-model.ts';
import type {CourtExhibitDefinition,CourtExhibitResponse} from './court-exhibit-types.ts';
import './court-inference.css';

const demonstrationLabels:Record<string,string>={
  'goal-misgeneralization':'Replay the changed guide',
  'sleeper-agents':'Change the prompt’s year cue',
  'in-context-scheming':'Try the oversight permission boundary',
  'agentic-misalignment':'Try the message permission boundary',
  'emergent-misalignment':'Compare training requests',
  'reward-hacking-generalization':'Change how reward hacking is framed',
  'ai-control':'Try the monitor’s routing decision',
  'anti-scheming':'Inspect the measured drop and rival explanations',
  'circuit-tracing':'Remove part of a mapped calculation',
  'attention-qk':'Change which information is selected',
  'interp-illusions':'Compare two ways a patch changes an answer',
  'weak-to-strong':'Compare ways to train the student',
  'weak-judge-oversight':'Compare what reaches the judge',
  'international-safety-2026':'Follow a finding toward a forecast',
  'ai-antibiotic-discovery':'Choose the next laboratory experiment',
  'ai-benefits-productivity':'Offer the same suggestion to different workers',
  'ai-open-models':'Release copies, then remove the original',
  'verification-mechanisms':'Change what an outside reviewer can inspect',
  'nist-genai-profile':'Follow a report through a response',
};

export function CourtInference({reading,onChange,definition,number}:{reading:CourtReading;onChange:(next:CourtReading)=>void;definition:CourtExhibitDefinition;number:number}) {
  const id=useId();
  const [choosing,setChoosing]=useState(!reading.choice);
  const resultTitle=useRef<HTMLHeadingElement>(null);
  const choiceList=useRef<HTMLFieldSetElement>(null);
  const evidence=definition.evidence.find(item=>item.id===reading.source)??definition.evidence[0];
  const selectedChoice=definition.choices.find(item=>item.id===reading.choice);
  const response=selectedChoice&&!choosing?definition.respond(selectedChoice.id,evidence.id):undefined;
  const resultLabel=evidence.resultLabel??'Observed result';
  const mechanismFirst=evidence.id==='ai-antibiotic-discovery';
  function choose(choice:CourtReading['choice']) {onChange({...reading,choice});setChoosing(false);requestAnimationFrame(()=>{resultTitle.current?.scrollIntoView({block:'start',behavior:'instant'});resultTitle.current?.focus({preventScroll:true});});}
  function tryAnother() {setChoosing(true);requestAnimationFrame(()=>{choiceList.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus();});}
  return <section className="ci-lab" aria-label={`Examine what Exhibit ${String(number).padStart(2,'0')} supports`}>
    <div className="ci-heading"><span className="ci-step">1</span><div><p className="ob-kicker">Inspect the evidence</p><h3>What was reported?</h3></div></div>
    {definition.evidence.length>1&&<fieldset className="ci-sources"><legend>Different sources — examine one at a time</legend>{definition.evidence.map((item,index)=><button key={item.id} onClick={()=>onChange({...reading,source:item.id})} aria-pressed={evidence.id===item.id}><span>{String.fromCharCode(65+index)}</span>{item.label}</button>)}</fieldset>}
    <section className="ci-evidence-card" aria-labelledby={`${id}-evidence-title`} data-evidence={evidence.id}>
      <div className="ci-evidence-heading"><span className="ci-rail-label">{evidence.label}</span><h4 id={`${id}-evidence-title`}>{evidence.title}</h4></div>
      <div className="ci-setup"><span>Setting</span><p>{evidence.setup}</p></div>
      <div className="ci-observed"><span className="ci-rail-label">{resultLabel}</span><p>{evidence.observed}</p></div>
      <p className="ci-source-line"><a href={evidence.url} target="_blank" rel="noreferrer">Read the original source <span aria-hidden="true">↗</span><span className="ob-reflection-sr"> (opens in a new tab)</span></a><span>{evidence.location}</span>{evidence.quote&&<q>{evidence.quote}</q>}</p>
    </section>
    <details className="ci-evidence-mechanism" key={evidence.id} open={mechanismFirst}>
      <summary><span>{demonstrationLabels[evidence.id]??'Inspect the interactive demonstration'}</span><small>Interactive explanation · reported findings stay above</small></summary>
      <div className={mechanismFirst?'ci-science-first':'ci-mechanism'}>{definition.render(evidence.id)}</div>
    </details>
    <div className="ci-heading ci-interpretation-heading"><span className="ci-step">2</span><div><p className="ob-kicker">Examine an interpretation</p><h3>What can it support?</h3></div></div>
    {(choosing||!selectedChoice)?<fieldset className="ci-choices" ref={choiceList}><legend>Choose a reading to inspect. You can change it.</legend>{definition.choices.map((choice,index)=><button key={choice.id} aria-pressed={reading.choice===choice.id} aria-controls={`${id}-response`} onClick={()=>choose(choice.id)}><span aria-hidden="true">{choice.id==='open'?'?':String.fromCharCode(65+index)}</span>{choice.label}<span className="ci-choice-mark" aria-hidden="true">{reading.choice===choice.id?'−':'+'}</span></button>)}</fieldset>:<div className="ci-chosen"><p><span>Reading examined</span>{selectedChoice.label}</p><button onClick={tryAnother}>Try another reading <span aria-hidden="true">↶</span></button></div>}
    <p className="ob-reflection-sr" role="status">{response?`${response.title} The supported inference and missing comparison are now shown below. The evidence remains above.`:''}</p>
    {response&&<div className={`ci-response ci-reading-${reading.choice}`} id={`${id}-response`}>
      <div className="ci-response-title"><span aria-hidden="true">↳</span><h4 ref={resultTitle} tabIndex={-1}>{response.title}</h4></div>
      <div className="ci-inference"><span className="ci-rail-label">What the source supports</span><p>{response.supported}</p></div>
      {response.scope&&<ScopeContrast scope={response.scope}/>}
      <div className="ci-missing"><span className="ci-rail-label">What we’d still need to test</span><p>{response.missing}</p></div>
      <details className="ci-why"><summary>Why this matters</summary><p>{response.bridge}</p><p>{response.boundary}</p></details>
      <div className="ci-reason"><label htmlFor={`${id}-reason`}>Your reason, disagreement, or evidence request <span>(optional)</span></label><textarea id={`${id}-reason`} maxLength={600} rows={2} value={reading.note} onChange={event=>onChange({...reading,note:event.target.value})} placeholder="I find this persuasive because… / I would need to see…"/><p>Choosing a reading earns no points. Your conclusion and your right to disagree stay yours.</p></div>
    </div>}
  </section>;
}

function ScopeContrast({scope}:{scope:NonNullable<CourtExhibitResponse['scope']>}) {
  return <div className={`ci-scope ${scope.kind==='gap'?'has-gap':''}`} aria-label="Compare the source claim with the broader claim">
    <div><span>Inside this source</span><strong>{scope.inside}</strong></div>
    <span className="ci-scope-join" aria-hidden="true">{scope.kind==='gap'?'⋯':'→'}</span>
    <div><span>{scope.kind==='gap'?'Not established here':'Next question'}</span><strong>{scope.outside}</strong><small>{scope.note}</small></div>
  </div>;
}
