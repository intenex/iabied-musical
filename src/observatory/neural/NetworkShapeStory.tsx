import {useId,useMemo,useState,type KeyboardEvent} from 'react';
import {forward,type Network} from './model.ts';
import {cornerNetwork,cornerResults,dividingNetwork,SHAPE_CORNERS} from './network-shape-model.ts';
import './network-shape.css';

const fmt=(value:number,digits=2)=>(Math.abs(value)<.5*10**-digits?0:value).toFixed(digits).replace('-','−');
const sign=(value:number)=>`${value>=0?'+':''}${fmt(value)}`;
const heat=(value:number)=>{const p=Math.max(0,Math.min(1,value));return `rgb(${Math.round(194-123*p)},${Math.round(114+93*p)},${Math.round(75+119*p)})`;};
const XY=(x:number,y:number)=>[24+(x+1)*100,24+(1-y)*100];
function sample(network:Network,hidden=-1){
  const size=28,cells: {x:number;y:number;p:number}[]=[],segments:string[]=[];
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    const result=forward(network,(col+.5)/size*2-1,1-(row+.5)/size*2);
    cells.push({x:24+col*200/size,y:24+row*200/size,p:hidden<0?result.p:(result.h[hidden]+1)/2});
    if(hidden>=0)continue;
    const points=[[col,row],[col+1,row],[col+1,row+1],[col,row+1]];
    const values=points.map(([x,y])=>forward(network,x/size*2-1,1-y/size*2).logit),hits:number[][]=[];
    for(let edge=0;edge<4;edge++){
      const next=(edge+1)%4,a=values[edge],b=values[next];
      if((a>=0)!==(b>=0)){const t=a/(a-b);hits.push([24+(points[edge][0]+t*(points[next][0]-points[edge][0]))*200/size,24+(points[edge][1]+t*(points[next][1]-points[edge][1]))*200/size]);}
    }
    for(let i=0;i+1<hits.length;i+=2)segments.push(`M${hits[i][0].toFixed(2)},${hits[i][1].toFixed(2)}L${hits[i+1][0].toFixed(2)},${hits[i+1][1].toFixed(2)}`);
  }
  return {cells,contour:segments.join(' ')};
}
function ShapeMap({network,selected,onSelect,hidden=-1}:{network:Network;selected:number;onSelect?:(value:number)=>void;hidden?:number}){
  const id=useId(),field=useMemo(()=>sample(network,hidden),[network,hidden]);
  function key(event:KeyboardEvent<SVGGElement>,index:number){if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect?.(index);}}
  return <svg className="nshape-map" viewBox="0 0 248 248" role="group" aria-labelledby={`${id}-title ${id}-desc`}>
    <title id={`${id}-title`}>{hidden<0?'Four-corner output map':`Calculation ${hidden+1} signal map`}</title><desc id={`${id}-desc`}>{hidden<0?'The field is the model output, orange at zero and teal at one. The four dots are target colors. A check means the output matches at the 50% dividing line. Select a corner to follow its calculation.':'A smooth signal ranges from minus one, orange, to plus one, teal. Straight signals can exceed that range and tile colors clamp. The cross marks the selected corner.'} Left/right and up/down range from minus one to plus one.</desc>
    <defs><clipPath id={`${id}-clip`}><rect x="24" y="24" width="200" height="200" rx="3"/></clipPath></defs>
    <g clipPath={`url(#${id}-clip)`} shapeRendering="crispEdges">{field.cells.map(cell=><rect key={`${cell.x},${cell.y}`} x={cell.x} y={cell.y} width={200/28+.25} height={200/28+.25} fill={heat(cell.p)}/>)}</g>
    <rect x="24" y="24" width="200" height="200" rx="3" fill="none" stroke="#98b7b7" strokeWidth="1"/>
    <path d="M24 124H224M124 24V224" stroke="#18333c60" strokeDasharray="3 4"/><path d={field.contour} stroke="#fff6de" strokeWidth="1.5" fill="none"/>
    {SHAPE_CORNERS.map((corner,index)=>{const [cx,cy]=XY(corner.x,corner.y),result=forward(network,corner.x,corner.y),match=Number(result.p>=.5)===corner.target;return hidden<0?<g key={corner.name} role="button" tabIndex={0} aria-label={`${corner.name}: target ${corner.target?'teal':'orange'}, model ${fmt(result.p*100,1)} percent teal, ${match?'match':'mismatch'}`} aria-pressed={selected===index} onClick={()=>onSelect?.(index)} onKeyDown={event=>key(event,index)} className="nshape-target"><circle cx={cx} cy={cy} r="20" fill="transparent"/><circle cx={cx} cy={cy} r="11" fill={heat(corner.target)} stroke="#071721" strokeWidth="3"/>{selected===index?<circle cx={cx} cy={cy} r="15" fill="none" stroke="#fff3ce" strokeWidth="1.5"/>:null}<text x={cx} y={cy+4} textAnchor="middle" fill="#071721" fontSize="13" fontWeight="700">{match?'✓':'×'}</text></g>:selected===index?<g key={corner.name} stroke="#fff3ce" strokeWidth="2"><circle cx={cx} cy={cy} r="9" fill="#0c253b70"/><path d={`M${cx-5} ${cy}h10m-5-5v10`}/></g>:null;})}
    <text x="24" y="243">−1</text><text x="124" y="243" textAnchor="middle">left / right →</text><text x="224" y="243" textAnchor="end">+1</text><text x="124" y="13" textAnchor="middle">up ↑ +1</text>
  </svg>;
}

