import {useId,useMemo} from 'react';
import {fmt,percent} from './instruments.tsx';
import {type Network} from './model.ts';
import {changedTrainingNumbers,trainingParts,trainingPartScale,trainingPushColor,type TrainingBatch} from './training-parts-model.ts';

const signed=(n:number,d=2)=>`${n>=0?'+':'−'}${fmt(Math.abs(n),d)}`;

export function PieceMap({network,index,scale,point}:{network:Network;index:number;scale:number;point:[number,number]}) {
  const cells=useMemo(()=>{
    const size=18;return Array.from({length:size*size},(_,cell)=>{
      const row=Math.floor(cell/size),col=cell%size,x=(col+.5)/size*2-1,y=1-(row+.5)/size*2;
      const value=trainingParts(network,x,y).parts[index];
      return <rect key={cell} data-value={value} x={col*100/size} y={row*100/size} width={100/size+.2} height={100/size+.2} fill={trainingPushColor(value,scale)}/>;
    });
  },[network,index,scale]);
  return <svg className="nt-piece-map" viewBox="0 0 100 100" aria-hidden="true"><g>{cells}</g><path d="M0 50H100M50 0V100" stroke="#fff" opacity=".1"/><g transform={`translate(${(point[0]+1)*50},${(1-point[1])*50})`}><circle r="4" fill="#0d1620" stroke="#fff" strokeWidth="1.5"/><path d="M-7 0H7M0-7V7" stroke="#fff" strokeWidth="1"/></g></svg>;
}

