import {useId,useState} from 'react';
import type {ResearchStudy} from './research/types.ts';
import {JULY_INCIDENT_CONTEXT,type JulyPassage} from './july-incident-context.ts';
import './incident-overview.css';

/** Optional context for two canonical accounts; no new records or risk scores. */
export function IncidentOverview({study}:{study:ResearchStudy}){
  const context=JULY_INCIDENT_CONTEXT[study.id];
  const [view,setView]=useState<'timeline'|'accounts'|'response'>('timeline');
  const [step,setStep]=useState(0),[account,setAccount]=useState(0);
  const uid=`july-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  if(!context)return null;
  const current=view==='timeline'?context.timeline[Math.min(step,context.timeline.length-1)]:view==='accounts'?context.accounts[Math.min(account,context.accounts.length-1)]:context.response;
  return <details className="io-overview">
    <summary><span>Compare the accounts and timeline</span><small>Two July break-ins. Different paths and evidence.</small><i aria-hidden="true">+</i></summary>
    <div className="io-body">
      <p className="io-scope">{context.scope}</p>
      <div className="io-views" role="group" aria-label="Choose a part of the incident account">{(['timeline','accounts','response'] as const).map(id=><button key={id} aria-pressed={view===id} aria-controls={`${uid}-reading`} onClick={()=>setView(id)}>{{timeline:'Timeline',accounts:'Compare accounts',response:'What changed'}[id]}</button>)}</div>
      {view==='timeline'&&<div className="io-steps" role="group" aria-label="Choose a dated event">{context.timeline.map((item,i)=><button key={item.date} aria-pressed={step===i} aria-controls={`${uid}-reading`} onClick={()=>setStep(i)}><span>{item.date}</span>{item.title}</button>)}</div>}
      {view==='accounts'&&<div className="io-accounts" role="group" aria-label="Choose whose account to inspect">{context.accounts.map((item,i)=><button key={item.title} aria-pressed={account===i} aria-controls={`${uid}-reading`} onClick={()=>setAccount(i)}>{item.title}</button>)}</div>}
      <section className="io-reading" id={`${uid}-reading`} aria-live="polite" aria-atomic="true"><h2>{current.title}</h2><p>{current.text}</p><p className="io-limit"><strong>Keep this distinction</strong>{current.limit}</p><Passages sources={current.sources}/></section>
      <a className="io-other" href={`#/research/${context.otherId}`}>Read the other case: {context.otherLabel} <span aria-hidden="true">→</span></a>
      <p className="io-note">Plain-language summaries of the linked accounts · checked 22 October 2026</p>
    </div>
  </details>;
}
function Passages({sources}:{sources:JulyPassage[]}){
  return <ul className="io-passages" aria-label="Sources for this explanation">{sources.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noreferrer" aria-label={`${source.label}: ${source.location} (opens in a new tab)`}>{source.label} <span aria-hidden="true">↗</span></a><small>{source.location}</small></li>)}</ul>;
}
