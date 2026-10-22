import {useEffect,useId,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {patchAngleFromPoint,patchDirectionGeometry} from './patch-direction-geometry.ts';
import './patch-direction-geometry.css';

const number=(v:number)=>(Math.abs(v)<.0005?0:v).toFixed(3).replace(/\.?0+$/,'');
const stages=['Choose a direction','Find the donor’s part','Copy that part into the run'];
const X=42,Y=211,SCALE=139;
const point=([a,b]:readonly number[])=>[X+a*SCALE,Y-b*SCALE] as const;

/** A view of the existing patch, not a second simulation. */
export function PatchDirectionGeometry({degrees,amount,onDirection}:{degrees:number;amount:number;onDirection:(angle:number)=>void}){
 const id=useId().replace(/:/g,''),root=useRef<HTMLElement>(null),plot=useRef<SVGSVGElement>(null),dragging=useRef(false);
 const [stage,setStage]=useState(2),[playing,setPlaying]=useState(false);
 const g=patchDirectionGeometry(degrees,amount),origin=point([0,0]),shadow=point(g.shadow),foot=point(g.projection),copy=point(g.copied),tip=point(g.planeDirection.map(v=>v*1.35));
 const guideLength=Math.hypot(shadow[0]-foot[0],shadow[1]-foot[1]),along=[g.planeDirection[0]*9,-g.planeDirection[1]*9],normal=guideLength>1e-6?[(shadow[0]-foot[0])/guideLength*9,(shadow[1]-foot[1])/guideLength*9]:[0,0];
 const restored=Math.abs(g.patched.output-1)<1e-9,ordinary=!g.patched.outsideOrdinary;
 useEffect(()=>{setPlaying(false);setStage(2);},[degrees,amount]);
 useEffect(()=>{
  if(!playing)return;
  const timer=window.setTimeout(()=>{if(stage>=2)setPlaying(false);else setStage(stage+1);},1800);
  return()=>window.clearTimeout(timer);
 },[playing,stage]);
 useEffect(()=>{
  const pause=()=>{if(document.hidden)setPlaying(false);};
  const observer=new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)setPlaying(false);});
  if(plot.current)observer.observe(plot.current);
  document.addEventListener('visibilitychange',pause);
  return()=>{observer.disconnect();document.removeEventListener('visibilitychange',pause);};
 },[]);
 function choose(angle:number){setPlaying(false);setStage(2);onDirection(Math.max(0,Math.min(90,angle)));}
 function move(event:PointerEvent<SVGSVGElement>){
  if(!dragging.current||!plot.current)return;
  const matrix=plot.current.getScreenCTM();if(!matrix)return;
  const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  choose(patchAngleFromPoint((p.x-X)/SCALE,(Y-p.y)/SCALE));
 }
 function key(event:KeyboardEvent<SVGGElement>){
  const delta=event.key==='ArrowRight'||event.key==='ArrowUp'?1:event.key==='ArrowLeft'||event.key==='ArrowDown'?-1:event.key==='PageUp'?10:event.key==='PageDown'?-10:0;
  if(delta||event.key==='Home'||event.key==='End'){event.preventDefault();choose(event.key==='Home'?0:event.key==='End'?90:degrees+delta);}
 }
 const stageText=stage===0?'The purple line chooses which mixture of the three numbers to copy. Turn it from A to B.':stage===1?'Drop a right-angle guide from the donor’s shadow to the line. The part along the line is called its projection.':`Copy ${Math.round(amount*100)}% of that part into the all-zero run. Convert it back to h1, h2 and h3, then use the same output weights.`;
 return <section ref={root} className="pdg-geometry" aria-labelledby={`${id}-title`} data-angle={degrees} data-amount={amount} data-stage={stage} data-playing={playing} data-copy={JSON.stringify(g.copied)} data-hidden={JSON.stringify(g.patched.hidden)} data-output={g.patched.output}>
  <div className="pdg-heading"><h4 id={`${id}-title`}>Choose what part to copy.</h4><p>Drag the purple handle. A direction is a recipe for mixing the three internal numbers.</p></div>
  <div className="pdg-transport"><button onClick={()=>{setPlaying(false);setStage(stage===2?0:stage+1);}}>Step copy</button><button aria-pressed={playing} onClick={()=>{if(playing)setPlaying(false);else{setStage(0);plot.current?.scrollIntoView({block:'center',behavior:'instant'});setPlaying(true);}}}>{playing?'Pause copy':'Watch copy'}</button><span>{stage+1} / 3</span></div>
  <div className="pdg-plane"><div className="pdg-plot-answer"><span>Answer preview</span><output>{number(g.patched.output)}</output></div>
  <svg ref={plot} viewBox="0 0 290 254" aria-label="A two-dimensional view of the patch directions" onPointerDown={e=>{dragging.current=true;e.currentTarget.setPointerCapture(e.pointerId);move(e);}} onPointerMove={move} onPointerUp={e=>{dragging.current=false;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onPointerCancel={()=>{dragging.current=false;}} onLostPointerCapture={()=>{dragging.current=false;}}>
   <defs><pattern id={`${id}-grid`} width="27.8" height="27.8" x={X} y={Y} patternUnits="userSpaceOnUse"><path d="M27.8 0H0V27.8" fill="none" stroke="#b8c9df" strokeOpacity=".09" strokeWidth="1"/></pattern><marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10Z" fill="context-stroke"/></marker></defs>
   <rect x={X} y="20" width="195" height="191" fill={`url(#${id}-grid)`}/>
   <path className="pdg-axis" d={`M${X} 18V${Y}H245`}/>
   <text className="pdg-axis-name" x="43" y="13">B · mix h1 + h2</text><text className="pdg-axis-name" x="148" y="246" textAnchor="middle">A · h3 only</text>
   <text className="pdg-tick" x="26" y={Y+4}>0</text><text className="pdg-tick" x={X+SCALE} y={Y+16} textAnchor="middle">1</text><text className="pdg-tick" x="27" y={Y-SCALE+4}>1</text>
   <path className="pdg-direction" d={`M${origin.join(' ')}L${tip.join(' ')}`}/>
   <g className={`pdg-projection ${stage>=1?'is-shown':''}`}><path className="pdg-guide" pathLength="100" d={`M${shadow.join(' ')}L${foot.join(' ')}`}/>{guideLength>12&&<path className="pdg-right-angle" d={`M${foot[0]+along[0]} ${foot[1]+along[1]}l${normal.join(' ')}l${-along[0]} ${-along[1]}`}/>}<path className="pdg-full-copy" d={`M${origin.join(' ')}L${foot.join(' ')}`}/><circle cx={foot[0]} cy={foot[1]} r="5" className="pdg-foot"/></g>
   <g className={`pdg-copy ${stage===2?'is-shown':''}`}><path className="pdg-copy-arrow" pathLength="100" d={`M${origin.join(' ')}L${copy.join(' ')}`} markerEnd={Math.hypot(...g.copied)>1e-6?`url(#${id}-arrow)`:undefined}/><circle r="5" className="pdg-copied-point" style={{transform:`translate(${copy[0]}px,${copy[1]}px)`}}/></g>
   <circle cx={shadow[0]} cy={shadow[1]} r="5" className="pdg-donor"/><text x={shadow[0]-12} y={shadow[1]+23} textAnchor="end" className="pdg-donor-label"><tspan x={shadow[0]-12}>donor</tspan><tspan x={shadow[0]-12} dy="17">shadow</tspan></text>
   <circle cx={X} cy={Y} r="3" className="pdg-origin"/>
   <g className="pdg-handle" role="slider" tabIndex={0} aria-label="Drag patch direction" aria-valuemin={0} aria-valuemax={90} aria-valuenow={degrees} aria-valuetext={`${degrees} degrees; 0 is h3 only, 90 is an equal h1 and h2 mixture`} onKeyDown={key} style={{transform:`translate(${tip[0]}px,${tip[1]}px)`}}><circle r="20" className="pdg-touch"/><circle r="9"/><path d="M-4 0H4M0-4V4"/></g>
  </svg>
  <div className="pdg-legend"><span><i/> chosen direction</span><span><i/> full donor part</span><span><i/> amount copied</span></div>
  </div>
  <div className="pdg-copy-receipt" aria-label="Preview of final three-channel state and output"><div className="pdg-numbers">{g.patched.hidden.map((value,i)=><div key={i}><span>h{i+1}</span><strong>{number(value)}</strong><i aria-hidden="true"><b style={{width:`${value/1.25*100}%`}}/></i></div>)}<small>Bars: 0–1.25 · previews rounded to 3 decimals</small></div><span>Answer preview <output>{number(g.patched.output)}</output></span></div>
  <div className="pdg-stage" aria-live="polite"><strong>{stage+1} · {stages[stage]}</strong><p>{stageText}</p></div>
  <div className="pdg-validity" aria-label="Separate output and ordinary-state tests"><div data-pass={restored}><span>Answer back to 1?</span><b>{restored?'Yes':number(g.patched.output)==='1'?'Almost · not exact':`No · ${number(g.patched.output)}`}</b></div><div data-pass={ordinary}><span>Could an input make this state?</span><b>{ordinary?'Yes':'No'}</b></div></div>
  <div className="pdg-ordinary"><span>Ordinary runs always have</span><div><span data-pass={Math.abs(g.patched.hidden[1])<1e-9}>h2 = 0 <b>{Math.abs(g.patched.hidden[1])<1e-9?'✓':'×'}</b></span><span data-pass={Math.abs(g.patched.hidden[0]-g.patched.hidden[2])<1e-9}>h1 = h3 <b>{Math.abs(g.patched.hidden[0]-g.patched.hidden[2])<1e-9?'✓':'×'}</b></span></div><p>These checks describe the state. They do not decide whether an explanation is faithful. At full strength, A and B both leave ordinary states; their output routes differ.</p></div>
  <details className="pdg-depth"><summary>Why a shadow? See all three coordinates</summary><p>This flat view has two perpendicular directions: A = [0, 0, 1] and B = [1/√2, 1/√2, 0]. Moving 1 unit toward B adds 1/√2 to both h1 and h2. The donor [1, 0, 1] has shadow [1, 1/√2] here, plus [½, −½, 0] outside this plane. That outside part has no component along any direction you can choose here; it is not copied.</p><p>Along the selected unit direction, the donor supplies {number(g.length)}. At {Math.round(amount*100)}%, the copied length is {number(amount*g.length)}. The dashed guide meets the chosen line at a right angle. All plotted positions use the same scale.</p><a href="https://immersivemath.com/ila/ch03_dotproduct/ch03.html" target="_blank" rel="noreferrer">Immersive Linear Algebra · §3.2.2, orthogonal projection ↗</a></details>
 </section>;
}
