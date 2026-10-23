import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {fmt,percent} from './instruments.tsx';
import {type Network} from './model.ts';
import {PieceMap} from './TrainingParts.tsx';
import {trainingFlow} from './training-flow-model.ts';
import './training-flow.css';

const signed=(n:number,d=2)=>`${n<0?'−':'+'}${fmt(Math.abs(n),d)}`;
const ink=(n:number)=>n<0?'#eeb98c':'#91dec9';
const stages=['Read the input','Calculate every piece','Add all contributions','Bend the total'];

export function TrainingFlow({network,point,selected,onSelect,scale,prediction,playing,onFollow}:{network:Network;point:[number,number];selected:number;onSelect:(j:number)=>void;scale:number;prediction:ReactNode;playing:boolean;onFollow:()=>void}) {
  const id=useId(),root=useRef<HTMLDivElement>(null),[stage,setStage]=useState(-1),[running,setRunning]=useState(false);
  const trace=trainingFlow(network,...point),piece=trace.pieces[selected],n=trace.pieces.length;
  const row=(j:number)=>n===2?92+j*100:32+j*(236/(n-1));
  useEffect(()=>{setRunning(false);setStage(-1);},[network,point[0],point[1]]);
  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)'),stop=()=>setRunning(false);
    const observer=new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)stop();});
    if(root.current)observer.observe(root.current);
    const hidden=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',hidden);query.addEventListener('change',stop);
    return()=>{observer.disconnect();document.removeEventListener('visibilitychange',hidden);query.removeEventListener('change',stop);};
  },[]);
  useEffect(()=>{
    if(!running)return;
    if(stage>=3){setRunning(false);return;}
    const timer=setTimeout(()=>setStage(s=>s+1),1050);return()=>clearTimeout(timer);
  },[running,stage]);
  function follow(){onFollow();if(running){setRunning(false);return;}if(matchMedia('(prefers-reduced-motion: reduce)').matches){setStage(s=>(s+1)%4);return;}setStage(0);setRunning(true);}
  return <div className="nt-flow" ref={root} data-stage={stage} data-running={running} data-total={trace.logit} data-probability={trace.p} aria-labelledby={`${id}-title`}>
    <div className="nt-flow-heading"><h4 id={`${id}-title`}>One input, every route</h4><button type="button" onClick={follow} aria-label={running?'Pause signal walkthrough':'Follow the signal through this network'}>{running?'Ⅱ Pause signal':'Follow signal →'}</button></div>
    <div className="nt-flow-stage" aria-live="polite"><span>{stage<0?'Select any piece to follow its route.':`${stage+1} / 4 · ${stages[stage]}`}</span><span>{playing?'LIVE WEIGHTS':'ACTUAL WEIGHTS'}</span></div>
    <div className="nt-flow-graph">
      <svg className="nt-flow-wires" viewBox="0 0 332 300" preserveAspectRatio="none" aria-hidden="true">
        {trace.pieces.map((p,j)=><g key={j} data-selected={j===selected} className="nt-flow-input-wires">{p.weights.map((w,k)=><path key={k} d={`M43 ${k?199:103} C58 ${k?199:103} 58 ${row(j)} 73 ${row(j)}`} fill="none" stroke={ink(w)} strokeWidth={Math.min(4,.6+Math.abs(w)*.75)} strokeDasharray={w<0?'3 3':undefined}/>)}</g>)}
        {trace.pieces.map((p,j)=><path key={j} className="nt-flow-output-wire" data-selected={j===selected} data-weight={p.outgoing} data-contribution={p.contribution} d={`M181 ${row(j)} C204 ${row(j)} 206 151 226 151`} fill="none" stroke={ink(p.contribution)} strokeWidth={Math.min(6,.8+Math.abs(p.outgoing))} strokeDasharray={p.contribution<0?'4 3':undefined}/>)}
        <path className="nt-flow-final-wire" d="M241 151H255" stroke="#d7ebe2" strokeWidth="2"/>
      </svg>
      <span className="nt-flow-layer nt-flow-input-label">INPUT</span><span className="nt-flow-layer nt-flow-pieces-label">PIECES</span><span className="nt-flow-layer nt-flow-output-label">OUTPUT</span>
      <div className="nt-flow-input" style={{top:83}}><span>x</span><b>{fmt(point[0])}</b></div><div className="nt-flow-input" style={{top:179}}><span>y</span><b>{fmt(point[1])}</b></div>
      {trace.pieces.map((p,j)=><button key={j} className="nt-flow-piece" style={{top:row(j)-22}} type="button" aria-pressed={selected===j} aria-label={`Follow piece ${j+1}, contribution ${signed(p.contribution)}`} onClick={()=>onSelect(j)} data-index={j} data-activation={p.activation} data-contribution={p.contribution}>
        <PieceMap network={network} index={j} scale={scale} point={point}/><span><small>Piece {j+1}</small><b style={{color:ink(p.contribution)}}>{signed(p.contribution)}</b></span>
      </button>)}
      <div className="nt-flow-merge"><span aria-hidden="true">Σ</span><small>+ offset<br/>{signed(trace.offset)}</small><b>{signed(trace.logit)}</b><small>Total</small></div>
      <figure className="nt-flow-prediction"><figcaption>Final bend</figcaption>{prediction}<strong>{percent(trace.p)} teal</strong><span>Tap map<br/>to move ⊕</span></figure>
    </div>
    <p className="nt-flow-key"><span><i/>Teal push</span><span><i/>Orange push</span><span>Thicker = larger weight</span></p>
    <div className="nt-flow-detail" data-selected={selected} aria-live={playing?'off':'polite'}>
      <div><strong>Route {selected+1}</strong><span>{network.linear?'Straight · bend off':'tanh bend'}</span></div>
      <div className="nt-flow-equation"><span><small>Weighted x + y + bias</small><b>{signed(piece.weighted[0])} {signed(piece.weighted[1])} {signed(piece.bias)}</b><em>= {signed(piece.z)} before bend</em></span><i aria-hidden="true">→</i><span><small>After bend × output weight</small><b>{signed(piece.activation)} × {signed(piece.outgoing)}</b><em>= <strong>{signed(piece.contribution)}</strong> to the total</em></span></div>
      <p>Every small map is a contribution, not a probability. Edges into a piece show its input weights; edges leaving it show its push here. The same x/y crosshair is on every map.</p>
    </div>
  </div>;
}
