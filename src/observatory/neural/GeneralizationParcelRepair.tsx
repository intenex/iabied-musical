import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {DeliveryStage} from './GeneralizationParcels.tsx';
import {parcelHeavyScoreLabel,parcelLane,parcelWeightLabel} from './generalization-parcels-model.ts';
import {parcelRepairComparison,type ParcelRepairReceipt} from './generalization-parcel-repair-model.ts';
import {type GeneralizationRun} from './generalization-comparison-model.ts';
import {type Point} from './model.ts';
import './generalization-parcel-repair.css';

type Props={receipt:ParcelRepairReceipt;current:GeneralizationRun;held:Point[];playing:boolean;onInspect:()=>void;onMatch:()=>void;onClose:()=>void};
const pct=(value:number)=>`${(value*100).toFixed(1)}%`;

/** The two models route the same retained parcel; inspecting a result supplies no gradient. */
export function GeneralizationParcelRepair({receipt,current,held,playing,onInspect,onMatch,onClose}:Props){
  const id=useId(),root=useRef<HTMLElement>(null),heading=useRef<HTMLHeadingElement>(null),visible=useRef(true),clock=useRef(0);
  const [box,setBox]=useState(0),[running,setRunning]=useState(false),[progress,setProgress]=useState(0);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const result=useMemo(()=>parcelRepairComparison(receipt,current,held),[receipt,current.network,current.step,current.diverse,current.rates,held]);
  const pairs=[result.before.original,result.before.resized],after=[result.after.original,result.after.resized],selected=pairs[box];
  useEffect(()=>{heading.current?.focus({preventScroll:true});root.current?.scrollIntoView({block:'start',behavior:'instant'});},[receipt]);
  useEffect(()=>{setRunning(false);setProgress(0);clock.current=0;},[box,current.network]);
  useEffect(()=>{if(playing)setRunning(false);},[playing]);
  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>{setReduced(query.matches);setRunning(false);},hide=()=>{if(document.hidden)setRunning(false);};
    const observer=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting;if(!entry.isIntersecting)setRunning(false);},{threshold:.1});
    if(root.current)observer.observe(root.current);
    query.addEventListener('change',change);document.addEventListener('visibilitychange',hide);
    return()=>{observer.disconnect();query.removeEventListener('change',change);document.removeEventListener('visibilitychange',hide);};
  },[]);
  useEffect(()=>{
    if(!running||reduced)return;
    let frame=0;const start=performance.now()-clock.current*1700;
    const tick=(now:number)=>{const value=Math.min(1,(now-start)/1700);clock.current=value;setProgress(value);if(value<1)frame=requestAnimationFrame(tick);else setRunning(false);};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[running,reduced]);
  function send(){onInspect();if(running){setRunning(false);return;}if(reduced){clock.current=1;setProgress(1);return;}if(document.hidden||!visible.current)return;if(clock.current>=1){clock.current=0;setProgress(0);}setRunning(true);}
  const outcome=result.outcome==='cutoff'?'Both boxes weigh 5 kg, where this lesson leaves the correct lane open.':result.outcome==='improved'?`These two parcels improved: ${result.beforeCorrect} of 2 → ${result.afterCorrect} of 2 right.`:result.outcome==='worse'?`These two got worse: ${result.beforeCorrect} of 2 → ${result.afterCorrect} of 2 right.`:result.outcome==='same-count'?`The answers changed, but both runs get ${result.afterCorrect} of 2 right. This pair did not improve.`:'Both lane choices stayed the same. This pair did not improve; the scores can still differ.';
  return <section className="gpr" ref={root} aria-labelledby={`${id}-title`} data-running={running} data-progress={progress} data-point={JSON.stringify(receipt.point)} data-box={box} data-matched={result.matched} data-outcome={result.outcome}>
    <header><span>Same test. New teaching.</span><h3 id={`${id}-title`} ref={heading} tabIndex={-1}>Did varied boxes help?</h3><p>Same <strong>{parcelWeightLabel(selected.weightKg,selected.rule)}</strong>. Correct destination: <strong>{parcelLane(selected.rule)}</strong>.</p></header>
    <div className="gpr-boxes" role="group" aria-label="Choose the retained parcel to send">{pairs.map((parcel,index)=><button key={index} type="button" aria-pressed={box===index} onClick={()=>{onInspect();setBox(index);}}>{index?'Changed box':'Original box'}<strong>{parcel.widthCm.toLocaleString('en-US',{maximumFractionDigits:2})} cm</strong></button>)}</div>
    <div className="gpr-models">{[{title:'Earlier',teaching:'Biased boxes',read:pairs[box],held:result.earlier.held},{title:'Now',teaching:'Varied boxes',read:after[box],held:result.current.held}].map((model,index)=><article key={index} data-model={index} data-score={model.read.score} data-decision={model.read.decision}><h4>{model.title}<span>{model.teaching}</span></h4><DeliveryStage width={model.read.widthCm} weight={model.read.weightKg} rule={model.read.rule} decision={model.read.decision} progress={progress} mini/><strong>{parcelLane(model.read.decision)}</strong><small>{parcelHeavyScoreLabel(model.read.score)} heavy score</small><span><b>{pct(model.held.accuracy)}</b> correct on all {held.length} new parcels</span></article>)}</div>
    <div className="gpr-action"><button type="button" onClick={send}>{running?'Ⅱ Pause parcels':reduced?'Show both destinations':progress>0&&progress<1?'Resume parcels':progress===1?'Send again':'Send through both models'} <span aria-hidden="true">→</span></button></div>
    <div className="gpr-result" role="status" aria-live={running||playing?'off':'polite'} aria-atomic="true"><p>{outcome}</p><p>{result.matched?'Same network and training steps. Only teaching box sizes changed.':'The networks or training steps differ. This is not yet a fair test of the teaching boxes.'}</p>{!result.matched&&result.sameShape&&<button type="button" onClick={()=>{setRunning(false);onMatch();}}>Match the earlier {receipt.earlier.step} updates</button>}</div>
    <details><summary>Both boxes &amp; the test’s limits</summary><table><caption>Same retained inputs in both models</caption><thead><tr><th>Box width</th><th>Earlier lane</th><th>Current lane</th></tr></thead><tbody>{pairs.map((parcel,index)=><tr key={index}><th>{parcel.widthCm.toLocaleString('en-US',{maximumFractionDigits:2})} cm</th><td>{parcelLane(parcel.decision)}</td><td>{parcelLane(after[index].decision)}</td></tr>)}</tbody></table><p>The earlier model is frozen at {receipt.earlier.step} updates; the current model has {current.step}. This replay uses the same starting seed, network size, activation bends and each earlier learning rate, with varied teaching widths. The {held.length} new parcels never teach either model. One pair and one finite sample cannot establish behavior elsewhere. {result.before.sameBox?'Both retained widths are 30 cm, so these are the same parcel twice.':''} Scores are uncalibrated outputs.</p></details>
    <button className="gpr-return" type="button" onClick={()=>{setRunning(false);onClose();}}>← Back to the parcel sorter</button>
  </section>;
}
