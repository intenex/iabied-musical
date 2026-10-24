import {useId,useMemo,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {type Network,type Point} from './model.ts';
import {trainingExampleTradeoff} from './training-example-tradeoff-model.ts';
import './training-example-tradeoff.css';

type Props={before:Network;after:Network;data:Point[];example:number;applied:boolean};
const number=(value:number)=>value===0?'0':Math.abs(value)<.00001?value.toExponential(2):value.toFixed(5);
const signed=(value:number)=>`${value>0?'+':''}${number(value)}`;
const score=(value:number)=>`${(value*100).toFixed(2)}%`;

function TradeoffPanel({before,after,data,example,applied}:Props){
  const id=useId(),result=useMemo(()=>trainingExampleTradeoff(before,after,data),[before,after,data]);
  const [selection,setSelection]=useState<{before:Network;example:number;index:number}|null>(null);
  const index=selection?.before===before&&selection.example===example?selection.index:example;
  const selected=result.examples[Math.max(0,Math.min(data.length-1,index))];
  if(!selected)return null;
  const choose=(index:number)=>setSelection({before,example,index:Math.max(0,Math.min(data.length-1,index))});
  function key(event:KeyboardEvent<SVGSVGElement>){
    const move=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
    if(move){event.preventDefault();choose((selected.index+move+data.length)%data.length);}
    if(event.key==='Home'||event.key==='End'){event.preventDefault();choose(event.key==='Home'?0:data.length-1);}
  }
  function point(event:PointerEvent<SVGSVGElement>){const rect=event.currentTarget.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width*640;choose(Math.floor((x-46)/548*data.length));}
  const x=(i:number)=>46+(i+.5)*548/data.length,y=(difference:number)=>118-difference/result.extent*66;
  const meanLower=result.difference< -1e-12,meanHigher=result.difference>1e-12;
  return <section className="nt-tradeoff-panel" aria-labelledby={`${id}-title`} data-before-loss={result.beforeLoss} data-after-loss={result.afterLoss} data-lower={result.lower} data-higher={result.higher} data-same={result.same} data-example={selected.index} data-example-before-loss={selected.beforeLoss} data-example-after-loss={selected.afterLoss}>
    <h5 id={`${id}-title`}>Does every teaching dot get better?</h5>
    <p>Compare the same {data.length} examples before and after this one full update. Every weight and bias changes together. Selecting a dot only inspects the result.</p>
    <div className="nt-tradeoff-mean"><span>Mean error · all {data.length} dots</span><strong><span>{number(result.beforeLoss)}</span><span aria-hidden="true">→</span><span>{number(result.afterLoss)}</span></strong><p>{meanLower?`The mean falls. ${result.higher?`${result.higher} individual ${result.higher===1?'dot still has':'dots still have'} more error.`:'No individual dot has more error in this update.'}`:meanHigher?'The mean rises at this step size. A gradient gives a local direction; the full step can still be too large.':'The mean changes by at most 10⁻¹².'}</p></div>
    <figure className="nt-tradeoff-chart"><figcaption><strong>Each dot’s error change</strong><span>above zero = more error · below zero = less error</span></figcaption>
      <div className="nt-tradeoff-plot"><span className="nt-tradeoff-positive" aria-hidden="true">+</span><span className="nt-tradeoff-zero-label" aria-hidden="true">0</span><span className="nt-tradeoff-negative" aria-hidden="true">−</span><svg viewBox="0 0 640 218" preserveAspectRatio="none" role="group" tabIndex={0} aria-labelledby={`${id}-chart-title ${id}-chart-desc`} onPointerDown={point} onKeyDown={key}>
        <title id={`${id}-chart-title`}>Before and after error change for every teaching example</title><desc id={`${id}-chart-desc`}>Each vertical bar is after loss minus before loss, in original example order. Shared scale minus {number(result.extent)} to plus {number(result.extent)}. Amber above zero means more error; teal below zero means less error. Example {selected.index+1} is outlined. Click a bar, use left and right arrows, or use the example selector below.</desc>
        <path className="nt-tradeoff-grid" d="M46 52H594M46 184H594"/><path className="nt-tradeoff-zero" d="M46 118H594"/>
        {result.examples.map(row=><g key={row.index} data-change={row.change} data-selected={selected.index===row.index}>
          {selected.index===row.index?<rect className="nt-tradeoff-selection" x={x(row.index)-Math.max(4,548/data.length/2)} y="44" width={Math.max(8,548/data.length)} height="148" rx="2"/>:null}
          <line className="nt-tradeoff-bar" x1={x(row.index)} x2={x(row.index)} y1="118" y2={y(row.difference)} strokeWidth={Math.max(1,Math.min(8,548/data.length*.65))}/>
          <circle className="nt-tradeoff-end" cx={x(row.index)} cy={y(row.difference)} r={selected.index===row.index?3:1.5}/>
        </g>)}
      </svg></div>
      <p>Shared scale: −{number(result.extent)} to +{number(result.extent)}.<br/>Examples 1 → {data.length}, in teaching order.</p>
    </figure>
    <div className="nt-tradeoff-counts"><span><b>{result.lower}</b> less error</span><span><b>{result.higher}</b> more error</span><span><b>{result.same}</b> within 10⁻¹²</span></div>
    <div className="nt-tradeoff-controls"><label htmlFor={`${id}-example`}>Inspect a teaching dot<select id={`${id}-example`} value={selected.index} onChange={event=>choose(Number(event.target.value))}>{data.map((dot,i)=><option key={i} value={i}>Example {i+1} · given {dot.label?'teal':'orange'}</option>)}</select></label><div><button type="button" disabled={!result.higher} onClick={()=>choose(result.examples.find(row=>row.change==='higher')!.index)}>Find more error ↑</button><button type="button" disabled={!result.lower} onClick={()=>choose(result.examples.find(row=>row.change==='lower')!.index)}>Find less error ↓</button></div></div>
    <div className="nt-tradeoff-reading" aria-live="polite" aria-atomic="true" data-change={selected.change}><strong>Example {selected.index+1} · given answer {selected.dot.label?'teal · 1':'orange · 0'}</strong><span>x {number(selected.dot.x)} · y {number(selected.dot.y)}</span><div><span>Model’s teal score<output>{score(selected.beforeScore)} → {score(selected.afterScore)}</output></span><span>This dot’s error<output>{number(selected.beforeLoss)} → {number(selected.afterLoss)}</output></span></div><p><b>Change: {signed(selected.difference)}</b> · {selected.change==='higher'?'more error':selected.change==='lower'?'less error':'within 10⁻¹²'}.</p></div>
    <p className="nt-tradeoff-scope">{applied?'Reading the saved update you applied.':'This is a preview of the exact update below.'} Error here is binary cross-entropy: it can change even when a dot’s predicted class stays the same. Training minimizes the mean, so individual dots can get worse. Held-out dots supply zero gradient. Teal scores are rounded, uncalibrated model outputs.</p>
  </section>;
}

export function TrainingExampleTradeoff(props:Props){
  const [open,setOpen]=useState(false);
  return <details className="nt-tradeoff" onToggle={event=>{if(event.target===event.currentTarget)setOpen(event.currentTarget.open);}}><summary>Can the average improve while one dot gets worse?<small>Inspect the same real update, dot by dot</small></summary>{open?<TradeoffPanel {...props}/>:null}</details>;
}
