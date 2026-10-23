import {useEffect,useId,useRef,type ReactNode} from 'react';
import {forward,type Point} from './model.ts';
import {changedExamples,exampleLoss,type TrainingCheckpoint} from './training-replay-model.ts';

export function TrainingReplay({checkpoints,index,onIndex,onOpen,open,onToggle,children,scrollOnOpen=true}:{checkpoints:TrainingCheckpoint[];index:number;onIndex:(index:number)=>void;onOpen:()=>void;open:boolean;onToggle:(open:boolean)=>void;children?:ReactNode;scrollOnOpen?:boolean}) {
  const id=useId(),panel=useRef<HTMLDetailsElement>(null),first=checkpoints[0],last=checkpoints.at(-1)!,chosen=checkpoints[index]??last;
  useEffect(()=>{if(!open||!scrollOnOpen)return;const frame=requestAnimationFrame(()=>panel.current?.scrollIntoView({block:'start',behavior:'instant'}));return()=>cancelAnimationFrame(frame);},[open,scrollOnOpen]);
  return <details className="nt-replay" ref={panel} open={open} onToggle={event=>{const value=event.currentTarget.open;if(value!==open){if(value)onOpen();onToggle(value);}}}>
    <summary>Rewind this run <span>{first.step} → {last.step} updates</span></summary>
    <div className="nt-replay-body">
      <div className="nt-replay-timeline"><label htmlFor={`${id}-time`}>View after <strong>{chosen.step} updates</strong></label><input id={`${id}-time`} aria-label="Replay training checkpoint" aria-valuetext={`${chosen.step} updates`} type="range" min="0" max={checkpoints.length-1} step="1" value={index} onChange={event=>onIndex(Number(event.target.value))}/><div><button onClick={()=>onIndex(0)} aria-pressed={index===0}>Starting weights</button><button onClick={()=>onIndex(checkpoints.length-1)} aria-pressed={index===checkpoints.length-1}>Latest weights</button></div></div>
      {children}
    </div>
  </details>;
}

export function ReplayExample({checkpoints,index,data,point,onPoint}:{checkpoints:TrainingCheckpoint[];index:number;data:Point[];point:[number,number];onPoint:(p:[number,number])=>void}) {
  const first=checkpoints[0],chosen=checkpoints[index]??checkpoints.at(-1)!,matches=data.find(p=>p.x===point[0]&&p.y===point[1]);
  const changed=changedExamples(first.network,checkpoints.at(-1)!.network,data),selected=changed.findIndex(p=>p.point.x===point[0]&&p.point.y===point[1]),next=changed[(selected+1)%changed.length];
  const p=matches??next.point,before=forward(first.network,p.x,p.y).p,now=forward(chosen.network,p.x,p.y).p,startLoss=exampleLoss(first.network,p),currentLoss=exampleLoss(chosen.network,p);
  return <div className="nt-replay-example" data-example={data.indexOf(p)} data-before={before} data-now={now} data-loss={currentLoss}>
    {matches?<><div className="nt-replay-example-heading"><strong>Dot’s answer: {p.label?'teal':'orange'}</strong><button onClick={()=>onPoint([next.point.x,next.point.y])} aria-label="Try another changed dot">Next dot ↻</button></div><div className="nt-replay-score-rows">{[{title:'Start',score:before},{title:'Now',score:now}].map(row=><div key={row.title}><span>{row.title}</span><i aria-hidden="true"><b style={{width:`${row.score*100}%`}}/></i><output>{Math.round(row.score*100)}% teal</output></div>)}</div><p>Dot error <strong>{startLoss.toFixed(3)} → {currentLoss.toFixed(3)}</strong><span>{Math.abs(currentLoss-startLoss)<1e-10?'Same as the start.':currentLoss<startLoss?'Closer to its answer.':'Further from its answer.'}</span></p></>:<><button onClick={()=>onPoint([next.point.x,next.point.y])}>Follow a changed dot <span aria-hidden="true">⊕</span></button><p>Keep its answer fixed. Rewind its prediction.</p></>}

  </div>;
}
