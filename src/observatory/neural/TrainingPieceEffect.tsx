import {useId,useMemo,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {color,fmt,percent} from './instruments.tsx';
import {forward,type Network,type Point} from './model.ts';
import {trainingPieceEffect} from './training-piece-effect-model.ts';
import './training-piece-effect.css';

const signed=(value:number,digits=2)=>`${value<0?'−':'+'}${fmt(Math.abs(value),digits)}`;
const clamp=(value:number)=>Math.max(-1,Math.min(1,value));
function EffectMap({network,data,point,onPoint,omitted=-1}:{network:Network;data:Point[];point:[number,number];onPoint:(point:[number,number])=>void;omitted?:number}) {
  const id=useId(),cells=useMemo(()=>Array.from({length:26*26},(_,i)=>{
    const col=i%26,row=Math.floor(i/26),p=forward(network,(col+.5)/13-1,1-(row+.5)/13,omitted).p;
    return <rect key={i} data-value={p} x={col*100/26} y={row*100/26} width={100/26+.15} height={100/26+.15} fill={color(p)}/>;
  }),[network,omitted]);
  function move(event:PointerEvent<SVGSVGElement>){const r=event.currentTarget.getBoundingClientRect();onPoint([clamp((event.clientX-r.left)/r.width*2-1),clamp(1-(event.clientY-r.top)/r.height*2)]);}
  function key(event:KeyboardEvent<SVGSVGElement>){const moves:Record<string,[number,number]>={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]},d=moves[event.key];if(d){event.preventDefault();onPoint([clamp(point[0]+d[0]),clamp(point[1]+d[1])]);}}
  return <svg viewBox="0 0 100 100" tabIndex={0} role="group" aria-labelledby={`${id}-title`} aria-describedby={`${id}-desc`} onKeyDown={key} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);move(event);}} onPointerMove={event=>{if(event.currentTarget.hasPointerCapture(event.pointerId))move(event);}}>
    <title id={`${id}-title`}>{omitted<0?'Complete network comparison map':`Comparison map without piece ${omitted+1}`}</title><desc id={`${id}-desc`}>Same x and y range, minus one to plus one, and same given-answer dots. Orange background is output zero, blue one. Tap, drag, or use arrow keys to move the shared crosshair. This does not train.</desc>
    <g shapeRendering="crispEdges">{cells}</g><path d="M0 50H100M50 0V100" stroke="#11151e" opacity=".3"/>
    {data.map((p,i)=><g key={i}><circle cx={(p.x+1)*50} cy={(1-p.y)*50} r="1.35" fill={p.label?'#e5eeff':'#ffd3aa'} stroke="#0d181e" strokeWidth=".55"/>{!p.label&&<path d={`M${(p.x+1)*50-.7} ${(1-p.y)*50}h1.4`} stroke="#0d181e" strokeWidth=".35"/>}</g>)}
    <g transform={`translate(${(point[0]+1)*50},${(1-point[1])*50})`}><circle r="4" fill="#091018" stroke="#fff" strokeWidth="1.2"/><path d="M-7 0H7M0-7V7" stroke="#fff" strokeWidth=".8"/></g>
  </svg>;
}

export function TrainingPieceEffect({network,data,point,onPoint,selected,onSelect,step,replaying,playing,onInspect}:{network:Network;data:Point[];point:[number,number];onPoint:(point:[number,number])=>void;selected:number;onSelect:(piece:number)=>void;step:number;replaying:boolean;playing:boolean;onInspect:()=>void}) {
  const [open,setOpen]=useState(false),id=useId(),effect=trainingPieceEffect(network,data,...point,selected);
  const difference=effect.difference===0?'0.0 percentage points of blue':Math.abs(effect.difference*100)<.05?`less than 0.1 percentage point ${effect.difference<0?'less':'more'} blue`:`${signed(effect.difference*100,1)} percentage points of blue`;
  return <details className="nt-effect" open={open} onToggle={event=>{const shown=event.currentTarget.open;setOpen(shown);if(shown)onInspect();}}>
    <summary>What does piece {selected+1} change?<small>Compare the whole map with one piece left out</small></summary>
    {open&&<div className="nt-effect-body" data-step={step} data-replaying={replaying} data-piece={selected} data-complete={effect.complete.p} data-without={effect.without.p} data-contribution={effect.contribution} data-difference={effect.difference}>
      <div className="nt-effect-heading"><h4>Leave one piece out. What changes?</h4><span>{replaying?'Saved checkpoint':playing?'Training weights':'Current weights'} · {step} UPDATES</span></div>
      <p>First predict: will leaving out piece {selected+1} make the crosshair more blue or more orange? Both maps use the same weights and dots. Only its contribution to the final sum is set to zero on the right.</p>
      <label htmlFor={`${id}-piece`}>Test a piece<select id={`${id}-piece`} value={selected} onChange={event=>onSelect(Number(event.target.value))}>{network.w.map((_,j)=><option key={j} value={j}>Piece {j+1}</option>)}</select></label>
      <div className="nt-effect-fields"><figure><figcaption>Complete network</figcaption><EffectMap network={network} data={data} point={point} onPoint={onPoint}/><output>{percent(effect.complete.p)} blue</output><small>{percent(effect.completeAccuracy)} dots match</small></figure><figure><figcaption>Without piece {selected+1}</figcaption><EffectMap network={network} data={data} point={point} onPoint={onPoint} omitted={selected}/><output>{percent(effect.without.p)} blue</output><small>{percent(effect.withoutAccuracy)} dots match</small></figure></div>
      <p className="nt-effect-map-key">Same axes &amp; colors · dots = given answers<br/>Tap either map, drag, or use arrow keys to move both crosshairs.</p>
      <div className="nt-effect-receipt" aria-live={playing?'off':'polite'} aria-atomic="true"><span>At x {fmt(point[0])}, y {fmt(point[1])}</span><div><span>Complete sum<strong>{signed(effect.complete.logit)}</strong></span><b>−</b><span>Piece {selected+1}<strong>{signed(effect.contribution)}</strong></span><b>=</b><span>Without it<strong>{signed(effect.without.logit)}</strong></span></div><p>After the final bend: <strong>{difference}</strong>. {effect.contribution>0?'Removing a positive push lowers blue.':effect.contribution<0?'Removing a negative push raises blue.':'This piece adds zero here, so removing it leaves this answer unchanged.'}</p></div>
      <p className="nt-effect-boundary">This is a temporary calculation, called an <strong>ablation</strong>. No weights or update count change. A piece’s effect depends on the input and the other pieces; this comparison alone does not explain the whole learned rule. Displayed numbers are rounded; maps use full precision.</p>
    </div>}
  </details>;
}
