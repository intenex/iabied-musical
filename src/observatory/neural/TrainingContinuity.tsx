import {useEffect,useId,useMemo,useState} from 'react';
import {color,fmt,percent} from './instruments.tsx';
import {forward,metrics,type Network,type Point} from './model.ts';
import {TrainingReplay,ReplayExample} from './TrainingReplay.tsx';
import {type TrainingCheckpoint} from './training-replay-model.ts';
import {PieceMap} from './TrainingParts.tsx';
import {trainingParts,trainingPartScale,type TrainingBatch} from './training-parts-model.ts';

const signed=(n:number)=>`${n>=0?'+':'−'}${fmt(Math.abs(n))}`;

/** Both fields use the current model and identical input coordinates. */
function PredictionMap({network,data,point,onPoint}:{network:Network;data:Point[];point:[number,number];onPoint:(p:[number,number])=>void}) {
  const id=useId();
  const cells=useMemo(()=>Array.from({length:26*26},(_,i)=>{
    const x=i%26,y=Math.floor(i/26),p=forward(network,(x+.5)/13-1,1-(y+.5)/13).p;
    return <rect key={i} data-value={p} x={x*100/26} y={y*100/26} width={100/26+.15} height={100/26+.15} fill={color(p)}/>;
  }),[network]);
  return <svg className="nt-focus-prediction" viewBox="0 0 100 100" role="group" tabIndex={0} aria-labelledby={`${id}-title ${id}-desc`} onKeyDown={event=>{
    const directions:Record<string,[number,number]>={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]},d=directions[event.key];
    if(d){event.preventDefault();onPoint([Math.max(-1,Math.min(1,point[0]+d[0])),Math.max(-1,Math.min(1,point[1]+d[1]))]);}
  }} onPointerDown={event=>{
    const r=event.currentTarget.getBoundingClientRect();
    onPoint([Math.max(-1,Math.min(1,(event.clientX-r.left)/r.width*2-1)),Math.max(-1,Math.min(1,1-(event.clientY-r.top)/r.height*2))]);
  }}>
    <title id={`${id}-title`}>Combined prediction map</title><desc id={`${id}-desc`}>Tap or use arrow keys to move the shared crosshair on both maps. Left to right is input x, bottom to top is input y, each from minus one to plus one. Dots are given answers; the background is the model's teal score.</desc>
    {cells}<path d="M0 50H100M50 0V100" stroke="#10222c" opacity=".25"/>
    {data.map((p,i)=><g key={i}><circle cx={(p.x+1)*50} cy={(1-p.y)*50} r="1.35" fill={p.label?'#b5fff0':'#ffd3aa'} stroke="#15232b" strokeWidth=".55"/>{!p.label&&<path d={`M${(p.x+1)*50-.7} ${(1-p.y)*50}h1.4`} stroke="#15232b" strokeWidth=".35"/>}</g>)}
    <g transform={`translate(${(point[0]+1)*50},${(1-point[1])*50})`}><circle r="4" fill="#0d1620" stroke="#fff" strokeWidth="1.2"/><path d="M-7 0H7M0-7V7" stroke="#fff" strokeWidth=".8"/></g>
  </svg>;
}

