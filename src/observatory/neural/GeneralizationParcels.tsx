import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {metrics,type Network,type Point} from './model.ts';
import {parcelDeliveryRoute,parcelHeavyScoreLabel,parcelLane,parcelMeasurements,parcelReadout,parcelSampleIndex,parcelWeightLabel} from './generalization-parcels-model.ts';
import {type TrainingBatch} from './training-parts-model.ts';
import {parcelLearningComparison} from './parcel-learning-model.ts';
import {ParcelMechanismTrace} from './ParcelMechanismTrace.tsx';
import './generalization-parcels.css';

export type GeneralizationParcelsProps={network:Network;batch?:TrainingBatch;train:Point[];held:Point[];point:[number,number];onPoint:(point:[number,number])=>void;step:number;playing:boolean;diverse:boolean;showTest:boolean;onReveal:()=>void;onTrainingSet:()=>void;onInspect:()=>void;onTrainBatch:()=>void;onRepair:()=>void};
const number=(value:number)=>value.toLocaleString('en-US',{maximumFractionDigits:2});
const percent=(value:number)=>`${(value*100).toFixed(1)}%`;
const DURATION=1700;

/** Box width is drawn from the supplied width reading, never inferred from pixels. */
function ParcelBox({width,x,bottom}:{width:number;x:number;bottom:number}){
  const pixels=width*2,left=x-pixels/2,top=bottom-44;
  return <g className="gparcel-box"><path d={`M${left} ${top}L${left+9} ${top-8}H${left+pixels+9}L${left+pixels} ${top}Z`} fill="#cfad74"/><rect x={left} y={top} width={pixels} height="44" fill="#b8925d"/><path d={`M${left+pixels} ${top}L${left+pixels+9} ${top-8}V${bottom-8}L${left+pixels} ${bottom}Z`} fill="#8b6e49"/><path d={`M${x-5} ${top}L${x+4} ${top-8}H${x+14}L${x+5} ${top}V${bottom}H${x-5}Z`} fill="#eee0b6"/><path d={`M${left+4} ${top+5}V${bottom-5}M${left+4} ${bottom-4}H${left+pixels-5}`} stroke="#ead2a4" fill="none" opacity=".65"/></g>;
}

export function DeliveryStage({width,weight,rule,decision,progress,mini=false}:{width:number;weight:number;rule:number|null;decision:number;progress:number;mini?:boolean}){
  const {x,bottom}=parcelDeliveryRoute(decision,progress);
  return <div className="gparcel-stage" data-mini={mini} data-delivery={progress} data-decision={decision} data-width-cm={width} data-weight-kg={weight}>
    <svg viewBox="0 0 320 222" aria-hidden="true">
      {[0,1].map(lane=><path key={lane} className="gparcel-route" d={parcelDeliveryRoute(lane,progress).path} data-active={decision===lane}/>)}
      <ellipse cx="160" cy="94" rx="69" ry="9" fill="#071a20" opacity=".7"/>
      <path d="M98 86H222L232 100H88Z" fill="#a1b4ad"/><path d="M111 100H209L216 135H104Z" fill="#334e51" stroke="#819d94"/>
      <rect x="123" y="108" width="74" height="21" rx="3" fill="#0c2226"/>
      <text x="160" y="123" textAnchor="middle" className="gparcel-scale-reading">{mini?'SCALE':parcelWeightLabel(weight,rule)}</text>
      {[0,1].map(lane=><g key={lane} className="gparcel-belt" data-selected={decision===lane} data-arrived={progress===1&&decision===lane}><rect x={lane?205:39} y="188" width="76" height="22" rx="9"/>{[0,1,2,3,4].map(roller=><circle key={roller} cx={(lane?214:48)+roller*14} cy="199" r="4"/>)}</g>)}
      <ParcelBox width={width} x={x} bottom={bottom}/>
    </svg>
    <div className="gparcel-lanes"><span data-selected={decision===0}>Light lane<small>Under 5 kg</small></span><span data-selected={decision===1}>Heavy lane<small>Over 5 kg</small></span></div>
  </div>;
}