/** A second act of the signal story: one concrete job motivates multiple bent calculations. */
export function NetworkShapeStory({onInspect,onBack}:{onInspect:(network:Network,point:[number,number])=>void;onBack:()=>void}){
  const [stage,setStage]=useState(0),[angle,setAngle]=useState(45),[offset,setOffset]=useState(.7),[selected,setSelected]=useState(1),[linear,setLinear]=useState(false);
  const id=useId(),network=useMemo(()=>stage===0?dividingNetwork(angle,offset):cornerNetwork(linear),[stage,angle,offset,linear]);
  const corners=cornerResults(network),run=corners[selected],matches=corners.filter(corner=>Number(corner.p>=.5)===corner.target).length;
  return <section className="nshape-story" data-stage={stage} data-linear={linear} data-network={JSON.stringify(network)} data-corner={selected} data-matches={matches} aria-labelledby={`${id}-title`}>
    <header className="nshape-heading"><p>WHY CONNECT CALCULATIONS?</p><h2 id={`${id}-title`} tabIndex={-1}>{stage===0?'One line, four corners. Can you match them all?':'Two small answers make a new shape.'}</h2><span>Give both teal dots teal, and both orange dots orange.</span></header>
    <div className="nshape-transport"><button type="button" onClick={onBack}>← Follow a dot</button><span>{stage===0?'1 / 2 · Try one calculation':'2 / 2 · Combine two calculations'}</span>{stage===0?<button type="button" onClick={()=>setStage(1)}>Use two calculations →</button>:<button type="button" onClick={()=>{setStage(0);setLinear(false);}}>Try one again</button>}</div>
    <div className="nshape-body"><figure className="nshape-output"><figcaption><span>{stage===0?'One calculation’s output':linear?'Both bends removed':'Combined output'}</span><output aria-live="polite">{matches} / 4 <small>corners match</small></output></figcaption><ShapeMap network={network} selected={selected} onSelect={setSelected}/><p>Dots = target colors · field = model output<br/>✓ match · × mismatch · white line = 50%</p><div className="nshape-scale"><i style={{background:heat(0)}}/><span>0% teal</span><span>100% teal</span><i style={{background:heat(1)}}/></div></figure>
      {stage===0?<div className="nshape-one"><h3>Try turning and sliding the line.</h3><p>One calculation gives one straight dividing line. Its smooth bend changes the color’s strength, but the 50% line stays straight.</p><label htmlFor={`${id}-turn`}>Turn the line <output>{angle}°</output><input id={`${id}-turn`} type="range" min="0" max="360" step="1" value={angle} onChange={event=>setAngle(Number(event.target.value))}/></label><label htmlFor={`${id}-slide`}>Slide the line <output>{fmt(offset)}</output><input id={`${id}-slide`} type="range" min="-1.5" max="1.5" step=".025" value={offset} onChange={event=>setOffset(Number(event.target.value))}/></label><p className="nshape-insight">A straight line cannot put the two teal corners on one side and both orange corners on the other. Try two calculations to make two teal regions.</p></div>:<div className="nshape-two"><div className="nshape-pieces"><figure><figcaption><b>1</b> Reach upper right</figcaption><ShapeMap network={network} selected={selected} hidden={0}/><output>signal {fmt(run.h[0],3)}</output></figure><figure><figcaption><b>2</b> Reach lower left</figcaption><ShapeMap network={network} selected={selected} hidden={1}/><output>signal {fmt(run.h[1],3)}</output></figure></div><p className="nshape-piece-legend">Signal tiles: orange −1 → teal +1{linear?' · colors clamp beyond this range.':'. Each reaches a different corner.'}</p><div className="nshape-bend-switch" role="group" aria-label="Compare the hidden bends"><span>Same weights</span><button type="button" aria-pressed={!linear} onClick={()=>setLinear(false)}>Bends on</button><button type="button" aria-pressed={linear} onClick={()=>setLinear(true)}>Remove bends</button></div><p className="nshape-insight" role="status">{linear?'The straight signals keep growing in opposite directions. Adding them cancels every input: the score is −15 everywhere. Both teal corners disappear.':'The bends stop each negative signal near −1. A strong signal from either corner can now outweigh the other. Together they leave two separate teal regions.'}</p></div>}
    </div>
    <div className="nshape-probe"><span>Follow a corner</span><div role="group" aria-label="Choose a target corner">{SHAPE_CORNERS.map((corner,index)=><button key={corner.name} type="button" aria-pressed={selected===index} onClick={()=>setSelected(index)}><i style={{background:heat(corner.target)}}/>{corner.name}</button>)}</div><p><strong>{run.name}</strong> wants {run.target?'teal':'orange'} · model {fmt(run.p*100,1)}% teal · {Number(run.p>=.5)===run.target?'match':'mismatch'}</p></div>
    {stage===1?<div className="nshape-sum" key={`${selected}-${linear}`}><span>At this corner</span><div><span>Calc 1<strong>{fmt(run.h[0],3)} × 3</strong><output>{sign(run.h[0]*3)}</output></span><b>+</b><span>Calc 2<strong>{fmt(run.h[1],3)} × 3</strong><output>{sign(run.h[1]*3)}</output></span><b>+</b><span>Final offset<strong>3.00</strong></span><b>=</b><span>Score<output>{fmt(run.logit)}</output></span><b>→</b><span>Final bend<output>{fmt(run.p*100,1)}% teal</output></span></div></div>:null}
    <footer className="nshape-footer"><p>{stage===0?'These controls set the weights of one local calculation. No training takes place.':`Hand-assigned teaching weights, never trained. ${matches} of these four targets match. The field between them is this model’s response, not a solution for every XOR point.`} Colors use the same fixed scale throughout. Displayed numbers are rounded.</p>{stage===1?<button type="button" onClick={()=>onInspect(network,[run.x,run.y])}>Inspect this example in the full builder ↗</button>:null}</footer>
  </section>;
}