export function TrainingContinuity({network:latest,data,point,onPoint,selected,onSelect,batch,playing,step:latestStep,target,accuracy:latestAccuracy,checkpoints,onReplay}:{network:Network;data:Point[];point:[number,number];onPoint:(p:[number,number])=>void;selected:number;onSelect:(n:number)=>void;batch?:TrainingBatch;playing:boolean;step:number;target:number|null;accuracy:number;checkpoints:TrainingCheckpoint[];onReplay:()=>void}) {
  const [replaying,setReplaying]=useState(false),[replayIndex,setReplayIndex]=useState(0);
  useEffect(()=>{setReplaying(false);setReplayIndex(0);},[latest]);
  const checkpoint=checkpoints[Math.min(replayIndex,checkpoints.length-1)],network=replaying?checkpoint.network:latest,step=replaying?checkpoint.step:latestStep,accuracy=replaying?metrics(network,data).accuracy:latestAccuracy;
  const id=useId(),current=trainingParts(network,...point),piece=current.parts[selected],other=current.logit-piece,scale=replaying?Math.max(...checkpoints.map(c=>trainingPartScale(c.network))):trainingPartScale(network,batch?.before),before=batch?trainingParts(batch.before,...point):undefined;
  return <section className="nt-continuity" aria-labelledby={`${id}-title`} data-replaying={replaying} data-checkpoint={step} data-selected={selected} data-scale={scale} data-x={point[0]} data-y={point[1]} data-piece={piece} data-other={other} data-total={current.logit} data-probability={current.p}>
    <div className="nt-focus-heading"><h3 id={`${id}-title`}>Small pieces. One prediction.</h3><span>{replaying?'REPLAY · ':''}{playing?'TRAINING':`${step} UPDATES`}</span></div>
    <p className="nt-focus-intro">{replaying?'Earlier calculations, same example dots.':'Train to change how these pieces combine.'}</p>
    {checkpoints.length>1&&<TrainingReplay checkpoints={checkpoints} index={replayIndex} onIndex={setReplayIndex} onOpen={onReplay} open={replaying} onToggle={setReplaying}>{replaying&&<ReplayExample checkpoints={checkpoints} index={replayIndex} data={data} point={point} onPoint={onPoint}/>}</TrainingReplay>}
    <label className="nt-focus-selector"><span>Follow a piece</span><select aria-label="Follow a piece" value={selected} onChange={event=>onSelect(Number(event.target.value))}>{network.w.map((_,j)=><option key={j} value={j}>Piece {j+1} of {network.w.length}</option>)}</select></label>
    <div className="nt-focus-fields">
      <figure><figcaption>Piece {selected+1}<small>One contribution</small></figcaption><PieceMap network={network} index={selected} scale={scale} point={point}/><span className="nt-focus-field-key">Orange ← push → Teal</span></figure>
      <span className="nt-focus-route" aria-hidden="true">→</span>
      <figure><figcaption>All {network.w.length} together<small>Combined prediction</small></figcaption><PredictionMap network={network} data={data} point={point} onPoint={onPoint}/><span className="nt-focus-field-key">Tap here to move ⊕</span></figure>
    </div>
    <p className="nt-focus-legend">Dots = given answers · prediction colors = guesses</p>
    <div className="nt-focus-calculation" aria-live={playing?'off':'polite'} aria-atomic="true">
      <div className="nt-focus-coordinate">At both crosshairs <span>x {fmt(point[0])} · y {fmt(point[1])}</span></div>
      <div className="nt-piece-sum"><span><small>Piece {selected+1}</small><b data-sign={piece>=0?'positive':'negative'}>{signed(piece)}</b></span><i aria-hidden="true">+</i><span><small>Other pieces<br/>&amp; offset</small><b>{signed(other)}</b></span><i aria-hidden="true">=</i><span className="nt-piece-total"><small>Total</small><b>{signed(current.logit)}</b></span></div>
      <div className="nt-focus-result"><span>Final bend → teal score</span><strong>{percent(current.p)}</strong></div>
      <div className="nt-conversion-bar" aria-hidden="true"><i style={{left:`${current.p*100}%`}}/></div><div className="nt-conversion-key"><span>0% orange</span><span>50%</span><span>100% teal</span></div>
      <p className="nt-focus-explanation">{piece>=0?`Piece ${selected+1} pushes toward teal here.`:`Piece ${selected+1} pushes toward orange here.`} The other pieces can reinforce or oppose it.</p>
      <p className="nt-focus-answer">Rule: <strong>{target===null?'boundary':target?'teal':'orange'}</strong><span>Prediction: <strong>{current.p>=.5?'teal':'orange'}</strong></span><b>{target===null?'Boundary':Number(current.p>=.5)===target?'Match':'Mismatch'}</b></p>
    </div>
    <div className="nt-focus-live">{replaying&&<span>Average training error: {checkpoints[0].train.toFixed(3)} → {checkpoint.train.toFixed(3)}. Lower is closer. A batch learns from all dots; each one need not improve every step.</span>}<span>{step} updates · {percent(accuracy)} training accuracy</span>{!replaying&&before&&batch?<span data-before={before.p} data-after={current.p}>Last batch at ⊕: {percent(before.p)} → {percent(current.p)} teal</span>:<span>{replaying?'Saved weights, same dots. Closing replay restores the latest view.':'Same input on both maps. Moving ⊕ does not train.'}</span>}</div>
  </section>;
}