export function GeneralizationParcels({network,batch,train,held,point,onPoint,step,playing,diverse,showTest,onReveal,onTrainingSet,onInspect,onTrainBatch,onRepair}:GeneralizationParcelsProps){
  const id=useId(),root=useRef<HTMLElement>(null),deliveryViewRef=useRef<HTMLDivElement>(null),resultRef=useRef<HTMLDivElement>(null),learningResultRef=useRef<HTMLParagraphElement>(null),progressRef=useRef(0),visibleRef=useRef(true),pendingDelivery=useRef(false);
  const [mechanismOpen,setMechanismOpen]=useState(false);
  const [learningOpen,setLearningOpen]=useState(true),[learningReplayed,setLearningReplayed]=useState(false);
  const [resizing,setResizing]=useState(false),[running,setRunning]=useState(false),[progress,setProgress]=useState(0);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const data=showTest?held:train,index=parcelSampleIndex(data,point),read=parcelReadout(network,point),correct=read.original.rule;
  const learning=useMemo(()=>batch?parcelLearningComparison(batch,network,point,train):null,[batch,network,point[0],point[1],train]);
  const comparing=Boolean(learning&&learningOpen&&!showTest&&!resizing);
  const training=metrics(network,train),unseen=metrics(network,held),changedDecision=read.original.decision!==read.resized.decision;
  function focusResult(){requestAnimationFrame(()=>{const result=comparing?learningResultRef.current:resultRef.current;if(!result)return;result.focus({preventScroll:true});const bounds=result.getBoundingClientRect();if(bounds.top<12||bounds.bottom>innerHeight-12)result.scrollIntoView({block:'nearest',behavior:'instant'});});}
  function showDelivery(){requestAnimationFrame(()=>{const region=deliveryViewRef.current;if(!region)return;const bounds=region.getBoundingClientRect();if(bounds.top<12||bounds.bottom>innerHeight-12)region.scrollIntoView({block:'nearest',behavior:'instant'});});}
  function beginDelivery(){
    onInspect();
    if(running){setRunning(false);return;}
    if(reduced){progressRef.current=1;setProgress(1);focusResult();return;}
    if(document.hidden||!visibleRef.current)return;
    if(progressRef.current>=1){progressRef.current=0;setProgress(0);}
    setRunning(true);showDelivery();
  }
  useEffect(()=>{setLearningOpen(true);},[batch]);
  useEffect(()=>{if(!resizing)setMechanismOpen(false);},[resizing]);
  useEffect(()=>{
    setRunning(false);setLearningReplayed(false);progressRef.current=0;setProgress(0);
    if(pendingDelivery.current){pendingDelivery.current=false;if(reduced){progressRef.current=1;setProgress(1);focusResult();}else if(!document.hidden&&visibleRef.current){setRunning(true);showDelivery();}}
  },[network,batch,point[0],point[1],showTest,comparing,resizing]);
  useEffect(()=>{if(playing)setRunning(false);},[playing]);
  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>{setReduced(query.matches);setRunning(false);},hidden=()=>{if(document.hidden)setRunning(false);};
    const observer=new IntersectionObserver(([entry])=>{visibleRef.current=entry.isIntersecting;if(!entry.isIntersecting)setRunning(false);},{threshold:.1});
    if(root.current)observer.observe(root.current);query.addEventListener('change',change);document.addEventListener('visibilitychange',hidden);
    return()=>{observer.disconnect();query.removeEventListener('change',change);document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{
    if(!running)return;
    let frame=0;const start=performance.now()-progressRef.current*DURATION;
    const tick=(now:number)=>{const next=Math.min(1,(now-start)/DURATION);progressRef.current=next;setProgress(next);if(next<1)frame=requestAnimationFrame(tick);else{setRunning(false);focusResult();}};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[running]);
  function choose(next:number){const sample=data[next];if(!sample)return;onInspect();onPoint([sample.x,sample.y]);}
  function reveal(){onInspect();setResizing(false);pendingDelivery.current=true;if(held[0])onPoint([held[0].x,held[0].y]);onReveal();}
  function togglePair(){onInspect();setRunning(false);setResizing(value=>!value);progressRef.current=0;setProgress(0);}
  function primary(){if(step===0){onInspect();onTrainBatch();}else if(!showTest)reveal();else beginDelivery();}
  const primaryLabel=step===0?'Train on 64 parcels':!showTest?'Try 96 new parcels →':running?'Ⅱ Pause delivery':reduced?'Show the destination':progress>0&&progress<1?'Resume delivery':resizing?'Send both parcels →':'Send this parcel →';
  const replayLabel=running?'Ⅱ Pause both deliveries':reduced?'Show both destinations':learningReplayed&&progress>0&&progress<1?'Resume both deliveries':'Replay both deliveries';
  const modelResult=correct===null?'The lesson leaves the exact cutoff unassigned.':correct===read.original.decision?'This parcel reaches the correct lane.':'This parcel goes to the wrong lane.';
  return <section className="gparcel" ref={root} aria-labelledby={`${id}-title`} data-step={step} data-split={showTest?'held-out':'training'} data-example={index} data-network={JSON.stringify(network)} data-x={point[0]} data-y={point[1]} data-score={read.original.score} data-rule={correct??'boundary'} data-resizing={resizing} data-running={running} data-delivery={progress}>
    <header className="gparcel-heading"><span>01 Teach · 02 Test · 03 Change one clue</span><h3 id={`${id}-title`} tabIndex={-1}>Same weight. Which lane?</h3><p>Over 5 kg goes to Heavy. Under 5 kg goes to Light. Box size should not decide.</p></header>
    <div className="gparcel-example"><label htmlFor={`${id}-sample`}>{showTest?'New parcels · kept out of training':'Parcels used for training'}<select id={`${id}-sample`} aria-label="Choose a parcel" value={index} onChange={event=>choose(Number(event.target.value))}><option value="-1" disabled>Your parcel · shared with the model inspector</option>{data.map((sample,i)=><option key={i} value={i}>{i+1}. {parcelWeightLabel(parcelMeasurements([sample.x,sample.y]).weightKg)} · {number(parcelMeasurements([sample.x,sample.y]).widthCm)} cm wide</option>)}</select></label><span>{index<0?'Your parcel':`Parcel ${index+1} of ${data.length}`}</span></div>
    <div className="gparcel-delivery-region" ref={deliveryViewRef}>
    <div className="gparcel-action"><button type="button" className="nw-primary" onClick={primary}>{primaryLabel}</button>{step>0&&<button type="button" className="gparcel-pair-toggle" aria-pressed={resizing} onClick={togglePair}>{resizing?'Back to one parcel':'Keep the weight. Change the box.'}</button>}<p>{step===0?'All 64 given answers adjust this same machine · 100 updates':showTest?'Testing and changing a box supply zero training updates.':'Next: test parcels the machine has never learned from.'}</p></div>
    {comparing&&learning?<div className="gparcel-learning" aria-live={playing||running?'off':'polite'} aria-atomic="true" data-from={learning.from} data-to={learning.to} data-x={learning.input[0]} data-y={learning.input[1]} data-before-score={learning.old.score} data-after-score={learning.next.score} data-before-lane={learning.old.decision} data-after-lane={learning.next.decision} data-changed={learning.changed} data-outcome={learning.outcome}>
      <div className="gparcel-learning-head"><div><span>WHAT TRAINING CHANGED</span><h4>Same parcel. Changed weights.</h4></div><span>{learning.from} → {learning.to}<small>actual updates</small></span></div>
      <p className="gparcel-fixed-input">Both views receive <strong>{parcelWeightLabel(learning.old.weightKg,learning.old.rule)}</strong> · <strong>{number(learning.old.widthCm)} cm wide</strong>. Correct lane: <strong>{parcelLane(learning.old.rule)}</strong>.</p>
      <div className="gparcel-learning-cards">{[learning.old,learning.next].map((parcel,i)=><article key={i} data-correct={parcel.rule===null?'boundary':parcel.rule===parcel.decision}><header><span>{i?'AFTER':'BEFORE'}</span><small>Update {i?learning.to:learning.from}</small></header><DeliveryStage width={parcel.widthCm} weight={parcel.weightKg} rule={parcel.rule} decision={parcel.decision} progress={learningReplayed?progress:1} mini/><strong>{parcelLane(parcel.decision)}</strong><div className="gparcel-score-track" aria-hidden="true"><i style={{width:`${parcel.score*100}%`}}/><span/></div><div className="gparcel-score-axis" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div><small>{parcelHeavyScoreLabel(parcel.score)} heavy-lane score</small></article>)}</div>
      <div className="gparcel-replay-action"><button type="button" aria-pressed={running} onClick={()=>{setLearningReplayed(true);beginDelivery();}}>{replayLabel}</button><span>Saved weights · zero new updates</span></div>
      <p className="gparcel-learning-verdict" ref={learningResultRef} tabIndex={-1}>{learning.changed} adjustable numbers changed. {learning.outcome==='closer'?'This score moved closer to the correct answer.':learning.outcome==='further'?'This score moved further from the correct answer.':learning.outcome==='same'?'This parcel’s score is unchanged.':'This parcel is at the unassigned cutoff.'} {learning.old.decision===learning.next.decision?'The chosen lane stayed the same.':'The chosen lane changed.'}</p>
      <p className="gparcel-learning-method">All 64 teaching parcels supplied each update. This is the same supplied input through two saved weight states. Replaying delivers the parcel without training. The model reads numbers, not these drawings. Scores are not measured confidence.</p>
      <button type="button" className="gparcel-learning-toggle" onClick={()=>{onInspect();setLearningOpen(false);}}>Show the current sorter →</button>
    </div>:resizing?<div className="gparcel-pair"><p className="gparcel-pair-title">Same <strong>{parcelWeightLabel(read.original.weightKg,read.original.rule)}</strong>. A different box. <small>Weights fixed · zero training updates</small></p><div className="gparcel-pair-cards">{[read.original,read.resized].map((parcel,i)=><article key={i} data-pair={i} data-score={parcel.score} data-width={parcel.widthCm}><h4>{i?'Changed box':'Original box'}</h4><span>{number(parcel.widthCm)} cm wide</span><DeliveryStage width={parcel.widthCm} weight={parcel.weightKg} rule={parcel.rule} decision={parcel.decision} progress={progress} mini/><strong>{parcelLane(parcel.decision)}</strong><small>{parcelHeavyScoreLabel(parcel.score)} heavy-lane score</small></article>)}</div></div>:<div className="gparcel-single"><div className="gparcel-readings"><span>Weight<strong>{parcelWeightLabel(read.original.weightKg,read.original.rule)}</strong></span><span>Box width<strong>{number(read.original.widthCm)} cm</strong></span></div><DeliveryStage width={read.original.widthCm} weight={read.original.weightKg} rule={read.original.rule} decision={read.original.decision} progress={progress}/></div>}
    <div className="gparcel-result" hidden={comparing} ref={resultRef} tabIndex={-1} role="status" aria-live={playing||running?'off':'polite'} aria-atomic="true" data-decision={read.original.decision} data-correct={correct===null?'boundary':correct===read.original.decision}>
      <div><span>Correct destination</span><strong>{parcelLane(correct)}</strong></div><div><span>{resizing?'Original model answer':'Model sends it to'}</span><strong>{parcelLane(read.original.decision)}</strong><small>{parcelHeavyScoreLabel(read.original.score)} heavy-lane score</small></div>
      <p>{resizing?read.sameBox?'The width is already 30 cm. Mirroring it makes the same box; choose another parcel.':correct===null?'Both parcels are at the cutoff. Their model answers are still calculated.':`Both parcels belong in the ${parcelLane(correct)}. ${changedDecision?'Changing only the box size changes the model’s decision here.':'The model keeps the same decision here; its scores can still change.'}`:modelResult}</p>
    </div>
    {resizing&&step>0&&<details className="gparcel-mechanism-disclosure" onToggle={event=>{if(event.target!==event.currentTarget)return;const open=event.currentTarget.open;setMechanismOpen(open);if(open){setRunning(false);onInspect();}}}><summary>Open this sorter: how did the box move its answer?<span>Same learned weights · optional +</span></summary>{mechanismOpen&&<ParcelMechanismTrace key={JSON.stringify([network,point])} network={network} point={point} step={step} playing={playing||running} onInspect={()=>{setRunning(false);onInspect();}}/>}</details>}
    {learning&&!comparing&&!resizing&&!showTest&&<button type="button" className="gparcel-learning-toggle" onClick={()=>{onInspect();setLearningOpen(true);}}>Compare this parcel before / after the last batch</button>}
    {resizing&&step>0&&!diverse&&<div className="gparcel-repair-invitation"><p>Would different teaching boxes help? Keep these exact two parcels and the same training steps.</p><button type="button" onClick={()=>{onInspect();onRepair();}}>Teach with varied boxes. Test these again <span aria-hidden="true">→</span></button></div>}
    </div>
    <div className="gparcel-measured" aria-live={playing?'off':'polite'}><span>Training parcels <strong>{percent(training.accuracy)} correct</strong></span>{showTest?<span>New parcels <strong>{percent(unseen.accuracy)} correct</strong></span>:<span>{step===0?'Weights have not learned yet.':`${step} actual training updates`}</span>}</div>
    <p className="gparcel-teaching">{showTest?'These 96 new parcels never change the weights. Scores count all of them, including the ones not shown.':diverse?'Training includes different box sizes at the same weights. Size no longer reliably supplies the answer.':'In these training parcels, every heavy parcel has a wide box and every light parcel has a narrow box. Both clues fit.'} {showTest&&<button type="button" onClick={()=>{onInspect();setResizing(false);if(train[0])onPoint([train[0].x,train[0].y]);onTrainingSet();}}>Show training parcels</button>}</p>
    <details className="gparcel-scope" onToggle={event=>{if(event.currentTarget.open)onInspect();}}><summary>What goes into this sorter?</summary><p>This classroom model receives two supplied numbers: weight and box width. The drawings illustrate those readings; it does not inspect parcel images. Its weights learn locally from the 64 training parcels. A heavy-lane score of 50% or above selects Heavy; lower selects Light. A score is not measured confidence.</p><p>Only the units changed: weight = 5 + 4x kg; width = 30 + 20y cm. The original inputs, weights and gradients are unchanged. Tiny arithmetic residues within 10⁻¹² of x = 0 count as the cutoff and display as 5 kg. The two-box test reuses the same weights and mirrors only the width reading around 30 cm. New parcels vary width independently of the label; a finite sample can still have chance correlations.</p></details>
  </section>;
}