export function TrainingParts({network,point,selected,onSelect,batch,playing,step,onToggleTraining,onInspect}:{network:Network;point:[number,number];selected:number;onSelect:(n:number)=>void;batch?:TrainingBatch;playing:boolean;step:number;onToggleTraining:()=>void;onInspect:()=>void}) {
  const id=useId(),current=trainingParts(network,...point),old=batch?trainingParts(batch.before,...point):undefined,scale=trainingPartScale(network,batch?.before),piece=current.parts[selected],other=current.logit-piece;
  return <section className="nt-parts" aria-labelledby={`${id}-title`} data-selected={selected} data-scale={scale}>
    <div className="nt-parts-heading"><div><span className="nt-parts-kicker">INSIDE THE SAME NETWORK</span><h3 id={`${id}-title`}>{network.w.length} pieces make one prediction.</h3></div><div className="nt-parts-controls"><span className="nt-parts-indicator" data-playing={playing}>{playing?'CHANGING':step?'LEARNED WEIGHTS':'STARTING WEIGHTS'}</span><button type="button" disabled={step>=1000} aria-pressed={playing} onClick={onToggleTraining}>{playing?'Pause training':'Train network'}</button></div></div>
    <p className="nt-parts-intro">Each neuron makes a simple pattern. The network adds their pushes to make the large map. Train it and watch these pieces change.</p>
    <div className="nt-piece-grid" role="group" aria-label="Select a learned piece to follow at the crosshair">
      {network.w.map((_,j)=><button key={j} className="nt-piece" aria-label={`Inspect piece ${j+1}`} aria-pressed={selected===j} onClick={()=>onSelect(j)} data-contribution={current.parts[j]}><div className="nt-piece-title"><span>Piece {j+1}</span><i aria-hidden="true">{selected===j?'●':'○'}</i></div><PieceMap network={network} index={j} scale={scale} point={point}/><output data-sign={current.parts[j]>=0?'positive':'negative'}>{signed(current.parts[j])}</output></button>)}
    </div>
    <div className="nt-piece-scale"><span>Orange push</span><i aria-hidden="true"/><span>Teal push</span><small>Shared scale: {signed(-scale)} to {signed(scale)} score units</small></div>
    <div className="nt-piece-combination" aria-live={playing?'off':'polite'} aria-atomic="true" data-piece={piece} data-other={other} data-total={current.logit} data-probability={current.p}>
      <div className="nt-piece-combination-head"><span>AT THE SAME CROSSHAIR</span><span>x {fmt(point[0])} · y {fmt(point[1])}</span></div>
      <div className="nt-piece-sum"><span><small>Piece {selected+1}</small><b data-sign={piece>=0?'positive':'negative'}>{signed(piece)}</b></span><i aria-hidden="true">+</i><span><small>Other pieces<br/>&amp; offset</small><b>{signed(other)}</b></span><i aria-hidden="true">=</i><span className="nt-piece-total"><small>Combined total</small><b>{signed(current.logit)}</b></span></div>
      <div className="nt-piece-conversion"><div><span>After the final bend</span><strong className="nt-conversion-score">{percent(current.p)} teal</strong></div><div className="nt-conversion-bar" aria-hidden="true"><i style={{left:`${current.p*100}%`}}/></div><div className="nt-conversion-key"><span>0% · orange</span><span>50%</span><span>100% · teal</span></div><p>The final bend puts the total on a 0–100% scale. A negative total gives less than 50% teal; zero gives 50%; a positive total gives more.</p></div>
      <p>{piece>=0?`Piece ${selected+1} pushes toward teal here.`:`Piece ${selected+1} pushes toward orange here.`} Move the big map’s crosshair to test another place.</p>
    </div>
    {batch&&old?<div className="nt-batch-change" data-before={old.p} data-after={current.p} data-from={batch.from} data-to={batch.to} data-changed={changedTrainingNumbers(batch.before,network)}><div><span>LATEST TRAINING BATCH</span><strong>{batch.from} → {batch.to} updates</strong></div><p>Same crosshair. The example answers stayed fixed.</p><div className="nt-batch-scores"><span>Before <b>{percent(old.p)}</b></span><span>Teal score <i aria-hidden="true">→</i></span><span>Now <b>{percent(current.p)}</b></span></div><div className="nt-batch-bars" aria-hidden="true"><i style={{width:`${old.p*100}%`}}/><i style={{width:`${current.p*100}%`}}/></div></div>:<div className="nt-batch-invitation"><span aria-hidden="true">↑</span><p>Press <strong>One update</strong> to change the internal numbers once. Press <strong>Train</strong> to watch many adjustments.</p></div>}
    <details className="nt-parts-exact" onToggle={event=>{if(event.currentTarget.open)onInspect();}}><summary>See the exact addition</summary><div><p>Each small map shows a contribution <code>vⱼ × hⱼ</code> to the score before conversion to a probability. It is not a probability map. All pieces use the displayed common color scale, which can change after training. Crosshairs use the same x/y coordinates on every map.</p><p>Piece {selected+1}: <code>{network.linear?'h = z':'h = tanh(z)'}</code>, where <code>z = {fmt(network.w[selected][0],5)}x + {fmt(network.w[selected][1],5)}y + {fmt(network.b[selected],5)}</code>.<br/>At this input: <code>{fmt(current.h[selected],5)} × {fmt(network.v[selected],5)} = {fmt(piece,5)}</code>.</p><p className="nt-parts-formula">{current.parts.map((value,j)=><span key={j}>h{j+1} × v{j+1} = {signed(value,5)}<br/></span>)}offset = {signed(network.c,5)}<br/>sum = {signed(current.logit,5)}<br/>teal score = sigmoid(sum) = {fmt(current.p,6)}</p>{batch&&<p>This batch changed {changedTrainingNumbers(batch.before,network)} of {network.w.length*4+1} internal numbers. The comparison uses the actual network immediately before this batch and the current network, evaluated at the same crosshair. No interpolation or extra training occurs when you select a piece or move the crosshair.</p>}<p>The known answers belong to the example dots. Only the 64 training dots supply gradients. The 96 held-out dots are inspected for evaluation and never enter the update.</p></div></details>
  </section>;
}
