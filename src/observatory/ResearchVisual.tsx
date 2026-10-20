import type { ResearchStudy } from './research/types.ts';

/** Only authored, sourced measurements become bars; process/matrix diagrams carry no scale. */
export function ResearchVisual({study,compact=false}:{study:ResearchStudy;compact?:boolean}) {
  const {visual}=study;
  const numeric=visual.kind==='comparison'&&visual.values?.length===visual.labels.length&&visual.values.every(v=>Number.isFinite(v)&&v>=0);
  const maximum=numeric?Math.max(1,...visual.values!):1;
  return <figure className={`ob-research-visual ${compact?'is-compact':''} is-${visual.kind}`}>
    <div className="ob-visual-label">{numeric?'Reported measurements':'Explanatory diagram · no numerical scale'}</div>
    {numeric?<div className="ob-research-bars">{visual.labels.map((label,i)=><div className="ob-research-bar" key={label}><div><span>{label}</span><strong>{visual.values![i]}{visual.unit?` ${visual.unit}`:''}</strong></div><div className="ob-bar-track"><span style={{width:`${visual.values![i]/maximum*100}%`}} /></div></div>)}</div>
      :<div className={`ob-research-flow ${visual.kind==='matrix'?'ob-research-matrix':''}`}>{visual.labels.map((label,i)=><div className="ob-research-step" key={`${i}-${label}`}><span className="ob-step-number">{String(i+1).padStart(2,'0')}</span><span>{label}</span>{i<visual.labels.length-1&&visual.kind!=='matrix'&&<span className="ob-step-arrow" aria-hidden="true">→</span>}</div>)}</div>}
    <figcaption>{visual.caption}</figcaption>
  </figure>;
}
