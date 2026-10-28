import {lazy,Suspense,useEffect,useState} from 'react';
import {LearningCheckpoint} from './LearningCheckpoint.tsx';
import {RESEARCH_CHALLENGES} from './learning-model.ts';
import {hasIncidentBoundaryLab} from './incident-boundary-challenges.ts';
import type {ResearchStudy} from './research/types.ts';
import './incident-boundary-activity.css';
const IncidentBoundaryLab=lazy(()=>import('./IncidentBoundaryLab.tsx').then(module=>({default:module.IncidentBoundaryLab})));
/** Selected studies have authored method puzzles; no generic proof/no-proof fallback. */
export function ResearchChallenge({study,questionId}:{study:ResearchStudy;questionId?:string}){
  const challenge=RESEARCH_CHALLENGES.find(item=>item.sourceIds?.includes(study.id));
  const [open,setOpen]=useState(!!challenge && challenge.id===questionId);
  useEffect(()=>setOpen(!!challenge && challenge.id===questionId),[study.id,questionId,challenge?.id]);
  if(!challenge)return null;
  const exactQuestion=questionId===challenge.id;
  const lab=<Suspense fallback={<p role="status">Opening the access puzzle…</p>}><IncidentBoundaryLab key={study.id} incidentId={study.id}/></Suspense>;
  const transfer=<div className="ob-incident-transfer"><p className="ob-small ob-muted">A new example to test your understanding. Exploring the lab adds no XP; answering this question records practice on this device.</p><LearningCheckpoint key={challenge.id} {...challenge}/></div>;
  if(hasIncidentBoundaryLab(study.id))return <details className="ob-incident-activity" open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary><span><small>Try the principle · simplified access puzzle</small><strong>Keep the task. Close the dangerous route.</strong><em>Change what the assistant is allowed to do, then test both outcomes.</em></span><b aria-hidden="true">+</b></summary>
    {open&&<div className="ob-incident-activity-body">{exactQuestion?<>{transfer}<details className="ob-incident-reopen-lab"><summary>Optional: reopen the access puzzle</summary>{lab}</details></>:<>{lab}{transfer}</>}</div>}
  </details>;
  return <div className="ob-research-challenge"><p className="ob-small ob-muted">Selected study puzzle · {RESEARCH_CHALLENGES.length} studies come with a made-up prediction or method check to try.</p><LearningCheckpoint {...challenge}/></div>;
}
