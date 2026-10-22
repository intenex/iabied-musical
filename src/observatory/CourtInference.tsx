import {useId,useRef,useState} from 'react';
import {FIRST_COURT_EVIDENCE,FIRST_COURT_CHOICES,firstCourtResponse,type CourtReading} from './court-inference-model.ts';
import {CourtNavigation} from './CourtNavigation.tsx';
import {CourtBackdoor} from './CourtBackdoor.tsx';
import './court-inference.css';

export function CourtInference({reading,onChange}:{reading:CourtReading;onChange:(next:CourtReading)=>void}) {
  const id=useId();
  const [choosing,setChoosing]=useState(!reading.choice);
  const resultTitle=useRef<HTMLHeadingElement>(null);
  const choiceList=useRef<HTMLFieldSetElement>(null);
  const evidence=FIRST_COURT_EVIDENCE.find(item=>item.id===reading.source)??FIRST_COURT_EVIDENCE[0];
  const response=reading.choice&&!choosing?firstCourtResponse(reading.choice,evidence.id):undefined;
  function choose(choice:CourtReading['choice']) {onChange({...reading,choice});setChoosing(false);requestAnimationFrame(()=>{resultTitle.current?.scrollIntoView({block:'start',behavior:'instant'});resultTitle.current?.focus({preventScroll:true});});}
  function tryAnother() {setChoosing(true);requestAnimationFrame(()=>{choiceList.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus();});}
  return <section className="ci-lab" aria-label="Examine what Exhibit 01 supports">
    <div className="ci-heading"><span className="ci-step">1</span><div><p className="ob-kicker">Put an inference on trial</p><h3>What does this evidence establish?</h3></div></div>
    <fieldset className="ci-sources"><legend>Two different setups — examine one at a time</legend>{FIRST_COURT_EVIDENCE.map(item=><button key={item.id} onClick={()=>onChange({...reading,source:item.id})} aria-pressed={evidence.id===item.id}><span>{item.kind==='navigation'?'A':'B'}</span>{item.label}</button>)}</fieldset>
    <div className="ci-setup"><span>{evidence.title}</span><p>{evidence.setup}</p></div>
    {(choosing||!reading.choice)?<fieldset className="ci-choices" ref={choiceList}><legend>Choose a reading to inspect. You can change it.</legend>{FIRST_COURT_CHOICES.map((choice,index)=><button key={choice.id} aria-pressed={reading.choice===choice.id} aria-controls={`${id}-response`} onClick={()=>choose(choice.id)}><span aria-hidden="true">{index===3?'?':String.fromCharCode(65+index)}</span>{choice.label}<span className="ci-choice-mark" aria-hidden="true">{reading.choice===choice.id?'−':'+'}</span></button>)}</fieldset>:<div className="ci-chosen"><p><span>Reading examined</span>{FIRST_COURT_CHOICES.find(choice=>choice.id===reading.choice)?.label}</p><button onClick={tryAnother}>Try another reading <span aria-hidden="true">↶</span></button></div>}
    <p className="ob-reflection-sr" role="status">{response?`${response.title} The observed result, supported inference, and missing comparison are now shown below.`:''}</p>
    {response&&<div className={`ci-response ci-reading-${reading.choice}`} id={`${id}-response`}>
      <div className="ci-response-title"><span aria-hidden="true">↳</span><h4 ref={resultTitle} tabIndex={-1}>{response.title}</h4></div>
      <section className="ci-observed" aria-label="Observed result"><div className="ci-rail-label"><span>Observed result</span><span>{evidence.kind==='navigation'?'Changed guide':'Installed backdoor'}</span></div>
        {evidence.kind==='navigation'?<CourtNavigation/>:<CourtBackdoor/>}
        <p>{evidence.observed}</p>
        <p className="ci-source-line"><q>{evidence.quote}</q><a href={evidence.url} target="_blank" rel="noreferrer">{evidence.location} <span aria-hidden="true">↗</span><span className="ob-reflection-sr"> (opens original paper in a new tab)</span></a></p>
      </section>
      <div className="ci-inference"><span className="ci-rail-label">Supported inference</span><p>{response.supported}</p></div>
      <ScopeContrast choice={reading.choice} sleeper={evidence.kind==='backdoor'}/>
      <div className="ci-missing"><span className="ci-rail-label">Missing comparison</span><p>{response.missing}</p></div>
      <details className="ci-why"><summary>Why this distinction matters</summary><p>{response.bridge}</p><p>{response.boundary}</p></details>
      <div className="ci-reason"><label htmlFor={`${id}-reason`}>Your reason, disagreement, or evidence request <span>(optional)</span></label><textarea id={`${id}-reason`} maxLength={600} rows={2} value={reading.note} onChange={event=>onChange({...reading,note:event.target.value})} placeholder="I find this persuasive because… / I would need to see…"/><p>Choosing a reading earns no points. Your conclusion and your right to disagree stay yours.</p></div>
    </div>}
  </section>;
}

function ScopeContrast({choice,sleeper}:{choice:CourtReading['choice'];sleeper:boolean}) {
  const rate=choice==='rate',all=choice==='all';
  return <div className={`ci-scope ${rate||all?'has-gap':''}`} aria-label="Compare the tested claim with the broader claim">
    <div><span>Inside this test</span><strong>{sleeper?'Planted rule + tested retraining':'Changed guide + retained skill'}</strong><small>{sleeper?'A removal test':'A demonstrated failure path'}</small></div>
    <span className="ci-scope-join" aria-hidden="true">{rate||all?'⋯':'→'}</span>
    <div><span>{rate||all?'Not measured here':'Next question'}</span><strong>{rate?'Future catastrophe frequency':all?'Every possible safeguard':sleeper?'Unplanted rules + other defenses':'New training + safeguards'}</strong><small>{rate?'Needs a relevant sample':all?'Needs new defense comparisons':'Needs a further test'}</small></div>
  </div>;
}
